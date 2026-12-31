<?php
require_once 'db.php';

$input = get_json_input();
$action = $_GET['action'] ?? $input['action'] ?? '';

const MAX_TRIES_ACCOUNT = 6;
const MAX_TRIES_IP = 60; // a whole office can share one address
const LOCK_MINUTES = 15;

function too_many_tries($pdo, $key, $ip) {
    $since = date('Y-m-d H:i:s', time() - LOCK_MINUTES * 60);
    $a = (int)db_run($pdo, "SELECT COUNT(*) FROM login_attempts WHERE login_key = ? AND ip_address = ? AND created_at > ?", [$key, $ip, $since])->fetchColumn();
    $b = (int)db_run($pdo, "SELECT COUNT(*) FROM login_attempts WHERE ip_address = ? AND created_at > ?", [$ip, $since])->fetchColumn();
    return $a >= MAX_TRIES_ACCOUNT || $b >= MAX_TRIES_IP;
}

/** Encrypted passwords only. A plain value typed in phpMyAdmin works once and is then encrypted. */
function check_password($pdo, $user, $password) {
    $stored = (string)$user['password_hash'];
    if ($stored === '') return false;
    if ($stored[0] === '$') return password_verify($password, $stored);
    if (preg_match('/^[a-f0-9]{32,128}$/i', $stored) || !hash_equals($stored, $password)) return false;
    db_run($pdo, "UPDATE users SET password_hash = ? WHERE id = ?", [password_hash($password, PASSWORD_DEFAULT), $user['id']]);
    return true;
}

if ($action === 'login') {
    $login = trim((string)($input['email'] ?? $input['username'] ?? $input['employee_code'] ?? ''));
    $password = (string)($input['password'] ?? '');
    if ($login === '' || $password === '') json_out(["success" => false, "error" => "Enter your email or employee code, and your password."], 400);

    $key = substr(strtolower($login), 0, 190);
    $ip = $_SERVER['REMOTE_ADDR'] ?? '';
    db_run($pdo, "DELETE FROM login_attempts WHERE created_at < ?", [date('Y-m-d H:i:s', time() - 86400)]);
    if (too_many_tries($pdo, $key, $ip)) json_out(["success" => false, "error" => "Too many failed attempts. Please wait " . LOCK_MINUTES . " minutes and try again."], 429);

    $user = db_row($pdo, "SELECT * FROM users WHERE LOWER(email) = ? OR employee_code = ? OR REPLACE(employee_code, '-', '') = ? ORDER BY (LOWER(email) = ?) DESC LIMIT 1",
        [strtolower($login), $login, str_replace([' ', '-'], '', $login), strtolower($login)]);
    if (!$user) password_verify($password, '$2y$10$usesomesillystringfore7hnbRJHxXVLeakoG8K30oukPsA.ztMG');
    if (!$user || !check_password($pdo, $user, $password)) {
        db_run($pdo, "INSERT INTO login_attempts (login_key, ip_address, created_at) VALUES (?,?,NOW())", [$key, $ip]);
        json_out(["success" => false, "error" => "Invalid email or password."], 401);
    }
    if (strtoupper($user['status']) !== 'ACTIVE') json_out(["success" => false, "error" => "This account is not active. Please contact HR."], 403);

    db_run($pdo, "DELETE FROM login_attempts WHERE login_key = ? AND ip_address = ?", [$key, $ip]);
    db_run($pdo, "UPDATE users SET last_login_at = NOW() WHERE id = ?", [$user['id']]);
    db_run($pdo, "DELETE FROM auth_tokens WHERE expires_at < NOW()");

    // Only a fingerprint of the token is stored, so a database copy cannot be used to sign in
    $token = bin2hex(random_bytes(32));
    $user = hydrate_user($pdo, $user);
    db_run($pdo, "INSERT INTO auth_tokens (token, user_id, user_uid, user_email, role_id, ip_address, user_agent, expires_at) VALUES (?,?,?,?,?,?,?,?)", [
        hash('sha256', $token), $user['id'], $user['uid'], $user['email'], $user['role_id'], $ip, substr($_SERVER['HTTP_USER_AGENT'] ?? 'Web', 0, 255), date('Y-m-d H:i:s', time() + 30 * 86400)
    ]);
    log_audit($pdo, $user['employee_id'], $user['email'], 'USER_LOGIN_SUCCESS', 'users', $user['id'], ['role' => $user['role_id']]);
    json_out(["success" => true, "message" => "Login successful", "user" => $user, "token" => $token]);
}

