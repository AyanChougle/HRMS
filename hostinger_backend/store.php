<?php
// Shared storage for modules without their own table: expenses, assets, recruitment,
// training, performance, HR requests, policies, workflows, settings and the audit log.
// Every rule about who may read or change a record is enforced here.
require_once 'db.php';

const LEADS = ['ADMIN', 'HR', 'OPS', 'MANAGER', 'TL'];
const HRS = ['ADMIN', 'HR'];

// Settings everyone may read and HR may change
const CONFIG = ['companies', 'companySettings', 'designations', 'grades', 'jobLevels', 'costCenters', 'workLocations', 'leaveTypes', 'policies', 'expenseCategories', 'assetCategories', 'competencies', 'performanceCycles', 'trainingPrograms', 'trainers', 'workflowDefinitions', 'systemConfig', 'letterTemplates', 'organizationHistory'];
// Seen and changed by HR and admin only
const HR_ONLY = ['candidates', 'candidateScreenings', 'jobRequisitions', 'jobPositions', 'jobApplications', 'applicationStageHistory', 'interviews', 'interviewFeedback', 'jobOffers', 'employeeCompensations', 'compensationHistory', 'salaryHistory', 'employmentRecords', 'employmentHistory', 'probationRecords', 'promotions', 'transfers', 'hrCases', 'employeeExits', 'onboardingTasks', 'securityIncidents', 'vendors', 'assetMaintenance', 'assetReturns', 'qaBugs', 'qaTestRuns', 'payrollPeriods', 'payrollRecords', 'payrollSettings', 'payslipTemplates'];
// Belongs to one person. own: field holding that person. send: states the person may set themselves.
// lead: roles that may create or decide for people in their team. hide: the person cannot see it.
const OWNED = [
    'employeeRequests' => ['own' => 'employeeId', 'send' => ['SUBMITTED', 'CANCELLED'], 'lead' => HRS],
    'requestHistory' => ['own' => 'employeeId', 'send' => null, 'lead' => HRS, 'log' => true],
    'expenses' => ['own' => 'employeeId', 'send' => ['DRAFT', 'SUBMITTED', 'CANCELLED'], 'lead' => LEADS, 'hr_state' => ['PAID']],
    'expenseApprovals' => ['own' => 'employeeId', 'send' => [], 'lead' => LEADS, 'log' => true],
    'performanceGoals' => ['own' => 'employeeId', 'send' => ['NOT_STARTED', 'IN_PROGRESS', 'AT_RISK', 'COMPLETED'], 'lead' => LEADS, 'open' => true],
    'goalProgress' => ['own' => 'employeeId', 'send' => null, 'lead' => LEADS, 'log' => true],
    'performanceReviews' => ['own' => 'employeeId', 'send' => ['DRAFT', 'SELF_REVIEW_SUBMITTED'], 'lead' => LEADS, 'hr_state' => ['FINALIZED']],
    'performanceFeedback' => ['own' => 'employeeId', 'send' => [], 'lead' => LEADS],
    'oneOnOneMeetings' => ['own' => 'employeeId', 'send' => ['SCHEDULED', 'COMPLETED', 'CANCELLED'], 'lead' => LEADS],
    'developmentPlans' => ['own' => 'employeeId', 'send' => ['IN_PROGRESS', 'COMPLETED'], 'lead' => LEADS, 'open' => true],
    'performanceImprovementPlans' => ['own' => 'employeeId', 'send' => [], 'lead' => LEADS],
    'appraisalRecommendations' => ['own' => 'employeeId', 'send' => [], 'lead' => LEADS, 'hide' => true, 'hr_state' => ['APPROVED', 'IMPLEMENTED']],
    'assets' => ['own' => 'currentEmployeeId', 'send' => [], 'lead' => ['ADMIN', 'HR', 'OPS']],
    'assetAssignments' => ['own' => 'employeeId', 'send' => [], 'lead' => ['ADMIN', 'HR', 'OPS']],
    'certifications' => ['own' => 'employeeId', 'send' => ['VALID', 'EXPIRED', 'PENDING'], 'lead' => HRS],
    'trainingRecords' => ['own' => 'employeeId', 'send' => ['IN_PROGRESS', 'COMPLETED'], 'lead' => LEADS],
    'trainees' => ['own' => 'employeeId', 'send' => [], 'lead' => LEADS],
    'policyAcknowledgements' => ['own' => 'employeeId', 'send' => null, 'lead' => HRS, 'log' => true],
    'grievances' => ['own' => 'submittedByEmployeeId', 'send' => ['SUBMITTED', 'OPEN', 'NEW'], 'lead' => HRS, 'private' => true],
    'employeeDocuments' => ['own' => 'employeeId', 'send' => ['ACTIVE', 'PENDING', 'SUBMITTED'], 'lead' => HRS, 'private' => true],
    'documents' => ['own' => 'employeeId', 'send' => ['ACTIVE'], 'lead' => HRS, 'private' => true],
    'documentRequests' => ['own' => 'employeeId', 'send' => ['PENDING', 'SUBMITTED'], 'lead' => HRS, 'private' => true],
    'employeeLetters' => ['own' => 'employeeId', 'send' => [], 'lead' => HRS, 'private' => true],
    'employeeHistory' => ['own' => 'employeeId', 'send' => null, 'lead' => LEADS, 'log' => true],
    'approvalTasks' => ['own' => 'employeeId', 'send' => ['PENDING'], 'lead' => LEADS],
    'workflowInstances' => ['own' => 'initiatedBy', 'send' => ['IN_PROGRESS'], 'lead' => LEADS],
    'workflowHistory' => ['own' => 'actorId', 'send' => null, 'lead' => LEADS, 'log' => true],
    'employeePresence' => ['own' => 'employeeId', 'send' => null, 'lead' => LEADS, 'open' => true]
];
// Decision fields: the person a record is about can never fill these in
const DECISION = ['approvedBy', 'approvedAt', 'approverComments', 'rejectedBy', 'rejectedAt', 'paidBy', 'paidAt', 'resolvedBy', 'resolvedAt', 'managerAssessment', 'overallRating', 'ratingLabel', 'hrNotes', 'finalizedBy', 'finalizedAt', 'generatedDocumentUrl', 'reviewedBy'];
const CLOSED = ['APPROVED', 'PAID', 'REJECTED', 'COMPLETED', 'FINALIZED', 'RESOLVED', 'CLOSED', 'MANAGER_REVIEW_SUBMITTED'];
const LOGS = ['auditLogs', 'securityEvents'];
const NOTES = 'notifications'; // anyone may send one, only the receiver sees it

