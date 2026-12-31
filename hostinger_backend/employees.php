<?php
require_once 'db.php';
require_once 'people_lib.php';

$method = $_SERVER['REQUEST_METHOD'];
$input = get_json_input();
$action = $_GET['action'] ?? $input['action'] ?? '';
$me = require_authenticated_user($pdo);

const PRIVATE_FIELDS = ['pan', 'aadhar', 'uan', 'pf_number', 'esi_number', 'bank_name', 'bank_account_number', 'bank_ifsc', 'bank_branch', 'current_address', 'permanent_address', 'personal_email', 'date_of_birth', 'marital_status', 'blood_group', 'emergency_contact_name', 'emergency_contact_phone', 'emergency_contact_relation'];

/** Private details go only to HR, admin and the person themselves. */
function present_employee($me, $e) {
    unset($e['initial_password'], $e['extra_json']);
    if (!is_hr($me) && !is_self($me, $e)) foreach (PRIVATE_FIELDS as $f) unset($e[$f]);
    $e['role_id'] = canonical_role($e['role_id']);
    return $e;
}

if ($method === 'GET') {
    if ($action === 'tree') {
        $all = db_all($pdo, "SELECT id, employee_code, full_name, role_id, department, team_id, team_name, designation, manager_id, manager, team_lead_id, team_lead, profile_photo_url, employment_status FROM employees WHERE employment_status NOT IN ('INACTIVE','RESIGNED','TERMINATED') ORDER BY full_name");
        $by = [];
        foreach ($all as $e) $by[$e['id']] = $e;
        $parent = [];
        foreach ($by as $id => $e) foreach ([$e['team_lead_id'], $e['manager_id']] as $p) if ($p && $p !== $id && isset($by[$p])) { $parent[$id] = $p; break; }
        foreach (array_keys($parent) as $id) { // break any reporting loop
            $seen = [$id => true]; $x = $id;
            while (isset($parent[$x])) { $x = $parent[$x]; if (isset($seen[$x])) { unset($parent[$id]); break; } $seen[$x] = true; }
        }
        $kids = [];
        foreach ($parent as $id => $p) $kids[$p][] = $id;
        $build = function ($id) use (&$build, $by, $kids) { return $by[$id] + ['children' => array_map($build, $kids[$id] ?? [])]; };
        json_out(["success" => true, "total" => count($all), "tree" => array_values(array_map($build, array_values(array_filter(array_keys($by), fn($id) => !isset($parent[$id]))))), "flat" => $all]);
    }

    if (($id = trim($_GET['id'] ?? '')) !== '') {
        $emp = find_employee($pdo, $id);
        if (!$emp || !can_view($pdo, $me, $emp['id'])) json_out(["success" => false, "error" => "Employee record not found."], 404);
        json_out(["success" => true, "employee" => present_employee($me, $emp)]);
    }

    [$scope, $p] = scope_sql($me);
    $sql = "SELECT e.* FROM employees e WHERE $scope";
    if ($s = trim($_GET['search'] ?? '')) { $sql .= " AND (e.full_name LIKE ? OR e.employee_code LIKE ? OR e.work_email LIKE ? OR e.designation LIKE ?)"; array_push($p, "%$s%", "%$s%", "%$s%", "%$s%"); }
    foreach (['department' => 'department', 'status' => 'employment_status'] as $q => $c) {
        $v = trim($_GET[$q] ?? '');
        if ($v !== '' && $v !== 'All') { $sql .= " AND e.$c = ?"; $p[] = $v; }
    }
    if ($t = (int)($_GET['team_id'] ?? 0)) { $sql .= " AND e.team_id = ?"; $p[] = $t; }
    if (($r = trim($_GET['role'] ?? '')) && $r !== 'All') { $sql .= " AND e.role_id = ?"; $p[] = canonical_role($r); }
    $list = array_map(fn($e) => present_employee($me, $e), db_all($pdo, "$sql ORDER BY e.full_name", $p));
    json_out(["success" => true, "count" => count($list), "employees" => $list]);
}

$key = trim((string)($_GET['id'] ?? $input['id'] ?? ''));

if ($method === 'DELETE' || $action === 'delete') {
    if (!is_hr($me)) deny();
    $emp = find_employee($pdo, $key ?: ($input['employee_code'] ?? $input['email'] ?? ''));
    if (!$emp) json_out(["success" => false, "error" => "Employee not found."], 404);
    delete_person($pdo, $me, $emp);
    json_out(["success" => true, "message" => "Employee and login removed.", "deleted_count" => 1]);
}

if ($method === 'POST' || $method === 'PUT') {
    $emp = $key !== '' ? find_employee($pdo, $key) : null;
    if ($key !== '' && !$emp) json_out(["success" => false, "error" => "Employee not found."], 404);
    if (!$emp) {
        if (!in_array($me['role_id'], ['ADMIN', 'HR', 'OPS'], true)) deny();
        $e = create_person($pdo, $me, $input);
        json_out(["success" => true, "id" => $e['id'], "employee" => $e, "message" => "Employee created."], 201);
    }
    $id = update_person($pdo, $me, $emp, $input);
    json_out(["success" => true, "id" => $id, "employee" => present_employee($me, find_employee($pdo, $id)), "message" => "Employee saved."]);
}
json_out(["success" => false, "error" => "Method not supported."], 405);
