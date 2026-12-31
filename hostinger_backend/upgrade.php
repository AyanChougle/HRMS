<?php
// One-time database upgrades. Each step runs once, then its number is saved in system_config.
const DB_VERSION = 2;

/** Every column that stores an employee ID. */
function employee_reference_columns() {
    return [
        ['employees', 'manager_id'], ['employees', 'team_lead_id'], ['attendance_records', 'employee_id'], ['attendance_records', 'manager_id'],
        ['attendance_regularizations', 'employee_id'], ['attendance_regularizations', 'reviewed_by_id'], ['punch_logs', 'employee_id'], ['breaks', 'employee_id'],
        ['leave_applications', 'employee_id'], ['leave_applications', 'approved_by_id'], ['documents', 'employee_id'], ['documents', 'uploaded_by'],
        ['teams', 'lead_employee_id'], ['departments', 'head_employee_id'], ['announcements', 'author_id'],
        ['app_documents', 'owner_id'], ['app_documents', 'created_by']
    ];
}

function run_upgrades($pdo) {
    try {
        $v = $pdo->query("SELECT config_value FROM system_config WHERE config_key = 'db_version'")->fetchColumn();
    } catch (\Throwable $e) { $v = false; }
    // An older backup may have been imported over an upgraded database: then the number is there but the columns are not
    try { $pdo->query("SELECT must_change_password FROM users LIMIT 1"); $old = false; } catch (\Throwable $e) { $old = true; }
    if ((int)$v >= DB_VERSION && !$old) return;

    if (!$pdo->query("SELECT GET_LOCK('hrms_upgrade', 60)")->fetchColumn()) {
        json_out(["success" => false, "error" => "The system is being upgraded. Please try again in a minute."], 503);
    }
    try {
        @set_time_limit(300);
        $pdo->exec("CREATE TABLE IF NOT EXISTS system_config (config_key VARCHAR(100) PRIMARY KEY, config_value LONGTEXT NOT NULL, updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci");
        $pdo->exec("CREATE TABLE IF NOT EXISTS settings (section VARCHAR(50) PRIMARY KEY, data LONGTEXT NOT NULL, updated_by VARCHAR(128) NULL, updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci");
        seed_settings($pdo);
        $v = (int)$pdo->query("SELECT config_value FROM system_config WHERE config_key = 'db_version'")->fetchColumn();
        $old = !isset(table_columns($pdo, 'users')['must_change_password']);
        if ($v < 1 || $old) { upgrade_tables($pdo); upgrade_data($pdo); $v = 1; }
        if ($v < 2) upgrade_settings($pdo);
        $pdo->query("SELECT RELEASE_LOCK('hrms_upgrade')");
    } catch (\Throwable $e) {
        if ($pdo->inTransaction()) $pdo->rollBack();
        $pdo->query("SELECT RELEASE_LOCK('hrms_upgrade')");
        error_log('[HRMS upgrade] ' . $e->getMessage() . ' line ' . $e->getLine());
        json_out(["success" => false, "error" => "The database upgrade did not finish. No records were changed. The reason is in the server error log."], 503);
    }
}

function table_columns($pdo, $t) {
    try { return array_flip($pdo->query("SHOW COLUMNS FROM `$t`")->fetchAll(PDO::FETCH_COLUMN)); } catch (\Throwable $e) { return []; }
}

