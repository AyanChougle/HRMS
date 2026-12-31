<?php
// ==============================================================================
// DIALLO HRMS — ENTERPRISE EXPORT ENGINE (EXCEL XLSX & CSV)
// Exact RadeNextHR 18-Column Master & Attendance Summary Specification
// 100% Dynamic MySQL Database Driven — Zero Hardcoded Business Data
// ==============================================================================

require_once 'db.php';

// Helper: Excel column letter from 0-based index
function get_excel_col_letter($index) {
    $letters = '';
    $index += 1;
    while ($index > 0) {
        $rem = ($index - 1) % 26;
        $letters = chr(65 + $rem) . $letters;
        $index = intval(($index - $rem) / 26);
    }
    return $letters;
}

// Generate genuine OpenXML .xlsx workbook with pure PHP ZipArchive
function stream_xlsx_download($filename, $sheetName, $headers, $rows, $colWidths = []) {
    if (!class_exists('ZipArchive')) {
        // Fallback to CSV if ZipArchive is unavailable
        stream_csv_download(str_replace('.xlsx', '.csv', $filename), $headers, $rows);
        return;
    }

    $tempFile = tempnam(sys_get_temp_dir(), 'hrms_xlsx_');
    $zip = new ZipArchive();
    if ($zip->open($tempFile, ZipArchive::CREATE | ZipArchive::OVERWRITE) !== true) {
        stream_csv_download(str_replace('.xlsx', '.csv', $filename), $headers, $rows);
        return;
    }

    // 1. [Content_Types].xml
    $contentTypes = '<?xml version="1.0" encoding="UTF-8" standalone="yes"?>' . "\n"
        . '<Types xmlns="http://schemas.openxmlformats.org/package/2006/content-types">' . "\n"
        . '  <Default Extension="rels" ContentType="application/vnd.openxmlformats-package.relationships+xml"/>' . "\n"
        . '  <Default Extension="xml" ContentType="application/xml"/>' . "\n"
        . '  <Override PartName="/xl/workbook.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.sheet.main+xml"/>' . "\n"
        . '  <Override PartName="/xl/worksheets/sheet1.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.worksheet+xml"/>' . "\n"
        . '  <Override PartName="/xl/styles.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.styles+xml"/>' . "\n"
        . '</Types>';
    $zip->addFromString('[Content_Types].xml', $contentTypes);

    // 2. _rels/.rels
    $rels = '<?xml version="1.0" encoding="UTF-8" standalone="yes"?>' . "\n"
        . '<Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships">' . "\n"
        . '  <Relationship Id="rId1" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/officeDocument" Target="xl/workbook.xml"/>' . "\n"
        . '</Relationships>';
    $zip->addFromString('_rels/.rels', $rels);

    // 3. xl/_rels/workbook.xml.rels
    $wbRels = '<?xml version="1.0" encoding="UTF-8" standalone="yes"?>' . "\n"
        . '<Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships">' . "\n"
        . '  <Relationship Id="rId1" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/worksheet" Target="worksheets/sheet1.xml"/>' . "\n"
        . '  <Relationship Id="rId2" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/styles" Target="styles.xml"/>' . "\n"
        . '</Relationships>';
    $zip->addFromString('xl/_rels/workbook.xml.rels', $wbRels);

    // 4. xl/workbook.xml
    $safeSheetName = htmlspecialchars($sheetName, ENT_XML1, 'UTF-8');
    $workbook = '<?xml version="1.0" encoding="UTF-8" standalone="yes"?>' . "\n"
        . '<workbook xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main" xmlns:r="http://schemas.openxmlformats.org/officeDocument/2006/relationships">' . "\n"
        . '  <sheets>' . "\n"
        . '    <sheet name="' . $safeSheetName . '" sheetId="1" r:id="rId1"/>' . "\n"
        . '  </sheets>' . "\n"
        . '</workbook>';
    $zip->addFromString('xl/workbook.xml', $workbook);

    // 5. xl/styles.xml — Style 1: Header (#1F3864 Navy fill, Calibri 11pt Bold White font)
    $styles = '<?xml version="1.0" encoding="UTF-8" standalone="yes"?>' . "\n"
        . '<styleSheet xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main">' . "\n"
        . '  <fonts count="2">' . "\n"
        . '    <font><sz val="11"/><name val="Calibri"/><family val="2"/></font>' . "\n"
        . '    <font><b/><sz val="11"/><color rgb="FFFFFFFF"/><name val="Calibri"/><family val="2"/></font>' . "\n"
        . '  </fonts>' . "\n"
        . '  <fills count="3">' . "\n"
        . '    <fill><patternFill patternType="none"/></fill>' . "\n"
        . '    <fill><patternFill patternType="gray125"/></fill>' . "\n"
        . '    <fill><patternFill patternType="solid"><fgColor rgb="FF1F3864"/><bgColor indexed="64"/></patternFill></fill>' . "\n"
        . '  </fills>' . "\n"
        . '  <borders count="1">' . "\n"
        . '    <border><left/><right/><top/><bottom/><diagonal/></border>' . "\n"
        . '  </borders>' . "\n"
        . '  <cellStyleXfs count="1">' . "\n"
        . '    <xf numFmtId="0" fontId="0" fillId="0" borderId="0"/>' . "\n"
        . '  </cellStyleXfs>' . "\n"
        . '  <cellXfs count="3">' . "\n"
        . '    <xf numFmtId="0" fontId="0" fillId="0" borderId="0" xfId="0"/>' . "\n"
        . '    <xf numFmtId="0" fontId="1" fillId="2" borderId="0" xfId="0" applyFont="1" applyFill="1" applyAlignment="1"><alignment horizontal="center" vertical="center"/></xf>' . "\n"
        . '    <xf numFmtId="0" fontId="0" fillId="0" borderId="0" xfId="0" applyAlignment="1"><alignment horizontal="center" vertical="center"/></xf>' . "\n"
        . '  </cellXfs>' . "\n"
        . '</styleSheet>';
    $zip->addFromString('xl/styles.xml', $styles);

    // 6. xl/worksheets/sheet1.xml
    $sheetXml = '<?xml version="1.0" encoding="UTF-8" standalone="yes"?>' . "\n";
    $sheetXml .= '<worksheet xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main">' . "\n";
    $sheetXml .= '  <sheetViews><sheetView tabSelected="1" workbookViewId="0"><pane ySplit="1" topLeftCell="A2" activePane="bottomLeft" state="frozen"/></sheetView></sheetViews>' . "\n";

    if (!empty($colWidths)) {
        $sheetXml .= '  <cols>' . "\n";
        foreach ($colWidths as $idx => $w) {
            $cIdx = $idx + 1;
            $sheetXml .= '    <col min="' . $cIdx . '" max="' . $cIdx . '" width="' . $w . '" customWidth="1"/>' . "\n";
        }
        $sheetXml .= '  </cols>' . "\n";
    }

    $sheetXml .= '  <sheetData>' . "\n";

    // Row 1: Headers
    $sheetXml .= '    <row r="1" ht="26" customHeight="1">' . "\n";
    foreach ($headers as $colIdx => $h) {
        $cellRef = get_excel_col_letter($colIdx) . '1';
        $safeH = htmlspecialchars((string)$h, ENT_XML1, 'UTF-8');
        $sheetXml .= '      <c r="' . $cellRef . '" s="1" t="inlineStr"><is><t>' . $safeH . '</t></is></c>' . "\n";
    }
    $sheetXml .= '    </row>' . "\n";

    // Data Rows
    $rowNum = 2;
    foreach ($rows as $row) {
        $sheetXml .= '    <row r="' . $rowNum . '" ht="20" customHeight="1">' . "\n";
        $colIdx = 0;
        foreach ($row as $val) {
            $cellRef = get_excel_col_letter($colIdx) . $rowNum;
            if ($val === null || $val === '') {
                // leave blank
            } elseif (is_numeric($val) && !preg_match('/^0[0-9]+/', (string)$val)) {
                $sheetXml .= '      <c r="' . $cellRef . '" s="2"><v>' . $val . '</v></c>' . "\n";
            } else {
                $safeVal = htmlspecialchars((string)$val, ENT_XML1, 'UTF-8');
                $sheetXml .= '      <c r="' . $cellRef . '" t="inlineStr"><is><t>' . $safeVal . '</t></is></c>' . "\n";
            }
            $colIdx++;
        }
        $sheetXml .= '    </row>' . "\n";
        $rowNum++;
    }

    $sheetXml .= '  </sheetData>' . "\n";
    $sheetXml .= '</worksheet>';
    $zip->addFromString('xl/worksheets/sheet1.xml', $sheetXml);
    $zip->close();

    // Stream download headers
    header('Content-Type: application/vnd.openxmlformats-officedocument.spreadsheetml.sheet');
    header('Content-Disposition: attachment; filename="' . $filename . '"');
    header('Content-Length: ' . filesize($tempFile));
    header('Pragma: no-cache');
    header('Expires: 0');
    header('Cache-Control: must-revalidate, post-check=0, pre-check=0');
    readfile($tempFile);
    @unlink($tempFile);
    exit;
}

