<?php
// Shared create and update rules for people. Used by users.php and employees.php.

const EMPLOYEE_STATUSES = ['ACTIVE', 'PROBATION', 'CONFIRMED', 'NOTICE_PERIOD', 'ON_NOTICE', 'ON_LEAVE', 'SUSPENDED', 'INACTIVE', 'RESIGNED', 'TERMINATED'];

/** People in these states can still sign in. */
function login_status($s) {
    if (in_array($s, ['SUSPENDED'], true)) return 'SUSPENDED';
    return in_array($s, ['INACTIVE', 'RESIGNED', 'TERMINATED'], true) ? 'INACTIVE' : 'ACTIVE';
}

function in_any($input, $keys, $default = null) {
    foreach ($keys as $k) if (array_key_exists($k, $input) && $input[$k] !== null) return is_string($input[$k]) ? trim($input[$k]) : $input[$k];
    return $default;
}

/** Field name => accepted input names. Only fields that were sent are changed. */
function person_fields() {
    return [
        'first_name' => ['first_name', 'firstName'], 'last_name' => ['last_name', 'lastName'],
        'full_name' => ['full_name', 'display_name', 'fullName', 'displayName', 'name'],
        'work_email' => ['work_email', 'workEmail', 'email'], 'personal_email' => ['personal_email', 'personalEmail'], 'phone' => ['phone'],
        'department' => ['department'], 'designation' => ['designation'], 'role_id' => ['role_id', 'roleId', 'role'],
        'branch_id' => ['branch_id', 'branchId'], 'branch_name' => ['branch_name', 'branchName', 'location'],
        'team_id' => ['team_id', 'teamId'], 'manager_id' => ['manager_id', 'managerId'], 'team_lead_id' => ['team_lead_id', 'teamLeadId'], 'mentor' => ['mentor', 'mentorName'],
        'date_of_joining' => ['date_of_joining', 'dateOfJoining', 'joiningDate', 'doj'], 'employment_status' => ['employment_status', 'employmentStatus', 'status'],
        'date_of_birth' => ['date_of_birth', 'dateOfBirth'], 'emergency_contact_name' => ['emergency_contact_name', 'emergencyContact'],
        'emergency_contact_phone' => ['emergency_contact_phone', 'emergencyContactPhone', 'alternatePhone'], 'current_address' => ['current_address', 'address'],
        'middle_name' => ['middle_name', 'middleName'], 'gender' => ['gender'], 'pan' => ['pan'], 'uan' => ['uan'], 'bank_name' => ['bank_name', 'bankName'], 'bank_account_number' => ['bank_account_number', 'bankAccountNumber'], 'bank_ifsc' => ['bank_ifsc', 'ifsc'],
        'profile_photo_url' => ['profile_photo_url', 'profilePhotoUrl']
    ];
}

const SELF_FIELDS = ['first_name', 'last_name', 'full_name', 'personal_email', 'phone', 'emergency_contact_name', 'emergency_contact_phone', 'current_address', 'profile_photo_url'];
const LEAD_FIELDS = ['phone', 'designation', 'team_id', 'manager_id', 'team_lead_id', 'mentor'];

