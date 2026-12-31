<?php
require_once 'db.php';
$method = $_SERVER['REQUEST_METHOD'];
$input = get_json_input();
$action = $_GET['action'] ?? $input['action'] ?? '';
$me = require_authenticated_user($pdo);
$id = (int)($_GET['id'] ?? $input['id'] ?? 0);

/** Set who leads a team, and point its members to that lead. */
function set_team_lead($pdo, $teamId, $leadKey) {
    $lead = $leadKey ? find_employee($pdo, $leadKey) : null;
    if ($leadKey && !$lead) json_out(["success" => false, "error" => "The selected team lead was not found."], 400);
    $lid = $lead['id'] ?? null; $name = $lead['full_name'] ?? null;
    db_run($pdo, "UPDATE teams SET lead_employee_id = ?, lead_name = ? WHERE id = ?", [$lid, $name, $teamId]);
    $t = db_row($pdo, "SELECT * FROM teams WHERE id = ?", [$teamId]);
    if ($lead) {
        db_run($pdo, "UPDATE employees SET team_id = ?, team_name = ? WHERE id = ?", [$teamId, $t['name'], $lid]);
        if (canonical_role($lead['role_id']) === 'EMPLOYEE') {
            db_run($pdo, "UPDATE employees SET role_id = 'TL' WHERE id = ?", [$lid]);
            db_run($pdo, "UPDATE users SET role_id = 'TL' WHERE uid = ?", [$lid]);
        }
    }
    db_run($pdo, "UPDATE employees SET team_name = ?, team_lead_id = IF(id = ?, NULL, ?), team_lead = IF(id = ?, NULL, ?) WHERE team_id = ?", [$t['name'], (string)$lid, $lid, (string)$lid, $name, $teamId]);
}

if ($method === 'GET') {
    $r = $me['role_id']; $where = "t.status = 'ACTIVE'"; $p = [];
    if (in_array($r, ['MANAGER', 'TL', 'EMPLOYEE'], true)) {
        $where .= " AND (t.lead_employee_id = ? OR t.id = ?" . ($r === 'MANAGER' ? " OR t.department_name = ?" : '') . ")";
        array_push($p, $me['employee_id'], (int)$me['team_id']);
        if ($r === 'MANAGER') $p[] = (string)$me['department'];
    }
    $d = trim($_GET['department'] ?? $_GET['department_name'] ?? '');
    if ($d !== '' && $d !== 'All') { $where .= " AND t.department_name = ?"; $p[] = $d; }
    if ($id) { $where .= " AND t.id = ?"; $p[] = $id; }
    $teams = db_all($pdo, "SELECT t.*, b.name AS branch_name, (SELECT COUNT(*) FROM employees e WHERE e.team_id = t.id AND e.employment_status NOT IN ('INACTIVE','RESIGNED','TERMINATED')) AS member_count FROM teams t LEFT JOIN branches b ON b.id = t.branch_id WHERE $where ORDER BY t.name", $p);
    if ($id) {
        if (!$teams) json_out(["success" => false, "error" => "Team not found."], 404);
        json_out(["success" => true, "team" => $teams[0] + ["members" => db_all($pdo, "SELECT id, employee_code, full_name, email, designation, role_id, employment_status FROM employees WHERE team_id = ? ORDER BY full_name", [$id])]]);
    }
    json_out(["success" => true, "count" => count($teams), "teams" => $teams]);
}

if (!in_array($me['role_id'], ['ADMIN', 'HR', 'OPS'], true)) deny();

// Start again: people stay, but every team, manager, team lead and office link is removed
if ($action === 'clear_setup') {
    if ($me['role_id'] !== 'ADMIN') deny("Only an admin can clear the setup.");
    if (($input['confirm'] ?? '') !== 'CLEAR') json_out(["success" => false, "error" => "Type CLEAR to confirm."], 400);
    $pdo->beginTransaction();
    $n = db_run($pdo, "UPDATE employees SET team_id = NULL, team_name = NULL, team_lead_id = NULL, team_lead = NULL, manager_id = NULL, manager = NULL, mentor = NULL, branch_id = NULL, branch_name = NULL, location = NULL")->rowCount();
    db_run($pdo, "UPDATE users SET branch_name = NULL");
    db_run($pdo, "DELETE FROM teams");
    db_run($pdo, "DELETE FROM branches");
    $pdo->commit();
    log_audit($pdo, $me['employee_id'], $me['email'], 'SETUP_CLEARED', 'teams', 'all', ['employees' => $n]);
    json_out(["success" => true, "message" => "Teams, offices and reporting lines are cleared. All employees are kept."]);
}

