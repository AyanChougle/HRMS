<?php
// Diallo HRMS: database connection, sign-in checks and shared helpers.
// Every API file includes this first. Credentials live only in the .env file.
date_default_timezone_set('Asia/Kolkata');

const PL_TYPE = 'Paid Leave (PL)';
const SHARED_CATEGORIES = ['COMPANY_POLICY', 'COMPANY', 'POLICIES', 'POLICY', 'ANNOUNCEMENT', 'ANNOUNCEMENTS', 'BRANDING'];

foreach ([__DIR__ . '/../.env', __DIR__ . '/.env'] as $envFile) {
    if (!is_readable($envFile)) continue;
    foreach (file($envFile, FILE_IGNORE_NEW_LINES | FILE_SKIP_EMPTY_LINES) as $line) {
        $line = trim($line);
        if ($line === '' || $line[0] === '#' || strpos($line, '=') === false) continue;
        [$k, $v] = array_map('trim', explode('=', $line, 2));
        if (getenv($k) === false) putenv($k . '=' . trim($v, "\"'"));
    }
    break;
}

function json_out($data, $code = 200) {
    http_response_code($code);
    echo json_encode(safe_text($data), JSON_UNESCAPED_UNICODE | JSON_UNESCAPED_SLASHES | JSON_INVALID_UTF8_SUBSTITUTE);
    exit();
}

/**
 * The screens build HTML from text, so characters that could turn text into
 * HTML or script are swapped for look-alikes before any value reaches a page.
 */
function safe_text($v) {
    if (is_array($v)) {
        $out = [];
        foreach ($v as $k => $x) $out[is_string($k) ? safe_text($k) : $k] = safe_text($x);
        return $out;
    }
    if (!is_string($v) || $v === '') return $v;
    if (preg_match('/^\s*(javascript|vbscript|data\s*:\s*text)\s*:?/i', $v)) return '';
    $v = strtr($v, ['<' => '‹', '>' => '›', '"' => '”', "'" => '’', '`' => '’', '\\' => '⧵']);
    return preg_replace('/&(?=#|\w+;)/', '＆', $v);
}

function get_json_input() {
    static $data = null;
    if ($data === null) {
        $data = json_decode(file_get_contents('php://input') ?: '', true);
        if (!is_array($data)) $data = [];
    }
    return $data;
}

function fail_server(\Throwable $e, $where) {
    error_log("[$where] " . $e->getMessage() . ' at ' . basename($e->getFile()) . ':' . $e->getLine());
    json_out(["success" => false, "error" => "Something went wrong on the server. Please try again."], 500);
}

$origin = $_SERVER['HTTP_ORIGIN'] ?? '';
$originHost = $origin ? parse_url($origin, PHP_URL_HOST) : '';
$devMode = getenv('APP_ENV') === 'development';
$appHost = preg_replace('/^www\./', '', (string)parse_url((string)getenv('APP_URL'), PHP_URL_HOST));
if (($appHost !== '' && in_array($origin, ["https://$appHost", "https://www.$appHost"], true))
    || ($devMode && in_array($originHost, ['localhost', '127.0.0.1'], true))) {
    header("Access-Control-Allow-Origin: $origin");
    header("Vary: Origin");
}
header("Access-Control-Allow-Methods: GET, POST, PUT, DELETE, OPTIONS");
header("Access-Control-Allow-Headers: Content-Type, Authorization, X-Auth-Token");
header("Content-Type: application/json; charset=UTF-8");
header("X-Content-Type-Options: nosniff");
header("Cache-Control: no-store");
if (($_SERVER['REQUEST_METHOD'] ?? '') === 'OPTIONS') { http_response_code(200); exit(); }

set_exception_handler(function ($e) { fail_server($e, 'HRMS'); });

$pdo = null;
if (getenv('DB_NAME') && getenv('DB_USER')) {
    foreach (array_unique([getenv('DB_HOST') ?: '127.0.0.1', '127.0.0.1', 'localhost']) as $host) {
        try {
            $pdo = new PDO("mysql:host=$host;port=3306;dbname=" . getenv('DB_NAME') . ";charset=utf8mb4", getenv('DB_USER'), getenv('DB_PASS') ?: '', [
                PDO::ATTR_ERRMODE => PDO::ERRMODE_EXCEPTION,
                PDO::ATTR_DEFAULT_FETCH_MODE => PDO::FETCH_ASSOC,
                PDO::ATTR_EMULATE_PREPARES => true,
                PDO::ATTR_TIMEOUT => 5
            ]);
            $pdo->exec("SET time_zone = '+05:30'");
            break;
        } catch (\PDOException $ex) {
            error_log('[HRMS DB] ' . $ex->getMessage());
        }
    }
} else {
    error_log('[HRMS DB] DB_NAME and DB_USER are missing. Check the .env file next to index.html.');
}
if (!$pdo) json_out(["success" => false, "error" => "The database is not reachable right now."], 500);

require_once __DIR__ . '/schema.php';
require_once __DIR__ . '/upgrade.php';
run_upgrades($pdo);

