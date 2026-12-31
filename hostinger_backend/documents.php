<?php
require_once 'db.php';
$method = $_SERVER['REQUEST_METHOD'];
$input = get_json_input();
$me = require_authenticated_user($pdo);
$id = (int)($_GET['id'] ?? $input['id'] ?? 0);

if ($method === 'GET') {
    [$scope, $p] = scope_sql($me);
    $in = implode(',', array_fill(0, count(SHARED_CATEGORIES), '?'));
    $sql = "SELECT d.id, d.employee_id, d.employee_code, e.full_name AS employee_name, d.title, d.category, d.file_name, d.file_url, d.file_size, d.file_type, d.uploaded_by, d.status, d.created_at, d.updated_at FROM documents d LEFT JOIN employees e ON e.id = d.employee_id WHERE (d.category IN ($in) OR d.uploaded_by = ? OR $scope)";
    $p = array_merge(SHARED_CATEGORIES, [$me['employee_id']], $p);
    if ($w = trim($_GET['employee_id'] ?? '') ?: trim($_GET['employee_code'] ?? '')) { $e = find_employee($pdo, $w); $sql .= " AND d.employee_id = ?"; $p[] = $e['id'] ?? $w; }
    $c = trim($_GET['category'] ?? '');
    if ($c !== '' && $c !== 'All') { $sql .= " AND d.category = ?"; $p[] = $c; }
    $docs = db_all($pdo, "$sql ORDER BY d.created_at DESC", $p);
    json_out(["success" => true, "count" => count($docs), "documents" => $docs]);
}

if ($method === 'POST' && ($_GET['action'] ?? $input['action'] ?? '') === 'review') {
    if (!in_array($me['role_id'], ['ADMIN', 'HR', 'COMPLIANCE'], true)) deny();
    $st = strtoupper(trim((string)($input['status'] ?? 'APPROVED')));
    if (!in_array($st, ['ACTIVE', 'APPROVED', 'VERIFIED', 'REJECTED', 'ARCHIVED'], true)) json_out(["success" => false, "error" => "Unknown status."], 400);
    db_run($pdo, "UPDATE documents SET status = ? WHERE id = ?", [$st, $id]);
    json_out(["success" => true, "message" => "Document reviewed."]);
}

// Records are created only by a real upload (upload.php)
if ($method === 'POST') json_out(["success" => false, "error" => "Please upload the file itself."], 400);

if ($method === 'DELETE') {
    $d = db_row($pdo, "SELECT * FROM documents WHERE id = ?", [$id]);
    if (!$d) json_out(["success" => false, "error" => "Document not found."], 404);
    if (!is_hr($me) && $d['uploaded_by'] !== $me['employee_id']) deny();
    $f = __DIR__ . '/uploads/' . basename($d['file_path']); // never outside the uploads folder
    if (is_file($f) && basename($f)[0] !== '.') @unlink($f);
    db_run($pdo, "DELETE FROM documents WHERE id = ?", [$id]);
    log_audit($pdo, $me['employee_id'], $me['email'], 'DOCUMENT_DELETED', 'documents', $id);
    json_out(["success" => true, "message" => "Document deleted."]);
}
json_out(["success" => false, "error" => "Method not supported."], 405);
