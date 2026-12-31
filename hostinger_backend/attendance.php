<?php
require_once 'db.php';
require_once 'attendance_rules.php';

$method = $_SERVER['REQUEST_METHOD'];
$input = get_json_input();
$action = trim($_GET['action'] ?? $input['action'] ?? '');
$me = require_authenticated_user($pdo);
close_forgotten_shifts($pdo);

/** The person this request is about. Falls back to the signed-in user. */
function target_employee($pdo, $me, $src) {
    foreach (['employee_id', 'employeeId', 'employee_code', 'employeeCode'] as $k) {
        if (!empty($src[$k]) && ($e = find_employee($pdo, $src[$k]))) return $e;
    }
    return find_employee($pdo, $me['employee_id']);
}

function day_record($pdo, $empId, $date) { return db_row($pdo, "SELECT * FROM attendance_records WHERE employee_id = ? AND date = ? ORDER BY id LIMIT 1", [$empId, $date]); }

function punch_reply($rec, $msg, $more = []) {
    json_out(["success" => true, "message" => $msg, "record" => $rec, "is_punched_in" => $rec && $rec['check_in'] && !$rec['check_out'], "is_completed" => $rec && $rec['check_out'], "is_on_break" => (bool)($rec['is_on_break'] ?? 0)] + $more);
}

function break_text($s) {
    if ($s < 60) return $s . 's';
    if ($s < 3600) return floor($s / 60) . 'm' . ($s % 60 ? ' ' . ($s % 60) . 's' : '');
    return floor($s / 3600) . 'h ' . floor(($s % 3600) / 60) . 'm';
}

