<?php
// Company settings: everyone signed in can read them, only admins and HR can change them.
require_once 'db.php';

$method = $_SERVER['REQUEST_METHOD'];

if ($method === 'GET' && ($_GET['action'] ?? '') === 'brand') {
    $c = setting($pdo, 'company');
    json_out(["success" => true, "name" => $c['name'], "shortName" => $c['shortName'], "emailDomain" => $c['emailDomain']]);
}

$me = require_authenticated_user($pdo);

if ($method === 'GET') {
    json_out([
        "success" => true,
        "settings" => setting($pdo, null),
        "departments" => db_run($pdo, "SELECT name FROM departments WHERE status = 'ACTIVE' ORDER BY name")->fetchAll(PDO::FETCH_COLUMN)
    ]);
}
if ($method !== 'POST') json_out(["success" => false, "error" => "This action is not supported."], 405);

$input = get_json_input();
$section = (string)($input['section'] ?? '');
$new = $input['values'] ?? null;
$who = ['company' => ['ADMIN'], 'attendance' => ['ADMIN', 'HR'], 'leave' => ['ADMIN', 'HR']];
if (!isset($who[$section]) || !is_array($new)) json_out(["success" => false, "error" => "These settings cannot be changed here."], 400);
if (!in_array($me['role_id'], $who[$section], true)) json_out(["success" => false, "error" => "You do not have permission to change these settings."], 403);

$now = setting($pdo, $section);
unset($new['id']);
$new = array_intersect_key($new, $now);
$bad = check_settings($section, $new);
if ($bad) json_out(["success" => false, "error" => $bad], 400);
foreach ($new as $k => $v) if (is_string($v)) $new[$k] = trim($v);
$now = array_replace($now, $new);
if ($section === 'attendance' && !(clock_text($now['startTime']) < clock_text($now['halfDayAfterTime']) && clock_text($now['halfDayAfterTime']) < clock_text($now['endTime']) && clock_text($now['saturdayStartTime']) < clock_text($now['saturdayEndTime']))) {
    json_out(["success" => false, "error" => "Check the times: start comes first, then the half-day time, then the end."], 400);
}

db_run($pdo, "INSERT INTO settings (section, data, updated_by) VALUES (?,?,?) ON DUPLICATE KEY UPDATE data = VALUES(data), updated_by = VALUES(updated_by)", [$section, json_encode($now, JSON_UNESCAPED_UNICODE | JSON_UNESCAPED_SLASHES), $me['employee_id']]);
log_audit($pdo, $me['employee_id'], $me['email'], 'SETTINGS_UPDATED', 'SETTINGS', $section, $new);
json_out(["success" => true, "values" => $now]);

function clock_text($t) { return str_pad((string)$t, 5, '0', STR_PAD_LEFT); }

/** Returns what is wrong with the values, or null. */
function check_settings($section, &$v) {
    $days = ['Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday'];
    $limits = ['graceMinutes' => [0, 120], 'lateMarksAllowed' => [0, 31], 'breakMinutes' => [0, 240], 'fullDayWorkMinutes' => [60, 960], 'saturdayWorkMinutes' => [60, 960], 'halfDayWorkMinutes' => [30, 960], 'saturdayHalfDayWorkMinutes' => [30, 960],
        'sandwichLeaveDeductionDays' => [0, 10], 'unauthorizedLeaveDeductionDays' => [0, 10], 'officeLatitude' => [-90, 90], 'officeLongitude' => [-180, 180], 'officeRadiusMeters' => [10, 100000]];
    foreach ($v as $k => $x) {
        if ($k === 'tiers') {
            if (!is_array($x) || !$x) return "Add at least one leave rule.";
            $last = -1;
            foreach ($x as $i => $t) {
                foreach (['afterMonths', 'daysPerYear', 'maxPerMonth', 'creditPerMonth'] as $f) {
                    if (!is_numeric($t[$f] ?? null) || $t[$f] < 0 || $t[$f] > 366) return "Leave rules need numbers of 0 or more.";
                    $x[$i][$f] = $t[$f] + 0;
                }
                if ($x[$i]['afterMonths'] <= $last) return "Leave rules must go from the shortest service to the longest.";
                $last = $x[$i]['afterMonths'];
            }
            $v[$k] = array_values($x);
        } elseif ($k === 'types') {
            return "Leave types cannot be changed here.";
        } elseif ($k === 'weeklyOffDays') {
            if (!is_array($x) || array_diff($x, $days) || count($x) > 6) return "Choose valid weekly off days.";
            $v[$k] = array_values(array_unique($x));
        } elseif (isset($limits[$k])) {
            if (!is_numeric($x) || $x < $limits[$k][0] || $x > $limits[$k][1]) return "One of the numbers is outside the allowed range.";
            $v[$k] = $x + 0;
        } elseif ($section === 'attendance' && $k !== 'shiftName') {
            if (!is_string($x) || !preg_match('/^([01]?\d|2[0-3]):[0-5]\d$/', $x)) return "Enter times like 10:00 or 19:00.";
            $v[$k] = clock_text($x);
        } elseif (!is_scalar($x) || strlen((string)$x) > 300) {
            return "One of the values is too long.";
        } elseif (in_array($k, ['name', 'legalName', 'shortName', 'officeName'], true) && trim((string)$x) === '') {
            return "The company name and office name cannot be empty.";
        }
    }
    return null;
}
