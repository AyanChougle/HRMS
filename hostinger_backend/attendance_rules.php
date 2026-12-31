<?php
// Attendance rules in one place. Shift starts 10:00, grace to 10:15, half day after 11:30.

function clock_minutes($t) {
    $ts = strtotime('2000-01-01 ' . trim((string)$t));
    return $ts === false ? null : (int)date('G', $ts) * 60 + (int)date('i', $ts);
}

/** Status from arrival time only, used while a shift is open. */
function arrival_status($checkIn) {
    $m = clock_minutes($checkIn);
    if ($m === null) return ['PRESENT', 0];
    if ($m > 690) return ['HALF_DAY', 0];
    if ($m > 615) return ['LATE', $m - 600];
    return ['PRESENT', 0];
}

/** Final status once the shift is closed. */
function closing_status($checkIn, $date, $workedMinutes) {
    [$st, $late] = arrival_status($checkIn);
    $need = date('N', strtotime($date)) == 6 ? 180 : 240;
    return $workedMinutes < $need ? ['HALF_DAY', $late] : [$st, $late];
}

function hours_text($min) { return floor($min / 60) . 'h ' . str_pad((string)($min % 60), 2, '0', STR_PAD_LEFT) . 'm'; }

/** Write an approved correction to the attendance record, once. */
function apply_regularization($pdo, $reg, $by) {
    $in = $reg['check_in'] ?: '10:00 AM';
    $out = $reg['check_out'] ?: '07:00 PM';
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

function iso_at($date, $time) { return date('Y-m-d H:i:s', strtotime("$date $time")); }

/** Close shifts nobody punched out of: 9 PM, or 4 PM on Saturday (checked from 5 PM). Saved as half day. */
function close_forgotten_shifts($pdo) {
    $end = "IF(DAYOFWEEK(date) = 7, '04:00 PM', '09:00 PM')";
    $endIso = "CONCAT(date, IF(DAYOFWEEK(date) = 7, ' 16:00:00', ' 21:00:00'))";
    $mins = "GREATEST(0, COALESCE(TIMESTAMPDIFF(MINUTE, STR_TO_DATE(CONCAT(date, ' ', check_in), '%Y-%m-%d %h:%i %p'), $endIso), 0))";
    $pdo->prepare("UPDATE attendance_records SET
            gross_minutes = $mins, gross_hours_formatted = CONCAT(FLOOR($mins / 60), 'h ', LPAD(MOD($mins, 60), 2, '0'), 'm'),
            total_break_seconds = total_break_seconds + IF(is_on_break = 1 AND last_break_start_iso IS NOT NULL, GREATEST(0, TIMESTAMPDIFF(SECOND, last_break_start_iso, $endIso)), 0),
            total_break_minutes = ROUND(total_break_seconds / 60),
            check_out = $end, check_out_iso = $endIso, status = 'HALF_DAY', is_on_break = 0,
            device = CONCAT(COALESCE(NULLIF(device, ''), 'Web'), ' | Auto Punched Out (System)')
        WHERE check_in IS NOT NULL AND check_in <> '' AND (check_out IS NULL OR check_out IN ('', '-'))
          AND (date < ? OR (date = ? AND ((DAYOFWEEK(date) = 7 AND ? >= '17:00') OR ? >= '21:00')))")
        ->execute([date('Y-m-d'), date('Y-m-d'), date('H:i'), date('H:i')]);
}