if ($method === 'GET') {
    if ($action === 'today') {
        $emp = target_employee($pdo, $me, $_GET);
        if (!$emp || !can_view($pdo, $me, $emp['id'])) $emp = find_employee($pdo, $me['employee_id']);
        $r = $emp ? day_record($pdo, $emp['id'], to_date($_GET['date'] ?? '', date('Y-m-d'))) : null;
        json_out(["success" => true, "record" => $r, "is_punched_in" => $r && $r['check_in'] && !$r['check_out'], "is_completed" => $r && $r['check_out'], "is_on_break" => (bool)($r['is_on_break'] ?? 0),
            "check_in" => $r['check_in'] ?? null, "check_out" => $r['check_out'] ?? null, "check_in_iso" => $r['check_in_iso'] ?? null, "check_out_iso" => $r['check_out_iso'] ?? null,
            "last_break_start_iso" => $r['last_break_start_iso'] ?? null, "last_break_end_iso" => $r['last_break_end_iso'] ?? null, "total_break_seconds" => (int)($r['total_break_seconds'] ?? 0),
            "total_break_minutes" => (int)($r['total_break_minutes'] ?? 0), "break_formatted" => $r['break_formatted'] ?? '0m', "server_time_iso" => date('c')]);
    }
    if ($action === 'holidays') {
        $list = db_all($pdo, "SELECT * FROM holidays WHERE status = 'ACTIVE' ORDER BY date");
        if (!$list) {
            $defaultHolidays = [
                        ['Republic Day', '2026-01-26', 'NATIONAL'],
                        ['Maha Shivratri', '2026-02-15', 'GAZETTED'],
                        ['Holi', '2026-03-04', 'FESTIVAL'],
                        ['Id-ul-Fitr (Ramzan)', '2026-03-21', 'GAZETTED'],
                        ['Mahavir Jayanti', '2026-03-31', 'GAZETTED'],
                        ['Good Friday', '2026-04-03', 'GAZETTED'],
                        ['Dr. B.R. Ambedkar Jayanti', '2026-04-14', 'NATIONAL'],
                        ['Maharashtra Day / May Day', '2026-05-01', 'REGIONAL'],
                        ['Buddha Purnima', '2026-05-31', 'GAZETTED'],
                        ['Bakrid / Eid-ul-Adha', '2026-05-27', 'GAZETTED'],
                        ['Muharram', '2026-06-26', 'GAZETTED'],
                        ['Independence Day', '2026-08-15', 'NATIONAL'],
                        ['Milad-un-Nabi', '2026-08-26', 'GAZETTED'],
                        ['Mahatma Gandhi Jayanti', '2026-10-02', 'NATIONAL'],
                        ['Dussehra / Vijayadashami', '2026-10-20', 'FESTIVAL'],
                        ['Diwali / Deepavali (Laxmi Puja)', '2026-11-08', 'FESTIVAL'],
                        ['Guru Nanak Jayanti', '2026-11-24', 'GAZETTED'],
                        ['Christmas Day', '2026-12-25', 'GAZETTED'],
                        ['New Year\'s Day', '2027-01-01', 'COMPANY'],
                        ['Republic Day', '2027-01-26', 'NATIONAL'],
                        ['Maha Shivratri', '2027-03-06', 'GAZETTED'],
                        ['Holi', '2027-03-22', 'FESTIVAL'],
                        ['Good Friday', '2027-03-26', 'GAZETTED'],
                        ['Id-ul-Fitr', '2027-04-09', 'GAZETTED'],
                        ['Dr. B.R. Ambedkar Jayanti', '2027-04-14', 'NATIONAL'],
                        ['Maharashtra Day', '2027-05-01', 'REGIONAL'],
                        ['Buddha Purnima', '2027-05-20', 'GAZETTED'],
                        ['Eid-ul-Adha (Bakrid)', '2027-06-16', 'GAZETTED'],
                        ['Muharram', '2027-07-16', 'GAZETTED'],
                        ['Independence Day', '2027-08-15', 'NATIONAL'],
                        ['Janmashtami', '2027-08-25', 'GAZETTED'],
                        ['Milad-un-Nabi', '2027-09-15', 'GAZETTED'],
                        ['Mahatma Gandhi Jayanti', '2027-10-02', 'NATIONAL'],
                        ['Dussehra', '2027-10-10', 'GAZETTED'],
                        ['Diwali', '2027-10-29', 'FESTIVAL'],
                        ['Guru Nanak Jayanti', '2027-11-14', 'GAZETTED'],
                        ['Christmas Day', '2027-12-25', 'GAZETTED']
                    ];
            foreach ($defaultHolidays as $h) db_run($pdo, "INSERT INTO holidays (name, date, type) VALUES (?,?,?)", $h);
            $list = db_all($pdo, "SELECT * FROM holidays WHERE status = 'ACTIVE' ORDER BY date");
        }
        json_out(["success" => true, "holidays" => $list]);
    }
    if ($action === 'shifts') json_out(["success" => true, "shifts" => db_all($pdo, "SELECT * FROM shifts WHERE status = 'ACTIVE' ORDER BY id")]);

    [$scope, $p] = scope_sql($me);
    if ($action === 'punch_logs' || $action === 'punches') {
        $limit = min(200, max(1, (int)($_GET['limit'] ?? 50)));
        $logs = db_all($pdo, "SELECT p.*, e.full_name AS employee_name, e.employee_code FROM punch_logs p JOIN employees e ON e.id = p.employee_id WHERE $scope ORDER BY p.id DESC LIMIT $limit", $p);
        json_out(["success" => true, "count" => count($logs), "logs" => $logs]);
    }
    if ($action === 'get_regularizations' || $action === 'regularizations') {
        $sql = "SELECT r.* FROM attendance_regularizations r JOIN employees e ON e.id = r.employee_id WHERE $scope";
        $st = trim($_GET['status'] ?? '');
        if ($st !== '' && $st !== 'All') { $sql .= " AND r.status = ?"; $p[] = $st; }
        $list = db_all($pdo, "$sql ORDER BY r.created_at DESC", $p);
        json_out(["success" => true, "count" => count($list), "regularizations" => $list]);
    }

    // Roster, history and reports
    $sql = "SELECT a.*, COALESCE(e.team_id, 0) AS team_id, COALESCE(e.team_name, '') AS team_name, COALESCE(e.team_lead_id, '') AS team_lead_id, COALESCE(e.team_lead, '') AS team_lead FROM attendance_records a JOIN employees e ON e.id = a.employee_id WHERE $scope";
    $month = trim($_GET['month'] ?? ''); $year = (int)($_GET['year'] ?? 0);
    if (preg_match('/^(\d{4})-(\d{1,2})$/', $month, $m)) { $year = (int)$m[1]; $month = $m[2]; }
    if ($d = to_date($_GET['date'] ?? $_GET['for_date'] ?? '')) { $sql .= " AND a.date = ?"; $p[] = $d; }
    elseif ($year) {
        $from = (int)$month ? sprintf('%04d-%02d-01', $year, (int)$month) : "$year-01-01";
        $sql .= " AND a.date BETWEEN ? AND ?";
        array_push($p, $from, (int)$month ? date('Y-m-t', strtotime($from)) : "$year-12-31");
    }
    $who = trim($_GET['employee_id'] ?? '') ?: trim($_GET['employee_code'] ?? '') ?: trim($_GET['id'] ?? '');
    if ($who !== '') { $e = find_employee($pdo, $who); $sql .= " AND a.employee_id = ?"; $p[] = $e['id'] ?? $who; }
    $dept = trim($_GET['department'] ?? '');
    if ($dept !== '' && $dept !== 'All') { $sql .= " AND e.department = ?"; $p[] = $dept; }
    if ($t = (int)($_GET['team_id'] ?? 0)) { $sql .= " AND e.team_id = ?"; $p[] = $t; }
    $st = trim($_GET['status'] ?? '');
    if ($st !== '' && $st !== 'All') { $sql .= " AND a.status = ?"; $p[] = $st; }
    $list = db_all($pdo, "$sql ORDER BY a.date DESC, a.check_in_iso ASC, e.full_name ASC", $p);
    json_out(["success" => true, "count" => count($list), "records" => $list]);
}