function upgrade_tables($pdo) {
    $opt = " ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci";
    $times = "created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP, updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP";
    $create = [
        "auth_tokens (id INT AUTO_INCREMENT PRIMARY KEY, token VARCHAR(128) UNIQUE NOT NULL, user_id INT NOT NULL, user_uid VARCHAR(128), user_email VARCHAR(120) NOT NULL, role_id VARCHAR(50) NOT NULL, ip_address VARCHAR(45), user_agent TEXT, expires_at DATETIME NOT NULL, created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP, INDEX (user_id), INDEX (expires_at))",
        "password_resets (id INT AUTO_INCREMENT PRIMARY KEY, email VARCHAR(120) NOT NULL, token VARCHAR(128) UNIQUE NOT NULL, expires_at DATETIME NOT NULL, used TINYINT(1) NOT NULL DEFAULT 0, created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP, INDEX (email))",
        "employee_old_ids (old_id VARCHAR(128) NOT NULL PRIMARY KEY, employee_id VARCHAR(128) NOT NULL, INDEX (employee_id))",
        "login_attempts (id INT AUTO_INCREMENT PRIMARY KEY, login_key VARCHAR(190) NOT NULL, ip_address VARCHAR(45) NOT NULL, created_at DATETIME NOT NULL, INDEX (login_key, created_at), INDEX (ip_address, created_at))",
        "teams (id INT AUTO_INCREMENT PRIMARY KEY, department_id INT, department_name VARCHAR(100), name VARCHAR(120) NOT NULL, code VARCHAR(50) UNIQUE NOT NULL, lead_employee_id VARCHAR(128), lead_name VARCHAR(150), description TEXT, status VARCHAR(20) NOT NULL DEFAULT 'ACTIVE', $times)",
        "breaks (id INT AUTO_INCREMENT PRIMARY KEY, attendance_record_id INT, employee_id VARCHAR(128) NOT NULL, date DATE NOT NULL, start_time_iso DATETIME, end_time_iso DATETIME, duration_seconds INT DEFAULT 0, created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP, INDEX (employee_id, date))",
        "announcements (id INT AUTO_INCREMENT PRIMARY KEY, company_id VARCHAR(100) NULL, title VARCHAR(255) NOT NULL, content TEXT NOT NULL, type VARCHAR(50) DEFAULT 'GENERAL', priority VARCHAR(50) DEFAULT 'NORMAL', target_audience VARCHAR(100) DEFAULT 'ALL', target_department VARCHAR(100), author_name VARCHAR(150), author_id VARCHAR(100), expires_at DATE, $times)",
        "attendance_regularizations (id INT AUTO_INCREMENT PRIMARY KEY, company_id VARCHAR(100) NULL, employee_id VARCHAR(100) NOT NULL, employee_code VARCHAR(50), employee_name VARCHAR(150), date DATE NOT NULL, check_in VARCHAR(20), check_out VARCHAR(20), reason TEXT, type VARCHAR(50) DEFAULT 'MISSED_PUNCH', status VARCHAR(20) DEFAULT 'PENDING', reviewed_by VARCHAR(150), reviewed_by_id VARCHAR(100), reviewed_at DATETIME, rejection_reason TEXT, $times, INDEX (employee_id), INDEX (date))",
        "holidays (id INT AUTO_INCREMENT PRIMARY KEY, company_id VARCHAR(100) NULL, branch_id VARCHAR(100) DEFAULT 'All', name VARCHAR(255) NOT NULL, date DATE NOT NULL, type VARCHAR(50) DEFAULT 'NATIONAL', status VARCHAR(50) DEFAULT 'ACTIVE', $times, UNIQUE KEY uq_holiday (date, name(150)))",
        "shifts (id INT AUTO_INCREMENT PRIMARY KEY, company_id VARCHAR(100) NULL, name VARCHAR(255) NOT NULL, start_time VARCHAR(20) DEFAULT '10:00', end_time VARCHAR(20) DEFAULT '19:00', break_minutes INT DEFAULT 60, grace_minutes INT DEFAULT 15, status VARCHAR(50) DEFAULT 'ACTIVE', $times)",
        "leave_balances (id INT AUTO_INCREMENT PRIMARY KEY, employee_id VARCHAR(128) NOT NULL, leave_type VARCHAR(50) NOT NULL, year INT NOT NULL, total_credited DECIMAL(5,1) NOT NULL DEFAULT 0, used DECIMAL(5,1) NOT NULL DEFAULT 0, available DECIMAL(5,1) NOT NULL DEFAULT 0, $times, UNIQUE KEY uk_emp_leave_year (employee_id, leave_type, year))",
        "branches (id INT AUTO_INCREMENT PRIMARY KEY, name VARCHAR(150) NOT NULL, code VARCHAR(50) UNIQUE, address TEXT NOT NULL, city VARCHAR(80), state VARCHAR(80), is_hq TINYINT(1) DEFAULT 0, latitude DECIMAL(10,8), longitude DECIMAL(11,8), status VARCHAR(20) DEFAULT 'ACTIVE', created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP)",
        "documents (id INT AUTO_INCREMENT PRIMARY KEY, company_id VARCHAR(100) NOT NULL DEFAULT '', employee_id VARCHAR(128) NOT NULL, employee_code VARCHAR(50), title VARCHAR(200) NOT NULL, category VARCHAR(80) NOT NULL DEFAULT 'GENERAL', file_name VARCHAR(255) NOT NULL, file_path TEXT NOT NULL, file_url TEXT, file_size INT DEFAULT 0, file_type VARCHAR(100), uploaded_by VARCHAR(128), status VARCHAR(30) NOT NULL DEFAULT 'ACTIVE', $times, INDEX (employee_id))",
        "app_documents (collection VARCHAR(64) NOT NULL, doc_id VARCHAR(190) NOT NULL, owner_id VARCHAR(128) DEFAULT NULL, data LONGTEXT NOT NULL, created_by VARCHAR(128), created_at DATETIME NOT NULL, updated_at DATETIME NOT NULL, PRIMARY KEY (collection, doc_id), INDEX (collection, owner_id))"
    ];
    foreach ($create as $sql) $pdo->exec("CREATE TABLE IF NOT EXISTS $sql$opt");

    $add = [
        'users' => ['initial_password' => 'VARCHAR(255) NULL', 'company_id' => "VARCHAR(100) NULL", 'company_name' => "VARCHAR(150) NULL", 'branch_name' => 'VARCHAR(150) NULL', 'last_login_at' => 'DATETIME NULL', 'must_change_password' => 'TINYINT(1) NOT NULL DEFAULT 0'],
        'employees' => ['team_id' => 'INT NULL', 'team_name' => 'VARCHAR(120) NULL', 'team_lead_id' => 'VARCHAR(128) NULL', 'team_lead' => 'VARCHAR(150) NULL', 'mentor' => 'VARCHAR(150) NULL', 'initial_password' => 'VARCHAR(255) NULL', 'company_id' => "VARCHAR(100) NULL", 'branch_id' => 'VARCHAR(80) NULL', 'branch_name' => 'VARCHAR(150) NULL', 'location' => 'VARCHAR(150) NULL', 'personal_email' => 'VARCHAR(120) NULL', 'emergency_contact_name' => 'VARCHAR(120) NULL', 'emergency_contact_phone' => 'VARCHAR(30) NULL', 'current_address' => 'TEXT NULL', 'employment_status' => "VARCHAR(30) NOT NULL DEFAULT 'ACTIVE'", 'extra_json' => 'LONGTEXT NULL'],
        'attendance_records' => ['work_mode' => "VARCHAR(30) DEFAULT 'OFFICE'"],
        'leave_balances' => ['source' => "VARCHAR(10) NOT NULL DEFAULT 'MANUAL'", 'updated_at' => 'TIMESTAMP DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP'],
        'leave_applications' => ['company_id' => "VARCHAR(100) NULL", 'half_day_type' => 'VARCHAR(20) NULL', 'approved_by_id' => 'VARCHAR(128) NULL', 'approved_by_name' => 'VARCHAR(150) NULL', 'rejection_reason' => 'TEXT NULL', 'reviewed_at' => 'DATETIME NULL', 'balance_id' => 'INT NULL'],
        'teams' => ['branch_id' => 'INT NULL']
    ];
    foreach ($add as $t => $cols) {
        $have = table_columns($pdo, $t);
        if (!$have) throw new Exception("Table $t is missing");
        foreach ($cols as $c => $def) if (!isset($have[$c])) $pdo->exec("ALTER TABLE `$t` ADD COLUMN `$c` $def");
    }
    foreach ([
        "users MODIFY role_id VARCHAR(50) NOT NULL DEFAULT 'EMPLOYEE'", "users MODIFY status VARCHAR(20) NOT NULL DEFAULT 'ACTIVE'",
        "employees MODIFY role_id VARCHAR(50) DEFAULT 'EMPLOYEE'", "employees MODIFY employment_status VARCHAR(30) NOT NULL DEFAULT 'ACTIVE'",
        "attendance_records MODIFY status VARCHAR(30) NOT NULL DEFAULT 'PRESENT'", "attendance_records MODIFY device VARCHAR(255) NULL",
        "attendance_regularizations MODIFY status VARCHAR(20) DEFAULT 'PENDING'", "documents MODIFY status VARCHAR(30) NOT NULL DEFAULT 'ACTIVE'"
    ] as $sql) $pdo->exec("ALTER TABLE $sql");
}

