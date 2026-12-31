<?php
require_once 'db.php';

$method = $_SERVER['REQUEST_METHOD'];
$input = get_json_input();
$action = $_GET['action'] ?? $input['action'] ?? '';
$me = require_authenticated_user($pdo);

/** Paid leave days a person earns in a year, from the leave settings and their time in the company. */
function entitlement($pdo, $emp, $year) {
    $join = $emp['date_of_joining'] ?? null;
    if (!$join || $join === '0000-00-00') return 0.0;
    $asOf = min(new DateTime("$year-12-31"), max(new DateTime('today'), new DateTime("$year-01-01")));
    $j = new DateTime($join);
    if ($j > $asOf) return 0.0;
    $gap = $j->diff($asOf);
    $months = $gap->y * 12 + $gap->m;
    $days = 0.0;
    foreach (setting($pdo, 'leave', 'tiers') as $tier) if ($months >= $tier['afterMonths']) $days = (float)$tier['daysPerYear'];
    return $days;
}

/** The paid leave balance row. Made from the joining date if missing, and raised when the person earns more. Amounts set by HR are left alone. */
function paid_balance($pdo, $emp, $year, $lock = false) {
    $find = fn() => db_row($pdo, "SELECT * FROM leave_balances WHERE employee_id = ? AND year = ? AND (leave_type LIKE '%Paid Leave%' OR leave_type = 'PL') AND leave_type NOT LIKE '%Unpaid%' ORDER BY (leave_type = ?) DESC, id LIMIT 1" . ($lock ? ' FOR UPDATE' : ''), [$emp['id'], $year, PL_TYPE]);
    $b = $find();
    $due = entitlement($pdo, $emp, $year);
    if (!$b) {
        db_run($pdo, "INSERT IGNORE INTO leave_balances (employee_id, leave_type, year, total_credited, used, available, source) VALUES (?,?,?,?,0,?,'AUTO')", [$emp['id'], PL_TYPE, $year, $due, $due]);
        return $find();
    }
    if ($b['source'] === 'AUTO' && $due > (float)$b['total_credited']) {
        db_run($pdo, "UPDATE leave_balances SET available = available + ?, total_credited = ? WHERE id = ?", [$due - $b['total_credited'], $due, $b['id']]);
        return $find();
    }
    return $b;
}

function move_balance($pdo, $balanceId, $days) {
    db_run($pdo, "UPDATE leave_balances SET used = GREATEST(0, used + ?), available = LEAST(GREATEST(total_credited, available), GREATEST(0, available - ?)) WHERE id = ?", [$days, $days, $balanceId]);
}

function leave_overlap($pdo, $empId, $from, $to, $except = 0) {
    return db_row($pdo, "SELECT start_date, end_date FROM leave_applications WHERE employee_id = ? AND status IN ('PENDING','APPROVED') AND start_date <= ? AND end_date >= ? AND id <> ? LIMIT 1", [$empId, $to, $from, $except]);
}

/** Check the dates and count the days. Stops with a clear message if something is wrong. */
function read_dates($pdo, $input, $empId) {
    $from = to_date($input['start_date'] ?? '');
    $to = to_date($input['end_date'] ?? '', $from);
    if (!$from || !$to) json_out(["success" => false, "error" => "Choose a valid start and end date."], 400);
    if ($to < $from) json_out(["success" => false, "error" => "The end date is before the start date."], 400);
    if (substr($from, 0, 4) !== substr($to, 0, 4)) json_out(["success" => false, "error" => "Leave that crosses into a new year needs one request per year."], 400);
    $half = !empty($input['is_half_day']);
    if ($half && $from !== $to) json_out(["success" => false, "error" => "A half day must be a single date."], 400);
    $n = count(working_days($pdo, $from, $to));
    if (!$n) json_out(["success" => false, "error" => "These dates are all holidays or weekly offs."], 400);
    if ($o = leave_overlap($pdo, $empId, $from, $to)) json_out(["success" => false, "error" => "Leave already exists from {$o['start_date']} to {$o['end_date']}."], 409);
    return [$from, $to, $half ? 0.5 : (float)$n, $half];
}