if ($method !== 'POST') json_out(["success" => false, "error" => "Method not supported."], 405);

// ---------------------------------------------------------------- HR and leads
if ($action === 'update_record') {
    if (!is_hr($me) && $me['role_id'] !== 'OPS') deny("Only HR, Ops or an admin can edit attendance.");
    $key = trim((string)($input['id'] ?? $input['record_id'] ?? ''));
    $r = db_row($pdo, "SELECT * FROM attendance_records WHERE record_key = ? OR id = ? LIMIT 1", [$key, ctype_digit($key) ? (int)$key : 0]);
    if (!$r && preg_match('/^(.+)_(\d{4}-\d{2}-\d{2})$/', $key, $m) && ($e = find_employee($pdo, $m[1])) && to_date($m[2]) && $m[2] <= date('Y-m-d')) {
        // No punch that day: HR adds the day by hand
        $r = day_record($pdo, $e['id'], $m[2]);
        if (!$r) {
            db_run($pdo, "INSERT INTO attendance_records (record_key, employee_id, employee_code, employee_name, date, status) VALUES (?,?,?,?,?,'ABSENT')", [$e['id'] . '_' . $m[2], $e['id'], $e['employee_code'], $e['full_name'], $m[2]]);
            $r = day_record($pdo, $e['id'], $m[2]);
        }
    }
    if (!$r) json_out(["success" => false, "error" => "Attendance record not found."], 404);
    if ($r['employee_id'] === $me['employee_id'] && $me['role_id'] !== 'ADMIN') deny("You cannot edit your own attendance.");
    $in = trim((string)($input['check_in'] ?? $input['checkIn'] ?? ''));
    $out = trim((string)($input['check_out'] ?? $input['checkOut'] ?? ''));
    if ($out === '-' || $out === '—') $out = '';
    foreach ([&$in, &$out] as &$t) {
        if ($t === '') { $t = null; continue; }
        if (clock_minutes($t) === null) json_out(["success" => false, "error" => "This time could not be read: $t"], 400);
        $t = date('h:i A', strtotime("2000-01-01 $t"));
    }
    unset($t);
    $gross = $in && $out ? (int)clock_minutes($out) - (int)clock_minutes($in) : 0;
    if ($gross < 0) json_out(["success" => false, "error" => "Check-out must be after check-in."], 400);
    $status = strtoupper(trim((string)($input['status'] ?? $r['status'])));
    $ok = ['PRESENT', 'LATE', 'HALF_DAY', 'ABSENT', 'ON_LEAVE', 'WEEKLY_OFF', 'HOLIDAY', 'ON_BREAK', 'REGULARIZED', 'ON_DUTY'];
    if (!in_array($status, $ok, true)) json_out(["success" => false, "error" => "Unknown attendance status."], 400);
    $late = $status === 'LATE' && $in ? max(0, clock_minutes($in) - clock_minutes(setting($pdo, 'attendance', 'startTime'))) : 0;
    $brk = isset($input['total_break_minutes']) ? max(0, (int)$input['total_break_minutes']) : (int)$r['total_break_minutes'];
    db_run($pdo, "UPDATE attendance_records SET check_in = ?, check_out = ?, check_in_iso = ?, check_out_iso = ?, status = ?, late_minutes = ?, gross_minutes = ?, gross_hours_formatted = ?, total_break_minutes = ?, total_break_seconds = ?, break_formatted = ?, is_on_break = IF(? IS NULL, is_on_break, 0) WHERE id = ?",
        [$in, $out, $in ? iso_at($r['date'], $in) : null, $out ? iso_at($r['date'], $out) : null, $status, $late, $gross, hours_text($gross), $brk, $brk * 60, $brk . 'm', $out, $r['id']]);
    log_audit($pdo, $me['employee_id'], $me['email'], 'ATTENDANCE_EDITED', 'attendance_records', $r['id'], ['before' => array_intersect_key($r, array_flip(['check_in', 'check_out', 'status'])), 'after' => ['check_in' => $in, 'check_out' => $out, 'status' => $status]]);
    json_out(["success" => true, "message" => "Attendance record updated."]);
}