/** Version 2: company, shift, leave and policy values move out of the code and the column defaults into the settings table. */
function upgrade_settings($pdo) {
    $id = $pdo->quote((string)setting($pdo, 'company', 'id'));
    foreach ($pdo->query("SELECT TABLE_NAME t, COLUMN_NAME c, IS_NULLABLE n FROM information_schema.COLUMNS WHERE TABLE_SCHEMA = DATABASE() AND COLUMN_NAME IN ('company_id', 'company_name', 'branch_id', 'branch_name', 'location', 'department', 'designation') AND COLUMN_DEFAULT IS NOT NULL AND COLUMN_DEFAULT NOT IN ('NULL', '', '''''', 'All', '''All''')")->fetchAll() as $x) {
        $pdo->exec("ALTER TABLE `{$x['t']}` ALTER COLUMN `{$x['c']}` SET DEFAULT " . ($x['n'] === 'YES' ? 'NULL' : ($x['c'] === 'company_id' ? $id : "''")));
    }
    $pdo->exec("INSERT INTO system_config (config_key, config_value) VALUES ('db_version', '2') ON DUPLICATE KEY UPDATE config_value = VALUES(config_value)");
}

function upgrade_data($pdo) {
    $pdo->beginTransaction();

    // 1. Give everyone a clean, unique employee code
    $rows = $pdo->query("SELECT id, user_id, employee_code, LOWER(TRIM(COALESCE(NULLIF(work_email,''), email))) AS mail, initial_password FROM employees ORDER BY created_at, id")->fetchAll();
    $seen = [];
    foreach ($rows as &$r) {
        $code = clean_code($r['employee_code']);
        if ($code === '' || isset($seen[$code])) $code = null;
        else $seen[$code] = true;
        $r['new'] = $code;
    }
    unset($r);
    foreach ($rows as &$r) {
        if ($r['new'] === null) {
            $n = 0;
            foreach (array_keys($seen) as $c) if (preg_match('/^D-?(\d+)$/', (string)$c, $m)) $n = max($n, (int)$m[1]);
            $r['new'] = 'D' . str_pad($n + 1, 5, '0', STR_PAD_LEFT);
            $seen[$r['new']] = true;
        }
    }
    unset($r);

    // 2. Work out which old IDs belong to which code (record ID, login ID, code, old Firebase IDs)
    $users = $pdo->query("SELECT id, uid, employee_code, LOWER(TRIM(email)) AS mail, password_hash, initial_password FROM users ORDER BY id")->fetchAll();
    $map = [];
    $userCode = [];
    foreach ($rows as $r) {
        foreach ([$r['id'], $r['user_id'], $r['employee_code'], $r['new']] as $k) if ((string)$k !== '' && !isset($map[(string)$k])) $map[(string)$k] = $r['new'];
    }
    $taken = [];
    foreach ($users as $u) {
        $hit = null;
        foreach ($rows as $r) {
            if (isset($taken[$r['new']])) continue;
            if (($r['mail'] && $r['mail'] === $u['mail'])
                || ((string)$r['user_id'] !== '' && $r['user_id'] === $u['uid'])
                || $r['id'] === $u['uid']
                || (clean_code($u['employee_code']) !== '' && clean_code($u['employee_code']) === $r['new'])) { $hit = $r['new']; break; }
        }
        if ($hit !== null) { $taken[$hit] = true; $userCode[$u['id']] = $hit; if (!isset($map[$u['uid']])) $map[$u['uid']] = $hit; }
    }

    // 3. Replace the old IDs everywhere
    foreach ($rows as $i => $r) $pdo->prepare("UPDATE employees SET id = ?, employee_code = ? WHERE id = ?")->execute(["tmp_$i", "tmp_$i", $r['id']]);
    foreach ($rows as $i => $r) {
        $pdo->prepare("UPDATE employees SET id = ?, employee_code = ?, user_id = ?, initial_password = NULL WHERE id = ?")->execute([$r['new'], $r['new'], $r['new'], "tmp_$i"]);
    }
    foreach (employee_reference_columns() as [$t, $c]) {
        if (!isset(table_columns($pdo, $t)[$c])) continue;
        remap_column($pdo, $t, $c, $map);
    }
    // Rows whose ID is unknown but whose code is known follow the code
    foreach (['attendance_records', 'leave_applications', 'attendance_regularizations', 'documents'] as $t) {
        $pdo->exec("UPDATE `$t` x JOIN employees e ON e.employee_code = x.employee_code COLLATE utf8mb4_unicode_ci SET x.employee_id = e.id WHERE x.employee_id <> e.id COLLATE utf8mb4_unicode_ci");
        $pdo->exec("UPDATE `$t` x JOIN employees e ON e.id = x.employee_id COLLATE utf8mb4_unicode_ci SET x.employee_code = e.employee_code");
    }
    // Text columns point to a person too: fill missing manager and lead IDs from an exact name
    foreach ([['manager_id', 'manager'], ['team_lead_id', 'team_lead']] as [$idc, $namec]) {
        $pdo->exec("UPDATE employees e JOIN (SELECT full_name, MIN(id) id FROM employees GROUP BY full_name HAVING COUNT(*) = 1) m ON m.full_name = TRIM(SUBSTRING_INDEX(e.$namec, '(', 1)) SET e.$idc = m.id WHERE (e.$idc IS NULL OR e.$idc = '') AND e.$namec <> '' AND m.id <> e.id");
    }
    rebuild_record_keys($pdo);
    merge_leave_balances($pdo, $map);

    // 4. Logins: ID = employee code, numbers run 1, 2, 3, and passwords are encrypted
    foreach ($users as $u) $pdo->prepare("UPDATE users SET uid = ?, id = ? WHERE id = ?")->execute(['tmp_' . $u['id'], $u['id'] + 10000000, $u['id']]);
    $n = 0;
    foreach ($users as $u) {
        $n++;
        $code = $userCode[$u['id']] ?? null;
        $pw = trim((string)$u['password_hash']);
        if (!preg_match('/^\$(2[aby]|argon2)/', $pw)) {
            if ($pw === '') $pw = trim((string)$u['initial_password']);
            $pw = $pw === '' ? null : password_hash($pw, PASSWORD_DEFAULT);
        }
        $pdo->prepare("UPDATE users SET id = ?, uid = ?, employee_code = ?, password_hash = ?, initial_password = NULL WHERE id = ?")
            ->execute([$n, $code ?? $u['uid'], $code ?? $u['employee_code'], $pw, $u['id'] + 10000000]);
    }
    foreach ($map as $old => $new) if ((string)$old !== (string)$new) $pdo->prepare("INSERT IGNORE INTO employee_old_ids (old_id, employee_id) VALUES (?, ?)")->execute([(string)$old, $new]);
    $pdo->exec("DELETE FROM auth_tokens");
    $pdo->exec("DELETE FROM password_resets");

    // 5. Corrections approved earlier are applied one last time, then never re-applied
    require_once __DIR__ . '/attendance_rules.php';
    foreach ($pdo->query("SELECT * FROM attendance_regularizations WHERE status = 'APPROVED' ORDER BY id")->fetchAll() as $reg) {
        $q = $pdo->prepare("SELECT 1 FROM attendance_records WHERE employee_id = ? AND date = ? AND status = 'REGULARIZED'");
        $q->execute([$reg['employee_id'], $reg['date']]);
        if (!$q->fetch()) apply_regularization($pdo, $reg, $reg['reviewed_by'] ?: 'HR');
    }
    $pdo->prepare("INSERT INTO system_config (config_key, config_value) VALUES ('db_version', ?) ON DUPLICATE KEY UPDATE config_value = VALUES(config_value)")->execute([1]);
    $pdo->commit();
    $pdo->exec("ALTER TABLE users AUTO_INCREMENT = " . ($n + 1));
}