/** Turn input into clean column values. $allowed limits which fields count. */
function read_person($pdo, $input, $allowed = null) {
    $cols = table_columns($pdo, 'employees');
    $d = [];
    foreach (person_fields() as $col => $names) {
        if (!isset($cols[$col]) || ($allowed && !in_array($col, $allowed, true))) continue;
        $v = in_any($input, $names);
        if ($v !== null) $d[$col] = is_scalar($v) ? trim((string)$v) : null;
    }
    if (isset($d['full_name']) && $d['full_name'] !== '') {
        $p = preg_split('/\s+/', $d['full_name']);
        if (($d['first_name'] ?? '') === '') $d['first_name'] = $p[0];
        if (($d['last_name'] ?? '') === '') $d['last_name'] = implode(' ', array_slice($p, 1));
    } elseif (!empty($d['first_name'])) $d['full_name'] = trim($d['first_name'] . ' ' . ($d['last_name'] ?? ''));
    foreach (['full_name', 'first_name', 'work_email', 'department', 'designation', 'role_id', 'employment_status', 'date_of_joining'] as $must) {
        if (array_key_exists($must, $d) && $d[$must] === '') unset($d[$must]);
    }
    if (isset($d['work_email'])) {
        $d['work_email'] = strtolower($d['work_email']);
        if (!filter_var($d['work_email'], FILTER_VALIDATE_EMAIL)) json_out(["success" => false, "error" => "Enter a valid work email."], 400);
        $d['email'] = $d['work_email'];
    }
    if (isset($d['role_id'])) $d['role_id'] = canonical_role($d['role_id']);
    if (isset($d['employment_status'])) {
        $d['employment_status'] = strtoupper($d['employment_status']);
        if ($d['employment_status'] === 'EXITED') $d['employment_status'] = 'RESIGNED';
        if (!in_array($d['employment_status'], EMPLOYEE_STATUSES, true)) json_out(["success" => false, "error" => "Unknown status: " . $d['employment_status']], 400);
        if (isset($cols['status'])) $d['status'] = $d['employment_status'];
    }
    foreach (['date_of_joining', 'date_of_birth'] as $f) if (isset($d[$f])) {
        $x = to_date($d[$f]);
        if ($x === null && $d[$f] !== '') json_out(["success" => false, "error" => "This date could not be read: " . $d[$f]], 400);
        $d[$f] = $x;
    }
    if (($d['gender'] ?? null) === '') $d['gender'] = null;
    // Names always follow the linked record
    foreach ([['manager_id', 'manager'], ['team_lead_id', 'team_lead']] as [$idc, $namec]) {
        if (!array_key_exists($idc, $d)) continue;
        if ($d[$idc] === '') { $d[$idc] = null; $d[$namec] = null; continue; }
        $p = find_employee($pdo, $d[$idc]);
        if (!$p) json_out(["success" => false, "error" => "The selected manager or team lead was not found."], 400);
        $d[$idc] = $p['id'];
        $d[$namec] = $p['full_name'];
    }
    if (array_key_exists('team_id', $d)) {
        $t = (int)$d['team_id'] ? db_row($pdo, "SELECT * FROM teams WHERE id = ?", [(int)$d['team_id']]) : null;
        $d['team_id'] = $t['id'] ?? null;
        $d['team_name'] = $t['name'] ?? null;
        if ($t && !array_key_exists('team_lead_id', $d)) { $d['team_lead_id'] = $t['lead_employee_id']; $d['team_lead'] = $t['lead_name']; }
    }
    if (array_key_exists('branch_id', $d)) {
        $b = db_row($pdo, "SELECT * FROM branches WHERE id = ?", [(int)$d['branch_id']]);
        $d['branch_id'] = $b['id'] ?? null;
        $d['branch_name'] = $b['name'] ?? null;
    }
    if (array_key_exists('branch_name', $d) && isset($cols['location'])) $d['location'] = $d['branch_name'];
    return $d;
}

function save_row($pdo, $table, $data, $id = null, $key = 'id') {
    if (!$data) return;
    $cols = array_keys($data);
    if ($id === null) {
        db_run($pdo, "INSERT INTO `$table` (`" . implode('`,`', $cols) . "`) VALUES (" . implode(',', array_fill(0, count($cols), '?')) . ")", array_values($data));
    } else {
        db_run($pdo, "UPDATE `$table` SET " . implode(', ', array_map(fn($c) => "`$c` = ?", $cols)) . " WHERE `$key` = ?", array_merge(array_values($data), [$id]));
    }
}

/** Copy the shared fields to the login account. */
function sync_login($pdo, $empId) {
    $e = db_row($pdo, "SELECT * FROM employees WHERE id = ?", [$empId]);
    $u = db_row($pdo, "SELECT id, status FROM users WHERE uid = ?", [$empId]);
    if (!$e || !$u) return;
    $st = login_status($e['employment_status']);
    save_row($pdo, 'users', ['employee_code' => $e['employee_code'], 'email' => $e['work_email'] ?: $e['email'], 'display_name' => $e['full_name'], 'first_name' => $e['first_name'], 'last_name' => $e['last_name'],
        'phone' => $e['phone'], 'role_id' => $e['role_id'], 'department' => $e['department'], 'designation' => $e['designation'], 'branch_name' => $e['branch_name'], 'status' => $st], $u['id']);
    if ($st !== 'ACTIVE') db_run($pdo, "DELETE FROM auth_tokens WHERE user_id = ?", [$u['id']]);
}