if ($action === 'request_regularization') {
    $emp = is_hr($me) ? target_employee($pdo, $me, $input) : find_employee($pdo, $me['employee_id']);
    $date = to_date($input['requestedDate'] ?? $input['date'] ?? '');
    $in = trim((string)($input['requestedCheckIn'] ?? $input['check_in'] ?? ''));
    $out = trim((string)($input['requestedCheckOut'] ?? $input['check_out'] ?? ''));
    $reason = trim((string)($input['reason'] ?? ''));
    if (!$emp || !$date || $reason === '') json_out(["success" => false, "error" => "Date and reason are required."], 400);
    if ($date > date('Y-m-d')) json_out(["success" => false, "error" => "You cannot correct a future date."], 400);
    if ($in === '' || $out === '' || clock_minutes($in) === null || clock_minutes($out) === null || clock_minutes($out) <= clock_minutes($in)) json_out(["success" => false, "error" => "Enter a valid check-in and a later check-out."], 400);
    if (db_row($pdo, "SELECT 1 FROM attendance_regularizations WHERE employee_id = ? AND date = ? AND status = 'PENDING'", [$emp['id'], $date])) json_out(["success" => false, "error" => "A request for this date is already waiting for approval."], 409);
    $f = fn($t) => date('h:i A', strtotime("2000-01-01 $t"));
    db_run($pdo, "INSERT INTO attendance_regularizations (employee_id, employee_code, employee_name, date, check_in, check_out, reason, status) VALUES (?,?,?,?,?,?,?,'PENDING')", [$emp['id'], $emp['employee_code'], $emp['full_name'], $date, $f($in), $f($out), $reason]);
    json_out(["success" => true, "id" => $pdo->lastInsertId(), "message" => "Correction request sent."], 201);
}