function db_run($pdo, $sql, $params = []) { $s = $pdo->prepare($sql); $s->execute($params); return $s; }
function db_row($pdo, $sql, $params = []) { return db_run($pdo, $sql, $params)->fetch() ?: null; }
function db_all($pdo, $sql, $params = []) { return db_run($pdo, $sql, $params)->fetchAll(); }

function log_audit($pdo, $actorId, $actorEmail, $action, $type, $id, $meta = []) {
    try {
        db_run($pdo, "INSERT INTO audit_logs (operation_id, actor_user_id, actor_email, action, resource_type, resource_id, metadata_json, user_agent, ip_address) VALUES (?,?,?,?,?,?,?,?,?)", [
            'OP_' . bin2hex(random_bytes(6)), $actorId ?: 'system', $actorEmail ?: 'system', $action, $type, (string)$id,
            json_encode($meta), substr($_SERVER['HTTP_USER_AGENT'] ?? 'Unknown', 0, 255), $_SERVER['REMOTE_ADDR'] ?? 'Unknown'
        ]);
    } catch (\Throwable $e) { error_log('[HRMS audit] ' . $e->getMessage()); }
}

function canonical_role($r) {
    static $map = [
        'SUPER_ADMIN' => 'ADMIN', 'COMPANY_ADMIN' => 'ADMIN', 'ADMIN' => 'ADMIN', 'HR_MANAGER' => 'HR', 'HR' => 'HR',
        'OPERATIONS_MANAGER' => 'OPS', 'PROCESS_OWNER' => 'OPS', 'OPS' => 'OPS', 'COMPLIANCE' => 'COMPLIANCE', 'COMPLIANCE_OFFICER' => 'COMPLIANCE',
        'MANAGER' => 'MANAGER', 'DEPARTMENT_MANAGER' => 'MANAGER', 'TEAM_LEAD' => 'TL', 'TL' => 'TL'
    ];
    return $map[strtoupper(trim((string)$r))] ?? 'EMPLOYEE';
}

function get_bearer_token() {
    if (!empty($_SERVER['HTTP_X_AUTH_TOKEN'])) return trim($_SERVER['HTTP_X_AUTH_TOKEN']);
    $h = $_SERVER['HTTP_AUTHORIZATION'] ?? $_SERVER['REDIRECT_HTTP_AUTHORIZATION'] ?? '';
    if (!$h && function_exists('apache_request_headers')) {
        foreach (apache_request_headers() as $k => $v) if (strcasecmp($k, 'Authorization') === 0) $h = $v;
    }
    return preg_match('/Bearer\s+(\S+)/i', $h, $m) ? $m[1] : null;
}

/** The signed-in person, or null. Identity comes only from the token. */
function get_current_user_or_null($pdo) {
    $token = get_bearer_token();
    if (!$token) return null;
    $user = db_row($pdo, "SELECT u.* FROM auth_tokens t JOIN users u ON u.id = t.user_id WHERE t.token = ? AND t.expires_at > NOW()", [hash('sha256', $token)]);
    if (!$user || strtoupper($user['status'] ?? '') !== 'ACTIVE') return null;
    return hydrate_user($pdo, $user);
}

function hydrate_user($pdo, $user) {
    unset($user['password_hash'], $user['initial_password']);
    $emp = db_row($pdo, "SELECT * FROM employees WHERE id = ? OR user_id = ? OR (employee_code <> '' AND employee_code = ?) ORDER BY (id = ?) DESC LIMIT 1",
        [$user['uid'], $user['uid'], (string)$user['employee_code'], $user['uid']]);
    $user['role_id'] = canonical_role($emp['role_id'] ?? $user['role_id']);
    $user['employee_id'] = $emp['id'] ?? $user['uid'];
    foreach (['employee_code', 'department', 'designation', 'team_id', 'team_name', 'team_lead_id', 'team_lead', 'manager_id', 'manager', 'branch_name', 'date_of_joining'] as $f) {
        $user[$f] = $emp[$f] ?? ($user[$f] ?? null);
    }
    $user['company_id'] = setting($pdo, 'company', 'id');
    $user['company_name'] = setting($pdo, 'company', 'name');
    if (!$user['branch_name']) $user['branch_name'] = setting($pdo, 'company', 'officeName');
    return $user;
}

function require_authenticated_user($pdo) {
    $u = get_current_user_or_null($pdo);
    if (!$u) json_out(["success" => false, "error" => "Please sign in again.", "code" => "UNAUTHENTICATED"], 401);
    return $u;
}

function deny($msg = "You do not have permission to do this.") { json_out(["success" => false, "error" => $msg, "code" => "FORBIDDEN"], 403); }

/** ADMIN always passes. */
function require_role($pdo, $roles = []) {
    $u = require_authenticated_user($pdo);
    if ($u['role_id'] !== 'ADMIN' && !in_array($u['role_id'], (array)$roles, true)) deny();
    return $u;
}

function is_hr($user) { return in_array($user['role_id'], ['ADMIN', 'HR'], true); }