$me = require_authenticated_user($pdo);
$role = $me['role_id'];
$mine = $me['employee_id'];
$isHr = in_array($role, HRS, true);

function secret_doc($c, $id) { return $c === 'companySettings' && $id === 'emailGateway'; }

function may_lead($rule) {
    global $pdo, $me;
    return function ($owner) use ($rule, $pdo, $me) {
        static $seen = [];
        if (!in_array($me['role_id'], $rule['lead'], true)) return false;
        if ($me['role_id'] === 'ADMIN') return true;
        if ($owner === $me['employee_id']) return false; // no deciding on your own records
        if ($owner === null || $owner === '') return in_array($me['role_id'], ['HR', 'OPS'], true);
        return $seen[$owner] ??= can_view($pdo, $me, $owner);
    };
}

function out_doc($r) {
    $d = json_decode($r['data'], true) ?: [];
    $f = OWNED[$r['collection']]['own'] ?? null;
    if ($f && $r['owner_id']) $d[$f] = $r['owner_id']; // follows a changed employee code
    return ['id' => $r['doc_id'], 'data' => $d ?: new stdClass()];
}

function read_docs($c, $id = null) {
    global $pdo, $me, $role, $mine, $isHr;
    $sql = "SELECT s.collection, s.doc_id, s.owner_id, s.data FROM app_documents s"; $p = [$c]; $w = "s.collection = ?";
    if ($c === NOTES) { $w .= " AND s.owner_id = ? AND s.created_at > NOW() - INTERVAL 90 DAY"; $p[] = $mine; }
    elseif (in_array($c, CONFIG, true)) { if ($role !== 'ADMIN' && $c === 'companySettings') $w .= " AND s.doc_id <> 'emailGateway'"; }
    elseif (in_array($c, HR_ONLY, true) || in_array($c, LOGS, true) || $c === 'securitySettings') { if (!$isHr) return []; }
    elseif (isset(OWNED[$c])) {
        $rule = OWNED[$c];
        $see = $isHr || (in_array($role, ['OPS', 'COMPLIANCE'], true) && empty($rule['private']) && in_array('OPS', $rule['lead'], true));
        if (!$see) {
            $or = ["s.owner_id = ?"]; $q = [$mine];
            if (!empty($rule['hide'])) { $or = ['s.created_by = ?']; }
            else { $or[] = 's.created_by = ?'; $q[] = $mine; }
            if (in_array($role, $rule['lead'], true)) {
                [$sc, $sp] = scope_sql($me);
                $or[] = "s.owner_id IN (SELECT e.id FROM employees e WHERE $sc AND e.id <> ?)";
                $q = array_merge($q, $sp, [$mine]);
            }
            $w .= " AND (" . implode(' OR ', $or) . ")";
            $p = array_merge($p, $q);
        } elseif (!empty($rule['hide']) && $role !== 'ADMIN') { $w .= " AND (s.owner_id IS NULL OR s.owner_id <> ?)"; $p[] = $mine; }
    } else deny("This data is not available.");
    if ($id !== null) { $w .= " AND s.doc_id = ?"; $p[] = $id; }
    return db_all($pdo, "$sql WHERE $w ORDER BY s.created_at, s.doc_id LIMIT 5000", $p);
}