if (in_array($action, ['approve_regularization', 'reject_regularization', 'cancel_regularization'], true)) {
    $pdo->beginTransaction();
    $reg = db_row($pdo, "SELECT * FROM attendance_regularizations WHERE id = ? FOR UPDATE", [(int)($input['id'] ?? $input['requestId'] ?? 0)]);
    if (!$reg) json_out(["success" => false, "error" => "Request not found."], 404);
    if ($action === 'cancel_regularization' ? ($reg['employee_id'] !== $me['employee_id'] && !is_hr($me)) : !can_approve($pdo, $me, $reg['employee_id'])) deny($reg['employee_id'] === $me['employee_id'] ? "You cannot approve your own request." : "This person is not in your team.");
    if ($reg['status'] !== 'PENDING') json_out(["success" => false, "error" => "This request was already " . strtolower($reg['status']) . "."], 409);
    if ($action === 'cancel_regularization') {
        db_run($pdo, "UPDATE attendance_regularizations SET status = 'CANCELLED' WHERE id = ?", [$reg['id']]);
        $msg = "Request cancelled.";
    } elseif ($action === 'reject_regularization') {
        db_run($pdo, "UPDATE attendance_regularizations SET status = 'REJECTED', rejection_reason = ?, reviewed_by = ?, reviewed_by_id = ?, reviewed_at = NOW() WHERE id = ?", [trim((string)($input['reason'] ?? '')) ?: 'Rejected', reviewer_label($me), $me['employee_id'], $reg['id']]);
        $msg = "Request rejected.";
    } else {
        db_run($pdo, "UPDATE attendance_regularizations SET status = 'APPROVED', reviewed_by = ?, reviewed_by_id = ?, reviewed_at = NOW() WHERE id = ?", [reviewer_label($me), $me['employee_id'], $reg['id']]);
        apply_regularization($pdo, $reg, reviewer_label($me));
        $msg = "Request approved and attendance updated.";
    }
    $pdo->commit();
    log_audit($pdo, $me['employee_id'], $me['email'], strtoupper($action), 'attendance_regularizations', $reg['id']);
    json_out(["success" => true, "message" => $msg]);
}

if (in_array($action, ['create_holiday', 'holiday', 'save_holiday', 'delete_holiday', 'create_shift', 'shift', 'save_shift', 'delete_shift'], true)) {
    if (!is_hr($me)) deny("Only HR or an admin can change holidays and shifts.");
    $id = (int)($input['id'] ?? 0);
    if ($action === 'delete_holiday') { db_run($pdo, "DELETE FROM holidays WHERE id = ?", [$id]); json_out(["success" => true, "message" => "Holiday deleted."]); }
    if ($action === 'delete_shift') { db_run($pdo, "UPDATE shifts SET status = 'INACTIVE' WHERE id = ?", [$id]); json_out(["success" => true, "message" => "Shift deleted."]); }
    $name = trim((string)($input['name'] ?? ''));
    if ($name === '') json_out(["success" => false, "error" => "Name is required."], 400);
    if (strpos($action, 'holiday') !== false) {
        $d = to_date($input['date'] ?? '');
        if (!$d) json_out(["success" => false, "error" => "A valid date is required."], 400);
        $row = ['name' => $name, 'date' => $d, 'type' => trim((string)($input['type'] ?? 'NATIONAL'))];
        $id = $id ?: (int)(db_row($pdo, "SELECT id FROM holidays WHERE date = ? AND name = ?", [$d, $name])['id'] ?? 0);
        $t = 'holidays';
    } else {
        $row = ['name' => $name, 'start_time' => $input['startTime'] ?? $input['start_time'] ?? setting($pdo, 'attendance', 'startTime'), 'end_time' => $input['endTime'] ?? $input['end_time'] ?? setting($pdo, 'attendance', 'endTime'), 'break_minutes' => (int)($input['breakMinutes'] ?? $input['break_minutes'] ?? setting($pdo, 'attendance', 'breakMinutes')), 'grace_minutes' => (int)($input['graceMinutes'] ?? $input['grace_minutes'] ?? setting($pdo, 'attendance', 'graceMinutes'))];
        $t = 'shifts';
    }
    if ($id) db_run($pdo, "UPDATE $t SET " . implode(',', array_map(fn($c) => "$c = ?", array_keys($row))) . " WHERE id = ?", array_merge(array_values($row), [$id]));
    else { db_run($pdo, "INSERT INTO $t (" . implode(',', array_keys($row)) . ") VALUES (" . implode(',', array_fill(0, count($row), '?')) . ")", array_values($row)); $id = $pdo->lastInsertId(); }
    json_out(["success" => true, "id" => $id, "message" => "Saved."]);
}