function remap_column($pdo, $t, $c, $map) {
    $vals = $pdo->query("SELECT DISTINCT `$c` FROM `$t` WHERE `$c` IS NOT NULL AND `$c` <> ''")->fetchAll(PDO::FETCH_COLUMN);
    foreach ($vals as $v) {
        if (isset($map[$v]) && $map[$v] !== $v) $pdo->prepare("UPDATE `$t` SET `$c` = ? WHERE `$c` = ?")->execute([$map[$v], $v]);
    }
}

/** record_key = CODE_date. A second row for the same person and day keeps its own number at the end. */
function rebuild_record_keys($pdo) {
    $pdo->exec("UPDATE attendance_records SET record_key = CONCAT('tmp_', id)");
    $used = [];
    foreach ($pdo->query("SELECT id, employee_id, date FROM attendance_records ORDER BY id")->fetchAll() as $r) {
        $k = $r['employee_id'] . '_' . $r['date'];
        if (isset($used[$k])) $k .= '_' . $r['id'];
        $used[$k] = true;
        $pdo->prepare("UPDATE attendance_records SET record_key = ? WHERE id = ?")->execute([$k, $r['id']]);
    }
}

/** Some people had two balance rows (one per ID style). Keep the one with more leave used. */
function merge_leave_balances($pdo, $map) {
    $best = [];
    foreach ($pdo->query("SELECT * FROM leave_balances ORDER BY id")->fetchAll() as $b) {
        $new = $map[$b['employee_id']] ?? $b['employee_id'];
        $k = $new . '|' . strtolower($b['leave_type']) . '|' . $b['year'];
        if (isset($best[$k])) {
            [$keep, $drop] = (float)$b['used'] > (float)$best[$k]['used'] ? [$b, $best[$k]] : [$best[$k], $b];
            $pdo->prepare("DELETE FROM leave_balances WHERE id = ?")->execute([$drop['id']]);
        } else $keep = $b;
        $keep['new'] = $new;
        $best[$k] = $keep;
    }
    foreach ($best as $b) $pdo->prepare("UPDATE leave_balances SET employee_id = ? WHERE id = ?")->execute([$b['new'], $b['id']]);
}