// Generate RFC 4180 CSV with UTF-8 BOM and Formula Injection Protection
function stream_csv_download($filename, $headers, $rows) {
    header('Content-Type: text/csv; charset=utf-8');
    header('Content-Disposition: attachment; filename="' . $filename . '"');
    header('Pragma: no-cache');
    header('Expires: 0');

    // Output UTF-8 BOM so Excel opens UTF-8 characters cleanly
    echo "\xEF\xBB\xBF";
    $out = fopen('php://output', 'w');

    fputcsv($out, $headers);
    foreach ($rows as $row) {
        $sanitized = array_map(function($val) {
            if ($val === null) return '';
            $firstChar = substr((string)$val, 0, 1);
            if (in_array($firstChar, ['=', '+', '-', '@', "\t", "\r"])) {
                return "'" . $val;
            }
            return $val;
        }, array_values($row));
        fputcsv($out, $sanitized);
    }
    fclose($out);
    exit;
}

// The user comes from the sign-in token only. A role in the web address is ignored.
$me = require_role($pdo, ['HR', 'OPS', 'COMPLIANCE', 'MANAGER', 'TL']);
$type = strtolower(trim($_GET['type'] ?? 'attendance'));
$format = strtolower(trim($_GET['format'] ?? 'xlsx'));
if (in_array($type, ['master', 'monthly_attendance', 'monthly', 'summary'], true)) $type = 'attendance';

