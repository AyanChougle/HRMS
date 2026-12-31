<?php
// ==============================================================================
// DIALLO HRMS — ANNOUNCEMENTS & NOTICE BOARD MASTER API
// Server-Side Role-Based Broadcasting & MySQL Persistence
// ==============================================================================

require_once 'db.php';

header('Content-Type: application/json');

$method = $_SERVER['REQUEST_METHOD'];
$action = strtolower(trim($_GET['action'] ?? ''));
$input = get_json_input();

if (empty($action) && isset($input['action'])) {
    $action = strtolower(trim($input['action']));
}

try {
    $currentUser = get_current_user_or_null($pdo);
    if (!$currentUser) {
        json_out(["success" => false, "error" => "Authentication required."], 401);
    }
    $userRole = canonical_role($currentUser['role_id']);
    $userUid = $currentUser['employee_id'];
    $userDept = $currentUser['department'] ?? '';

    // -------------------------------------------------------------------------
    // GET: List Announcements
    // -------------------------------------------------------------------------
    if ($method === 'GET') {
        $type = trim($_GET['type'] ?? '');
        $priority = trim($_GET['priority'] ?? '');

        $sql = "SELECT * FROM announcements WHERE 1=1";
        $params = [];

        // Department & Audience scoping for non-privileged staff
        if (!in_array($userRole, ['ADMIN', 'HR', 'OPS', 'SUPER_ADMIN', 'COMPANY_ADMIN'])) {
            $sql .= " AND (target_department IS NULL OR target_department IN ('', 'All', 'All Departments') OR target_department = :dept)";
            $params[':dept'] = $userDept;
        }

        if (!empty($type) && $type !== 'All') {
            $sql .= " AND type = :t";
            $params[':t'] = $type;
        }

        if (!empty($priority) && $priority !== 'All') {
            $sql .= " AND priority = :p";
            $params[':p'] = $priority;
        }

        $sql .= " AND (expires_at IS NULL OR expires_at >= CURDATE())";
        $sql .= " ORDER BY (priority = 'URGENT') DESC, created_at DESC";
        $stmt = $pdo->prepare($sql);
        $stmt->execute($params);
        $announcements = $stmt->fetchAll();

        json_out([
            "success" => true,
            "count" => count($announcements),
            "announcements" => $announcements
        ]);
    }

    // -------------------------------------------------------------------------
    // DELETE: Delete Announcement (ADMIN, HR, OPS)
    // -------------------------------------------------------------------------
    if ($method === 'DELETE' || ($method === 'POST' && $action === 'delete')) {
        $isPrivileged = in_array($userRole, ['ADMIN', 'HR', 'OPS', 'SUPER_ADMIN', 'COMPANY_ADMIN']);
        if (!$isPrivileged) {
            json_out(["success" => false, "error" => "Unauthorized."], 403);
        }

        $id = intval($_GET['id'] ?? $input['id'] ?? 0);
        if (!$id) {
            json_out(["success" => false, "error" => "Announcement ID is required."], 400);
        }

        $stmt = $pdo->prepare("DELETE FROM announcements WHERE id = :id");
        $stmt->execute([':id' => $id]);

        json_out(["success" => true, "message" => "Announcement deleted successfully."]);
    }


    // -------------------------------------------------------------------------
    // POST: Broadcast / Create Announcement (ADMIN, HR, OPS)
    // -------------------------------------------------------------------------
    if ($method === 'POST') {
        $isPrivileged = in_array($userRole, ['ADMIN', 'HR', 'OPS', 'SUPER_ADMIN', 'COMPANY_ADMIN']);
        if (!$isPrivileged) {
            json_out(["success" => false, "error" => "Unauthorized: Only HR, Admin, or Ops managers can post announcements."], 403);
        }

        $title = trim($input['title'] ?? '');
        $content = trim($input['content'] ?? '');
        $type = trim($input['type'] ?? 'GENERAL');
        $priority = trim($input['priority'] ?? 'NORMAL');
        $targetAudience = trim($input['target_audience'] ?? $input['targetAudience'] ?? 'ALL');
        $targetDept = trim($input['target_department'] ?? $input['targetDepartment'] ?? 'All');
        $authorName = $currentUser['display_name'] ?: 'HR';
        $expiresAt = !empty($input['expires_at']) ? $input['expires_at'] : null;

        if (empty($title) || empty($content)) {
            json_out(["success" => false, "error" => "Announcement title and content are required."], 400);
        }

        $stmt = $pdo->prepare("
            INSERT INTO announcements (
                company_id, title, content, type, priority, target_audience, target_department, author_name, author_id, expires_at
            ) VALUES (
                :company, :title, :content, :type, :priority, :audience, :dept, :author, :aid, :exp
            )
        ");
        $stmt->execute([
            ':company' => setting($pdo, 'company', 'id'),
            ':title' => $title,
            ':content' => $content,
            ':type' => $type,
            ':priority' => $priority,
            ':audience' => $targetAudience,
            ':dept' => $targetDept,
            ':author' => $authorName,
            ':aid' => $userUid,
            ':exp' => $expiresAt
        ]);

        $newId = $pdo->lastInsertId();

        json_out([
            "success" => true,
            "id" => $newId,
            "message" => "Announcement broadcast successfully."
        ], 201);
    }

} catch (\Throwable $e) {
    fail_server($e, "Announcements");
}