// The desktop agent reports whether someone is active. It never punches.
if ($action === 'presence_heartbeat') {
    $row = db_row($pdo, "SELECT data FROM app_documents WHERE collection = 'employeePresence' AND doc_id = ?", [$me['employee_id']]);
    $data = array_merge(json_decode($row['data'] ?? '{}', true) ?: [], ['employeeId' => $me['employee_id'], 'companyId' => setting($pdo, 'company', 'id'), 'employeeName' => $me['display_name'], 'agentStatus' => substr((string)($input['agentStatus'] ?? 'ACTIVE'), 0, 20), 'idleSeconds' => (int)($input['idleSeconds'] ?? 0), 'deviceId' => substr((string)($input['deviceId'] ?? ''), 0, 80), 'agentLastHeartbeatAt' => gmdate('Y-m-d\TH:i:s.000\Z'), 'updatedAt' => gmdate('Y-m-d\TH:i:s.000\Z')]);
    db_run($pdo, "REPLACE INTO app_documents (collection, doc_id, owner_id, data, created_by, created_at, updated_at) VALUES ('employeePresence', ?, ?, ?, ?, NOW(), NOW())", [$me['employee_id'], $me['employee_id'], json_encode($data), $me['employee_id']]);
    json_out(["success" => true]);
}

// ---------------------------------------------------------------- Punches
$names = ['punch_in' => 'In', 'check_in' => 'In', 'in' => 'In', 'punch_out' => 'Out', 'check_out' => 'Out', 'out' => 'Out', 'break_in' => 'Break In', 'start_break' => 'Break In', 'break_out' => 'Break Out', 'end_break' => 'Break Out'];
$type = $names[$action] ?? (in_array($action, ['', 'punch'], true) ? trim((string)($input['punch_type'] ?? $input['punchType'] ?? '')) : '');
if ($type === 'In (Resume)') $type = 'In';
if (!in_array($type, ['In', 'Out', 'Break In', 'Break Out'], true)) json_out(["success" => false, "error" => "Unknown attendance action."], 400);

// Everyone punches only for themselves, using the server clock
$emp = find_employee($pdo, $me['employee_id']);
if (!$emp) json_out(["success" => false, "error" => "Your login has no employee record. Please contact HR."], 400);
$eid = $emp['id'];
$date = date('Y-m-d'); $now = date('Y-m-d H:i:s'); $time = date('h:i A');
$num = fn($k) => isset($input[$k]) && is_numeric($input[$k]) ? (float)$input[$k] : null;
$loc = substr(trim((string)($input['location'] ?? 'Web Attendance Terminal')), 0, 500);
$dev = substr(trim((string)($input['device'] ?? 'ESS Web Terminal')), 0, 100);
$mode = substr(trim((string)($input['work_mode'] ?? 'OFFICE')), 0, 30);

$pdo->beginTransaction();
db_row($pdo, "SELECT id FROM employees WHERE id = ? FOR UPDATE", [$eid]); // two quick taps cannot create two punches
$r = day_record($pdo, $eid, $date);
$stop = function ($msg) use ($pdo) { $pdo->rollBack(); json_out(["success" => false, "error" => $msg], 400); };

if ($type === 'In' && $r && $r['check_in'] && !$r['check_out']) { $pdo->rollBack(); punch_reply($r, "You are already punched in for today."); }
if ($type !== 'In' && (!$r || !$r['check_in'])) $stop("Please punch in first.");
if ($type !== 'In' && $r['check_out']) $stop("Your shift is already completed for today.");
if ($type === 'Break In' && $r['is_on_break']) { $pdo->rollBack(); punch_reply($r, "Your break is already running."); }
if ($type === 'Break Out' && !$r['is_on_break']) { $pdo->rollBack(); punch_reply($r, "You are not on a break."); }

db_run($pdo, "INSERT INTO punch_logs (employee_id, punch_type, time, date, location, latitude, longitude, distance_meters, device) VALUES (?,?,?,?,?,?,?,?,?)", [$eid, $type, $time, $date, $loc, $num('latitude'), $num('longitude'), $num('distance_meters'), $dev]);
$breakSec = (int)($r['total_break_seconds'] ?? 0);