function send_export($name, $sheet, $headers, $rows, $widths) {
    global $format, $me, $pdo, $type;
    if ($format === 'json') json_out(["success" => true, "rows" => array_map(fn($r) => array_combine($headers, array_values($r)), $rows)]);
    log_audit($pdo, $me['employee_id'], $me['email'], 'DATA_EXPORTED', 'export', $type, ['rows' => count($rows)]);
    if ($format === 'csv') stream_csv_download("$name.csv", $headers, $rows);
    stream_xlsx_download("$name.xlsx", $sheet, $headers, $rows, $widths);
    exit;
}

/** People included in this export: what the user may see, then the filters. */
function export_people($me) {
    [$sql, $p] = scope_sql($me);
    $d = trim($_GET['department'] ?? '');
    if ($d !== '' && strpos($d, 'All') !== 0) { $sql .= " AND (e.department = ? OR e.department LIKE ?)"; array_push($p, $d, "%$d%"); }
    $t = trim($_GET['team_id'] ?? $_GET['team'] ?? '');
    if ($t !== '' && strpos($t, 'All') !== 0) { $sql .= ctype_digit($t) ? " AND e.team_id = ?" : " AND e.team_name = ?"; $p[] = $t; }
    $w = trim($_GET['target_employee_id'] ?? $_GET['filter_employee_id'] ?? $_GET['employee_id'] ?? '');
    if ($w !== '' && strtolower($w) !== 'all') { $sql .= " AND (e.id = ? OR e.employee_code = ?)"; array_push($p, $w, $w); }
    return [$sql, $p];
}

function export_period() {
    $from = to_date($_GET['start_date'] ?? ''); $to = to_date($_GET['end_date'] ?? '');
    if ($from && $to) return $from <= $to ? [$from, $to] : [$to, $from];
    $y = (int)($_GET['year'] ?? 0) ?: (int)date('Y'); $m = trim($_GET['month'] ?? '');
    if (preg_match('/^(\d{4})-(\d{1,2})$/', $m, $x)) { $y = (int)$x[1]; $m = $x[2]; }
    elseif ($m !== '' && !is_numeric($m)) { $ts = strtotime("1 $m $y"); $m = $ts ? date('n', $ts) : date('n'); }
    $m = min(12, max(1, (int)$m ?: (int)date('n')));
    $from = sprintf('%04d-%02d-01', $y, $m);
    return [$from, date('Y-m-t', strtotime($from))];
}

[$scope, $p] = export_people($me);