/** Returns an error message, or null when the change is allowed. Sets the owner of the record. */
function check_write($c, $id, $old, &$data, $delete, &$owner) {
    global $pdo, $me, $role, $mine, $isHr;
    $owner = $old['owner_id'] ?? null;
    if (in_array($c, LOGS, true)) {
        if ($old || $delete) return "Log entries cannot be changed.";
        $data = array_merge($data, ['actorUserId' => $mine, 'actorEmail' => $me['email'], 'actorName' => $me['display_name'], 'actorRole' => $role, 'timestamp' => gmdate('Y-m-d\TH:i:s.000\Z')]);
        return null;
    }
    if ($c === NOTES) {
        if ($old || $delete) return $owner === $mine ? null : "You cannot change this notification.";
        $e = find_employee($pdo, is_scalar($data['employeeId'] ?? null) ? $data['employeeId'] : '');
        if (!$e) return "The person to notify was not found.";
        $owner = $data['employeeId'] = $e['id'];
        $data = array_merge($data, ['senderId' => $mine, 'senderName' => $me['display_name'], 'read' => false]);
        return null;
    }
    if ($c === 'systemConfig' || $c === 'securitySettings' || secret_doc($c, $id)) return $role === 'ADMIN' ? null : "Only an admin can change this.";
    if (in_array($c, CONFIG, true) || in_array($c, HR_ONLY, true)) return $isHr ? null : "Only HR or an admin can change this.";
    if (!isset(OWNED[$c])) return "This data is not available.";

    $rule = OWNED[$c]; $f = $rule['own'];
    if (array_key_exists($f, $data) && $data[$f]) {
        $e = find_employee($pdo, is_scalar($data[$f]) ? $data[$f] : '');
        if (!$e && !empty($data['employeeCode'])) $e = find_employee($pdo, $data['employeeCode']);
        if ($e) $data[$f] = $e['id'];
    }
    $moves = $c === 'assets'; // an asset passes from person to person
    if (!$old || $moves) $owner = array_key_exists($f, $data) ? ($data[$f] ?: null) : ($old['owner_id'] ?? null);
    elseif (array_key_exists($f, $data)) $data[$f] = $old['owner_id'];
    if (!empty($rule['log']) && ($old || $delete)) return $role === 'ADMIN' && $delete ? null : "History cannot be changed.";

    $lead = may_lead($rule);
    if ($c !== 'employeePresence' && $lead($old ? $old['owner_id'] : $owner) && (!$moves || $lead($owner))) {
        $st = strtoupper((string)($data['status'] ?? ''));
        if (!$isHr && in_array($st, $rule['hr_state'] ?? [], true)) return "Only HR or an admin can do this.";
        if ($delete && !$isHr) return "Only HR or an admin can delete this.";
        return null;
    }
    if (($owner ?? $mine) !== $mine) return "You cannot change this record.";
    $owner = $mine;
    if ($rule['send'] === []) return "You cannot change this record.";
    $was = $old ? strtoupper((string)(json_decode($old['data'], true)['status'] ?? '')) : '';
    if ($old && empty($rule['open']) && in_array($was, CLOSED, true)) return "This record is closed.";
    if ($delete) return null;
    if (!$old) $data[$f] = $mine;
    if (isset($data['status']) && is_array($rule['send']) && !in_array(strtoupper((string)$data['status']), $rule['send'], true)) return "You cannot set this status yourself.";
    foreach (DECISION as $k) if (!empty($data[$k])) return "Only the reviewer can fill this in.";
    return null;
}