// Put a group of people in a team, office or under a manager in one go. An empty value removes the link.
if ($action === 'assign') {
    $ids = array_values(array_filter(array_map('strval', (array)($input['employee_ids'] ?? []))));
    if (!$ids) json_out(["success" => false, "error" => "Select at least one person."], 400);
    $set = []; $p = [];
    if (array_key_exists('team_id', $input)) {
        $t = (int)$input['team_id'] ? db_row($pdo, "SELECT * FROM teams WHERE id = ? AND status = 'ACTIVE'", [(int)$input['team_id']]) : null;
        if ((int)$input['team_id'] && !$t) json_out(["success" => false, "error" => "Team not found."], 404);
        $lead = (string)($t['lead_employee_id'] ?? '');
        array_push($set, 'team_id = ?', 'team_name = ?', 'team_lead_id = IF(id = ?, NULL, ?)', 'team_lead = IF(id = ?, NULL, ?)');
        array_push($p, $t['id'] ?? null, $t['name'] ?? null, $lead, $lead ?: null, $lead, $t['lead_name'] ?? null);
        if ($t && $t['branch_id'] && !array_key_exists('branch_id', $input)) $input['branch_id'] = $t['branch_id'];
    }
    if (array_key_exists('branch_id', $input)) {
        $b = (int)$input['branch_id'] ? db_row($pdo, "SELECT * FROM branches WHERE id = ?", [(int)$input['branch_id']]) : null;
        array_push($set, 'branch_id = ?', 'branch_name = ?', 'location = ?');
        array_push($p, $b['id'] ?? null, $b['name'] ?? null, $b['name'] ?? null);
    }
    if (array_key_exists('manager_id', $input)) {
        $m = $input['manager_id'] ? find_employee($pdo, $input['manager_id']) : null;
        if ($input['manager_id'] && !$m) json_out(["success" => false, "error" => "Manager not found."], 404);
        array_push($set, 'manager_id = IF(id = ?, NULL, ?)', 'manager = IF(id = ?, NULL, ?)');
        array_push($p, $m['id'] ?? '', $m['id'] ?? null, $m['id'] ?? '', $m['full_name'] ?? null);
    }
    if (!$set) json_out(["success" => false, "error" => "Choose a team, office or manager."], 400);
    $in = implode(',', array_fill(0, count($ids), '?'));
    $pdo->beginTransaction();
    db_run($pdo, "UPDATE employees SET " . implode(', ', $set) . " WHERE id IN ($in)", array_merge($p, $ids));
    db_run($pdo, "UPDATE users u JOIN employees e ON e.id = u.uid SET u.branch_name = e.branch_name WHERE u.uid IN ($in)", $ids);
    $pdo->commit();
    log_audit($pdo, $me['employee_id'], $me['email'], 'EMPLOYEES_ASSIGNED', 'employees', count($ids) . ' people', ['ids' => $ids]);
    json_out(["success" => true, "message" => count($ids) . " people updated."]);
}

if ($method === 'DELETE' || $action === 'delete') {
    if (!$id) json_out(["success" => false, "error" => "Team not found."], 404);
    $pdo->beginTransaction();
    db_run($pdo, "UPDATE employees SET team_id = NULL, team_name = NULL, team_lead_id = NULL, team_lead = NULL WHERE team_id = ?", [$id]);
    db_run($pdo, "DELETE FROM teams WHERE id = ?", [$id]);
    $pdo->commit();
    log_audit($pdo, $me['employee_id'], $me['email'], 'TEAM_DELETED', 'teams', $id);
    json_out(["success" => true, "message" => "Team deleted."]);
}

if ($method === 'POST' || $method === 'PUT') {
    $old = $id ? db_row($pdo, "SELECT * FROM teams WHERE id = ?", [$id]) : null;
    if ($id && !$old) json_out(["success" => false, "error" => "Team not found."], 404);
    $name = trim((string)($input['name'] ?? $old['name'] ?? ''));
    if ($name === '') json_out(["success" => false, "error" => "Team name is required."], 400);
    if (db_row($pdo, "SELECT 1 FROM teams WHERE name = ? AND id <> ? AND status = 'ACTIVE'", [$name, $id])) json_out(["success" => false, "error" => "A team with this name already exists."], 409);
    $v = [$name, trim((string)($input['department_name'] ?? $input['department'] ?? $old['department_name'] ?? '')), trim((string)($input['description'] ?? $old['description'] ?? '')), (int)($input['branch_id'] ?? $old['branch_id'] ?? 0) ?: null];
    $pdo->beginTransaction();
    if ($old) db_run($pdo, "UPDATE teams SET name = ?, department_name = ?, description = ?, branch_id = ? WHERE id = ?", array_merge($v, [$id]));
    else {
        db_run($pdo, "INSERT INTO teams (name, department_name, description, branch_id, code) VALUES (?,?,?,?,?)", array_merge($v, ['TEAM-' . strtoupper(bin2hex(random_bytes(4)))]));
        $id = (int)$pdo->lastInsertId();
    }
    set_team_lead($pdo, $id, array_key_exists('lead_employee_id', $input) ? $input['lead_employee_id'] : ($old['lead_employee_id'] ?? null));
    $pdo->commit();
    log_audit($pdo, $me['employee_id'], $me['email'], $old ? 'TEAM_UPDATED' : 'TEAM_CREATED', 'teams', $id, ['name' => $name]);
    json_out(["success" => true, "team_id" => $id, "id" => $id, "message" => "Team saved."], $old ? 200 : 201);
}
json_out(["success" => false, "error" => "Method not supported."], 405);