if ($type === 'attendance') {
    if ($me['role_id'] === 'TL') deny("Only managers, Ops, HR and admins can export the attendance master.");
    [$from, $to] = export_period();
    $full = $from === date('Y-m-01', strtotime($from)) && $to === date('Y-m-t', strtotime($from));
    $label = $full ? date('F Y', strtotime($from)) : date('d M Y', strtotime($from)) . ' to ' . date('d M Y', strtotime($to));
    $totalDays = (int)round((strtotime($to) - strtotime($from)) / 86400) + 1;
    $people = db_all($pdo, "SELECT e.* FROM employees e WHERE $scope AND e.employment_status NOT IN ('INACTIVE','RESIGNED','TERMINATED') ORDER BY e.employee_code", $p);
    $hol = array_flip(db_run($pdo, "SELECT DISTINCT date FROM holidays WHERE status = 'ACTIVE' AND date BETWEEN ? AND ?", [$from, $to])->fetchAll(PDO::FETCH_COLUMN));
    $att = []; $lv = [];
    foreach (db_all($pdo, "SELECT employee_id, date, status, check_in, gross_minutes FROM attendance_records WHERE date BETWEEN ? AND ? ORDER BY id DESC", [$from, $to]) as $a) $att[$a['employee_id']][$a['date']] = $a;
    foreach (db_all($pdo, "SELECT employee_id, leave_type, start_date, end_date, days_count, is_half_day FROM leave_applications WHERE status = 'APPROVED' AND start_date <= ? AND end_date >= ?", [$to, $from]) as $l) $lv[$l['employee_id']][] = $l;

    $weekOff = 0; $holN = 0; $days = [];
    for ($t = strtotime($from); $t <= strtotime($to); $t = strtotime('+1 day', $t)) {
        $d = date('Y-m-d', $t); $sun = is_weekly_off($pdo, $d);
        $days[$d] = $sun ? 'off' : (isset($hol[$d]) ? 'holiday' : 'work');
        if ($sun) $weekOff++; elseif (isset($hol[$d])) $holN++;
    }
    $today = date('Y-m-d');
    $fullShift = (int)setting($pdo, 'attendance', 'fullDayWorkMinutes') + (int)setting($pdo, 'attendance', 'breakMinutes');
    $rows = [];
    foreach ($people as $e) {
        $present = $half = $absent = $paid = $lwp = $ot = $extra = $payable = 0.0;
        foreach ($days as $d => $kind) {
            // Days before joining and days still to come are neither paid nor absent
            if ($d > $today || ($e['date_of_joining'] && $d < $e['date_of_joining'])) continue;
            $a = $att[$e['id']][$d] ?? null;
            $st = strtoupper($a['status'] ?? '');
            if ($a && $a['gross_minutes'] > $fullShift) $ot += round(($a['gross_minutes'] - $fullShift) / 60, 1);
            if ($kind !== 'work') { // weekly offs and holidays are paid. Working on one earns an extra day.
                $payable += 1;
                if ($a && $a['check_in']) { $x = $st === 'HALF_DAY' ? 0.5 : 1; $extra += $x; $payable += $x; }
                continue;
            }
            $worked = 0.0;
            if ($st === 'HALF_DAY') { $worked = 0.5; $half++; }
            elseif (in_array($st, ['PRESENT', 'LATE', 'REGULARIZED', 'ON_DUTY', 'ON_BREAK'], true)) { $worked = 1.0; $present++; }
            $rest = 1 - $worked;
            foreach ($lv[$e['id']] ?? [] as $l) {
                if ($rest <= 0 || $d < $l['start_date'] || $d > $l['end_date']) continue;
                $x = min($rest, $l['is_half_day'] ? 0.5 : 1.0);
                if (is_unpaid_leave($l['leave_type'])) $lwp += $x; else { $paid += $x; $payable += $x; }
                $rest -= $x;
            }
            $payable += $worked;
            if ($worked == 0 && $d < $today) $absent += max(0, $rest); // today is not over yet
        }
        $rows[] = [$e['employee_code'], $e['full_name'], $e['department'], $e['team_name'] ?: '—', $e['designation'], $label, (int)substr($from, 0, 4), $totalDays, $totalDays - $weekOff - $holN,
            $present, $absent, $half, $paid, $lwp, round($ot, 1), $holN, $weekOff, $extra, round($payable, 1), 'No'];
    }
    send_export(setting($pdo, 'company', 'shortName') . '_Attendance_Master_' . $from . '_to_' . $to, 'Attendance Master', ['Emp Code', 'Employee Name', 'Department', 'Team', 'Designation', 'Period / Month', 'Year', 'Total Days', 'Working Days', 'Present', 'Absent', 'Half Days', 'Paid Leave', 'LWP', 'OT Hours', 'Holidays', 'Week Off', 'Worked H/WO', 'Payable Days', 'Finalized'], $rows, [14, 25, 20, 20, 25, 22, 10, 12, 14, 10, 10, 11, 12, 10, 11, 11, 11, 13, 14, 11]);
}