if ($type === 'In') {
    if ($r && $r['check_in']) {
        // Back after punching out: the time away counts as break, not work
        $breakSec += max(0, strtotime($now) - strtotime($r['check_out_iso'] ?: $now));
        [$st, $late] = arrival_status($pdo, $r['check_in']);
        db_run($pdo, "UPDATE attendance_records SET check_out = NULL, check_out_iso = NULL, status = ?, late_minutes = ?, is_on_break = 0, total_break_seconds = ?, total_break_minutes = ?, break_formatted = ? WHERE id = ?", [$st, $late, $breakSec, round($breakSec / 60), break_text($breakSec), $r['id']]);
        $msg = "Shift resumed at $time.";
    } else {
        [$st, $late] = arrival_status($pdo, $time);
        $vals = ['record_key' => $eid . '_' . $date, 'employee_id' => $eid, 'employee_code' => $emp['employee_code'], 'employee_name' => $emp['full_name'], 'department' => $emp['department'], 'branch_name' => $emp['branch_name'], 'manager_id' => $emp['manager_id'], 'manager' => $emp['manager'],
            'date' => $date, 'check_in' => $time, 'check_in_iso' => $now, 'status' => $st, 'late_minutes' => $late, 'location' => $loc, 'latitude' => $num('latitude'), 'longitude' => $num('longitude'), 'distance_meters' => $num('distance_meters'), 'device' => $dev, 'work_mode' => $mode];
        if ($r) db_run($pdo, "UPDATE attendance_records SET " . implode(',', array_map(fn($c) => "`$c` = ?", array_keys($vals))) . " WHERE id = ?", array_merge(array_values($vals), [$r['id']]));
        else db_run($pdo, "INSERT INTO attendance_records (`" . implode('`,`', array_keys($vals)) . "`) VALUES (" . implode(',', array_fill(0, count($vals), '?')) . ")", array_values($vals));
        $msg = "Punched in at $time.";
    }
} elseif ($type === 'Break In') {
    db_run($pdo, "UPDATE attendance_records SET is_on_break = 1, last_break_start_iso = ?, status = 'ON_BREAK' WHERE id = ?", [$now, $r['id']]);
    db_run($pdo, "INSERT INTO breaks (attendance_record_id, employee_id, date, start_time_iso) VALUES (?,?,?,?)", [$r['id'], $eid, $date, $now]);
    $msg = "Break started at $time.";
} else {
    if ($r['is_on_break']) {
        $len = max(0, strtotime($now) - strtotime($r['last_break_start_iso'] ?: $now));
        $breakSec += $len;
        db_run($pdo, "UPDATE breaks SET end_time_iso = ?, duration_seconds = ? WHERE employee_id = ? AND date = ? AND end_time_iso IS NULL ORDER BY id DESC LIMIT 1", [$now, $len, $eid, $date]);
        db_run($pdo, "UPDATE attendance_records SET last_break_end_iso = ? WHERE id = ?", [$now, $r['id']]);
    }
    db_run($pdo, "UPDATE attendance_records SET is_on_break = 0, total_break_seconds = ?, total_break_minutes = ?, break_formatted = ? WHERE id = ?", [$breakSec, round($breakSec / 60), break_text($breakSec), $r['id']]);
    if ($type === 'Break Out') {
        [$st, $late] = arrival_status($pdo, $r['check_in']);
        db_run($pdo, "UPDATE attendance_records SET status = ?, late_minutes = ? WHERE id = ?", [$st, $late, $r['id']]);
        $msg = "Break ended at $time.";
    } else {
        $gross = (int)max(0, round((strtotime($now) - strtotime($r['check_in_iso'] ?: "$date {$r['check_in']}")) / 60));
        [$st, $late] = closing_status($pdo, $r['check_in'], $date, max(0, $gross - round($breakSec / 60)));
        db_run($pdo, "UPDATE attendance_records SET check_out = ?, check_out_iso = ?, gross_minutes = ?, gross_hours_formatted = ?, status = ?, late_minutes = ? WHERE id = ?", [$time, $now, $gross, hours_text($gross), $st, $late, $r['id']]);
        $msg = "Punched out at $time.";
    }
}
$pdo->commit();
log_audit($pdo, $eid, $me['email'], strtoupper(str_replace(' ', '_', $type === 'In' ? 'Punch In' : ($type === 'Out' ? 'Punch Out' : $type))), 'attendance_records', $eid . '_' . $date);
$r = day_record($pdo, $eid, $date);
punch_reply($r, $msg, ["total_break_seconds" => (int)$r['total_break_seconds'], "total_break_minutes" => (int)$r['total_break_minutes'], "break_formatted" => $r['break_formatted']]);