if ($_SERVER['REQUEST_METHOD'] === 'GET') {
    $c = (string)($_GET['c'] ?? '');
    if (isset($_GET['id'])) { $r = read_docs($c, (string)$_GET['id']); json_out(["success" => true, "doc" => $r ? out_doc($r[0]) : null]); }
    json_out(["success" => true, "docs" => array_map('out_doc', read_docs($c))]);
}
if ($_SERVER['REQUEST_METHOD'] !== 'POST') json_out(["success" => false, "error" => "Method not supported."], 405);

$in = get_json_input();
$ops = isset($in['ops']) && is_array($in['ops']) ? $in['ops'] : [$in];
if (count($ops) > 500) json_out(["success" => false, "error" => "Too many changes at once."], 400);
$skipBad = !empty($in['import']); // moving old browser data: keep what is allowed, skip the rest
$full = [];
if ($skipBad) foreach (CONFIG as $c) if (db_row($pdo, "SELECT 1 FROM app_documents WHERE collection = ? LIMIT 1", [$c])) $full[$c] = true; // settings already saved on the server win
// Two people saving at the same moment can block each other for an instant, so try again
for ($try = 1; ; $try++) {
    $done = 0; $skipped = 0;
    $pdo->exec("SET TRANSACTION ISOLATION LEVEL READ COMMITTED");
    $pdo->beginTransaction();
    try {
        foreach ($ops as $o) {
            $c = (string)($o['c'] ?? ''); $id = (string)($o['id'] ?? ''); $data = is_array($o['data'] ?? null) ? $o['data'] : [];
            $delete = ($o['op'] ?? 'set') === 'delete';
            if ($id === '' || strlen($id) > 190) { $err = "A record ID is missing."; }
            else {
                unset($data['id']);
                $old = db_row($pdo, "SELECT * FROM app_documents WHERE collection = ? AND doc_id = ? FOR UPDATE", [$c, $id]);
                $owner = null;
                $err = $skipBad && ($old || isset($full[$c]) || in_array($c, LOGS, true)) ? 'exists' : ($delete && !$old ? null : check_write($c, $id, $old, $data, $delete, $owner));
            }
            if ($err !== null) {
                if ($skipBad) { $skipped++; continue; }
                $pdo->rollBack();
                json_out(["success" => false, "error" => $err, "code" => "FORBIDDEN"], 403);
            }
            if ($delete) db_run($pdo, "DELETE FROM app_documents WHERE collection = ? AND doc_id = ?", [$c, $id]);
            else {
                $prev = $old ? (json_decode($old['data'], true) ?: []) : [];
                // Replacing a record outright is only for people who may decide on it
                if ($old && (!empty($o['merge']) || !$isHr)) $data = array_merge($prev, $data);
                $json = json_encode($data, JSON_UNESCAPED_UNICODE | JSON_INVALID_UTF8_SUBSTITUTE);
                if (strlen($json) > 2000000) { $pdo->rollBack(); json_out(["success" => false, "error" => "This record is too large."], 400); }
                if ($old) db_run($pdo, "UPDATE app_documents SET data = ?, owner_id = ?, updated_at = NOW() WHERE collection = ? AND doc_id = ?", [$json, $owner, $c, $id]);
                else db_run($pdo, "INSERT INTO app_documents (collection, doc_id, owner_id, data, created_by, created_at, updated_at) VALUES (?,?,?,?,?,NOW(),NOW())", [$c, $id, $owner, $json, $mine]);
            }
            $done++;
        }
        $pdo->commit();
        break;
    } catch (PDOException $e) {
        if ($pdo->inTransaction()) $pdo->rollBack();
        if ($try >= 4 || !in_array((int)($e->errorInfo[1] ?? 0), [1213, 1062, 1205], true)) throw $e;
        usleep(50000 * $try);
    }
}
json_out(["success" => true, "saved" => $done, "skipped" => $skipped]);
