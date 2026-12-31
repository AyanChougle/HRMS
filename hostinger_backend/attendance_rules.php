<?php
// Attendance rules in one place. The times and limits come from the attendance settings.

function clock_minutes($t) {
    $ts = strtotime('2000-01-01 ' . trim((string)$t));
    return $ts === false ? null : (int)date('G', $ts) * 60 + (int)date('i', $ts);
}

/** Status from arrival time only, used while a shift is open. */
function arrival_status($pdo, $checkIn) {
    $rule = setting($pdo, 'attendance');
    $start = clock_minutes($rule['startTime']);
    $m = clock_minutes($checkIn);
    if ($m === null) return ['PRESENT', 0];
    if ($m > clock_minutes($rule['halfDayAfterTime'])) return ['HALF_DAY', 0];
    if ($m > $start + (int)$rule['graceMinutes']) return ['LATE', $m - $start];
    return ['PRESENT', 0];
}

/** Final status once the shift is closed. */
function closing_status($pdo, $checkIn, $date, $workedMinutes) {
    [$st, $late] = arrival_status($pdo, $checkIn);
    $need = date('N', strtotime($date)) == 6 ? (int)setting($pdo, 'attendance', 'saturdayHalfDayWorkMinutes') : (int)setting($pdo, 'attendance', 'halfDayWorkMinutes');
    return $workedMinutes < $need ? ['HALF_DAY', $late] : [$st, $late];
}

function hours_text($min) { return floor($min / 60) . 'h ' . str_pad((string)($min % 60), 2, '0', STR_PAD_LEFT) . 'm'; }

/** Write an approved correction to the attendance record, once. */
function apply_regularization($pdo, $reg, $by) {
    $sat = date('N', strtotime($reg['date'])) == 6;
    $in = $reg['check_in'] ?: clock_12(setting($pdo, 'attendance', $sat ? 'saturdayStartTime' : 'startTime'));
    $out = $reg['check_out'] ?: clock_12(setting($pdo, 'attendance', $sat ? 'saturdayEndTime' : 'endTime'));
    $gross = max(0, (int)clock_minutes($out) - (int)clock_minutes($in));
    $dev = 'Regularized (Approved by ' . $by . ')';
    $q = $pdo->prepare("SELECT id FROM attendance_records WHERE employee_id = ? AND date = ? ORDER BY id LIMIT 1");
    $q->execute([$reg['employee_id'], $reg['date']]);
    $id = $q->fetchColumn();
    if ($id) {
        $pdo->prepare("UPDATE attendance_records SET check_in = ?, check_out = ?, check_in_iso = ?, check_out_iso = ?, gross_minutes = ?, gross_hours_formatted = ?, status = 'REGULARIZED', late_minutes = 0, is_on_break = 0, device = ? WHERE id = ?")
            ->execute([$in, $out, iso_at($reg['date'], $in), iso_at($reg['date'], $out), $gross, hours_text($gross), $dev, $id]);
    } else {
        $pdo->prepare("INSERT INTO attendance_records (record_key, employee_id, employee_code, employee_name, date, check_in, check_out, check_in_iso, check_out_iso, gross_minutes, gross_hours_formatted, status, late_minutes, is_on_break, device) VALUES (?,?,?,?,?,?,?,?,?,?,?,'REGULARIZED',0,0,?)")
            ->execute([$reg['employee_id'] . '_' . $reg['date'], $reg['employee_id'], $reg['employee_code'] ?: $reg['employee_id'], $reg['employee_name'] ?: 'Employee', $reg['date'], $in, $out, iso_at($reg['date'], $in), iso_at($reg['date'], $out), $gross, hours_text($gross), $dev]);
    }
}

function clock_12($t) { return date('h:i A', strtotime('2000-01-01 ' . $t)); }

function iso_at($date, $time) { return date('Y-m-d H:i:s', strtotime("$date $time")); }

/** Close shifts nobody punched out of, once the closing time has passed. Saved as half day. On Saturday the shift is closed at its normal end. */
function close_forgotten_shifts($pdo) {
    $rule = setting($pdo, 'attendance');
    $satEnd = $rule['saturdayEndTime'];
    $close = $rule['autoCloseTime'];
    $end = "IF(DAYOFWEEK(date) = 7, " . $pdo->quote(clock_12($satEnd)) . ", " . $pdo->quote(clock_12($close)) . ")";
    $endIso = "CONCAT(date, IF(DAYOFWEEK(date) = 7, " . $pdo->quote(date(' H:i:s', strtotime("2000-01-01 $satEnd"))) . ", " . $pdo->quote(date(' H:i:s', strtotime("2000-01-01 $close"))) . "))";
    $mins = "GREATEST(0, COALESCE(TIMESTAMPDIFF(MINUTE, STR_TO_DATE(CONCAT(date, ' ', check_in), '%Y-%m-%d %h:%i %p'), $endIso), 0))";
    $pdo->prepare("UPDATE attendance_records SET
            gross_minutes = $mins, gross_hours_formatted = CONCAT(FLOOR($mins / 60), 'h ', LPAD(MOD($mins, 60), 2, '0'), 'm'),
            total_break_seconds = total_break_seconds + IF(is_on_break = 1 AND last_break_start_iso IS NOT NULL, GREATEST(0, TIMESTAMPDIFF(SECOND, last_break_start_iso, $endIso)), 0),
            total_break_minutes = ROUND(total_break_seconds / 60),
            check_out = $end, check_out_iso = $endIso, status = 'HALF_DAY', is_on_break = 0,
            device = CONCAT(COALESCE(NULLIF(device, ''), 'Web'), ' | Auto Punched Out (System)')
        WHERE check_in IS NOT NULL AND check_in <> '' AND (check_out IS NULL OR check_out IN ('', '-'))
          AND (date < ? OR (date = ? AND ((DAYOFWEEK(date) = 7 AND ? >= ?) OR ? >= ?)))")
        ->execute([date('Y-m-d'), date('Y-m-d'), date('H:i'), $rule['saturdayAutoCloseTime'], date('H:i'), $close]);
}