function email_owner($pdo, $email) {
    return db_run($pdo, "SELECT id FROM employees WHERE LOWER(work_email) = ? OR LOWER(email) = ? UNION SELECT uid FROM users WHERE LOWER(email) = ? LIMIT 1", [$email, $email, $email])->fetchColumn() ?: null;
}

function create_person($pdo, $me, $input) {
    $d = read_person($pdo, $input);
    if (empty($d['full_name']) || empty($d['work_email'])) json_out(["success" => false, "error" => "Full name and work email are required."], 400);
    if (($d['role_id'] ?? 'EMPLOYEE') === 'ADMIN' && $me['role_id'] !== 'ADMIN') deny("Only an admin can create another admin.");
    if (!is_hr($me)) $d['role_id'] = 'EMPLOYEE';
    if (email_owner($pdo, $d['work_email'])) json_out(["success" => false, "error" => "An account with this email already exists."], 409);
    $password = (string)in_any($input, ['password', 'initialPassword', 'initial_password'], '');
    $made = $password === '';
    if ($made) $password = temp_password();
    elseif ($p = password_problem($password)) json_out(["success" => false, "error" => $p], 400);

    $code = clean_code(in_any($input, ['employee_code', 'employeeCode', 'code'], ''));
    $pdo->query("SELECT GET_LOCK('hrms_new_employee', 10)");
    $pdo->beginTransaction();
    try {
        if ($code === '') $code = next_employee_code($pdo);
        elseif (db_row($pdo, "SELECT id FROM employees WHERE id = ? UNION SELECT uid FROM users WHERE uid = ?", [$code, $code])) {
            $pdo->rollBack();
            json_out(["success" => false, "error" => "Employee code $code is already in use."], 409);
        }
        $d += ['department' => '', 'designation' => '', 'role_id' => 'EMPLOYEE', 'employment_status' => 'ACTIVE', 'status' => 'ACTIVE', 'date_of_joining' => date('Y-m-d'), 'last_name' => '', 'branch_id' => null, 'branch_name' => null, 'location' => null];
        save_row($pdo, 'employees', array_intersect_key(['id' => $code, 'user_id' => $code, 'employee_code' => $code, 'company_id' => setting($pdo, 'company', 'id')] + $d, table_columns($pdo, 'employees')));
        save_row($pdo, 'users', ['uid' => $code, 'employee_code' => $code, 'email' => $d['work_email'], 'display_name' => $d['full_name'], 'role_id' => $d['role_id'], 'company_id' => setting($pdo, 'company', 'id'), 'password_hash' => password_hash($password, PASSWORD_DEFAULT), 'must_change_password' => 1]);
        sync_login($pdo, $code);
        $pdo->commit();
    } catch (\Throwable $e) {
        if ($pdo->inTransaction()) $pdo->rollBack();
        throw $e;
    }
    log_audit($pdo, $me['employee_id'], $me['email'], 'EMPLOYEE_CREATED', 'employees', $code, ['role' => $d['role_id']]);
    $u = db_row($pdo, "SELECT id FROM users WHERE uid = ?", [$code]);
    return ['id' => $code, 'number' => (int)$u['id'], 'uid' => $code, 'employee_code' => $code, 'email' => $d['work_email'], 'display_name' => $d['full_name'], 'full_name' => $d['full_name'],
        'role_id' => $d['role_id'], 'department' => $d['department'], 'designation' => $d['designation'], 'status' => 'ACTIVE'] + ($made ? ['temporary_password' => $password] : []);
}