/** Change one employee's code, and so their ID, everywhere. Call inside a transaction. */
function rename_employee($pdo, $old, $new) {
    if ($old === $new) return;
    $pdo->prepare("UPDATE employees SET id = ?, employee_code = ?, user_id = ? WHERE id = ?")->execute([$new, $new, $new, $old]);
    $pdo->prepare("UPDATE users SET uid = ?, employee_code = ? WHERE uid = ?")->execute([$new, $new, $old]);
    $pdo->prepare("UPDATE employee_old_ids SET employee_id = ? WHERE employee_id = ?")->execute([$new, $old]);
    $pdo->prepare("REPLACE INTO employee_old_ids (old_id, employee_id) VALUES (?, ?)")->execute([$old, $new]);
    foreach (employee_reference_columns() as [$t, $c]) $pdo->prepare("UPDATE `$t` SET `$c` = ? WHERE `$c` = ?")->execute([$new, $old]);
    foreach (['attendance_records', 'leave_applications', 'attendance_regularizations', 'documents'] as $t) {
        $pdo->prepare("UPDATE `$t` SET employee_code = ? WHERE employee_id = ?")->execute([$new, $new]);
    }
    $pdo->prepare("UPDATE leave_balances SET employee_id = ? WHERE employee_id = ?")->execute([$new, $old]);
    $pdo->prepare("UPDATE attendance_records SET record_key = CONCAT(?, SUBSTRING(record_key, CHAR_LENGTH(?) + 1)) WHERE employee_id = ?")->execute([$new, $old, $new]);
}
