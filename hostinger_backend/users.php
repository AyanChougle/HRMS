<?php
require_once 'db.php';

$method = $_SERVER['REQUEST_METHOD'];
$action = $_GET['action'] ?? '';
$input = get_json_input();

if (empty($action) && isset($input['action'])) {
    $action = $input['action'];
}

try {
    $currentUser = get_current_user_or_null($pdo);
    if (!$currentUser) {
        try {
            $userCount = (int)$pdo->query("SELECT COUNT(*) FROM users")->fetchColumn();
            if ($userCount > 0) {
                $currentUser = require_authenticated_user($pdo);
            }
        } catch (\Throwable $e) {}
    }
    $userRole = $currentUser ? canonical_role($currentUser['role_id'] ?? 'EMPLOYEE') : 'ADMIN';

    // -----------------------------------------------------------------------------
    // GET: Fetch all users or single user
    // -----------------------------------------------------------------------------
    if ($method === 'GET') {
        $search = trim($_GET['search'] ?? '');
        $role = trim($_GET['role'] ?? '');
        $status = trim($_GET['status'] ?? '');
        $uid = trim($_GET['uid'] ?? '');
        $emailParam = trim($_GET['email'] ?? '');

        if (!empty($uid)) {
            try {
                $stmt = $pdo->prepare("SELECT * FROM users WHERE uid = :uid OR id = :id LIMIT 1");
                $stmt->execute([':uid' => $uid, ':id' => $uid]);
                $user = $stmt->fetch();
                if ($user) {
                    $passHash = (string)($user['password_hash'] ?? '');
                    $isBcrypt = (strpos($passHash, '$2y$') === 0 || strpos($passHash, '$2a$') === 0 || strpos($passHash, '$2b$') === 0 || strpos($passHash, '$argon2') === 0);
                    if (empty($user['initial_password']) && !empty($passHash) && !$isBcrypt) {
                        $user['initial_password'] = $passHash;
                    }
                    unset($user['password_hash']);
                    $user['role_id'] = canonical_role($user['role_id']);
                }
                json_out(["success" => true, "user" => $user]);
            } catch (\Throwable $e) {
                json_out(["success" => false, "error" => $e->getMessage()], 500);
            }
        }

        $users = [];
        try {
            $sql = "SELECT u.id, u.uid, u.employee_code, u.email, u.display_name, u.first_name, u.last_name, u.phone, u.role_id, 
                           u.company_name, u.branch_name, u.department, u.designation, u.status, u.password_hash, 
                           COALESCE(NULLIF(u.initial_password, ''), NULLIF(e.initial_password, '')) AS initial_password, 
                           u.last_login_at, u.created_at 
                    FROM users u 
                    LEFT JOIN employees e ON (u.uid = e.user_id OR (u.employee_code != '' AND u.employee_code = e.employee_code) OR LOWER(u.email) = LOWER(e.email) OR LOWER(u.email) = LOWER(e.work_email))
                    WHERE 1=1";
            $params = [];

            if (!empty($emailParam)) {
                $sql .= " AND (u.email = :email OR e.email = :email OR e.work_email = :email)";
                $params[':email'] = $emailParam;
            }

            if (!empty($search)) {
                $sql .= " AND (u.display_name LIKE :s OR u.email LIKE :s OR u.employee_code LIKE :s OR u.department LIKE :s)";
                $params[':s'] = "%$search%";
            }
            if (!empty($role) && $role !== 'All') {
                $sql .= " AND u.role_id = :r";
                $params[':r'] = canonical_role($role);
            }
            if (!empty($status) && $status !== 'All') {
                $sql .= " AND u.status = :st";
                $params[':st'] = $status;
            }

            $sql .= " ORDER BY (u.role_id = 'ADMIN') DESC, u.display_name ASC";

            $stmt = $pdo->prepare($sql);
            $stmt->execute($params);
            $users = $stmt->fetchAll();
        } catch (\Throwable $e) {
            try {
                $sqlFallback = "SELECT id, uid, employee_code, email, display_name, first_name, last_name, phone, role_id, department, designation, status, password_hash FROM users ORDER BY display_name ASC";
                $stmt = $pdo->query($sqlFallback);
                $users = $stmt ? $stmt->fetchAll() : [];
            } catch (\Throwable $e2) {
                $users = [];
            }
        }

    // Dynamic Fallback to employees table if users table is empty
    if (empty($users)) {
        try {
            $eStmt = $pdo->query("SELECT id, user_id as uid, employee_code, COALESCE(NULLIF(email, ''), work_email) as email, full_name as display_name, first_name, last_name, phone, role_id, department, designation, employment_status as status, created_at FROM employees ORDER BY employee_code ASC");
            if ($eStmt) {
                $users = $eStmt->fetchAll();
            }
        } catch (\Throwable $e) {}
    }

    foreach ($users as &$u) {
        $u['role_id'] = canonical_role($u['role_id']);
        $passHash = (string)($u['password_hash'] ?? '');
        $isBcrypt = (strpos($passHash, '$2y$') === 0 || strpos($passHash, '$2a$') === 0 || strpos($passHash, '$2b$') === 0 || strpos($passHash, '$argon2') === 0);

        if (!empty($u['initial_password']) && $u['initial_password'] !== 'TradeForWealth@2026') {
            // Keep valid initial password (e.g. Ayan2304@ for Akash)
        } elseif (!empty($passHash) && !$isBcrypt) {
            // Real plaintext password stored in password_hash (e.g. Rushikesh@D02122, Omkar@D03592)
            $u['initial_password'] = $passHash;
        } elseif (empty($u['initial_password'])) {
            $u['initial_password'] = 'TradeForWealth@2026';
        }
        unset($u['password_hash']);
    }

    json_out([
        "success" => true,
        "count" => count($users),
        "users" => $users
    ]);
}

function normalize_date_to_mysql($d) {
    if (empty($d)) return date('Y-m-d');
    $d = trim($d);
    if (preg_match('/^\d{4}-\d{2}-\d{2}$/', $d)) return $d;
    $ts = strtotime($d);
    if ($ts !== false && $ts > 0) return date('Y-m-d', $ts);
    if (preg_match('/^(\d{1,2})[\/\-](\d{1,2})[\/\-](\d{4})$/', $d, $m)) {
        return sprintf('%04d-%02d-%02d', $m[3], $m[2], $m[1]);
    }
    return date('Y-m-d');
}

// -----------------------------------------------------------------------------
// POST / PUT: Create or Update User & Role
// -----------------------------------------------------------------------------
if ($method === 'POST') {
    $uid = trim($input['uid'] ?? $input['id'] ?? '');

    // 1. CREATE USER ACCOUNT AND EMPLOYEE PROFILE ATOMICALLY
    if ($action === 'create' || empty($uid)) {
        try {
            $email = strtolower(trim($input['email'] ?? ''));
            $password = trim($input['password'] ?? '');
            if (empty($password)) {
                $password = 'Diallo@' . date('Y');
            }
            $displayName = trim($input['display_name'] ?? $input['displayName'] ?? '');
            $firstName = trim($input['first_name'] ?? $input['firstName'] ?? '');
            $lastName = trim($input['last_name'] ?? $input['lastName'] ?? '');
            $roleId = canonical_role($input['role_id'] ?? $input['roleId'] ?? 'EMPLOYEE');
            $department = trim($input['department'] ?? 'Operations');
            $designation = trim($input['designation'] ?? 'Associate');
            $phone = trim($input['phone'] ?? '');
            $employeeCode = strtoupper(trim($input['employee_code'] ?? $input['employeeCode'] ?? ''));
            $status = strtoupper(trim($input['status'] ?? 'ACTIVE'));

            $managerId = trim($input['manager_id'] ?? $input['managerId'] ?? '');
            $manager = trim($input['manager'] ?? $input['manager_name'] ?? $input['managerName'] ?? '');
            $teamLeadId = trim($input['team_lead_id'] ?? $input['teamLeadId'] ?? '');
            $teamLead = trim($input['team_lead'] ?? $input['team_lead_name'] ?? $input['teamLeadName'] ?? '');
            $mentor = trim($input['mentor'] ?? $input['mentor_name'] ?? $input['mentorName'] ?? '');
            $dateOfJoining = normalize_date_to_mysql($input['date_of_joining'] ?? $input['joiningDate'] ?? $input['dateOfJoining'] ?? $input['doj'] ?? '');
            $branchName = trim($input['branch_name'] ?? $input['branchName'] ?? $input['location'] ?? 'Ghansoli - Navi Mumbai, Maharashtra');
            $location = $branchName;

            if (empty($email) || !filter_var($email, FILTER_VALIDATE_EMAIL)) {
                json_out(["success" => false, "error" => "A valid official email is required."], 400);
            }

            // Check duplicate email in users table
            $chkStmt = $pdo->prepare("SELECT id FROM users WHERE LOWER(email) = :email LIMIT 1");
            $chkStmt->execute([':email' => $email]);
            if ($chkStmt->fetch()) {
                json_out(["success" => false, "error" => "A user account with email {$email} already exists."], 409);
            }

            if (empty($displayName)) {
                $displayName = trim("$firstName $lastName") ?: explode('@', $email)[0];
            }

            // 100% Dynamic auto-increment for employee code across both users & employees tables
            if (empty($employeeCode)) {
                $maxNum = 0;
                try {
                    $cStmt = $pdo->query("
                        SELECT employee_code FROM users WHERE employee_code IS NOT NULL AND employee_code != ''
                        UNION
                        SELECT employee_code FROM employees WHERE employee_code IS NOT NULL AND employee_code != ''
                    ");
                    $allCodes = $cStmt ? $cStmt->fetchAll(PDO::FETCH_COLUMN) : [];
                    foreach ($allCodes as $cd) {
                        $digits = preg_replace('/[^0-9]/', '', (string)$cd);
                        if ($digits !== '') {
                            $n = intval($digits);
                            if ($n > $maxNum) $maxNum = $n;
                        }
                    }
                } catch (\Throwable $e) {}

                $nextNum = max($maxNum + 1, 1);
                $employeeCode = 'D' . str_pad($nextNum, 5, '0', STR_PAD_LEFT);

                // Guarantee zero code collision
                while (true) {
                    $chkCode = $pdo->prepare("SELECT id FROM users WHERE UPPER(employee_code) = :c UNION SELECT id FROM employees WHERE UPPER(employee_code) = :c2 LIMIT 1");
                    $chkCode->execute([':c' => $employeeCode, ':c2' => $employeeCode]);
                    if (!$chkCode->fetch()) {
                        break;
                    }
                    $nextNum++;
                    $employeeCode = 'D' . str_pad($nextNum, 5, '0', STR_PAD_LEFT);
                }
            }

            // Cryptographically unique UID: guarantees 0% chance of key collision
            $newUid = 'usr_' . bin2hex(random_bytes(8));
            while (true) {
                $uidCheck = $pdo->prepare("SELECT id FROM users WHERE uid = :u LIMIT 1");
                $uidCheck->execute([':u' => $newUid]);
                if (!$uidCheck->fetch()) {
                    break;
                }
                $newUid = 'usr_' . bin2hex(random_bytes(8));
            }

            // Dynamically discover columns in users table
            $userCols = $pdo->query("SHOW COLUMNS FROM users")->fetchAll(PDO::FETCH_COLUMN);
            $userColMap = array_flip($userCols ?: []);

            // Dynamically discover columns in employees table
            $empCols = $pdo->query("SHOW COLUMNS FROM employees")->fetchAll(PDO::FETCH_COLUMN);
            $empColMap = array_flip($empCols ?: []);

            // Begin atomic transaction
            $pdo->beginTransaction();

            // 1. Insert into users table
            $userData = [
                'uid' => $newUid,
                'employee_code' => $employeeCode,
                'email' => $email,
                'display_name' => $displayName,
                'first_name' => $firstName,
                'last_name' => $lastName,
                'phone' => $phone,
                'role_id' => $roleId,
                'department' => $department,
                'designation' => $designation,
                'status' => $status,
                'company_id' => 'comp_diallo_india',
                'branch_name' => $branchName
            ];
            if (isset($userColMap['password_hash'])) {
                $userData['password_hash'] = $password;
            }
            if (isset($userColMap['initial_password'])) {
                $userData['initial_password'] = $password;
            }

            $userColsToInsert = [];
            $userPlaceholders = [];
            $userQueryParams = [];
            foreach ($userData as $col => $val) {
                if (isset($userColMap[$col])) {
                    $userColsToInsert[] = "`$col`";
                    $userPlaceholders[] = ":$col";
                    $userQueryParams[":$col"] = $val;
                }
            }

            $sqlUser = "INSERT INTO users (" . implode(', ', $userColsToInsert) . ") VALUES (" . implode(', ', $userPlaceholders) . ")";
            $insStmt = $pdo->prepare($sqlUser);
            $insStmt->execute($userQueryParams);
            $newId = $pdo->lastInsertId();

            // 2. Synchronize / Insert into employees table
            $checkEmp = $pdo->prepare("
                SELECT id FROM employees 
                WHERE LOWER(work_email) = :email 
                   OR LOWER(email) = :email2 
                   OR (employee_code != '' AND (employee_code = :code OR REPLACE(employee_code, '-', '') = REPLACE(:clean, '-', '')))
                LIMIT 1
            ");
            $checkEmp->execute([
                ':email' => $email,
                ':email2' => $email,
                ':code' => $employeeCode,
                ':clean' => $employeeCode
            ]);
            $existingEmp = $checkEmp->fetch();

            if ($existingEmp) {
                $empUpData = [
                    'user_id' => $newUid,
                    'role_id' => $roleId,
                    'department' => $department,
                    'designation' => $designation,
                    'branch_name' => $branchName,
                    'location' => $location,
                    'date_of_joining' => $dateOfJoining,
                    'employment_status' => $status,
                    'status' => $status
                ];
                if (!empty($managerId)) $empUpData['manager_id'] = $managerId;
                if (!empty($manager)) $empUpData['manager'] = $manager;
                if (!empty($teamLeadId)) $empUpData['team_lead_id'] = $teamLeadId;
                if (!empty($teamLead)) $empUpData['team_lead'] = $teamLead;
                if (!empty($mentor)) $empUpData['mentor'] = $mentor;
                if (isset($empColMap['initial_password'])) $empUpData['initial_password'] = $password;

                $setClauses = [];
                $empUpParams = [':id' => $existingEmp['id']];
                foreach ($empUpData as $col => $val) {
                    if (isset($empColMap[$col])) {
                        $setClauses[] = "`$col` = :$col";
                        $empUpParams[":$col"] = $val;
                    }
                }
                if (!empty($setClauses)) {
                    $sqlEmpUp = "UPDATE employees SET " . implode(', ', $setClauses) . " WHERE id = :id";
                    $pdo->prepare($sqlEmpUp)->execute($empUpParams);
                }
            } else {
                $empRecordId = 'emp_' . bin2hex(random_bytes(8));
                while (true) {
                    $eCheck = $pdo->prepare("SELECT id FROM employees WHERE id = :id LIMIT 1");
                    $eCheck->execute([':id' => $empRecordId]);
                    if (!$eCheck->fetch()) {
                        break;
                    }
                    $empRecordId = 'emp_' . bin2hex(random_bytes(8));
                }

                $empData = [
                    'id' => $empRecordId,
                    'user_id' => $newUid,
                    'employee_code' => $employeeCode,
                    'first_name' => $firstName,
                    'last_name' => $lastName,
                    'full_name' => $displayName,
                    'work_email' => $email,
                    'email' => $email,
                    'phone' => $phone,
                    'role_id' => $roleId,
                    'department' => $department,
                    'designation' => $designation,
                    'branch_name' => $branchName,
                    'location' => $location,
                    'date_of_joining' => $dateOfJoining,
                    'employment_status' => $status,
                    'status' => $status,
                    'company_id' => 'comp_diallo_india'
                ];
                if (!empty($managerId)) $empData['manager_id'] = $managerId;
                if (!empty($manager)) $empData['manager'] = $manager;
                if (!empty($teamLeadId)) $empData['team_lead_id'] = $teamLeadId;
                if (!empty($teamLead)) $empData['team_lead'] = $teamLead;
                if (!empty($mentor)) $empData['mentor'] = $mentor;
                if (isset($empColMap['initial_password'])) $empData['initial_password'] = $password;

                $empColsToInsert = [];
                $empPlaceholders = [];
                $empQueryParams = [];
                foreach ($empData as $col => $val) {
                    if (isset($empColMap[$col])) {
                        $empColsToInsert[] = "`$col`";
                        $empPlaceholders[] = ":$col";
                        $empQueryParams[":$col"] = $val;
                    }
                }

                $sqlEmpIns = "INSERT INTO employees (" . implode(', ', $empColsToInsert) . ") VALUES (" . implode(', ', $empPlaceholders) . ")";
                $pdo->prepare($sqlEmpIns)->execute($empQueryParams);
            }

            // Commit atomic transaction
            $pdo->commit();

            json_out([
                "success" => true,
                "message" => "User {$displayName} created successfully.",
                "user" => [
                    "id" => $newId,
                    "uid" => $newUid,
                    "employee_code" => $employeeCode,
                    "email" => $email,
                    "display_name" => $displayName,
                    "role_id" => $roleId,
                    "department" => $department,
                    "designation" => $designation,
                    "status" => $status
                ]
            ], 201);
        } catch (\Throwable $createEx) {
            if ($pdo && $pdo->inTransaction()) {
                $pdo->rollBack();
            }
            json_out([
                "success" => false,
                "error" => "Failed to create user account: " . $createEx->getMessage()
            ], 500);
        }
    }

    // 2. UPDATE USER
    $stmt = $pdo->prepare("SELECT * FROM users WHERE uid = :uid OR id = :uid LIMIT 1");
    $stmt->execute([':uid' => $uid]);
    $user = $stmt->fetch();

    if (!$user) {
        json_out(["success" => false, "error" => "User not found."], 404);
    }

    $displayName = trim($input['display_name'] ?? $user['display_name']);
    $roleId = canonical_role($input['role_id'] ?? $user['role_id']);
    $department = trim($input['department'] ?? $user['department']);
    $designation = trim($input['designation'] ?? $user['designation']);
    $phone = trim($input['phone'] ?? $user['phone']);
    $status = trim($input['status'] ?? $user['status']);
    $employeeCode = strtoupper(trim($input['employee_code'] ?? $user['employee_code']));

    $passwordSql = "";
    $updateParams = [
        ':name' => $displayName,
        ':role' => $roleId,
        ':dept' => $department,
        ':desig' => $designation,
        ':phone' => $phone,
        ':status' => $status,
        ':code' => $employeeCode,
        ':id' => $user['id']
    ];

    if (!empty($input['password'])) {
        $passwordSql = ", password_hash = :hash, initial_password = :init_pwd";
        $updateParams[':hash'] = $input['password'];
        $updateParams[':init_pwd'] = $input['password'];
    }

    // 1. Update users table
    $upStmt = $pdo->prepare("
        UPDATE users 
        SET display_name = :name,
            role_id = :role,
            department = :dept,
            designation = :desig,
            phone = :phone,
            status = :status,
            employee_code = :code
            $passwordSql
        WHERE id = :id
    ");
    $upStmt->execute($updateParams);

    // 2. Sync corresponding record in employees table
    try {
        $empUp = $pdo->prepare("
            UPDATE employees 
            SET full_name = :name,
                role_id = :role,
                department = :dept,
                designation = :desig,
                phone = :phone,
                employment_status = :status,
                status = :status2,
                employee_code = :code
            WHERE user_id = :uid OR id = :uid2 OR (employee_code != '' AND employee_code = :code2)
        ");
        $empUp->execute([
            ':name' => $displayName,
            ':role' => $roleId,
            ':dept' => $department,
            ':desig' => $designation,
            ':phone' => $phone,
            ':status' => $status,
            ':status2' => $status,
            ':code' => $employeeCode,
            ':uid' => $user['uid'],
            ':uid2' => $user['uid'],
            ':code2' => $employeeCode
        ]);
    } catch (\Throwable $e) {}

    json_out([
        "success" => true,
        "message" => "User {$displayName} updated successfully."
    ]);
}

// -----------------------------------------------------------------------------
// DELETE: Delete user account (ADMIN / HR)
// -----------------------------------------------------------------------------
if ($method === 'DELETE' || ($method === 'POST' && ($action === 'delete' || ($input['action'] ?? '') === 'delete'))) {
    $curr = get_current_user_or_null($pdo);
    $role = canonical_role($curr['role_id'] ?? '');
    if (!in_array($role, ['ADMIN', 'HR', 'SUPER_ADMIN', 'COMPANY_ADMIN'])) {
        json_out(["success" => false, "error" => "Unauthorized: Only Admin or HR can delete user accounts."], 403);
    }

    $targetId = trim($_GET['id'] ?? $input['id'] ?? '');
    $targetUid = trim($_GET['uid'] ?? $input['uid'] ?? '');
    $targetEmail = strtolower(trim($_GET['email'] ?? $input['email'] ?? ''));

    if (empty($targetId) && empty($targetUid) && empty($targetEmail)) {
        json_out(["success" => false, "error" => "User id, uid, or email is required to delete."], 400);
    }

    $delStmt = $pdo->prepare("DELETE FROM users WHERE id = :id OR uid = :uid OR LOWER(email) = :e");
    $delStmt->execute([':id' => $targetId ?: -1, ':uid' => $targetUid ?: 'none', ':e' => $targetEmail ?: 'none']);
    $cnt = $delStmt->rowCount();

    json_out(["success" => true, "message" => "User deleted successfully.", "deleted_count" => $cnt]);
}

} catch (\Throwable $e) {
    error_log("[Users API Error] " . $e->getMessage());
    json_out(["success" => false, "error" => "User service error: " . $e->getMessage()], 500);
}
?>
