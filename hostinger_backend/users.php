<?php
require_once 'db.php';
require_once 'people_lib.php';

$method = $_SERVER['REQUEST_METHOD'];
$input = get_json_input();
$action = $_GET['action'] ?? $input['action'] ?? '';
$me = require_authenticated_user($pdo);

if ($method === 'GET') {
    $cols = "u.id, u.uid, u.employee_code, u.email, u.display_name, u.first_name, u.last_name, u.phone, u.role_id, u.company_name, u.branch_name, u.department, u.designation, u.status, u.must_change_password, u.last_login_at, u.created_at";
    $where = []; $p = [];
    if (!is_hr($me)) { $where[] = 'u.id = ?'; $p[] = $me['id']; }
    if ($uid = trim($_GET['uid'] ?? '')) { $where[] = 'u.uid = ?'; $p[] = $uid; }
    if ($em = trim($_GET['email'] ?? '')) { $where[] = 'LOWER(u.email) = LOWER(?)'; $p[] = $em; }
    if ($s = trim($_GET['search'] ?? '')) { $where[] = '(u.display_name LIKE ? OR u.email LIKE ? OR u.employee_code LIKE ? OR u.department LIKE ?)'; array_push($p, "%$s%", "%$s%", "%$s%", "%$s%"); }
    if (($r = trim($_GET['role'] ?? '')) && $r !== 'All') { $where[] = 'u.role_id = ?'; $p[] = canonical_role($r); }
    if (($st = trim($_GET['status'] ?? '')) && $st !== 'All') { $where[] = 'u.status = ?'; $p[] = $st; }
    $users = db_all($pdo, "SELECT $cols FROM users u" . ($where ? ' WHERE ' . implode(' AND ', $where) : '') . " ORDER BY u.id", $p);
    foreach ($users as &$u) $u['role_id'] = canonical_role($u['role_id']);
    unset($u);
    if ($uid) json_out(["success" => true, "user" => $users[0] ?? null]);
    json_out(["success" => true, "count" => count($users), "users" => $users]);
}

if (!is_hr($me)) deny();

$uid = trim((string)($_GET['uid'] ?? $input['uid'] ?? $_GET['id'] ?? $input['id'] ?? ''));

if ($method === 'DELETE' || $action === 'delete') {
    $emp = find_employee($pdo, $uid ?: ($_GET['email'] ?? $input['email'] ?? ''));
    if (!$emp) json_out(["success" => false, "error" => "User not found."], 404);
    delete_person($pdo, $me, $emp);
    json_out(["success" => true, "message" => "User deleted."]);
}

if ($method === 'POST' || $method === 'PUT') {
    if ($action === 'create' || $uid === '') {
        $u = create_person($pdo, $me, $input);
        json_out(["success" => true, "message" => "User {$u['display_name']} created.", "user" => $u], 201);
    }
    $emp = find_employee($pdo, $uid);
    if (!$emp) json_out(["success" => false, "error" => "User not found."], 404);
    $id = update_person($pdo, $me, $emp, $input);
    $new = (string)($input['password'] ?? '');
    if ($new !== '') {
        if ($p = password_problem($new)) json_out(["success" => false, "error" => $p], 400);
        $u = db_row($pdo, "SELECT id FROM users WHERE uid = ?", [$id]);
        db_run($pdo, "UPDATE users SET password_hash = ?, must_change_password = 1 WHERE id = ?", [password_hash($new, PASSWORD_DEFAULT), $u['id']]);
        db_run($pdo, "DELETE FROM auth_tokens WHERE user_id = ?", [$u['id']]);
    }
    json_out(["success" => true, "uid" => $id, "message" => "User updated."]);
}
json_out(["success" => false, "error" => "Method not supported."], 405);