function update_person($pdo, $me, $emp, $input) {
    $self = is_self($me, $emp);
    $targetRole = canonical_role($emp['role_id']);
    if (is_hr($me)) {
        if ($targetRole === 'ADMIN' && $me['role_id'] !== 'ADMIN') deny("Only an admin can change an admin account.");
        $allowed = null;
    } elseif ($self) $allowed = SELF_FIELDS;
    elseif (in_array($me['role_id'], ['OPS', 'MANAGER'], true) && !in_array($targetRole, ['ADMIN', 'HR'], true) && can_view($pdo, $me, $emp['id'])) $allowed = LEAD_FIELDS;
    else deny();

    $d = read_person($pdo, $input, $allowed);
    if ($self) unset($d['role_id'], $d['employment_status'], $d['status']); // nobody changes their own role or status
    if (($d['role_id'] ?? '') === 'ADMIN' && $me['role_id'] !== 'ADMIN') deny("Only an admin can make someone an admin.");
    foreach (['manager_id', 'team_lead_id'] as $f) if (($d[$f] ?? null) === $emp['id']) json_out(["success" => false, "error" => "A person cannot report to themselves."], 400);
    if (isset($d['work_email']) && ($o = email_owner($pdo, $d['work_email'])) && $o !== $emp['id']) json_out(["success" => false, "error" => "Another account already uses this email."], 409);

    $id = $emp['id'];
    $code = is_hr($me) ? clean_code(in_any($input, ['employee_code', 'employeeCode'], '')) : '';
    $pdo->beginTransaction();
    try {
        save_row($pdo, 'employees', $d, $id);
        if ($code !== '' && $code !== $id) {
            if (db_row($pdo, "SELECT id FROM employees WHERE id = ?", [$code])) { $pdo->rollBack(); json_out(["success" => false, "error" => "Employee code $code is already in use."], 409); }
            rename_employee($pdo, $id, $code);
            $id = $code;
        }
        if (isset($d['full_name'])) {
            db_run($pdo, "UPDATE employees SET manager = ? WHERE manager_id = ?", [$d['full_name'], $id]);
            db_run($pdo, "UPDATE employees SET team_lead = ? WHERE team_lead_id = ?", [$d['full_name'], $id]);
            db_run($pdo, "UPDATE teams SET lead_name = ? WHERE lead_employee_id = ?", [$d['full_name'], $id]);
        }
        sync_login($pdo, $id);
        $pdo->commit();
    } catch (\Throwable $e) {
        if ($pdo->inTransaction()) $pdo->rollBack();
        throw $e;
    }
    log_audit($pdo, $me['employee_id'], $me['email'], 'EMPLOYEE_UPDATED', 'employees', $id, ['fields' => array_keys($d)]);
    return $id;
}

function delete_person($pdo, $me, $emp) {
    if (is_self($me, $emp)) deny("You cannot delete your own account.");
    if (canonical_role($emp['role_id']) === 'ADMIN' && $me['role_id'] !== 'ADMIN') deny("Only an admin can delete an admin.");
    $id = $emp['id'];
    $pdo->beginTransaction();
    try {
        $u = db_row($pdo, "SELECT id FROM users WHERE uid = ?", [$id]);
        if ($u) db_run($pdo, "DELETE FROM auth_tokens WHERE user_id = ?", [$u['id']]);
        foreach (['attendance_records', 'attendance_regularizations', 'leave_applications', 'leave_balances', 'punch_logs', 'breaks'] as $t) db_run($pdo, "DELETE FROM `$t` WHERE employee_id = ?", [$id]);
        db_run($pdo, "UPDATE employees SET manager_id = NULL, manager = NULL WHERE manager_id = ?", [$id]);
        db_run($pdo, "UPDATE employees SET team_lead_id = NULL, team_lead = NULL WHERE team_lead_id = ?", [$id]);
        db_run($pdo, "UPDATE teams SET lead_employee_id = NULL, lead_name = NULL WHERE lead_employee_id = ?", [$id]);
        db_run($pdo, "DELETE FROM users WHERE uid = ?", [$id]);
        db_run($pdo, "DELETE FROM employees WHERE id = ?", [$id]);
        $pdo->commit();
    } catch (\Throwable $e) { if ($pdo->inTransaction()) $pdo->rollBack(); throw $e; }
    log_audit($pdo, $me['employee_id'], $me['email'], 'EMPLOYEE_DELETED', 'employees', $id, ['name' => $emp['full_name']]);
}
