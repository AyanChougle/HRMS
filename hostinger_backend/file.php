<?php
// Sends an uploaded file, but only to people allowed to see it.
require_once 'db.php';
$me = require_authenticated_user($pdo);
$name = basename((string)($_GET['f'] ?? ''));
$d = preg_match('/^[A-Za-z0-9_-]+\.[a-z0-9]+$/', $name) ? db_row($pdo, "SELECT * FROM documents WHERE file_path = ? OR file_path LIKE ? LIMIT 1", [$name, '%/uploads/' . addcslashes($name, '%_\\')]) : null;
$path = __DIR__ . '/uploads/' . $name;
if (!$d || !is_file($path)) json_out(["success" => false, "error" => "File not found."], 404);
if (!in_array($d['category'], SHARED_CATEGORIES, true) && $d['uploaded_by'] !== $me['employee_id'] && !can_view($pdo, $me, $d['employee_id'])) deny();
$mime = ['pdf' => 'application/pdf', 'jpg' => 'image/jpeg', 'jpeg' => 'image/jpeg', 'png' => 'image/png', 'webp' => 'image/webp'][strtolower(pathinfo($name, PATHINFO_EXTENSION))] ?? 'application/octet-stream';
header("Content-Type: $mime");
header('Content-Length: ' . filesize($path));
header('Content-Disposition: ' . ($mime === 'application/octet-stream' ? 'attachment' : 'inline') . '; filename="' . preg_replace('/[^A-Za-z0-9._ -]/', '_', $d['file_name']) . '"');
readfile($path);