/** Record already-approved leave and take it off the balance in one step. */
function record_approved($pdo, $me, $emp, $input, $days, $from, $to, $half, $strict) {
    $type = trim((string)($input['leave_type'] ?? '')) ?: PL_TYPE;
    $pdo->beginTransaction();
    try {
        $bal = null;
        if (!is_unpaid_leave($type)) {
            $bal = paid_balance($pdo, $emp, (int)substr($from, 0, 4), true);
            if ($strict && (float)$bal['available'] < $days) { $pdo->rollBack(); json_out(["success" => false, "error" => "Not enough paid leave: " . (float)$bal['available'] . " day(s) left, $days needed."], 400); }
            move_balance($pdo, $bal['id'], $days);
        }
        db_run($pdo, "INSERT INTO leave_applications (employee_id, employee_code, employee_name, department, leave_type, start_date, end_date, days_count, is_half_day, reason, status, approved_by_id, approved_by_name, reviewed_at, balance_id) VALUES (?,?,?,?,?,?,?,?,?,?,'APPROVED',?,?,NOW(),?)",
            [$emp['id'], $emp['employee_code'], $emp['full_name'], $emp['department'], $type, $from, $to, $days, $half ? 1 : 0, trim((string)($input['reason'] ?? '')) ?: 'Recorded by HR', $me['employee_id'], reviewer_label($me), $bal['id'] ?? null]);
        $id = $pdo->lastInsertId();
        $pdo->commit();
    } catch (\Throwable $e) { if ($pdo->inTransaction()) $pdo->rollBack(); throw $e; }
    $b = $bal ? db_row($pdo, "SELECT * FROM leave_balances WHERE id = ?", [$bal['id']]) : null;
    log_audit($pdo, $me['employee_id'], $me['email'], 'LEAVE_RECORDED', 'leave_applications', $id, ['days' => $days]);
    json_out(["success" => true, "id" => $id, "employee_code" => $emp['employee_code'], "days_count" => $days, "start_date" => $from, "end_date" => $to, "new_available" => $b['available'] ?? null, "new_used" => $b['used'] ?? null, "message" => "Leave recorded for {$emp['full_name']}."]);
}

if ($method === 'GET') {
    $year = (int)($_GET['year'] ?? 0) ?: (int)date('Y');
    if ($year < 2020 || $year > 2100) json_out(["success" => false, "error" => "Invalid year."], 400);
    $who = trim($_GET['employee_id'] ?? '') ?: trim($_GET['employee_code'] ?? '');

    if ($action === 'balances') {
        $emp = find_employee($pdo, $who ?: $me['employee_id']);
        if (!$emp || !can_view($pdo, $me, $emp['id'])) json_out(["success" => false, "error" => "Employee not found."], 404);
        paid_balance($pdo, $emp, $year);
        json_out(["success" => true, "balances" => db_all($pdo, "SELECT * FROM leave_balances WHERE employee_id = ? AND year = ? ORDER BY (leave_type = ?) DESC, leave_type", [$emp['id'], $year, PL_TYPE]),
            "joining_date_missing" => empty($emp['date_of_joining'])]);
    }

    [$scope, $p] = scope_sql($me);
    $dept = trim($_GET['department'] ?? '');
    $deptSql = '';
    if ($dept !== '' && strpos($dept, 'All') !== 0) { $deptSql = " AND e.department = ?"; $p[] = $dept; }

    if ($action === 'all_balances' || $action === 'eligible_pl_history' || $action === 'get_eligible_employees_pl_history') {
        $people = db_all($pdo, "SELECT e.* FROM employees e WHERE $scope$deptSql AND e.employment_status NOT IN ('INACTIVE','RESIGNED','TERMINATED') ORDER BY e.employee_code", $p);
        $out = [];
        foreach ($people as $e) {
            paid_balance($pdo, $e, $year);
            foreach (db_all($pdo, "SELECT * FROM leave_balances WHERE employee_id = ? AND year = ? ORDER BY leave_type", [$e['id'], $year]) as $b) {
                $row = $b + ['employee_name' => $e['full_name'], 'employee_code' => $e['employee_code'], 'department' => $e['department'], 'designation' => $e['designation'], 'date_of_joining' => $e['date_of_joining'], 'employment_status' => $e['employment_status']];
                if ($action === 'all_balances') { $out[] = $row; continue; }
                if ($b['leave_type'] !== PL_TYPE || (float)$b['total_credited'] <= 0) continue;
                $row['balance_id'] = $b['id'];
                $row['balance_updated_at'] = $b['updated_at'];
                $row['leaves'] = db_all($pdo, "SELECT id, employee_id, employee_code, leave_type, start_date, end_date, days_count, is_half_day, reason, status, approved_by_name, reviewed_at, created_at FROM leave_applications WHERE employee_id = ? AND status = 'APPROVED' AND leave_type NOT REGEXP 'LWP|Unpaid|Without|Loss' AND start_date BETWEEN ? AND ? ORDER BY start_date", [$e['id'], "$year-01-01", "$year-12-31"]);
                $row['leave_count'] = array_sum(array_map(fn($l) => (float)$l['days_count'], $row['leaves']));
                $out[] = $row;
            }
        }
        json_out($action === 'all_balances' ? ["success" => true, "count" => count($out), "balances" => $out] : ["success" => true, "year" => $year, "count" => count($out), "eligible_employees" => $out]);
    }

    $sql = "SELECT l.* FROM leave_applications l JOIN employees e ON e.id = l.employee_id WHERE $scope$deptSql";
    if ($who !== '') { $e = find_employee($pdo, $who); $sql .= " AND l.employee_id = ?"; $p[] = $e['id'] ?? $who; }
    $st = trim($_GET['status'] ?? '');
    if ($st !== '' && strpos($st, 'All') !== 0) { $sql .= " AND l.status = ?"; $p[] = strtoupper($st); }
    json_out(["success" => true, "leaves" => db_all($pdo, "$sql ORDER BY l.created_at DESC, l.id DESC", $p)]);
}

