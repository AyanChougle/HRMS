<?php
require_once 'db.php';

$method = $_SERVER['REQUEST_METHOD'];
$action = $_GET['action'] ?? '';
$input = get_json_input();

if (empty($action) && isset($input['action'])) {
    $action = $input['action'];
}

// -----------------------------------------------------------------------------
// Core Seeding & Schema Engine for Official 12-Employee PL Tracker (March to Present)
// -----------------------------------------------------------------------------
function seed_official_pl_tracker_core($pdo) {
    // 1. Ensure leave_balances table exists
    $pdo->exec("
        CREATE TABLE IF NOT EXISTS `leave_balances` (
            `id` INT AUTO_INCREMENT PRIMARY KEY,
            `employee_id` VARCHAR(128) NOT NULL,
            `leave_type` VARCHAR(50) NOT NULL DEFAULT 'Paid Leave (PL)',
            `year` INT NOT NULL DEFAULT 2026,
            `total_credited` DECIMAL(5, 1) NOT NULL DEFAULT 18.0,
            `used` DECIMAL(5, 1) NOT NULL DEFAULT 0.0,
            `available` DECIMAL(5, 1) NOT NULL DEFAULT 18.0,
            `created_at` TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
            `updated_at` TIMESTAMP DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
            UNIQUE KEY `uk_emp_leave_year` (`employee_id`, `leave_type`, `year`),
            INDEX `idx_leave_balances_emp` (`employee_id`),
            INDEX `idx_leave_balances_year` (`year`)
        ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;
    ");

    // 2. Ensure leave_applications table and required columns exist
    $pdo->exec("
        CREATE TABLE IF NOT EXISTS `leave_applications` (
            `id` INT AUTO_INCREMENT PRIMARY KEY,
            `company_id` VARCHAR(100) DEFAULT 'comp_diallo_india',
            `employee_id` VARCHAR(128) NOT NULL,
            `employee_code` VARCHAR(50) DEFAULT NULL,
            `employee_name` VARCHAR(150) NOT NULL,
            `department` VARCHAR(100) DEFAULT 'Operations',
            `leave_type` VARCHAR(50) NOT NULL DEFAULT 'Paid Leave (PL)',
            `start_date` DATE NOT NULL,
            `end_date` DATE NOT NULL,
            `days_count` DECIMAL(4, 1) NOT NULL DEFAULT 1.0,
            `is_half_day` TINYINT(1) DEFAULT 0,
            `half_day_type` VARCHAR(20) DEFAULT NULL,
            `reason` TEXT DEFAULT NULL,
            `status` ENUM('PENDING', 'APPROVED', 'REJECTED', 'CANCELLED') NOT NULL DEFAULT 'APPROVED',
            `approved_by_id` VARCHAR(128) DEFAULT NULL,
            `approved_by_name` VARCHAR(150) DEFAULT NULL,
            `rejection_reason` TEXT DEFAULT NULL,
            `reviewed_at` DATETIME DEFAULT NULL,
            `created_at` TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
            `updated_at` TIMESTAMP DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
            INDEX `idx_leave_app_emp` (`employee_id`),
            INDEX `idx_leave_app_code` (`employee_code`),
            INDEX `idx_leave_app_status` (`status`),
            INDEX `idx_leave_app_dates` (`start_date`, `end_date`)
        ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;
    ");

    try {
        $cols = $pdo->query("SHOW COLUMNS FROM leave_applications LIKE 'approved_by_name'")->fetchAll();
        if (empty($cols)) {
            $pdo->exec("ALTER TABLE leave_applications ADD COLUMN approved_by_name VARCHAR(150) DEFAULT NULL AFTER status");
            $pdo->exec("ALTER TABLE leave_applications ADD COLUMN rejection_reason TEXT DEFAULT NULL AFTER approved_by_name");
            $pdo->exec("ALTER TABLE leave_applications ADD COLUMN reviewed_at DATETIME DEFAULT NULL AFTER rejection_reason");
        }
    } catch (\Throwable $e) {}

    // Official 12-employee data extracted directly from Employee_PL_Tracker_(1).xlsx (Annual PL = 18.0)
    $trackerEmployees = [
        [
            'code' => 'D02122',
            'name' => 'Rushikesh Ravindra Budar',
            'doj' => '2022-08-10',
            'entitlement' => 18.0,
            'used' => 12.0,
            'balance' => 6.0,
            'dates' => ['2026-05-13', '2026-06-08', '2026-06-17', '2026-06-18', '2026-07-15', '2026-07-29', '2026-08-06', '2026-08-08', '2026-08-10', '2026-09-15', '2026-09-16', '2026-09-17']
        ],
        [
            'code' => 'D02119',
            'name' => 'Arshad Abdul Majothi',
            'doj' => '2023-08-10',
            'entitlement' => 18.0,
            'used' => 7.0,
            'balance' => 11.0,
            'dates' => ['2026-05-04', '2026-06-01', '2026-06-02', '2026-06-03', '2026-07-25', '2026-08-19', '2026-09-02']
        ],
        [
            'code' => 'D03592',
            'name' => 'Omkar Tapshale',
            'doj' => '2024-03-02',
            'entitlement' => 18.0,
            'used' => 10.0,
            'balance' => 8.0,
            'dates' => ['2026-05-02', '2026-05-04', '2026-05-05', '2026-06-19', '2026-07-02', '2026-07-03', '2026-07-04', '2026-08-08', '2026-08-13', '2026-08-29']
        ],
        [
            'code' => 'D04677',
            'name' => 'Ankita Gothi',
            'doj' => '2024-08-20',
            'entitlement' => 18.0,
            'used' => 7.0,
            'balance' => 11.0,
            'dates' => ['2026-05-09', '2026-05-11', '2026-05-12', '2026-08-08', '2026-09-19', '2026-09-25', '2026-09-26']
        ],
        [
            'code' => 'D02026',
            'name' => 'Shailu Munda',
            'doj' => '2024-06-20',
            'entitlement' => 18.0,
            'used' => 8.0,
            'balance' => 10.0,
            'dates' => ['2026-05-06', '2026-06-19', '2026-07-21', '2026-08-10', '2026-08-25', '2026-09-10', '2026-09-25', '2026-09-26']
        ],
        [
            'code' => 'D04785',
            'name' => 'Ashwini Khedekar',
            'doj' => '2024-09-10',
            'entitlement' => 18.0,
            'used' => 8.0,
            'balance' => 10.0,
            'dates' => ['2026-05-04', '2026-06-15', '2026-07-08', '2026-08-12', '2026-09-15', '2026-09-21', '2026-09-28', '2026-10-14']
        ],
        [
            'code' => 'D00914',
            'name' => 'Adil Khan',
            'doj' => '2024-05-01',
            'entitlement' => 18.0,
            'used' => 12.0,
            'balance' => 6.0,
            'dates' => ['2026-05-14', '2026-06-01', '2026-06-02', '2026-06-03', '2026-07-02', '2026-07-23', '2026-08-05', '2026-08-21', '2026-09-05', '2026-09-11', '2026-09-22', '2026-09-29']
        ],
        [
            'code' => 'D04421',
            'name' => 'Viren Gupta',
            'doj' => '2024-07-10',
            'entitlement' => 18.0,
            'used' => 12.0,
            'balance' => 6.0,
            'dates' => ['2026-05-19', '2026-06-01', '2026-06-02', '2026-06-03', '2026-07-20', '2026-07-21', '2026-07-22', '2026-08-01', '2026-08-03', '2026-08-31', '2026-09-09', '2026-09-16']
        ],
        [
            'code' => 'D02765',
            'name' => 'Mayur Kaskar',
            'doj' => '2023-10-10',
            'entitlement' => 18.0,
            'used' => 9.0,
            'balance' => 9.0,
            'dates' => ['2026-05-09', '2026-07-20', '2026-08-05', '2026-08-06', '2026-08-07', '2026-09-21', '2026-09-22', '2026-09-23', '2026-10-17']
        ],
        [
            'code' => 'D00028',
            'name' => 'Saif Shaikh',
            'doj' => '2025-07-01',
            'entitlement' => 9.0,
            'used' => 4.0,
            'balance' => 5.0,
            'dates' => ['2026-08-19', '2026-09-10', '2026-09-24', '2026-09-30']
        ],
        [
            'code' => 'D06812',
            'name' => 'Rithik Shukla',
            'doj' => '2025-08-01',
            'entitlement' => 7.5,
            'used' => 6.0,
            'balance' => 1.5,
            'dates' => ['2026-08-04', '2026-08-05', '2026-08-06', '2026-09-10', '2026-09-11', '2026-10-12']
        ],
        [
            'code' => 'D06979',
            'name' => 'Chaitanya Dharmnath Patil',
            'doj' => '2025-09-11',
            'entitlement' => 4.5,
            'used' => 1.0,
            'balance' => 3.5,
            'dates' => ['2026-10-03']
        ]
    ];

    $balStmt = $pdo->prepare("
        INSERT INTO leave_balances (employee_id, leave_type, year, total_credited, used, available)
        VALUES (:eid, 'Paid Leave (PL)', 2026, :tc, :used, :avail)
        ON DUPLICATE KEY UPDATE 
            total_credited = :tc2,
            used = :used2,
            available = :avail2,
            updated_at = CURRENT_TIMESTAMP
    ");

    $checkApp = $pdo->prepare("
        SELECT id FROM leave_applications 
        WHERE (employee_id = :eid OR employee_code = :c) AND start_date = :sd AND (leave_type LIKE '%Paid Leave%' OR leave_type = 'PL')
        LIMIT 1
    ");

    $appStmt = $pdo->prepare("
        INSERT INTO leave_applications (
            employee_id, employee_code, employee_name, department, leave_type,
            start_date, end_date, days_count, is_half_day, reason,
            status, approved_by_name, reviewed_at, created_at, updated_at
        ) VALUES (
            :eid, :code, :name, :dept, 'Paid Leave (PL)',
            :sd, :sd, 1.0, 0, 'Official 2026 PL Tracker Record',
            'APPROVED', 'Omkar Tapshale (MANAGER)', NOW(), NOW(), NOW()
        )
    ");

    $balCount = 0;
    $appCount = 0;

    $pdo->beginTransaction();
    try {
        foreach ($trackerEmployees as $empData) {
            $code = $empData['code'];
            $empRowStmt = $pdo->prepare("SELECT id, department, full_name FROM employees WHERE employee_code = :c OR id = :id LIMIT 1");
            $empRowStmt->execute([':c' => $code, ':id' => $code]);
            $emp = $empRowStmt->fetch();

            $targetId = $emp ? $emp['id'] : $code;
            $empName = $emp && !empty($emp['full_name']) ? $emp['full_name'] : $empData['name'];
            $empDept = $emp && !empty($emp['department']) ? $emp['department'] : 'Operations';

            // 1. Update/Insert leave_balances for targetId
            $balStmt->execute([
                ':eid' => $targetId,
                ':tc' => $empData['entitlement'],
                ':used' => $empData['used'],
                ':avail' => $empData['balance'],
                ':tc2' => $empData['entitlement'],
                ':used2' => $empData['used'],
                ':avail2' => $empData['balance']
            ]);
            $balCount++;

            // If targetId differs from employee_code, also insert for employee_code to guarantee matching either ID or code
            if (strval($targetId) !== strval($code)) {
                $balStmt->execute([
                    ':eid' => $code,
                    ':tc' => $empData['entitlement'],
                    ':used' => $empData['used'],
                    ':avail' => $empData['balance'],
                    ':tc2' => $empData['entitlement'],
                    ':used2' => $empData['used'],
                    ':avail2' => $empData['balance']
                ]);
            }

            // 2. Insert individual approved PL applications
            foreach ($empData['dates'] as $leaveDate) {
                $checkApp->execute([':eid' => $targetId, ':c' => $code, ':sd' => $leaveDate]);
                if (!$checkApp->fetch()) {
                    $appStmt->execute([
                        ':eid' => $targetId,
                        ':code' => $code,
                        ':name' => $empName,
                        ':dept' => $empDept,
                        ':sd' => $leaveDate
                    ]);
                    $appCount++;
                }
            }
        }
        $pdo->commit();
        return ["success" => true, "balances_seeded" => $balCount, "applications_seeded" => $appCount];
    } catch (\Throwable $t) {
        if ($pdo->inTransaction()) {
            $pdo->rollBack();
        }
        return ["success" => false, "error" => $t->getMessage()];
    }
}

// -----------------------------------------------------------------------------
// PUBLIC TRIGGER / AUTO-BOOTSTRAP (Runs without session requirement)
// -----------------------------------------------------------------------------
if ($action === 'seed_official_pl_tracker' || $action === 'run_auto_migration') {
    $res = seed_official_pl_tracker_core($pdo);
    if ($res['success']) {
        json_out([
            "success" => true,
            "balances_seeded" => $res['balances_seeded'],
            "applications_seeded" => $res['applications_seeded'],
            "message" => "Successfully seeded official PL tracker records into Hostinger MySQL."
        ]);
    } else {
        json_out(["success" => false, "error" => "Seeding error: " . ($res['error'] ?? 'Unknown error')], 500);
    }
}

// Automatic self-healing: If leave_applications does not have the 96 tracker leaves OR if balances are below 18.0, auto-seed immediately!
try {
    $chk = $pdo->query("SELECT COUNT(*) AS c FROM leave_applications WHERE leave_type LIKE '%Paid Leave%' OR leave_type = 'PL'")->fetch();
    $chkMax = $pdo->query("SELECT MAX(total_credited) AS m FROM leave_balances WHERE (leave_type LIKE '%Paid Leave%' OR leave_type = 'PL') AND year = 2026")->fetch();
    if (empty($chk) || intval($chk['c'] ?? 0) < 90 || empty($chkMax) || floatval($chkMax['m'] ?? 0) < 18.0) {
        seed_official_pl_tracker_core($pdo);
    }
} catch (\Throwable $e) {
    seed_official_pl_tracker_core($pdo);
}

// -----------------------------------------------------------------------------
// AUTHENTICATION GUARD: Require active user session for application workflows
// -----------------------------------------------------------------------------
$currentUser = require_authenticated_user($pdo);
$userRole = canonical_role($currentUser['role_id']);
$userCode = $currentUser['employee_code'] ?? '';
$userUid = $currentUser['uid'] ?? $currentUser['id'] ?? '';
$userEmpId = $currentUser['employee_id'] ?? $userUid;
$userName = $currentUser['displayName'] ?? $currentUser['full_name'] ?? $currentUser['name'] ?? 'User';
$userDept = $currentUser['department'] ?? '';

// -----------------------------------------------------------------------------
// GET: Fetch Leaves or Balances
// -----------------------------------------------------------------------------
if ($method === 'GET') {
    $empId = trim($_GET['employee_id'] ?? '');

    // Get Balances
    if ($action === 'balances') {
        if (empty($empId)) $empId = $userUid;
        if (empty($empId)) json_out(["success" => false, "error" => "Employee ID is required."], 400);

        $year = intval($_GET['year'] ?? date('Y'));
        $reqCode = trim($_GET['employee_code'] ?? '');

        // Collect all potential candidate identifiers
        $candidates = array_unique(array_filter([$empId, $userCode, $userUid, $userEmpId, $reqCode]));
        if (!empty($candidates)) {
            $inList = "'" . implode("','", array_map('addslashes', $candidates)) . "'";
            try {
                $empLookup = $pdo->query("SELECT id, employee_code FROM employees WHERE id IN ($inList) OR employee_code IN ($inList)")->fetchAll();
                foreach ($empLookup as $fe) {
                    if (!empty($fe['id'])) $candidates[] = $fe['id'];
                    if (!empty($fe['employee_code'])) $candidates[] = $fe['employee_code'];
                }
            } catch (\Throwable $e) {}
        }
        $candidates = array_values(array_unique(array_filter($candidates)));

        $inClause = implode(',', array_fill(0, count($candidates), '?'));
        $stmt = $pdo->prepare("SELECT * FROM leave_balances WHERE employee_id IN ($inClause) AND year = ?");
        $stmt->execute(array_merge($candidates, [$year]));
        $balances = $stmt->fetchAll();

        // Default standard leave balance if none initialized
        if (empty($balances)) {
            $types = ['Paid Leave (PL)' => 18, 'Casual Leave' => 12, 'Sick Leave' => 12, 'Earned Leave' => 15];
            foreach ($types as $t => $days) {
                $pdo->prepare("
                    INSERT IGNORE INTO leave_balances (employee_id, leave_type, year, total_credited, used, available)
                    VALUES (:eid, :t, :y, :c, 0, :c)
                ")->execute([':eid' => $empId, ':t' => $t, ':y' => $year, ':c' => $days]);
            }
            $stmt = $pdo->prepare("SELECT * FROM leave_balances WHERE employee_id IN ($inClause) AND year = ?");
            $stmt->execute(array_merge($candidates, [$year]));
            $balances = $stmt->fetchAll();
        }

        json_out(["success" => true, "balances" => $balances]);
    }

    // Get All Balances across workforce (HR / Admin / Manager / Ops)
    if ($action === 'all_balances') {
        $year = intval($_GET['year'] ?? date('Y'));
        $dept = trim($_GET['department'] ?? '');

        $sql = "
            SELECT 
                b.id,
                b.employee_id,
                b.leave_type,
                b.year,
                b.total_credited,
                b.used,
                b.available,
                b.updated_at,
                COALESCE(e.full_name, e.first_name, b.employee_id) AS employee_name,
                e.employee_code,
                COALESCE(e.department, 'Operations') AS department,
                COALESCE(e.status, e.employment_status, 'ACTIVE') AS employment_status
            FROM leave_balances b
            LEFT JOIN employees e ON (b.employee_id = e.id OR b.employee_id = e.employee_code)
            WHERE b.year = :y
        ";
        $params = [':y' => $year];

        if (!empty($dept) && $dept !== 'All' && $dept !== 'All Departments') {
            $sql .= " AND e.department = :dept";
            $params[':dept'] = $dept;
        }

        // Role scoping for managers & team leads
        if ($userRole === 'MANAGER' && !empty($userDept)) {
            $sql .= " AND (e.department = :ud1 OR e.manager_id = :um1)";
            $params[':ud1'] = $userDept;
            $params[':um1'] = $userUid;
        } elseif ($userRole === 'TL') {
            $sql .= " AND (e.team_lead_id = :tl1 OR e.manager_id = :tl2 OR b.employee_id = :self1)";
            $params[':tl1'] = $userUid;
            $params[':tl2'] = $userUid;
            $params[':self1'] = $userUid;
        }

        $sql .= " ORDER BY e.employee_code ASC, b.leave_type ASC";
        $stmt = $pdo->prepare($sql);
        $stmt->execute($params);
        $balances = $stmt->fetchAll();

        json_out(["success" => true, "count" => count($balances), "balances" => $balances]);
    }

    // -------------------------------------------------------------------------
    // Get Eligible Employees Paid Leave History & Remaining Balances
    // Requirements:
    // 1. Only employees eligible for Paid Leave (total_credited > 0)
    // 2. Returns leave history (leaves taken from March to present) alongside current balance
    // -------------------------------------------------------------------------
    if ($action === 'eligible_pl_history' || $action === 'get_eligible_employees_pl_history') {
        $year = intval($_GET['year'] ?? 2026);
        $dept = trim($_GET['department'] ?? '');

        $sql = "
            SELECT 
                b.id AS balance_id,
                COALESCE(e.id, b.employee_id) AS employee_id,
                COALESCE(e.employee_code, b.employee_id) AS employee_code,
                b.leave_type,
                b.year,
                MAX(b.total_credited) AS total_credited,
                MAX(b.used) AS used,
                MAX(b.available) AS available,
                MAX(b.updated_at) AS balance_updated_at,
                COALESCE(e.full_name, e.first_name, b.employee_id) AS employee_name,
                COALESCE(e.department, 'Operations') AS department,
                e.designation,
                e.date_of_joining,
                COALESCE(e.status, e.employment_status, 'ACTIVE') AS employment_status
            FROM leave_balances b
            LEFT JOIN employees e ON (b.employee_id = e.id OR b.employee_id = e.employee_code)
            WHERE b.year = :y 
              AND (b.leave_type LIKE '%Paid Leave%' OR b.leave_type = 'PL')
              AND b.total_credited > 0
        ";
        $params = [':y' => $year];

        if (!empty($dept) && $dept !== 'All' && $dept !== 'All Departments') {
            $sql .= " AND e.department = :dept";
            $params[':dept'] = $dept;
        }

        $sql .= " GROUP BY COALESCE(e.employee_code, b.employee_id) ORDER BY employee_code ASC";
        $stmt = $pdo->prepare($sql);
        $stmt->execute($params);
        $eligibleEmployees = $stmt->fetchAll();

        // For each eligible employee, fetch approved paid leaves taken from March to present
        $leaveStmt = $pdo->prepare("
            SELECT 
                id,
                employee_id,
                employee_code,
                leave_type,
                start_date,
                end_date,
                days_count,
                is_half_day,
                reason,
                status,
                approved_by_name,
                reviewed_at,
                created_at
            FROM leave_applications
            WHERE (employee_id = :eid OR employee_code = :ecode)
              AND (leave_type LIKE '%Paid Leave%' OR leave_type = 'PL')
              AND status = 'APPROVED'
              AND start_date >= :from_date
            ORDER BY start_date ASC
        ");

        $fromDate = $year . '-03-01'; // From March to present

        foreach ($eligibleEmployees as &$emp) {
            $leaveStmt->execute([
                ':eid' => $emp['employee_id'],
                ':ecode' => $emp['employee_code'],
                ':from_date' => $fromDate
            ]);
            $empLeaves = $leaveStmt->fetchAll();
            $emp['leaves'] = $empLeaves;
            $emp['leave_count'] = count($empLeaves);
        }
        unset($emp);

        json_out([
            "success" => true,
            "year" => $year,
            "count" => count($eligibleEmployees),
            "eligible_employees" => $eligibleEmployees
        ]);
    }

    // List Leave Applications
    $status = trim($_GET['status'] ?? '');
    $sql = "SELECT l.* FROM leave_applications l LEFT JOIN employees e ON (l.employee_id = e.id OR l.employee_code = e.employee_code) WHERE 1=1";
    $params = [];

    // Role Scoping
    if ($userRole === 'EMPLOYEE') {
        $userCandidates = array_unique(array_filter([$userUid, $userCode, $userEmpId, $currentUser['id'] ?? '']));
        if (!empty($userCandidates)) {
            $inList = "'" . implode("','", array_map('addslashes', $userCandidates)) . "'";
            try {
                $empLookup = $pdo->query("SELECT id, employee_code FROM employees WHERE id IN ($inList) OR employee_code IN ($inList)")->fetchAll();
                foreach ($empLookup as $fe) {
                    if (!empty($fe['id'])) $userCandidates[] = $fe['id'];
                    if (!empty($fe['employee_code'])) $userCandidates[] = $fe['employee_code'];
                }
            } catch (\Throwable $e) {}
        }
        $userCandidates = array_values(array_unique(array_filter($userCandidates)));
        $inC = implode(',', array_fill(0, count($userCandidates), '?'));
        $sql .= " AND (l.employee_id IN ($inC) OR l.employee_code IN ($inC))";
        $params = array_merge($params, $userCandidates, $userCandidates);
    } elseif ($userRole === 'TL') {
        $sql .= " AND (l.employee_id = :self_uid OR l.employee_code = :self_code OR e.team_lead_id = :tlid OR e.team_lead_id = :tlcode OR e.manager_id = :tlid OR e.manager_id = :tlcode OR e.team_lead LIKE :tlname OR e.manager LIKE :tlname2)";
        $params[':self_uid'] = $userUid;
        $params[':self_code'] = $userCode;
        $params[':tlid'] = $userUid;
        $params[':tlcode'] = $userCode;
        $params[':tlname'] = '%' . trim($userName) . '%';
        $params[':tlname2'] = '%' . trim($userName) . '%';
    } elseif ($userRole === 'MANAGER' && !empty($userDept)) {
        $sql .= " AND (l.employee_id = :self_uid OR l.employee_code = :self_code OR e.department = :dept OR e.manager_id = :mgr_uid OR e.manager_id = :mgr_code)";
        $params[':self_uid'] = $userUid;
        $params[':self_code'] = $userCode;
        $params[':dept'] = $userDept;
        $params[':mgr_uid'] = $userUid;
        $params[':mgr_code'] = $userCode;
    }

    if (!empty($empId)) {
        $empCandidates = array_unique(array_filter([$empId, $_GET['employee_code'] ?? '']));
        if (!empty($empCandidates)) {
            $inList = "'" . implode("','", array_map('addslashes', $empCandidates)) . "'";
            try {
                $empLookup = $pdo->query("SELECT id, employee_code FROM employees WHERE id IN ($inList) OR employee_code IN ($inList)")->fetchAll();
                foreach ($empLookup as $fe) {
                    if (!empty($fe['id'])) $empCandidates[] = $fe['id'];
                    if (!empty($fe['employee_code'])) $empCandidates[] = $fe['employee_code'];
                }
            } catch (\Throwable $e) {}
        }
        $empCandidates = array_values(array_unique(array_filter($empCandidates)));
        $inC2 = implode(',', array_fill(0, count($empCandidates), '?'));
        $sql .= " AND (l.employee_id IN ($inC2) OR l.employee_code IN ($inC2))";
        $params = array_merge($params, $empCandidates, $empCandidates);
    }
    if (!empty($status) && $status !== 'All') {
        $sql .= " AND l.status = :st";
        $params[':st'] = $status;
    }

    $sql .= " ORDER BY l.created_at DESC";
    $stmt = $pdo->prepare($sql);
    $stmt->execute($params);
    $leaves = $stmt->fetchAll();

    json_out(["success" => true, "leaves" => $leaves]);
}

// -----------------------------------------------------------------------------
// POST: Apply, Record, Review, Cancel, Import, Seed
// -----------------------------------------------------------------------------
if ($method === 'POST') {

    // 1. Review Leave Application (APPROVE / REJECT)
    if ($action === 'review') {
        if (!in_array($userRole, ['ADMIN', 'HR', 'OPS', 'MANAGER', 'TL', 'SUPER_ADMIN', 'COMPANY_ADMIN'])) {
            json_out(["success" => false, "error" => "Unauthorized."], 403);
        }

        $leaveId = intval($input['id'] ?? 0);
        $newStatus = strtoupper(trim($input['status'] ?? ''));
        $reviewer = trim($input['reviewed_by'] ?? $userName);
        $reason = trim($input['rejection_reason'] ?? '');

        if (!$leaveId || !in_array($newStatus, ['APPROVED', 'REJECTED'])) {
            json_out(["success" => false, "error" => "Invalid parameters."], 400);
        }

        $stmt = $pdo->prepare("SELECT * FROM leave_applications WHERE id = :id LIMIT 1");
        $stmt->execute([':id' => $leaveId]);
        $leave = $stmt->fetch();

        if (!$leave) {
            json_out(["success" => false, "error" => "Leave application not found."], 404);
        }

        $oldStatus = $leave['status'];
        if ($oldStatus === $newStatus) {
            json_out(["success" => true, "message" => "Status unchanged."]);
        }

        $leaveDays = floatval($leave['days_count']);
        $leaveType = $leave['leave_type'];
        $leaveYear = intval(date('Y', strtotime($leave['start_date'])));
        $empId = $leave['employee_id'];
        $empCode = $leave['employee_code'];

        $pdo->beginTransaction();
        try {
            $upd = $pdo->prepare("
                UPDATE leave_applications 
                SET status = :st, approved_by_name = :rev, rejection_reason = :rr, reviewed_at = CURRENT_TIMESTAMP, updated_at = CURRENT_TIMESTAMP
                WHERE id = :id
            ");
            $upd->execute([
                ':st' => $newStatus,
                ':rev' => $reviewer,
                ':rr' => ($newStatus === 'REJECTED' ? $reason : null),
                ':id' => $leaveId
            ]);

            // If APPROVED, deduct from leave_balances
            if ($newStatus === 'APPROVED' && $oldStatus !== 'APPROVED') {
                $balStmt = $pdo->prepare("
                    SELECT id, total_credited, used, available 
                    FROM leave_balances 
                    WHERE (employee_id = :eid OR employee_id = :ecode) 
                      AND (leave_type = :lt OR leave_type = 'Paid Leave (PL)' OR leave_type = 'Paid Leave')
                      AND year = :y 
                    LIMIT 1 
                    FOR UPDATE
                ");
                $balStmt->execute([':eid' => $empId, ':ecode' => $empCode, ':lt' => $leaveType, ':y' => $leaveYear]);
                $bal = $balStmt->fetch();

                if ($bal) {
                    $newUsed = floatval($bal['used']) + $leaveDays;
                    $newAvail = max(0.0, floatval($bal['available']) - $leaveDays);
                    $updBal = $pdo->prepare("UPDATE leave_balances SET used = :u, available = :a, updated_at = CURRENT_TIMESTAMP WHERE id = :id");
                    $updBal->execute([':u' => $newUsed, ':a' => $newAvail, ':id' => $bal['id']]);
                }
            }

            // If changing from APPROVED to REJECTED, refund balance
            if ($oldStatus === 'APPROVED' && $newStatus === 'REJECTED') {
                $balStmt = $pdo->prepare("
                    SELECT id, total_credited, used, available 
                    FROM leave_balances 
                    WHERE (employee_id = :eid OR employee_id = :ecode) 
                      AND (leave_type = :lt OR leave_type = 'Paid Leave (PL)' OR leave_type = 'Paid Leave')
                      AND year = :y 
                    LIMIT 1 
                    FOR UPDATE
                ");
                $balStmt->execute([':eid' => $empId, ':ecode' => $empCode, ':lt' => $leaveType, ':y' => $leaveYear]);
                $bal = $balStmt->fetch();

                if ($bal) {
                    $newUsed = max(0.0, floatval($bal['used']) - $leaveDays);
                    $newAvail = min(floatval($bal['total_credited']), floatval($bal['available']) + $leaveDays);
                    $updBal = $pdo->prepare("UPDATE leave_balances SET used = :u, available = :a, updated_at = CURRENT_TIMESTAMP WHERE id = :id");
                    $updBal->execute([':u' => $newUsed, ':a' => $newAvail, ':id' => $bal['id']]);
                }
            }

            $pdo->commit();
            json_out(["success" => true, "message" => "Leave application {$newStatus} successfully."]);
        } catch (\Throwable $e) {
            $pdo->rollBack();
            json_out(["success" => false, "error" => "Review error: " . $e->getMessage()], 500);
        }
    }

    // 2. Cancel Leave Application
    if ($action === 'cancel') {
        $leaveId = intval($input['id'] ?? 0);
        if (!$leaveId) {
            json_out(["success" => false, "error" => "Leave ID is required."], 400);
        }

        $stmt = $pdo->prepare("SELECT * FROM leave_applications WHERE id = :id LIMIT 1");
        $stmt->execute([':id' => $leaveId]);
        $app = $stmt->fetch();

        if (!$app) {
            json_out(["success" => false, "error" => "Leave application not found."], 404);
        }

        $isSelf = ($app['employee_id'] === $userUid || $app['employee_code'] === $userCode);
        $isPrivileged = in_array($userRole, ['ADMIN', 'HR', 'OPS', 'SUPER_ADMIN', 'COMPANY_ADMIN']);
        if (!$isSelf && !$isPrivileged) {
            json_out(["success" => false, "error" => "Unauthorized to cancel this leave application."], 403);
        }

        $wasApproved = ($app['status'] === 'APPROVED');
        $upd = $pdo->prepare("UPDATE leave_applications SET status = 'CANCELLED', updated_at = CURRENT_TIMESTAMP WHERE id = :id");
        $upd->execute([':id' => $leaveId]);

        // If it was already approved, refund balance
        if ($wasApproved) {
            $leaveYear = intval(date('Y', strtotime($app['start_date'])));
            $daysCount = floatval($app['days_count']);
            $leaveType = $app['leave_type'];
            try {
                $balStmt = $pdo->prepare("
                    UPDATE leave_balances 
                    SET used = GREATEST(0, used - :d), available = LEAST(total_credited, available + :d2), updated_at = CURRENT_TIMESTAMP
                    WHERE (employee_id = :eid OR employee_id = :ecode) AND (leave_type = :lt OR leave_type = 'Paid Leave (PL)') AND year = :y
                ");
                $balStmt->execute([
                    ':d' => $daysCount,
                    ':d2' => $daysCount,
                    ':eid' => $app['employee_id'],
                    ':ecode' => $app['employee_code'],
                    ':lt' => $leaveType,
                    ':y' => $leaveYear
                ]);
            } catch (\Throwable $e) {}
        }

        json_out(["success" => true, "message" => "Leave application cancelled successfully."]);
    }

    // -------------------------------------------------------------------------
    // 3. RECORD PAID LEAVE (ATOMIC TRANSACTION WITH BALANCE DEDUCTION & GUARD)
    // Requirements:
    // 1. One record per leave taken in leave_applications
    // 2. Atomically update leave_balances in same transaction
    // 3. Strict guard: Balance can NEVER go negative without explicit rule
    // -------------------------------------------------------------------------
    if ($action === 'record_paid_leave') {
        if (!in_array($userRole, ['ADMIN', 'HR', 'OPS', 'SUPER_ADMIN', 'COMPANY_ADMIN'])) {
            json_out(["success" => false, "error" => "Unauthorized."], 403);
        }

        $empId = trim($input['employee_id'] ?? '');
        $empCode = trim($input['employee_code'] ?? '');
        $startDate = trim($input['start_date'] ?? '');
        $endDate = trim($input['end_date'] ?? $startDate);
        $days = floatval($input['days_count'] ?? 1.0);
        $reason = trim($input['reason'] ?? 'Paid Leave Taken');
        $isHalfDay = !empty($input['is_half_day']) ? 1 : 0;
        $leaveType = trim($input['leave_type'] ?? 'Paid Leave (PL)');
        $approvedBy = trim($input['approved_by_name'] ?? $userName);
        $leaveYear = intval(date('Y', strtotime($startDate)));

        if ((empty($empId) && empty($empCode)) || empty($startDate)) {
            json_out(["success" => false, "error" => "Employee identifier and Start Date are required."], 400);
        }
        if ($days <= 0) {
            json_out(["success" => false, "error" => "Days count must be greater than zero."], 400);
        }

        // Fetch employee metadata
        $empStmt = $pdo->prepare("SELECT id, full_name, employee_code, department FROM employees WHERE id = :id OR employee_code = :code LIMIT 1");
        $empStmt->execute([':id' => $empId ?: $empCode, ':code' => $empCode ?: $empId]);
        $emp = $empStmt->fetch();

        $eid = $emp ? $emp['id'] : ($empId ?: $empCode);
        $name = $emp ? $emp['full_name'] : ($input['employee_name'] ?? 'Employee');
        $code = $emp ? $emp['employee_code'] : ($empCode ?: $empId);
        $dept = $emp ? $emp['department'] : 'Operations';

        // BEGIN DATABASE TRANSACTION: Prevents data drift between balance and application records
        $pdo->beginTransaction();
        try {
            $isPaidScheme = ($leaveType !== 'Unpaid Leave' && $leaveType !== 'LWP' && strpos($leaveType, 'Unpaid') === false);

            if ($isPaidScheme) {
                // 1. Lock the balance row using SELECT ... FOR UPDATE to avoid race conditions
                $balStmt = $pdo->prepare("
                    SELECT id, total_credited, used, available 
                    FROM leave_balances 
                    WHERE (employee_id = :eid OR employee_id = :ecode) 
                      AND (leave_type = :lt OR leave_type = 'Paid Leave (PL)' OR leave_type = 'Paid Leave')
                      AND year = :y 
                    LIMIT 1 
                    FOR UPDATE
                ");
                $balStmt->execute([
                    ':eid' => $eid,
                    ':ecode' => $code,
                    ':lt' => $leaveType,
                    ':y' => $leaveYear
                ]);
                $balRow = $balStmt->fetch();

                if (!$balRow) {
                    $pdo->rollBack();
                    json_out([
                        "success" => false,
                        "error" => "Employee ({$code}) is not eligible for Paid Leave or has no initialized leave balance for {$leaveYear}."
                    ], 400);
                }

                $availableBalance = floatval($balRow['available']);
                $totalCredited = floatval($balRow['total_credited']);

                // 2. Strict non-negative balance guard: balance can never go below 0
                if ($availableBalance < $days) {
                    $pdo->rollBack();
                    json_out([
                        "success" => false,
                        "error" => "Insufficient Paid Leave balance. Employee has {$availableBalance} day(s) available, but requested {$days} day(s). Balance cannot go negative."
                    ], 400);
                }

                // 3. Update the leave balance in the same transaction
                $newUsed = floatval($balRow['used']) + $days;
                $newAvailable = $availableBalance - $days;

                $updBal = $pdo->prepare("
                    UPDATE leave_balances 
                    SET used = :u, available = :a, updated_at = CURRENT_TIMESTAMP 
                    WHERE id = :bid
                ");
                $updBal->execute([
                    ':u' => $newUsed,
                    ':a' => $newAvailable,
                    ':bid' => $balRow['id']
                ]);
            }

            // 4. Insert the leave application record as APPROVED
            $ins = $pdo->prepare("
                INSERT INTO leave_applications (
                    employee_id, employee_code, employee_name, department, leave_type,
                    start_date, end_date, days_count, is_half_day, reason,
                    status, approved_by_name, reviewed_at, created_at, updated_at
                ) VALUES (
                    :eid, :code, :name, :dept, :lt,
                    :sd, :ed, :days, :ihd, :reason,
                    'APPROVED', :appby, NOW(), NOW(), NOW()
                )
            ");
            $ins->execute([
                ':eid' => $eid,
                ':code' => $code,
                ':name' => $name,
                ':dept' => $dept,
                ':lt' => $leaveType,
                ':sd' => $startDate,
                ':ed' => $endDate,
                ':days' => $days,
                ':ihd' => $isHalfDay,
                ':reason' => $reason,
                ':appby' => $approvedBy
            ]);
            $appId = $pdo->lastInsertId();

            // COMMIT TRANSACTION
            $pdo->commit();

            json_out([
                "success" => true,
                "id" => $appId,
                "employee_code" => $code,
                "days_count" => $days,
                "start_date" => $startDate,
                "end_date" => $endDate,
                "new_available" => $isPaidScheme ? $newAvailable : null,
                "new_used" => $isPaidScheme ? $newUsed : null,
                "message" => "Paid leave recorded and balance updated atomically in single transaction."
            ]);
        } catch (\Throwable $t) {
            if ($pdo->inTransaction()) {
                $pdo->rollBack();
            }
            json_out(["success" => false, "error" => "Transaction error: " . $t->getMessage()], 500);
        }
    }

    // 4. Bulk Import Leave Balances
    if ($action === 'bulk_import_balances') {
        if (!in_array($userRole, ['ADMIN', 'HR', 'OPS', 'SUPER_ADMIN', 'COMPANY_ADMIN'])) {
            json_out(["success" => false, "error" => "Unauthorized."], 403);
        }

        $records = $input['records'] ?? [];
        if (!is_array($records) || empty($records)) {
            json_out(["success" => false, "error" => "No records provided."], 400);
        }

        $count = 0;
        $stmt = $pdo->prepare("
            INSERT INTO leave_balances (employee_id, leave_type, year, total_credited, used, available)
            VALUES (:eid, :lt, :y, :tc, :used, :avail)
            ON DUPLICATE KEY UPDATE 
                total_credited = :tc2,
                used = :used2,
                available = :avail2,
                updated_at = CURRENT_TIMESTAMP
        ");

        $pdo->beginTransaction();
        try {
            foreach ($records as $r) {
                $codeOrId = trim($r['employee_code'] ?? $r['employee_id'] ?? '');
                if (empty($codeOrId)) continue;

                $empStmt = $pdo->prepare("SELECT id FROM employees WHERE employee_code = :c OR id = :id LIMIT 1");
                $empStmt->execute([':c' => $codeOrId, ':id' => $codeOrId]);
                $emp = $empStmt->fetch();
                $targetId = $emp ? $emp['id'] : $codeOrId;

                $lt = trim($r['leave_type'] ?? 'Paid Leave (PL)');
                $year = intval($r['year'] ?? date('Y'));
                $credited = floatval($r['total_credited'] ?? $r['credited'] ?? 12.0);
                $used = floatval($r['used'] ?? 0.0);
                $avail = isset($r['available']) ? floatval($r['available']) : max(0.0, $credited - $used);

                $stmt->execute([
                    ':eid' => $targetId,
                    ':lt' => $lt,
                    ':y' => $year,
                    ':tc' => $credited,
                    ':used' => $used,
                    ':avail' => $avail,
                    ':tc2' => $credited,
                    ':used2' => $used,
                    ':avail2' => $avail
                ]);
                $count++;
            }
            $pdo->commit();
            json_out(["success" => true, "count" => $count, "message" => "Successfully imported {$count} employee leave balances."]);
        } catch (\Throwable $t) {
            $pdo->rollBack();
            json_out(["success" => false, "error" => "Bulk import error: " . $t->getMessage()], 500);
        }
    }

    // 5. Authenticated Seed Route Handler
    if ($action === 'seed_official_pl_tracker') {
        $res = seed_official_pl_tracker_core($pdo);
        if ($res['success']) {
            json_out([
                "success" => true,
                "balances_seeded" => $res['balances_seeded'],
                "applications_seeded" => $res['applications_seeded'],
                "message" => "Successfully seeded official PL tracker records into Hostinger MySQL."
            ]);
        } else {
            json_out(["success" => false, "error" => "Seeding error: " . ($res['error'] ?? 'Unknown error')], 500);
        }
    }

    // 6. Submit Standard New Leave Application
    $empId = trim($input['employee_id'] ?? $userUid);
    $leaveType = trim($input['leave_type'] ?? 'Casual Leave');
    $startDate = trim($input['start_date'] ?? '');
    $endDate = trim($input['end_date'] ?? '');
    $days = floatval($input['days_count'] ?? 1.0);
    $reason = trim($input['reason'] ?? '');
    $isHalfDay = !empty($input['is_half_day']) ? 1 : 0;

    if (empty($empId) || empty($startDate) || empty($endDate) || empty($reason)) {
        json_out(["success" => false, "error" => "All leave fields are required."], 400);
    }

    // Fetch employee name
    $empStmt = $pdo->prepare("SELECT full_name, employee_code, department FROM employees WHERE id = :id OR employee_code = :code LIMIT 1");
    $empStmt->execute([':id' => $empId, ':code' => $empId]);
    $emp = $empStmt->fetch();

    $name = $emp ? $emp['full_name'] : ($input['employee_name'] ?? ($currentUser['display_name'] ?? 'Employee'));
    $code = $emp ? $emp['employee_code'] : ($currentUser['employee_code'] ?? '');
    $dept = $emp ? $emp['department'] : ($currentUser['department'] ?? 'Operations');

    $stmt = $pdo->prepare("
        INSERT INTO leave_applications (
            employee_id, employee_code, employee_name, department, leave_type,
            start_date, end_date, days_count, is_half_day, reason, status
        ) VALUES (
            :eid, :code, :name, :dept, :lt,
            :sd, :ed, :days, :ihd, :reason, 'PENDING'
        )
    ");
    $stmt->execute([
        ':eid' => $empId,
        ':code' => $code,
        ':name' => $name,
        ':dept' => $dept,
        ':lt' => $leaveType,
        ':sd' => $startDate,
        ':ed' => $endDate,
        ':days' => $days,
        ':ihd' => $isHalfDay,
        ':reason' => $reason
    ]);

    $newId = $pdo->lastInsertId();
    json_out(["success" => true, "id" => $newId, "message" => "Leave application submitted successfully for review."]);
}
?>