if ($action === 'check' || $action === 'me') {
    $u = get_current_user_or_null($pdo);
    json_out(["success" => true, "authenticated" => (bool)$u, "user" => $u]);
}

if ($action === 'logout') {
    if ($t = get_bearer_token()) db_run($pdo, "DELETE FROM auth_tokens WHERE token = ?", [hash('sha256', $t)]);
    json_out(["success" => true, "message" => "Signed out."]);
}

if ($action === 'forgot_password' || $action === 'send_reset_link') {
    $email = strtolower(trim((string)($input['email'] ?? '')));
    if (!filter_var($email, FILTER_VALIDATE_EMAIL)) json_out(["success" => false, "error" => "Enter a valid email address."], 400);
    $user = db_row($pdo, "SELECT id, display_name, email FROM users WHERE LOWER(email) = ?", [$email]);
    $recent = (int)db_run($pdo, "SELECT COUNT(*) FROM password_resets WHERE email = ? AND created_at > ?", [$email, date('Y-m-d H:i:s', time() - 900)])->fetchColumn();
    if ($user && $recent < 3) {
        $token = bin2hex(random_bytes(32));
        db_run($pdo, "INSERT INTO password_resets (email, token, expires_at) VALUES (?,?,?)", [$email, hash('sha256', $token), date('Y-m-d H:i:s', time() + 3600)]);
        $site = rtrim(getenv('APP_URL') ?: (string)setting($pdo, 'company', 'appUrl'), '/');
        $app = setting($pdo, 'company', 'shortName') . ' HRMS';
        $url = $site . '/reset-password.html?token=' . $token;
        $name = htmlspecialchars($user['display_name'] ?: 'there');
        $body = '<div style="font-family:Arial,sans-serif;max-width:520px;margin:0 auto;line-height:1.6"><h2>Reset your ' . htmlspecialchars($app) . ' password</h2><p>Hello ' . $name . ',</p><p>Use the button below to choose a new password. The link works for 60 minutes.</p><p><a href="' . $url . '" style="background:#2563eb;color:#fff;padding:12px 24px;border-radius:6px;text-decoration:none;font-weight:bold">Reset password</a></p><p style="color:#64748b;font-size:12px">If you did not ask for this, ignore this email.</p></div>';
        $from = getenv('NOTIFICATION_EMAIL_SENDER') ?: 'noreply@' . preg_replace('/^www\./', '', (string)parse_url($site, PHP_URL_HOST));
        if (!@mail($email, 'Reset your ' . $app . ' password', $body, "MIME-Version: 1.0\r\nContent-Type: text/html; charset=UTF-8\r\nFrom: " . preg_replace('/[^\w .-]/u', '', $app) . " <$from>\r\n")) error_log('[HRMS] Password reset email could not be sent');
        log_audit($pdo, $user['id'], $email, 'PASSWORD_RESET_REQUESTED', 'users', $user['id']);
    }
    json_out(["success" => true, "message" => "If this email has an account, a reset link is on its way. If nothing arrives, ask HR to reset your password."]);
}

if ($action === 'verify_reset_token') {
    $row = db_row($pdo, "SELECT email FROM password_resets WHERE token = ? AND used = 0 AND expires_at > NOW()", [hash('sha256', trim((string)($_GET['token'] ?? $input['token'] ?? '')))]);
    if (!$row) json_out(["success" => false, "error" => "This reset link has expired or was already used."], 400);
    json_out(["success" => true, "valid" => true, "email" => $row['email']]);
}

