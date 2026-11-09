<?php
// ==============================================================================
// DIALLO HRMS — TEAMS & REPORTING HIERARCHY API
// Company -> Department -> Team -> Team Lead (TL) -> Employees
// ==============================================================================

require_once 'db.php';

$method = $_SERVER['REQUEST_METHOD'];
$action = $_GET['action'] ?? '';
$input = get_json_input();

try {
    // -------------------------------------------------------------------------
    // GET: List Teams or Team Details
    // -------------------------------------------------------------------------
    if ($method === 'GET') {
        $user = require_authenticated_user($pdo);
        $role = canonical_role($user['role_id'] ?? 'EMPLOYEE');

        // Hydrate user with corresponding employee details
        $myEmpId = $user['uid'] ?? $user['id'] ?? '';
        $myCode = $user['employee_code'] ?? '';
        $myName = $user['display_name'] ?? trim(($user['first_name'] ?? '') . ' ' . ($user['last_name'] ?? ''));
        $myTeamId = intval($user['team_id'] ?? 0);
        $myDept = $user['department'] ?? '';
        $empDocId = $myEmpId;

        try {
            $empStmt = $pdo->prepare("SELECT id, user_id, employee_code, full_name, team_id, team_name, team_lead_id, team_lead, department, role_id FROM employees WHERE user_id = :uid OR (employee_code != '' AND employee_code = :c) OR id = :id OR (email != '' AND LOWER(email) = :e) OR (work_email != '' AND LOWER(work_email) = :e2) LIMIT 1");
            $empStmt->execute([
                ':uid' => $myEmpId,
                ':c' => $myCode ?: '___none___',
                ':id' => $myEmpId,
                ':e' => strtolower($user['email'] ?? ''),
                ':e2' => strtolower($user['email'] ?? '')
            ]);
            $empRecord = $empStmt->fetch();
            if ($empRecord) {
                if (!empty($empRecord['id'])) $empDocId = $empRecord['id'];
                if (!empty($empRecord['employee_code'])) $myCode = $empRecord['employee_code'];
                if (!empty($empRecord['full_name'])) $myName = $empRecord['full_name'];
                if (!empty($empRecord['team_id'])) $myTeamId = intval($empRecord['team_id']);
                if (!empty($empRecord['department'])) $myDept = $empRecord['department'];
            }
        } catch (\Throwable $e) {}

        $id = intval($_GET['id'] ?? 0);
        $dept = trim($_GET['department'] ?? $_GET['department_name'] ?? '');

        if ($id > 0) {
            $stmt = $pdo->prepare("SELECT * FROM teams WHERE id = :id LIMIT 1");
            $stmt->execute([':id' => $id]);
            $team = $stmt->fetch();
            if (!$team) {
                json_out(["success" => false, "error" => "Team not found."], 404);
            }

            // Fetch team members
            $mStmt = $pdo->prepare("
                SELECT id, employee_code, full_name, email, designation, role_id, employment_status 
                FROM employees 
                WHERE team_id = :tid 
                   OR team_lead_id = :lid 
                   OR (team_lead_id != '' AND team_lead_id = :lcode)
                   OR (team_lead IS NOT NULL AND team_lead != '' AND team_lead LIKE :lname)
                ORDER BY full_name ASC
            ");
            $mStmt->execute([
                ':tid' => $team['id'],
                ':lid' => $team['lead_employee_id'],
                ':lcode' => $team['lead_employee_id'],
                ':lname' => '%' . trim($team['lead_name'] ?? '') . '%'
            ]);
            $team['members'] = $mStmt->fetchAll();

            json_out(["success" => true, "team" => $team]);
        }

        // List teams
        $sql = "
            SELECT t.*, 
                   COUNT(e.id) as member_count
            FROM teams t
            LEFT JOIN employees e ON (
                e.team_id = t.id 
                OR e.team_lead_id = t.lead_employee_id 
                OR (t.lead_name IS NOT NULL AND t.lead_name != '' AND e.team_lead = t.lead_name)
            ) AND (e.employment_status = 'ACTIVE' OR e.status = 'ACTIVE')
            WHERE t.status = 'ACTIVE'
        ";
        $params = [];

        if (!empty($dept) && $dept !== 'All') {
            $sql .= " AND t.department_name = :dept";
            $params[':dept'] = $dept;
        }

        // Scope restrictions based on canonical role:
        if ($role === 'TL') {
            $sql .= " AND (
                t.lead_employee_id = :leadId 
                OR t.lead_employee_id = :leadDocId 
                OR t.lead_employee_id = :leadCode 
                OR t.lead_name LIKE :leadName 
                OR (:teamId > 0 AND t.id = :teamId)
            )";
            $params[':leadId'] = $myEmpId;
            $params[':leadDocId'] = $empDocId;
            $params[':leadCode'] = $myCode;
            $params[':leadName'] = '%' . trim($myName) . '%';
            $params[':teamId'] = $myTeamId;
        } elseif ($role === 'MANAGER') {
            if (!empty($myDept)) {
                $sql .= " AND (
                    t.department_name = :mgrDept 
                    OR t.lead_employee_id = :leadId 
                    OR t.lead_employee_id = :leadDocId 
                    OR t.lead_employee_id = :leadCode 
                    OR t.lead_name LIKE :leadName
                )";
                $params[':mgrDept'] = $myDept;
                $params[':leadId'] = $myEmpId;
                $params[':leadDocId'] = $empDocId;
                $params[':leadCode'] = $myCode;
                $params[':leadName'] = '%' . trim($myName) . '%';
            }
        }
        // ADMIN, HR, OPS, COMPLIANCE see all active company teams!

        $sql .= " GROUP BY t.id ORDER BY t.name ASC";
        $stmt = $pdo->prepare($sql);
        $stmt->execute($params);
        $teams = $stmt->fetchAll();

        json_out([
            "success" => true,
            "count" => count($teams),
            "teams" => $teams
        ]);
    }

    // -------------------------------------------------------------------------
    // POST: Create New Team (ADMIN, HR, OPS)
    // -------------------------------------------------------------------------
    if ($method === 'POST') {
        $user = require_role($pdo, ['ADMIN', 'HR', 'OPS']);

        $name = trim($input['name'] ?? '');
        $code = strtoupper(trim($input['code'] ?? ''));
        $deptName = trim($input['department_name'] ?? $input['department'] ?? 'Sales');
        $leadId = trim($input['lead_employee_id'] ?? '');
        $leadName = trim($input['lead_name'] ?? '');
        $desc = trim($input['description'] ?? '');

        if (empty($name)) {
            json_out(["success" => false, "error" => "Team name is required."], 400);
        }

        if (empty($code)) {
            $code = 'TEAM-' . strtoupper(substr(preg_replace('/[^A-Za-z0-9]/', '', $name), 0, 8));
        }

        // Auto-resolve lead name if leadId provided
        if (!empty($leadId) && empty($leadName)) {
            $lStmt = $pdo->prepare("SELECT full_name FROM employees WHERE id = :id OR employee_code = :c LIMIT 1");
            $lStmt->execute([':id' => $leadId, ':c' => $leadId]);
            $leadName = $lStmt->fetchColumn() ?: '';
        }

        // Check duplicate code
        $chk = $pdo->prepare("SELECT id FROM teams WHERE code = :code");
        $chk->execute([':code' => $code]);
        if ($chk->fetch()) {
            json_out(["success" => false, "error" => "A team with code '$code' already exists."], 409);
        }

        $stmt = $pdo->prepare("
            INSERT INTO teams (department_name, name, code, lead_employee_id, lead_name, description, status)
            VALUES (:dept, :name, :code, :lid, :lname, :desc, 'ACTIVE')
        ");
        $stmt->execute([
            ':dept' => $deptName,
            ':name' => $name,
            ':code' => $code,
            ':lid' => $leadId ?: null,
            ':lname' => $leadName ?: null,
            ':desc' => $desc ?: null
        ]);
        $newId = $pdo->lastInsertId();

        // If a lead was assigned, ensure their role is TL
        if (!empty($leadId)) {
            $pdo->prepare("UPDATE employees SET role_id = 'TL', team_id = :tid, team_name = :tname WHERE id = :id OR employee_code = :c")->execute([
                ':tid' => $newId,
                ':tname' => $name,
                ':id' => $leadId,
                ':c' => $leadId
            ]);
            $pdo->prepare("UPDATE users SET role_id = 'TL' WHERE uid = :id OR employee_code = :c")->execute([
                ':id' => $leadId,
                ':c' => $leadId
            ]);
        }

        log_audit($pdo, $user['employee_code'] ?? $user['uid'] ?? 'system', $user['email'] ?? '', 'TEAM_CREATED', 'teams', $newId, [
            'name' => $name,
            'code' => $code
        ]);

        json_out([
            "success" => true,
            "message" => "Team '$name' created successfully.",
            "team_id" => $newId
        ], 201);
    }

    // -------------------------------------------------------------------------
    // PUT: Update Team (ADMIN, HR, OPS)
    // -------------------------------------------------------------------------
    if ($method === 'PUT') {
        $user = require_role($pdo, ['ADMIN', 'HR', 'OPS']);
        $id = intval($input['id'] ?? $_GET['id'] ?? 0);

        if ($id <= 0) {
            json_out(["success" => false, "error" => "Valid team ID is required."], 400);
        }

        $name = trim($input['name'] ?? '');
        $deptName = trim($input['department_name'] ?? $input['department'] ?? '');
        $leadId = trim($input['lead_employee_id'] ?? '');
        $leadName = trim($input['lead_name'] ?? '');
        $desc = trim($input['description'] ?? '');
        $status = strtoupper(trim($input['status'] ?? 'ACTIVE'));

        if (!empty($leadId) && empty($leadName)) {
            $lStmt = $pdo->prepare("SELECT full_name FROM employees WHERE id = :id OR employee_code = :c LIMIT 1");
            $lStmt->execute([':id' => $leadId, ':c' => $leadId]);
            $leadName = $lStmt->fetchColumn() ?: '';
        }

        $stmt = $pdo->prepare("
            UPDATE teams 
            SET name = COALESCE(NULLIF(:name, ''), name),
                department_name = COALESCE(NULLIF(:dept, ''), department_name),
                lead_employee_id = :lid,
                lead_name = :lname,
                description = :desc,
                status = :st
            WHERE id = :id
        ");
        $stmt->execute([
            ':name' => $name,
            ':dept' => $deptName,
            ':lid' => $leadId ?: null,
            ':lname' => $leadName ?: null,
            ':desc' => $desc ?: null,
            ':st' => in_array($status, ['ACTIVE', 'INACTIVE']) ? $status : 'ACTIVE',
            ':id' => $id
        ]);

        // Sync team members if lead changed
        if (!empty($leadId)) {
            $pdo->prepare("UPDATE employees SET team_id = :tid, team_name = :tname, team_lead_id = :lid, team_lead = :lname WHERE team_id = :tid")->execute([
                ':tid' => $id,
                ':tname' => $name ?: 'Team',
                ':lid' => $leadId,
                ':lname' => $leadName
            ]);
        }

        log_audit($pdo, $user['employee_code'] ?? $user['uid'] ?? 'system', $user['email'] ?? '', 'TEAM_UPDATED', 'teams', $id, $input);

        json_out([
            "success" => true,
            "message" => "Team updated successfully."
        ]);
    }

    // -------------------------------------------------------------------------
    // DELETE: Deactivate Team (ADMIN, HR)
    // -------------------------------------------------------------------------
    if ($method === 'DELETE') {
        $user = require_role($pdo, ['ADMIN', 'HR']);
        $id = intval($_GET['id'] ?? $input['id'] ?? 0);

        if ($id <= 0) {
            json_out(["success" => false, "error" => "Valid team ID is required."], 400);
        }

        $pdo->prepare("UPDATE teams SET status = 'INACTIVE' WHERE id = :id")->execute([':id' => $id]);

        log_audit($pdo, $user['employee_code'] ?? $user['uid'] ?? 'system', $user['email'] ?? '', 'TEAM_DEACTIVATED', 'teams', $id);

        json_out([
            "success" => true,
            "message" => "Team deactivated successfully."
        ]);
    }

    json_out(["success" => false, "error" => "Method not allowed."], 405);

} catch (\Throwable $e) {
    error_log("[Teams API Error] " . $e->getMessage());
    json_out(["success" => false, "error" => "Teams service error: " . $e->getMessage()], 500);
}
?>
