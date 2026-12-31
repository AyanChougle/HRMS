<?php
require_once 'db.php';
$method = $_SERVER['REQUEST_METHOD'];
$input = get_json_input();
$me = require_authenticated_user($pdo);
$id = (int)($_GET['id'] ?? $input['id'] ?? 0);

if ($method === 'GET') {
    json_out(["success" => true, "offices" => db_all($pdo, "SELECT b.*, (SELECT COUNT(*) FROM employees e WHERE e.branch_id = b.id) AS member_count FROM branches b WHERE b.status = 'ACTIVE' ORDER BY b.is_hq DESC, b.name")]);
}
if (!is_hr($me)) deny("Only HR or an admin can change offices.");

if ($method === 'DELETE' || ($_GET['action'] ?? '') === 'delete') {
    $pdo->beginTransaction();
    db_run($pdo, "UPDATE employees SET branch_id = NULL, branch_name = NULL, location = NULL WHERE branch_id = ?", [$id]);
    db_run($pdo, "UPDATE teams SET branch_id = NULL WHERE branch_id = ?", [$id]);
    db_run($pdo, "DELETE FROM branches WHERE id = ?", [$id]);
    $pdo->commit();
    log_audit($pdo, $me['employee_id'], $me['email'], 'OFFICE_DELETED', 'branches', $id);
    json_out(["success" => true, "message" => "Office deleted."]);
}

$name = trim((string)($input['name'] ?? ''));
if ($name === '') json_out(["success" => false, "error" => "Office name is required."], 400);
if (db_row($pdo, "SELECT 1 FROM branches WHERE name = ? AND id <> ?", [$name, $id])) json_out(["success" => false, "error" => "An office with this name already exists."], 409);
$num = fn($k) => isset($input[$k]) && is_numeric($input[$k]) ? (float)$input[$k] : null;
$row = ['name' => $name, 'address' => trim((string)($input['address'] ?? '')), 'city' => trim((string)($input['city'] ?? '')), 'state' => trim((string)($input['state'] ?? '')), 'is_hq' => empty($input['is_hq']) ? 0 : 1, 'latitude' => $num('latitude'), 'longitude' => $num('longitude')];
$pdo->beginTransaction();
if ($row['is_hq']) db_run($pdo, "UPDATE branches SET is_hq = 0");
if ($id) {
    db_run($pdo, "UPDATE branches SET " . implode(',', array_map(fn($c) => "$c = ?", array_keys($row))) . " WHERE id = ?", array_merge(array_values($row), [$id]));
    db_run($pdo, "UPDATE employees SET branch_name = ?, location = ? WHERE branch_id = ?", [$name, $name, $id]);
} else {
    db_run($pdo, "INSERT INTO branches (" . implode(',', array_keys($row)) . ", code) VALUES (?,?,?,?,?,?,?,?)", array_merge(array_values($row), ['OFF-' . strtoupper(bin2hex(random_bytes(3)))]));
    $id = (int)$pdo->lastInsertId();
}
$pdo->commit();
log_audit($pdo, $me['employee_id'], $me['email'], 'OFFICE_SAVED', 'branches', $id, ['name' => $name]);
json_out(["success" => true, "id" => $id, "message" => "Office saved."]);