if ($type === 'daily_attendance' || $type === 'daily') {
    [$from, $to] = export_period();
    $rows = [];
    foreach (db_all($pdo, "SELECT a.*, e.full_name, e.employee_code AS code, e.department AS dept, e.team_name, e.designation FROM attendance_records a JOIN employees e ON e.id = a.employee_id WHERE $scope AND a.date BETWEEN ? AND ? ORDER BY a.date DESC, a.check_in_iso", array_merge($p, [$from, $to])) as $r) {
        $g = (int)$r['gross_minutes']; $b = (int)$r['total_break_minutes']; $n = max(0, $g - $b);
        $rows[] = [$r['date'], date('l', strtotime($r['date'])), $r['code'], $r['full_name'], $r['dept'], $r['team_name'] ?: '—', $r['designation'], $r['check_in'] ?: '—', $b . 'm', $r['check_out'] ?: '—', floor($g / 60) . 'h ' . sprintf('%02d', $g % 60) . 'm', floor($n / 60) . 'h ' . sprintf('%02d', $n % 60) . 'm', (int)$r['late_minutes'] . 'm', $r['status'], $r['work_mode'] ?: 'OFFICE', $r['location']];
    }
    send_export(setting($pdo, 'company', 'shortName') . '_Daily_Attendance_' . $from . '_to_' . $to, 'Daily Attendance', ['Date', 'Day of Week', 'Employee Code', 'Employee Name', 'Department', 'Team', 'Designation', 'Check In', 'Break Time', 'Check Out', 'Gross Hours', 'Net Worked Hours', 'Late Arrival', 'Status', 'Work Mode', 'Location'], $rows, [12, 14, 14, 24, 18, 18, 22, 12, 12, 12, 12, 16, 12, 14, 12, 30]);
}

if ($type === 'employees' || $type === 'people') {
    $st = trim($_GET['status'] ?? '');
    if ($st !== '' && $st !== 'All') { $scope .= " AND e.employment_status = ?"; $p[] = $st; }
    $rows = [];
    foreach (db_all($pdo, "SELECT e.* FROM employees e WHERE $scope ORDER BY e.employee_code", $p) as $e) $rows[] = [$e['employee_code'], $e['full_name'], $e['work_email'] ?: $e['email'], $e['phone'], canonical_role($e['role_id']), $e['department'], $e['designation'], $e['manager'], $e['team_lead'], $e['team_name'], $e['branch_name'], $e['employment_status'], $e['date_of_joining']];
    send_export(setting($pdo, 'company', 'shortName') . '_Employees_' . date('Ymd_His'), 'Employees', ['Employee Code', 'Full Name', 'Work Email', 'Phone', 'Role', 'Department', 'Designation', 'Reporting Manager', 'Team Lead', 'Team', 'Branch', 'Employment Status', 'Joining Date'], $rows, [14, 24, 28, 16, 14, 18, 22, 22, 20, 18, 24, 16, 14]);
}

if ($type === 'leaves') {
    $st = trim($_GET['status'] ?? '');
    if ($st !== '' && $st !== 'All') { $scope .= " AND l.status = ?"; $p[] = $st; }
    $rows = [];
    foreach (db_all($pdo, "SELECT l.*, e.full_name, e.employee_code AS code, e.department AS dept FROM leave_applications l JOIN employees e ON e.id = l.employee_id WHERE $scope ORDER BY l.created_at DESC", $p) as $l) $rows[] = [$l['created_at'], $l['code'], $l['full_name'], $l['dept'], $l['leave_type'], $l['start_date'], $l['end_date'], $l['days_count'], $l['is_half_day'] ? 'YES' : 'NO', $l['status'], $l['reason'], $l['approved_by_name'], $l['reviewed_at'], $l['rejection_reason']];
    send_export(setting($pdo, 'company', 'shortName') . '_Leaves_' . date('Ymd_His'), 'Leaves', ['Application Date', 'Employee Code', 'Employee Name', 'Department', 'Leave Type', 'Start Date', 'End Date', 'Days Count', 'Half Day', 'Status', 'Reason', 'Reviewed By', 'Reviewed At', 'Rejection Reason'], $rows, [18, 14, 22, 18, 22, 14, 14, 12, 10, 12, 28, 24, 18, 25]);
}
json_out(["success" => false, "error" => "Unknown export type."], 400);