if ($method !== 'POST') json_out(["success" => false, "error" => "Method not supported."], 405);

if ($action === 'review') {
    $new = strtoupper(trim((string)($input['status'] ?? '')));
    if (!in_array($new, ['APPROVED', 'REJECTED'], true)) json_out(["success" => false, "error" => "Choose approve or reject."], 400);
    $pdo->beginTransaction();
    try {
        $l = db_row($pdo, "SELECT * FROM leave_applications WHERE id = ? FOR UPDATE", [(int)($input['id'] ?? 0)]);
        $stop = function ($m, $c = 400) use ($pdo) { $pdo->rollBack(); json_out(["success" => false, "error" => $m], $c); };
        if (!$l) $stop("Leave request not found.", 404);
        if (!can_approve($pdo, $me, $l['employee_id'])) $stop($l['employee_id'] === $me['employee_id'] ? "You cannot approve your own leave." : "This person is not in your team.", 403);
        if ($l['status'] === $new) { $pdo->rollBack(); json_out(["success" => true, "message" => "Already " . strtolower($new) . "."]); }
        if ($l['status'] === 'CANCELLED' || ($l['status'] === 'REJECTED' && $new === 'APPROVED' && leave_overlap($pdo, $l['employee_id'], $l['start_date'], $l['end_date'], $l['id']))) $stop("This request can no longer be changed.");
        $days = (float)$l['days_count'];
        $bid = $l['balance_id'];
        if (!is_unpaid_leave($l['leave_type'])) {
            $emp = find_employee($pdo, $l['employee_id']);
            $bal = paid_balance($pdo, $emp, (int)substr($l['start_date'], 0, 4), true);
            if ($new === 'APPROVED') {
                if ((float)$bal['available'] < $days) $stop("Not enough paid leave: " . (float)$bal['available'] . " day(s) left, $days requested. Ask them to apply for unpaid leave.");
                move_balance($pdo, $bal['id'], $days);
                $bid = $bal['id'];
            } elseif ($l['status'] === 'APPROVED') { move_balance($pdo, $bid ?: $bal['id'], -$days); $bid = null; }
        }
        db_run($pdo, "UPDATE leave_applications SET status = ?, approved_by_id = ?, approved_by_name = ?, rejection_reason = ?, reviewed_at = NOW(), balance_id = ? WHERE id = ?", [$new, $me['employee_id'], reviewer_label($me), $new === 'REJECTED' ? (trim((string)($input['rejection_reason'] ?? '')) ?: 'Rejected') : null, $bid, $l['id']]);
        $pdo->commit();
    } catch (\Throwable $e) { if ($pdo->inTransaction()) $pdo->rollBack(); throw $e; }
    log_audit($pdo, $me['employee_id'], $me['email'], 'LEAVE_' . $new, 'leave_applications', $l['id']);
    json_out(["success" => true, "message" => "Leave " . strtolower($new) . "."]);
}