function find_employee($pdo, $key) {
    $key = trim((string)$key);
    if ($key === '') return null;
    return db_row($pdo, "SELECT * FROM employees WHERE id = ? OR user_id = ? OR employee_code = ? OR email = ? OR work_email = ? ORDER BY (id = ?) DESC LIMIT 1", [$key, $key, $key, $key, $key, $key])
        ?: db_row($pdo, "SELECT e.* FROM employee_old_ids o JOIN employees e ON e.id = o.employee_id WHERE o.old_id = ?", [$key]);
}

function is_self($user, $emp) { return $emp && (string)$emp['id'] === (string)$user['employee_id']; }

/** SQL and params limiting `$alias` (employees) to the people this user may see. */
function scope_sql($user, $alias = 'e') {
    $me = $user['employee_id'];
    switch ($user['role_id']) {
        case 'ADMIN': case 'HR': case 'OPS': case 'COMPLIANCE':
            return ['1=1', []];
        case 'MANAGER':
            return ["($alias.id = ? OR $alias.manager_id = ? OR $alias.team_lead_id = ? OR $alias.team_lead_id IN (SELECT id FROM (SELECT id FROM employees WHERE manager_id = ?) tl) OR $alias.team_id IN (SELECT id FROM teams WHERE lead_employee_id = ?) OR ($alias.department <> '' AND $alias.department = ?))",
                [$me, $me, $me, $me, $me, (string)$user['department']]];
        case 'TL':
            return ["($alias.id = ? OR $alias.team_lead_id = ? OR $alias.manager_id = ? OR $alias.team_id IN (SELECT id FROM teams WHERE lead_employee_id = ?))", [$me, $me, $me, $me]];
    }
    return ["$alias.id = ?", [$me]];
}

/** May this user see this employee's records? */
function can_view($pdo, $user, $empId) {
    [$sql, $p] = scope_sql($user);
    return (bool)db_row($pdo, "SELECT 1 FROM employees e WHERE e.id = ? AND $sql", array_merge([$empId], $p));
}

/** May this user approve things for this employee? Nobody except ADMIN approves their own. */
function can_approve($pdo, $user, $empId) {
    if ((string)$empId === (string)$user['employee_id']) return $user['role_id'] === 'ADMIN';
    return in_array($user['role_id'], ['ADMIN', 'HR', 'OPS', 'MANAGER', 'TL'], true) && can_view($pdo, $user, $empId);
}

function reviewer_label($user) { return ($user['display_name'] ?: $user['email']) . ' (' . $user['role_id'] . ')'; }

function valid_date($d) {
    $t = DateTime::createFromFormat('!Y-m-d', (string)$d);
    return $t && $t->format('Y-m-d') === $d;
}

function to_date($d, $default = null) {
    $d = trim((string)$d);
    if ($d === '') return $default;
    if (valid_date(substr($d, 0, 10))) return substr($d, 0, 10);
    if (preg_match('/^(\d{1,2})[\/\-.](\d{1,2})[\/\-.](\d{4})$/', $d, $m) && checkdate((int)$m[2], (int)$m[1], (int)$m[3])) return sprintf('%04d-%02d-%02d', $m[3], $m[2], $m[1]);
    $ts = strtotime($d);
    return $ts ? date('Y-m-d', $ts) : $default;
}

/** Next free employee code, continuing the D00001 series. */
function next_employee_code($pdo) {
    $max = 0;
    foreach ($pdo->query("SELECT employee_code FROM employees UNION SELECT employee_code FROM users")->fetchAll(PDO::FETCH_COLUMN) as $c) {
        if (preg_match('/^D-?(\d+)$/i', trim((string)$c), $m)) $max = max($max, (int)$m[1]);
    }
    return 'D' . str_pad($max + 1, 5, '0', STR_PAD_LEFT);
}

function clean_code($c) { return strtoupper(preg_replace('/[^A-Za-z0-9_-]/', '', (string)$c)); }

function temp_password() {
    $a = 'ABCDEFGHJKMNPQRSTUVWXYZabcdefghjkmnpqrstuvwxyz23456789';
    $p = '';
    for ($i = 0; $i < 12; $i++) $p .= $a[random_int(0, strlen($a) - 1)];
    return $p;
}

function password_problem($p) { return strlen((string)$p) < 8 ? "Password must be at least 8 characters." : null; }

function is_weekly_off($pdo, $date) { return in_array(date('l', strtotime($date)), (array)setting($pdo, 'attendance', 'weeklyOffDays'), true); }

/** Working days in a range: weekly offs and holidays do not count. */
function working_days($pdo, $from, $to) {
    $hol = array_flip(db_run($pdo, "SELECT DISTINCT date FROM holidays WHERE date BETWEEN ? AND ? AND status = 'ACTIVE'", [$from, $to])->fetchAll(PDO::FETCH_COLUMN));
    $out = [];
    for ($t = strtotime($from); $t <= strtotime($to); $t = strtotime('+1 day', $t)) {
        $d = date('Y-m-d', $t);
        if (!is_weekly_off($pdo, $d) && !isset($hol[$d])) $out[] = $d;
    }
    return $out;
}

function is_unpaid_leave($type) { return (bool)preg_match('/LWP|UNPAID|WITHOUT|LOSS/i', (string)$type); }
