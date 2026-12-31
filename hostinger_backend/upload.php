<?php
require_once 'db.php';
if ($_SERVER['REQUEST_METHOD'] !== 'POST') json_out(["success" => false, "error" => "Only uploads are accepted here."], 405);
$me = require_authenticated_user($pdo);

$key = trim((string)($_POST['employee_id'] ?? '')) ?: trim((string)($_POST['employeeId'] ?? '')) ?: trim((string)($_POST['employee_code'] ?? '')) ?: $me['employee_id'];
$emp = find_employee($pdo, $key);
if (!$emp) json_out(["success" => false, "error" => "Employee not found."], 404);
if (!is_self($me, $emp) && !is_hr($me)) deny("You can only upload documents for yourself.");

$f = $_FILES['file'] ?? null;
if (!$f || $f['error'] !== UPLOAD_ERR_OK) json_out(["success" => false, "error" => "The file did not upload. Please try again."], 400);
if ($f['size'] > 25 * 1024 * 1024) json_out(["success" => false, "error" => "The file is larger than 25 MB."], 400);
$types = ['pdf' => ['application/pdf'], 'jpg' => ['image/jpeg'], 'jpeg' => ['image/jpeg'], 'png' => ['image/png'], 'webp' => ['image/webp'], 'txt' => ['text/plain'], 'csv' => ['text/plain', 'text/csv', 'application/csv'],
    'doc' => ['application/msword', 'application/x-ole-storage', 'application/CDFV2'], 'xls' => ['application/vnd.ms-excel', 'application/x-ole-storage', 'application/CDFV2'],
    'docx' => ['application/vnd.openxmlformats-officedocument.wordprocessingml.document', 'application/zip', 'application/octet-stream'], 'xlsx' => ['application/vnd.openxmlformats-officedocument.spreadsheetml.sheet', 'application/zip', 'application/octet-stream']];
$ext = strtolower(pathinfo($f['name'], PATHINFO_EXTENSION));
if (!isset($types[$ext]) || !in_array((new finfo(FILEINFO_MIME_TYPE))->file($f['tmp_name']), $types[$ext], true)) json_out(["success" => false, "error" => "This file type is not allowed."], 400);

$dir = __DIR__ . '/uploads/';
if (!is_dir($dir)) @mkdir($dir, 0755, true);
if (!is_file($dir . '.htaccess')) @file_put_contents($dir . '.htaccess', "Require all denied\n");
$name = bin2hex(random_bytes(16)) . '.' . $ext;
if (!move_uploaded_file($f['tmp_name'], $dir . $name)) json_out(["success" => false, "error" => "The file could not be saved."], 500);

// Categories meant for everyone can only be used by HR
$cat = strtoupper(substr(trim((string)($_POST['category'] ?? 'GENERAL')), 0, 80));
if (in_array($cat, SHARED_CATEGORIES, true) && !in_array($me['role_id'], ['ADMIN', 'HR', 'OPS', 'COMPLIANCE'], true)) $cat = 'GENERAL';
$url = 'hostinger_backend/file.php?f=' . $name;
db_run($pdo, "INSERT INTO documents (company_id, employee_id, employee_code, category, title, file_name, file_path, file_url, file_type, file_size, uploaded_by) VALUES (?,?,?,?,?,?,?,?,?,?,?)",
    [setting($pdo, 'company', 'id'), $emp['id'], $emp['employee_code'], $cat, substr(trim((string)($_POST['title'] ?? '')) ?: pathinfo($f['name'], PATHINFO_FILENAME), 0, 200), substr($f['name'], 0, 255), $name, $url, $ext, (int)$f['size'], $me['employee_id']]);
json_out(["success" => true, "id" => $pdo->lastInsertId(), "url" => $url, "file_name" => $f['name'], "file_size" => $f['size'], "file_type" => $ext, "message" => "File uploaded."]);