if ($action === 'cancel') {
    $pdo->beginTransaction();
    try {
        $l = db_row($pdo, "SELECT * FROM leave_applications WHERE id = ? FOR UPDATE", [(int)($input['id'] ?? 0)]);
        $stop = function ($m, $c = 400) use ($pdo) { $pdo->rollBack(); json_out(["success" => false, "error" => $m], $c); };
        if (!$l) $stop("Leave request not found.", 404);
        $own = $l['employee_id'] === $me['employee_id'];
        if (!$own && !is_hr($me)) $stop("You cannot cancel this request.", 403);
        if (!in_array($l['status'], ['PENDING', 'APPROVED'], true)) $stop("This request is already closed.");
        if ($own && !is_hr($me) && $l['status'] === 'APPROVED' && $l['start_date'] <= date('Y-m-d')) $stop("This leave has already started. Please ask HR to change it.");
        if ($l['status'] === 'APPROVED' && !is_unpaid_leave($l['leave_type'])) {
            $bid = $l['balance_id'] ?: paid_balance($pdo, find_employee($pdo, $l['employee_id']), (int)substr($l['start_date'], 0, 4), true)['id'];
            move_balance($pdo, $bid, -(float)$l['days_count']);
        }
        db_run($pdo, "UPDATE leave_applications SET status = 'CANCELLED', balance_id = NULL WHERE id = ?", [$l['id']]);
        $pdo->commit();
    } catch (\Throwable $e) { if ($pdo->inTransaction()) $pdo->rollBack(); throw $e; }
    log_audit($pdo, $me['employee_id'], $me['email'], 'LEAVE_CANCELLED', 'leave_applications', $l['id']);
    json_out(["success" => true, "message" => "Leave cancelled."]);
}