if ($action === 'reset_password') {
    $token = trim((string)($input['token'] ?? ''));
    $new = (string)($input['password'] ?? '');
    if ($token === '') json_out(["success" => false, "error" => "This reset link is not valid."], 400);
    if ($p = password_problem($new)) json_out(["success" => false, "error" => $p], 400);
    $row = db_row($pdo, "SELECT id, email FROM password_resets WHERE token = ? AND used = 0 AND expires_at > NOW()", [hash('sha256', $token)]);
    if (!$row) json_out(["success" => false, "error" => "This reset link has expired or was already used."], 400);
    $user = db_row($pdo, "SELECT id FROM users WHERE LOWER(email) = LOWER(?)", [$row['email']]);
    if (!$user) json_out(["success" => false, "error" => "This account no longer exists."], 400);
    db_run($pdo, "UPDATE users SET password_hash = ?, must_change_password = 0 WHERE id = ?", [password_hash($new, PASSWORD_DEFAULT), $user['id']]);
    db_run($pdo, "UPDATE password_resets SET used = 1 WHERE email = ?", [$row['email']]);
    db_run($pdo, "DELETE FROM auth_tokens WHERE user_id = ?", [$user['id']]);
    log_audit($pdo, $user['id'], $row['email'], 'PASSWORD_RESET_SUCCESSFUL', 'users', $user['id']);
    json_out(["success" => true, "message" => "Your password has been changed. Please sign in."]);
}

if ($action === 'change_password') {
    $me = require_authenticated_user($pdo);
    $new = (string)($input['new_password'] ?? '');
    $row = db_row($pdo, "SELECT * FROM users WHERE id = ?", [$me['id']]);
    if (!check_password($pdo, $row, (string)($input['current_password'] ?? ''))) json_out(["success" => false, "error" => "Current password is incorrect."], 400);
    if ($p = password_problem($new)) json_out(["success" => false, "error" => $p], 400);
    db_run($pdo, "UPDATE users SET password_hash = ?, must_change_password = 0 WHERE id = ?", [password_hash($new, PASSWORD_DEFAULT), $me['id']]);
    db_run($pdo, "DELETE FROM auth_tokens WHERE user_id = ? AND token <> ?", [$me['id'], hash('sha256', get_bearer_token())]);
    log_audit($pdo, $me['employee_id'], $me['email'], 'PASSWORD_CHANGED', 'users', $me['id']);
    json_out(["success" => true, "message" => "Password changed."]);
}

// HR or admin gives someone a new temporary password. It is shown once and never stored in readable form.
if ($action === 'admin_reset_password') {
    $me = require_role($pdo, ['HR']);
    $key = trim((string)($input['uid'] ?? $input['email'] ?? ''));
    $u = db_row($pdo, "SELECT * FROM users WHERE uid = ? OR LOWER(email) = LOWER(?) LIMIT 1", [$key, $key]);
    if (!$u) json_out(["success" => false, "error" => "User not found."], 404);
    if ($me['role_id'] !== 'ADMIN' && hydrate_user($pdo, $u)['role_id'] === 'ADMIN') deny("Only an admin can reset an admin password.");
    $temp = temp_password();
    db_run($pdo, "UPDATE users SET password_hash = ?, must_change_password = 1 WHERE id = ?", [password_hash($temp, PASSWORD_DEFAULT), $u['id']]);
    db_run($pdo, "DELETE FROM auth_tokens WHERE user_id = ?", [$u['id']]);
    log_audit($pdo, $me['employee_id'], $me['email'], 'PASSWORD_RESET_BY_ADMIN', 'users', $u['id']);
    json_out(["success" => true, "temporary_password" => $temp, "message" => "Temporary password created."]);
}

json_out(["success" => false, "error" => "Unknown action."], 400);