if (in_array($action, ['record_paid_leave', 'record_old_leave', 'set_balance', 'init_all_balances', 'bulk_import_balances'], true)) {
    if (!is_hr($me)) deny("Only HR or an admin can change leave balances.");

    if ($action === 'init_all_balances') {
        $year = (int)($input['year'] ?? date('Y'));
        if ($year < 2020 || $year > 2100) json_out(["success" => false, "error" => "Invalid year."], 400);
        $n = 0; $none = 0;
        foreach (db_all($pdo, "SELECT * FROM employees WHERE employment_status NOT IN ('INACTIVE','RESIGNED','TERMINATED')") as $e) { paid_balance($pdo, $e, $year); $n++; if (!$e['date_of_joining']) $none++; }
        json_out(["success" => true, "count" => $n, "message" => "Paid leave for $year is set for $n people from their joining dates." . ($none ? " $none have no joining date and got 0 days." : '')]);
    }
    if ($action === 'bulk_import_balances') $rows = is_array($input['records'] ?? null) ? $input['records'] : [];
    elseif ($action === 'set_balance') $rows = [$input];
    else $rows = null;

    if ($rows !== null) {
        $n = 0; $skipped = [];
        $pdo->beginTransaction();
        try {
            foreach ($rows as $r) {
                $key = trim((string)($r['employee_code'] ?? $r['employee_id'] ?? ''));
                $e = find_employee($pdo, $key);
                if (!$e) { if ($key !== '') $skipped[] = $key; continue; }
                $type = trim((string)($r['leave_type'] ?? '')) ?: PL_TYPE;
                if (in_array(strtolower($type), ['paid leave', 'pl', strtolower(PL_TYPE)], true)) $type = PL_TYPE;
                $year = (int)($r['year'] ?? date('Y'));
                $c = max(0, (float)($r['total_credited'] ?? $r['credited'] ?? 0)); $u = max(0, (float)($r['used'] ?? 0));
                $a = isset($r['available']) && is_numeric($r['available']) ? max(0, (float)$r['available']) : max(0, $c - $u);
                $old = db_row($pdo, "SELECT id FROM leave_balances WHERE employee_id = ? AND leave_type = ? AND year = ?", [$e['id'], $type, $year]);
                if ($old) db_run($pdo, "UPDATE leave_balances SET total_credited = ?, used = ?, available = ?, source = 'MANUAL' WHERE id = ?", [$c, $u, $a, $old['id']]);
                else db_run($pdo, "INSERT INTO leave_balances (employee_id, leave_type, year, total_credited, used, available) VALUES (?,?,?,?,?,?)", [$e['id'], $type, $year, $c, $u, $a]);
                $n++;
            }
            $pdo->commit();
        } catch (\Throwable $e) { if ($pdo->inTransaction()) $pdo->rollBack(); throw $e; }
        if (!$n) json_out(["success" => false, "error" => $skipped ? "Employee not found: " . implode(', ', $skipped) : "No records were given."], 400);
        log_audit($pdo, $me['employee_id'], $me['email'], 'LEAVE_BALANCE_SET', 'leave_balances', $n . ' rows');
        json_out(["success" => true, "count" => $n, "skipped" => $skipped, "message" => "Saved $n balance(s)." . ($skipped ? " Not found: " . implode(', ', $skipped) : '')]);
    }

    $emp = find_employee($pdo, ($input['employee_id'] ?? '') ?: ($input['employee_code'] ?? ''));
    if (!$emp) json_out(["success" => false, "error" => "Choose an employee."], 400);
    [$from, $to, $days, $half] = read_dates($pdo, $input, $emp['id']);
    // HR may enter the day count for old leave, because past rules can differ
    if (isset($input['days_count']) && is_numeric($input['days_count'])) {
        $given = (float)$input['days_count'];
        if ($given <= 0 || $given > (strtotime($to) - strtotime($from)) / 86400 + 1) json_out(["success" => false, "error" => "The number of days does not fit these dates."], 400);
        $days = $given;
    }
    record_approved($pdo, $me, $emp, $input, $days, $from, $to, $half, true);
}

if ($action !== '' && $action !== 'apply') json_out(["success" => false, "error" => "Unknown leave action."], 400);

// New request. HR may apply on someone's behalf.
$emp = find_employee($pdo, is_hr($me) ? (($input['employee_id'] ?? '') ?: $me['employee_id']) : $me['employee_id']);
$reason = trim((string)($input['reason'] ?? ''));
if (!$emp || $reason === '') json_out(["success" => false, "error" => "A reason is required."], 400);
[$from, $to, $days, $half] = read_dates($pdo, $input, $emp['id']);
$type = is_unpaid_leave($input['leave_type'] ?? '') ? 'Unpaid Leave (Loss of Pay)' : PL_TYPE;
if ($type === PL_TYPE) {
    $year = (int)substr($from, 0, 4);
    $b = paid_balance($pdo, $emp, $year);
    $waiting = (float)db_run($pdo, "SELECT COALESCE(SUM(days_count), 0) FROM leave_applications WHERE employee_id = ? AND status = 'PENDING' AND YEAR(start_date) = ? AND leave_type NOT REGEXP 'LWP|Unpaid|Without|Loss'", [$emp['id'], $year])->fetchColumn();
    $left = max(0, (float)$b['available'] - $waiting);
    if ($left < $days) json_out(["success" => false, "error" => "Not enough paid leave: $left day(s) free, $days requested. You can apply for unpaid leave instead."], 400);
}
db_run($pdo, "INSERT INTO leave_applications (employee_id, employee_code, employee_name, department, leave_type, start_date, end_date, days_count, is_half_day, half_day_type, reason, status) VALUES (?,?,?,?,?,?,?,?,?,?,?,'PENDING')",
    [$emp['id'], $emp['employee_code'], $emp['full_name'], $emp['department'], $type, $from, $to, $days, $half ? 1 : 0, $half ? substr((string)($input['half_day_type'] ?? ''), 0, 20) : null, $reason]);
json_out(["success" => true, "id" => $pdo->lastInsertId(), "days_count" => $days, "message" => "Leave request sent for approval."], 201);
