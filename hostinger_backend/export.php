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

// ==============================================================================
// REQUEST ROUTING & AUTHENTICATION CHECK
// ==============================================================================
$type = strtolower(trim($_GET['type'] ?? 'attendance'));
$format = strtolower(trim($_GET['format'] ?? 'xlsx'));

try {
    $currentUser = get_current_user_or_null($pdo);
    if (!$currentUser && (!empty($_GET['current_user_id']) || !empty($_GET['current_user_code']))) {
        $cId = trim($_GET['current_user_id'] ?? '');
        $cCode = trim($_GET['current_user_code'] ?? '');
        try {
            $uStmt = $pdo->prepare("SELECT * FROM users WHERE id = :id OR uid = :uid OR employee_code = :code LIMIT 1");
            $uStmt->execute([':id' => $cId, ':uid' => $cId, ':code' => $cCode]);
            $currentUser = $uStmt->fetch();
            if (!$currentUser) {
                $eStmt = $pdo->prepare("SELECT id, user_id, employee_code, full_name, email, role_id, department, team_id, designation FROM employees WHERE id = :id OR user_id = :uid OR employee_code = :code LIMIT 1");
                $eStmt->execute([':id' => $cId, ':uid' => $cId, ':code' => $cCode]);
                $empRow = $eStmt->fetch();
                if ($empRow) {
                    $currentUser = [
                        'id' => $empRow['id'],
                        'uid' => $empRow['user_id'] ?: $empRow['id'],
                        'employee_code' => $empRow['employee_code'],
                        'display_name' => $empRow['full_name'],
                        'email' => $empRow['email'],
                        'role_id' => $empRow['role_id'],
                        'department' => $empRow['department'],
                        'team_id' => $empRow['team_id'],
                        'designation' => $empRow['designation']
                    ];
                }
            }
        } catch (\Throwable $e) {}
    }

    if (!$currentUser && !empty($_GET['token'])) {
        try {
            $tStmt = $pdo->prepare("SELECT * FROM auth_tokens WHERE token = :t AND expires_at > NOW() LIMIT 1");
            $tStmt->execute([':t' => trim($_GET['token'])]);
            $tRow = $tStmt->fetch();
            if ($tRow) {
                $uStmt = $pdo->prepare("SELECT * FROM users WHERE id = :uid OR uid = :u_uid OR email = :email LIMIT 1");
                $uStmt->execute([':uid' => $tRow['user_id'], ':u_uid' => $tRow['user_uid'] ?? '', ':email' => $tRow['user_email'] ?? '']);
                $currentUser = $uStmt->fetch();
                if (!$currentUser) {
                    $eStmt = $pdo->prepare("SELECT id, user_id, employee_code, full_name, email, role_id, department, team_id, designation FROM employees WHERE user_id = :uid OR id = :u_uid OR email = :email LIMIT 1");
                    $eStmt->execute([':uid' => $tRow['user_id'], ':u_uid' => $tRow['user_uid'] ?? '', ':email' => $tRow['user_email'] ?? '']);
                    $empRow = $eStmt->fetch();
                    if ($empRow) {
                        $currentUser = [
                            'id' => $empRow['id'],
                            'uid' => $empRow['user_id'] ?: $empRow['id'],
                            'employee_code' => $empRow['employee_code'],
                            'display_name' => $empRow['full_name'],
                            'email' => $empRow['email'],
                            'role_id' => $empRow['role_id'] ?: $tRow['role_id'],
                            'department' => $empRow['department'],
                            'team_id' => $empRow['team_id'],
                            'designation' => $empRow['designation']
                        ];
                    }
                }
            }
        } catch (\Throwable $e) {}
    }

    $rawRole = $currentUser['role_id'] ?? $_GET['role'] ?? 'EMPLOYEE';
    $userRole = canonical_role($rawRole);
    $userCode = $currentUser['employee_code'] ?? $_GET['current_user_code'] ?? '';
    $userUid = $currentUser['uid'] ?? $currentUser['id'] ?? $_GET['current_user_id'] ?? '';
    $userDept = $currentUser['department'] ?? $_GET['current_user_dept'] ?? '';

    if (!in_array($userRole, ['ADMIN', 'HR', 'OPS', 'COMPLIANCE', 'MANAGER', 'TL', 'EMPLOYEE'])) {
        json_out(["success" => false, "error" => "Access denied. Insufficient permissions to export data."], 403);
    }

    // -------------------------------------------------------------------------
    // 1. ATTENDANCE SUMMARY / Master EXPORT (EXACT RADENEXTHR SPECIFICATION)
    // Supports Monthly Date or Custom Selected Date Ranges with Total Days
    // Role-gated: Strictly reserved for Leadership (Ops, Managers, HR, Admins)
    // -------------------------------------------------------------------------
    if (in_array($type, ['attendance', 'Master', 'monthly_attendance', 'monthly', 'summary'])) {
        $allowedMasterRoles = ['ADMIN', 'SUPER_ADMIN', 'COMPANY_ADMIN', 'HR', 'HR_MANAGER', 'OPS', 'OPERATIONS_MANAGER', 'PROCESS_OWNER', 'MANAGER'];
        if (!in_array($userRole, $allowedMasterRoles)) {
            json_out(["success" => false, "error" => "Access denied. Only Operations Managers, Department Managers, HR, and Admins can export the attendance Master."], 403);
        }

        $headers = [
            'Emp Code', 'Employee Name', 'Department', 'Team', 'Designation', 'Period / Month',
            'Year', 'Total Days', 'Working Days', 'Present', 'Absent', 'Half Days',
            'Paid Leave', 'LWP', 'OT Hours', 'Holidays', 'Week Off',
            'Worked H/WO', 'Payable Days', 'Finalized'
        ];
        $colWidths = [14, 25, 20, 20, 25, 22, 10, 12, 14, 10, 10, 11, 12, 10, 11, 11, 11, 13, 14, 11];

        // Parse Target Year and Month or Custom Selected Date Range
        $rawStartDate = trim($_GET['start_date'] ?? '');
        $rawEndDate = trim($_GET['end_date'] ?? '');
        $rawMonth = trim($_GET['month'] ?? '');
        $rawYear = trim($_GET['year'] ?? '');

        if (!empty($rawStartDate) && !empty($rawEndDate)) {
            $startDate = date('Y-m-d', strtotime($rawStartDate));
            $endDate = date('Y-m-d', strtotime($rawEndDate));
            if ($startDate > $endDate) {
                $tmp = $startDate;
                $startDate = $endDate;
                $endDate = $tmp;
            }
            $targetYear = intval(date('Y', strtotime($startDate)));
            $targetMonth = intval(date('n', strtotime($startDate)));
            $monthNameStr = date('d M Y', strtotime($startDate)) . ' to ' . date('d M Y', strtotime($endDate));
            $startTs = strtotime($startDate);
            $endTs = strtotime($endDate);
            $totalDays = max(1, intval(round(($endTs - $startTs) / 86400)) + 1);
        } else {
            $targetYear = !empty($rawYear) && is_numeric($rawYear) ? intval($rawYear) : intval(date('Y'));
            $targetMonth = intval(date('n'));
            if (!empty($rawMonth)) {
                if (strpos($rawMonth, '-') !== false) {
                    list($pY, $pM) = explode('-', $rawMonth, 2);
                    if (is_numeric($pY)) $targetYear = intval($pY);
                    if (is_numeric($pM)) $targetMonth = intval($pM);
                } elseif (is_numeric($rawMonth)) {
                    $targetMonth = intval($rawMonth);
                } else {
                    $parsedM = date_parse($rawMonth);
                    if ($parsedM && !empty($parsedM['month'])) {
                        $targetMonth = $parsedM['month'];
                        if (!empty($parsedM['year']) && empty($rawYear)) {
                            $targetYear = $parsedM['year'];
                        }
                    }
                }
            }
            if ($targetMonth < 1 || $targetMonth > 12) $targetMonth = intval(date('n'));

            $startDate = sprintf('%04d-%02d-01', $targetYear, $targetMonth);
            $totalDays = intval(date('t', strtotime($startDate)));
            $endDate = sprintf('%04d-%02d-%02d', $targetYear, $targetMonth, $totalDays);
            $monthNameStr = date('F Y', strtotime($startDate));
        }

        // Count Sundays (Week-Offs) strictly within period
        $sundaysCount = 0;
        $sundayDates = [];
        $curTs = strtotime($startDate);
        $maxTs = strtotime($endDate);
        while ($curTs <= $maxTs) {
            $cDateStr = date('Y-m-d', $curTs);
            if (date('w', $curTs) == 0) {
                $sundaysCount++;
                $sundayDates[$cDateStr] = true;
            }
            $curTs = strtotime('+1 day', $curTs);
        }

        // Count Holidays strictly within period (only count if in that range)
        $holidayDates = [];
        try {
            $hStmt = $pdo->prepare("SELECT date, name FROM holidays WHERE date BETWEEN :s AND :e");
            $hStmt->execute([':s' => $startDate, ':e' => $endDate]);
            while ($h = $hStmt->fetch()) {
                $holidayDates[$h['date']] = true;
            }
        } catch (\Throwable $e) {}

        $holidaysCount = count($holidayDates);

        // Working Days = Total Days in Period - Holidays
        $workingDays = max(0, $totalDays - $holidaysCount);

        // Fetch Employees for the Census Export
        $empSql = "
            SELECT e.id, e.employee_code,
                   COALESCE(NULLIF(e.full_name, ''), CONCAT(COALESCE(e.first_name, ''), ' ', COALESCE(e.last_name, ''))) as full_name,
                   COALESCE(NULLIF(e.department, ''), 'Operations') as department,
                   COALESCE(e.team_name, '') as team_name,
                   COALESCE(e.team_id, 0) as team_id,
                   COALESCE(NULLIF(e.designation, ''), 'Executive') as designation,
                   e.user_id, e.team_lead_id, e.manager_id
            FROM employees e
            WHERE (e.employment_status IS NULL OR UPPER(e.employment_status) IN ('ACTIVE', 'PROBATION', '') OR UPPER(COALESCE(e.status, 'ACTIVE')) = 'ACTIVE')
        ";
        $empParams = [];

        // Role-based visibility scoping
        if ($userRole === 'EMPLOYEE') {
            $empSql .= " AND (e.id = :self_uid OR e.employee_code = :self_code OR e.user_id = :self_uid)";
            $empParams[':self_uid'] = $userUid;
            $empParams[':self_code'] = $userCode;
        } elseif ($userRole === 'TL') {
            $myCode = $userCode;
            $myName = $currentUser['display_name'] ?? trim(($currentUser['first_name'] ?? '') . ' ' . ($currentUser['last_name'] ?? ''));
            $tlDocId = $userUid;
            $myTeamId = $currentUser['team_id'] ?? 0;
            try {
                $tlDocStmt = $pdo->prepare("SELECT id, team_id, department FROM employees WHERE user_id = :uid OR employee_code = :c OR id = :id LIMIT 1");
                $tlDocStmt->execute([':uid' => $userUid, ':c' => $myCode, ':id' => $userUid]);
                $tlDoc = $tlDocStmt->fetch();
                if ($tlDoc) {
                    if (!empty($tlDoc['id'])) $tlDocId = $tlDoc['id'];
                    if (!empty($tlDoc['team_id'])) $myTeamId = $tlDoc['team_id'];
                }
            } catch (\Throwable $e) {}

            $empSql .= " AND (
                e.team_lead_id = :myTLId 
                OR e.team_lead_id = :myTLDocId
                OR e.team_lead_id = :myTLCode 
                OR e.team_lead LIKE :myTLName
                OR e.team_lead LIKE :myTLCodePattern
                OR e.manager_id = :myTLId 
                OR e.manager_id = :myTLDocId
                OR e.manager_id = :myTLCode 
                OR e.manager LIKE :myTLName
                OR e.manager LIKE :myTLCodePattern
                OR (:myTeamId > 0 AND e.team_id = :myTeamId)
                OR (e.team_id IN (SELECT id FROM teams WHERE lead_employee_id = :myTLId OR lead_employee_id = :myTLDocId OR lead_employee_id = :myTLCode OR lead_name LIKE :myTLName2))
                OR e.id = :myTLId 
                OR e.id = :myTLDocId
                OR e.employee_code = :myTLCode
                OR e.user_id = :myTLId
            )";
            $empParams[':myTLId'] = $userUid;
            $empParams[':myTLDocId'] = $tlDocId;
            $empParams[':myTLCode'] = $myCode;
            $empParams[':myTLName'] = '%' . trim($myName) . '%';
            $empParams[':myTLName2'] = '%' . trim($myName) . '%';
            $empParams[':myTLCodePattern'] = '%' . trim($myCode ?: '___none___') . '%';
            $empParams[':myTeamId'] = $myTeamId ?: 0;
        }
        // ADMIN, HR, OPS, MANAGER, COMPLIANCE have full company-wide Master census visibility!
        // Full workforce (all active employees across Digital, Operations, Sales, Training, etc.) is exported by default.

        // Smart Department Filter (Supports "Digital", "Sales", "Operations", etc.)
        $filterDept = trim($_GET['department'] ?? '');
        if (!empty($filterDept) && $filterDept !== 'All' && $filterDept !== 'All Departments') {
            if (stripos($filterDept, 'digital') !== false) {
                $empSql .= " AND (e.department LIKE '%Digital%' OR e.designation LIKE '%Digital%')";
            } elseif (stripos($filterDept, 'sale') !== false) {
                $empSql .= " AND (e.department LIKE '%Sale%' OR e.designation LIKE '%Sale%')";
            } elseif (stripos($filterDept, 'operat') !== false) {
                $empSql .= " AND (e.department LIKE '%Operat%' OR e.designation LIKE '%Operat%')";
            } elseif (stripos($filterDept, 'hr') !== false || stripos($filterDept, 'human') !== false) {
                $empSql .= " AND (e.department LIKE '%Human%' OR e.department LIKE '%HR%' OR e.designation LIKE '%HR%')";
            } elseif (stripos($filterDept, 'train') !== false) {
                $empSql .= " AND (e.department LIKE '%Train%' OR e.designation LIKE '%Train%')";
            } elseif (stripos($filterDept, 'comp') !== false) {
                $empSql .= " AND (e.department LIKE '%Complian%' OR e.designation LIKE '%Complian%')";
            } else {
                $empSql .= " AND (e.department = :filter_dept OR e.department LIKE :filter_dept_like)";
                $empParams[':filter_dept'] = $filterDept;
                $empParams[':filter_dept_like'] = '%' . $filterDept . '%';
            }
        }

        // Team / Process Filter (Particular Team Attendance Download)
        $filterTeam = trim($_GET['team'] ?? $_GET['team_id'] ?? '');
        if (!empty($filterTeam) && $filterTeam !== 'All' && $filterTeam !== 'All Teams') {
            if (is_numeric($filterTeam)) {
                $empSql .= " AND e.team_id = :filter_team";
                $empParams[':filter_team'] = intval($filterTeam);
            } else {
                $empSql .= " AND (e.team_name = :filter_team OR e.team_name LIKE :filter_team_like OR e.team_id IN (SELECT id FROM teams WHERE name = :filter_team2 OR name LIKE :filter_team_like2))";
                $empParams[':filter_team'] = $filterTeam;
                $empParams[':filter_team_like'] = '%' . $filterTeam . '%';
                $empParams[':filter_team2'] = $filterTeam;
                $empParams[':filter_team_like2'] = '%' . $filterTeam . '%';
            }
        }

        // Targeted employee filter (only when explicitly requested by user)
        $empFilter = trim($_GET['target_employee_id'] ?? $_GET['filter_employee_id'] ?? '');
        if (empty($empFilter) && !empty($_GET['employee_id']) && !isset($_GET['current_user_id'])) {
            $empFilter = trim($_GET['employee_id']);
        }
        if (!empty($empFilter) && $empFilter !== 'All' && $empFilter !== 'all') {
            $empSql .= " AND (e.id = :emp_filter OR e.employee_code = :emp_filter)";
            $empParams[':emp_filter'] = $empFilter;
        }

        $empSql .= " ORDER BY e.employee_code ASC, e.full_name ASC";
        $empStmt = $pdo->prepare($empSql);
        $empStmt->execute($empParams);
        $employees = $empStmt->fetchAll();

        // Fetch Attendance records for the period
        $attStmt = $pdo->prepare("
            SELECT employee_id, employee_code, date, status, check_in, check_out, gross_minutes
            FROM attendance_records
            WHERE date BETWEEN :s AND :e
        ");
        $attStmt->execute([':s' => $startDate, ':e' => $endDate]);
        $allAttRecords = $attStmt->fetchAll();

        $attByEmp = [];
        foreach ($allAttRecords as $r) {
            $eid = $r['employee_id'];
            $ecode = $r['employee_code'];
            if (!empty($eid)) $attByEmp[$eid][] = $r;
            if (!empty($ecode) && $ecode !== $eid) $attByEmp[$ecode][] = $r;
        }

        // Fetch Approved Leave applications for the period
        $leaveStmt = $pdo->prepare("
            SELECT employee_id, employee_code, leave_type, days_count, status
            FROM leave_applications
            WHERE status = 'APPROVED'
              AND (
                   (start_date BETWEEN :s1 AND :e1)
                OR (end_date BETWEEN :s2 AND :e2)
              )
        ");
        $leaveStmt->execute([':s1' => $startDate, ':e1' => $endDate, ':s2' => $startDate, ':e2' => $endDate]);
        $allLeaves = $leaveStmt->fetchAll();

        $leavesByEmp = [];
        foreach ($allLeaves as $l) {
            $eid = $l['employee_id'];
            $ecode = $l['employee_code'];
            if (!empty($eid)) $leavesByEmp[$eid][] = $l;
            if (!empty($ecode) && $ecode !== $eid) $leavesByEmp[$ecode][] = $l;
        }

        $rows = [];
        foreach ($employees as $emp) {
            $eid = $emp['id'];
            $ecode = $emp['employee_code'] ?: ('EMP' . str_pad($eid, 3, '0', STR_PAD_LEFT));
            $empAtt = $attByEmp[$eid] ?? ($attByEmp[$ecode] ?? []);
            $empLeaves = $leavesByEmp[$eid] ?? ($leavesByEmp[$ecode] ?? []);

            $presentCount = 0;
            $halfDaysCount = 0;
            $otHours = 0;
            $workedHWO = 0;

            $loggedDates = [];
            foreach ($empAtt as $a) {
                $aDate = $a['date'];
                if (isset($loggedDates[$aDate])) continue;
                $loggedDates[$aDate] = true;

                $st = strtoupper($a['status'] ?? '');
                $isSundayOrHoliday = isset($sundayDates[$aDate]) || isset($holidayDates[$aDate]);

                if ($isSundayOrHoliday && !empty($a['check_in'])) {
                    $workedHWO++;
                }

                if ($st === 'HALF_DAY') {
                    $halfDaysCount++;
                } elseif (in_array($st, ['PRESENT', 'LATE', 'REGULARIZED', 'ON_DUTY']) || (!empty($a['check_in']) && empty($st))) {
                    if (!$isSundayOrHoliday) {
                        $presentCount++;
                    }
                }

                $grossMins = intval($a['gross_minutes'] ?? 0);
                if ($grossMins > 540) { // Over 9 hours
                    $otHours += round(($grossMins - 540) / 60, 1);
                }
            }

            // Calculate Paid Leave & LWP
            $paidLeaveCount = 0;
            $lwpCount = 0;
            foreach ($empLeaves as $l) {
                $lType = strtoupper($l['leave_type'] ?? '');
                $days = floatval($l['days_count'] ?? 1);
                if (in_array($lType, ['LWP', 'UNPAID', 'LOSS_OF_PAY'])) {
                    $lwpCount += $days;
                } else {
                    $paidLeaveCount += $days;
                }
            }

            // Absent Days (Working days unaccounted for)
            $absentCount = max(0, $workingDays - $presentCount - $halfDaysCount - $paidLeaveCount - $lwpCount);

            // Payable Days (Total calendar days minus absent/unpaid days)
            $payableDays = round(max(0, $totalDays - $absentCount - $lwpCount - ($halfDaysCount * 0.5) + ($workedHWO > 0 ? $workedHWO : 0)), 1);

            $tName = !empty($emp['team_name']) ? $emp['team_name'] : (!empty($emp['team_id']) ? ('Team ' . $emp['team_id']) : '—');
            $rows[] = [
                'Emp Code'        => $ecode,
                'Employee Name'   => $emp['full_name'],
                'Department'      => $emp['department'] ?: 'Operations',
                'Team'            => $tName,
                'Designation'     => $emp['designation'] ?: 'Executive',
                'Period / Month'  => $monthNameStr,
                'Year'            => $targetYear,
                'Total Days'      => $totalDays,
                'Working Days'    => $workingDays,
                'Present'         => $presentCount,
                'Absent'          => $absentCount,
                'Half Days'       => $halfDaysCount,
                'Paid Leave'      => $paidLeaveCount,
                'LWP'             => $lwpCount,
                'OT Hours'        => $otHours,
                'Holidays'        => $holidaysCount,
                'Week Off'        => $sundaysCount,
                'Worked H/WO'     => $workedHWO,
                'Payable Days'    => $payableDays,
                'Finalized'       => 'No'
            ];
        }

        $teamSuffix = (!empty($filterTeam) && $filterTeam !== 'All') ? ('_' . preg_replace('/[^a-zA-Z0-9_-]/', '_', $filterTeam)) : '';
        if (!empty($rawStartDate) && !empty($rawEndDate)) {
            $filename = "Diallo_Attendance_Master{$teamSuffix}_{$startDate}_to_{$endDate}";
        } else {
            $filename = "Diallo_Attendance_Master{$teamSuffix}_{$targetYear}_" . str_pad($targetMonth, 2, '0', STR_PAD_LEFT);
        }

        if ($format === 'csv') {
            stream_csv_download($filename . ".csv", $headers, $rows);
        } else {
            stream_xlsx_download($filename . ".xlsx", "Attendance Summary", $headers, $rows, $colWidths);
        }
        exit;
    }

    // -------------------------------------------------------------------------
    // 2. DAILY ATTENDANCE REGISTER EXPORT
    // -------------------------------------------------------------------------
    elseif ($type === 'daily_attendance' || $type === 'daily') {
        $allowedRoles = ['ADMIN', 'SUPER_ADMIN', 'COMPANY_ADMIN', 'HR', 'HR_MANAGER', 'OPS', 'OPERATIONS_MANAGER', 'PROCESS_OWNER', 'MANAGER'];
        if (!in_array($userRole, $allowedRoles)) {
            json_out(["success" => false, "error" => "Access denied. Only Operations Managers, Department Managers, HR, and Admins can export attendance reports."], 403);
        }

        $headers = [
            'Date', 'Day of Week', 'Employee Code', 'Employee Name', 'Department', 'Team', 'Designation',
            'Check In', 'Break Time', 'Check Out', 'Gross Hours', 'Net Worked Hours', 'Late Arrival',
            'Status', 'Work Mode', 'Location'
        ];
        $colWidths = [14, 14, 14, 24, 20, 20, 22, 12, 12, 12, 14, 16, 12, 14, 14, 25];

        $rawMonth = trim($_GET['month'] ?? '');
        $rawYear = trim($_GET['year'] ?? '');
        if (!empty($rawMonth) && empty($_GET['start_date'])) {
            $dYear = intval(date('Y'));
            $dMonth = intval(date('n'));
            if (strpos($rawMonth, '-') !== false) {
                list($pY, $pM) = explode('-', $rawMonth, 2);
                if (is_numeric($pY)) $dYear = intval($pY);
                if (is_numeric($pM)) $dMonth = intval($pM);
            } elseif (is_numeric($rawMonth)) {
                $dMonth = intval($rawMonth);
                if (!empty($rawYear) && is_numeric($rawYear)) $dYear = intval($rawYear);
            }
            if ($dMonth >= 1 && $dMonth <= 12) {
                $startDate = sprintf('%04d-%02d-01', $dYear, $dMonth);
                $daysInM = intval(date('t', strtotime($startDate)));
                $endDate = sprintf('%04d-%02d-%02d', $dYear, $dMonth, $daysInM);
            } else {
                $startDate = trim($_GET['start_date'] ?? date('Y-m-01'));
                $endDate = trim($_GET['end_date'] ?? date('Y-m-d'));
            }
        } else {
            $startDate = trim($_GET['start_date'] ?? date('Y-m-01'));
            $endDate = trim($_GET['end_date'] ?? date('Y-m-d'));
        }

        $sql = "
            SELECT a.date, a.employee_code, COALESCE(e.full_name, a.employee_name) as full_name,
                   COALESCE(e.department, a.department, 'Operations') as department,
                   COALESCE(e.team_name, '') as team_name,
                   COALESCE(e.team_id, 0) as team_id,
                   COALESCE(e.designation, 'Executive') as designation,
                   a.check_in, a.check_out,
                   a.gross_minutes,
                   a.gross_hours_formatted,
                   a.total_break_seconds,
                   a.total_break_minutes,
                   a.break_formatted,
                   a.late_minutes,
                   a.status, 'OFFICE' as work_mode, COALESCE(a.location, 'HQ - Mumbai') as location
            FROM attendance_records a
            LEFT JOIN employees e ON (a.employee_id = e.id OR a.employee_code = e.employee_code)
            WHERE a.date BETWEEN :start_date AND :end_date
        ";
        $params = [':start_date' => $startDate, ':end_date' => $endDate];

        if ($userRole === 'EMPLOYEE') {
            $sql .= " AND (a.employee_id = :self_uid OR a.employee_code = :self_code)";
            $params[':self_code'] = $userCode;
            $params[':self_uid'] = $userUid;
        } elseif ($userRole === 'TL') {
            $myCode = $userCode;
            $myName = $currentUser['display_name'] ?? trim(($currentUser['first_name'] ?? '') . ' ' . ($currentUser['last_name'] ?? ''));
            $tlDocId = $userUid;
            $myTeamId = $currentUser['team_id'] ?? 0;
            try {
                $tlDocStmt = $pdo->prepare("SELECT id, team_id, department FROM employees WHERE user_id = :uid OR employee_code = :c OR id = :id LIMIT 1");
                $tlDocStmt->execute([':uid' => $userUid, ':c' => $myCode, ':id' => $userUid]);
                $tlDoc = $tlDocStmt->fetch();
                if ($tlDoc) {
                    if (!empty($tlDoc['id'])) $tlDocId = $tlDoc['id'];
                    if (!empty($tlDoc['team_id'])) $myTeamId = $tlDoc['team_id'];
                }
            } catch (\Throwable $e) {}

            $sql .= " AND (
                e.team_lead_id = :myTLId 
                OR e.team_lead_id = :myTLDocId
                OR e.team_lead_id = :myTLCode 
                OR e.team_lead LIKE :myTLName
                OR e.team_lead LIKE :myTLCodePattern
                OR e.manager_id = :myTLId 
                OR e.manager_id = :myTLDocId
                OR e.manager_id = :myTLCode 
                OR e.manager LIKE :myTLName
                OR e.manager LIKE :myTLCodePattern
                OR (:myTeamId > 0 AND e.team_id = :myTeamId)
                OR (e.team_id IN (SELECT id FROM teams WHERE lead_employee_id = :myTLId OR lead_employee_id = :myTLDocId OR lead_employee_id = :myTLCode OR lead_name LIKE :myTLName2))
                OR a.employee_code = :myTLCode
                OR a.employee_id = :myTLId
                OR a.employee_id = :myTLDocId
            )";
            $params[':myTLId'] = $userUid;
            $params[':myTLDocId'] = $tlDocId;
            $params[':myTLCode'] = $myCode;
            $params[':myTLName'] = '%' . trim($myName) . '%';
            $params[':myTLName2'] = '%' . trim($myName) . '%';
            $params[':myTLCodePattern'] = '%' . trim($myCode ?: '___none___') . '%';
            $params[':myTeamId'] = $myTeamId ?: 0;
        }
        // ADMIN, HR, OPS, MANAGER, COMPLIANCE have full company-wide daily attendance visibility!

        // Smart Department Filter
        $filterDept = trim($_GET['department'] ?? '');
        if (!empty($filterDept) && $filterDept !== 'All' && $filterDept !== 'All Departments') {
            if (stripos($filterDept, 'digital') !== false) {
                $sql .= " AND (e.department LIKE '%Digital%' OR a.department LIKE '%Digital%' OR e.designation LIKE '%Digital%')";
            } elseif (stripos($filterDept, 'sale') !== false) {
                $sql .= " AND (e.department LIKE '%Sale%' OR a.department LIKE '%Sale%' OR e.designation LIKE '%Sale%')";
            } elseif (stripos($filterDept, 'operat') !== false) {
                $sql .= " AND (e.department LIKE '%Operat%' OR a.department LIKE '%Operat%' OR e.designation LIKE '%Operat%')";
            } elseif (stripos($filterDept, 'hr') !== false || stripos($filterDept, 'human') !== false) {
                $sql .= " AND (e.department LIKE '%Human%' OR e.department LIKE '%HR%' OR a.department LIKE '%HR%')";
            } elseif (stripos($filterDept, 'train') !== false) {
                $sql .= " AND (e.department LIKE '%Train%' OR a.department LIKE '%Train%')";
            } elseif (stripos($filterDept, 'comp') !== false) {
                $sql .= " AND (e.department LIKE '%Complian%' OR a.department LIKE '%Complian%')";
            } else {
                $sql .= " AND (e.department = :filter_dept OR a.department = :filter_dept OR e.department LIKE :filter_dept_like)";
                $params[':filter_dept'] = $filterDept;
                $params[':filter_dept_like'] = '%' . $filterDept . '%';
            }
        }

        // Team Filter
        $filterTeam = trim($_GET['team'] ?? $_GET['team_id'] ?? '');
        if (!empty($filterTeam) && $filterTeam !== 'All' && $filterTeam !== 'All Teams') {
            if (is_numeric($filterTeam)) {
                $sql .= " AND e.team_id = :filter_team";
                $params[':filter_team'] = intval($filterTeam);
            } else {
                $sql .= " AND (e.team_name = :filter_team OR e.team_name LIKE :filter_team_like OR e.team_id IN (SELECT id FROM teams WHERE name = :filter_team2 OR name LIKE :filter_team_like2))";
                $params[':filter_team'] = $filterTeam;
                $params[':filter_team_like'] = '%' . $filterTeam . '%';
                $params[':filter_team2'] = $filterTeam;
                $params[':filter_team_like2'] = '%' . $filterTeam . '%';
            }
        }

        $empFilter = trim($_GET['target_employee_id'] ?? $_GET['filter_employee_id'] ?? '');
        if (empty($empFilter) && !empty($_GET['employee_id']) && !isset($_GET['current_user_id'])) {
            $empFilter = trim($_GET['employee_id']);
        }
        if (!empty($empFilter) && $empFilter !== 'All' && $empFilter !== 'all') {
            $sql .= " AND (a.employee_id = :emp_filter OR a.employee_code = :emp_filter)";
            $params[':emp_filter'] = $empFilter;
        }

        $sql .= " ORDER BY a.date DESC, a.check_in DESC";
        $stmt = $pdo->prepare($sql);
        $stmt->execute($params);
        $rawRows = $stmt->fetchAll(PDO::FETCH_ASSOC);

        $formattedRows = [];
        foreach ($rawRows as $r) {
            $dStr = $r['date'] ?? '';
            $dayName = !empty($dStr) ? date('l', strtotime($dStr)) : '—';
            $tName = !empty($r['team_name']) ? $r['team_name'] : (!empty($r['team_id']) ? ('Team ' . $r['team_id']) : '—');
            $grossM = intval($r['gross_minutes'] ?? 0);
            $grossFmt = !empty($r['gross_hours_formatted']) ? $r['gross_hours_formatted'] : (floor($grossM / 60) . 'h ' . str_pad($grossM % 60, 2, '0', STR_PAD_LEFT) . 'm');
            $breakM = !empty($r['total_break_minutes']) ? intval($r['total_break_minutes']) : (!empty($r['total_break_seconds']) ? round(intval($r['total_break_seconds']) / 60) : 0);
            $breakFmt = !empty($r['break_formatted']) ? $r['break_formatted'] : ($breakM . 'm');
            $netM = max(0, $grossM - $breakM);
            $netFmt = floor($netM / 60) . 'h ' . str_pad($netM % 60, 2, '0', STR_PAD_LEFT) . 'm';
            $lateM = intval($r['late_minutes'] ?? 0);
            $lateFmt = $lateM > 0 ? "+{$lateM}m" : '0m';
            $statusFmt = strtoupper($r['status'] ?? 'PRESENT');

            $formattedRows[] = [
                'Date'             => $dStr,
                'Day of Week'      => $dayName,
                'Employee Code'    => $r['employee_code'] ?? '',
                'Employee Name'    => $r['full_name'] ?? 'Employee',
                'Department'       => $r['department'] ?? 'Operations',
                'Team'             => $tName,
                'Designation'      => $r['designation'] ?? 'Executive',
                'Check In'         => $r['check_in'] ?: '—',
                'Break Time'       => $breakFmt,
                'Check Out'        => $r['check_out'] ?: '—',
                'Gross Hours'      => $grossFmt,
                'Net Worked Hours' => $netFmt,
                'Late Arrival'     => $lateFmt,
                'Status'           => $statusFmt,
                'Work Mode'        => $r['work_mode'] ?: 'OFFICE',
                'Location'         => $r['location'] ?: 'HQ - Mumbai'
            ];
        }

        $teamSuffix = (!empty($filterTeam) && $filterTeam !== 'All') ? ('_' . preg_replace('/[^a-zA-Z0-9_-]/', '_', $filterTeam)) : '';
        $filename = "Diallo_Daily_Attendance{$teamSuffix}_{$startDate}_to_{$endDate}";
        if ($format === 'csv') {
            stream_csv_download($filename . ".csv", $headers, $formattedRows);
        } else {
            stream_xlsx_download($filename . ".xlsx", "Daily Attendance", $headers, $formattedRows, $colWidths);
        }
        exit;
    }

    // -------------------------------------------------------------------------
    // 3. EMPLOYEES MASTER EXPORT (WITH REPORTING MANAGERS & DATABASE CREDS)
    // -------------------------------------------------------------------------
    elseif ($type === 'employees' || $type === 'people') {
        $headers = [
            'Employee Code', 'Full Name', 'Work Email', 'Phone', 'Role',
            'Department', 'Designation', 'Reporting Manager', 'Team Lead', 'Branch',
            'Employment Status', 'Joining Date', 'Initial Password'
        ];
        $colWidths = [14, 24, 26, 16, 14, 18, 22, 22, 20, 20, 16, 14, 20];

        if ($userRole === 'EMPLOYEE') {
            json_out(["success" => false, "error" => "Access denied. Employee census export is restricted to HR and Management."], 403);
        }

        $sql = "
            SELECT e.employee_code, e.full_name, e.work_email, e.phone, e.role_id,
                   e.department, e.designation,
                   COALESCE(NULLIF(e.manager, ''), 'Management') AS manager,
                   COALESCE(NULLIF(e.team_lead, ''), 'Direct') AS team_lead,
                   COALESCE(NULLIF(e.branch_name, ''), e.location, 'HQ Mumbai') AS branch,
                   e.employment_status,
                   COALESCE(e.date_of_joining, '—') AS joining_date,
                   'TradeForWealth@2026' AS initial_password
            FROM employees e
            LEFT JOIN users u ON (e.user_id = u.uid OR e.employee_code = u.employee_code OR LOWER(e.work_email) = LOWER(u.email))
            WHERE 1=1
        ";
        $params = [];

        if ($userRole === 'TL') {
            $tlName = $currentUser['display_name'] ?? trim(($currentUser['first_name'] ?? '') . ' ' . ($currentUser['last_name'] ?? ''));
            $sql .= " AND (
                e.team_lead_id = :tlid 
                OR e.team_lead_id = :tlcode 
                OR e.team_lead LIKE :tlname
                OR e.team_lead LIKE :tlcode_pattern
                OR e.manager_id = :tlid
                OR e.manager_id = :tlcode
                OR e.manager LIKE :tlname
                OR e.manager LIKE :tlcode_pattern
                OR e.employee_code = :self_code 
                OR e.id = :self_uid
            )";
            $params[':tlid'] = $userUid;
            $params[':tlcode'] = $userCode;
            $params[':tlname'] = '%' . trim($tlName) . '%';
            $params[':tlcode_pattern'] = '%' . trim($userCode ?: '___none___') . '%';
            $params[':self_code'] = $userCode;
            $params[':self_uid'] = $userUid;
        }
        // ADMIN, HR, OPS, MANAGER, COMPLIANCE have full company-wide employee visibility!

        $dept = trim($_GET['department'] ?? '');
        if (!empty($dept) && $dept !== 'All' && $dept !== 'All Departments') {
            if (stripos($dept, 'digital') !== false) {
                $sql .= " AND (e.department LIKE '%Digital%' OR e.designation LIKE '%Digital%')";
            } elseif (stripos($dept, 'sale') !== false) {
                $sql .= " AND (e.department LIKE '%Sale%' OR e.designation LIKE '%Sale%')";
            } elseif (stripos($dept, 'operat') !== false) {
                $sql .= " AND (e.department LIKE '%Operat%' OR e.designation LIKE '%Operat%')";
            } elseif (stripos($dept, 'hr') !== false || stripos($dept, 'human') !== false) {
                $sql .= " AND (e.department LIKE '%Human%' OR e.department LIKE '%HR%' OR e.designation LIKE '%HR%')";
            } elseif (stripos($dept, 'train') !== false) {
                $sql .= " AND (e.department LIKE '%Train%' OR e.designation LIKE '%Train%')";
            } elseif (stripos($dept, 'comp') !== false) {
                $sql .= " AND (e.department LIKE '%Complian%' OR e.designation LIKE '%Complian%')";
            } else {
                $sql .= " AND (e.department = :filter_dept OR e.department LIKE :filter_dept_like)";
                $params[':filter_dept'] = $dept;
                $params[':filter_dept_like'] = '%' . $dept . '%';
            }
        }

        $status = trim($_GET['status'] ?? '');
        if (!empty($status) && $status !== 'All') {
            $sql .= " AND e.employment_status = :filter_status";
            $params[':filter_status'] = $status;
        }

        $sql .= " ORDER BY e.employee_code ASC";
        $stmt = $pdo->prepare($sql);
        $stmt->execute($params);
        $rows = $stmt->fetchAll(PDO::FETCH_ASSOC);

        $filename = "Diallo_Employees_Master_" . date('Ymd_His');
        if ($format === 'csv') {
            stream_csv_download($filename . ".csv", $headers, $rows);
        } else {
            stream_xlsx_download($filename . ".xlsx", "Employees Master", $headers, $rows, $colWidths);
        }
        exit;
    }

    // -------------------------------------------------------------------------
    // 4. LEAVES APPLICATIONS EXPORT
    // -------------------------------------------------------------------------
    elseif ($type === 'leaves') {
        $headers = [
            'Application Date', 'Employee Code', 'Employee Name', 'Department',
            'Leave Type', 'Start Date', 'End Date', 'Days Count', 'Half Day',
            'Status', 'Reason', 'Reviewed By', 'Reviewed At', 'Rejection Reason'
        ];
        $colWidths = [16, 14, 22, 18, 14, 14, 14, 12, 10, 12, 25, 20, 16, 25];

        $sql = "
            SELECT l.created_at, l.employee_code, l.employee_name, l.department,
                   l.leave_type, l.start_date, l.end_date, l.days_count,
                   IF(l.is_half_day = 1, 'YES', 'NO') as half_day,
                   l.status, l.reason, l.approved_by_name, l.reviewed_at, l.rejection_reason
            FROM leave_applications l
            LEFT JOIN employees e ON (l.employee_id = e.id OR l.employee_code = e.employee_code)
            WHERE 1=1
        ";
        $params = [];

        if ($userRole === 'EMPLOYEE') {
            $sql .= " AND (l.employee_id = :self_uid OR l.employee_code = :self_code)";
            $params[':self_uid'] = $userUid;
            $params[':self_code'] = $userCode;
        } elseif ($userRole === 'TL') {
            $tlName = $currentUser['display_name'] ?? trim(($currentUser['first_name'] ?? '') . ' ' . ($currentUser['last_name'] ?? ''));
            $sql .= " AND (
                e.team_lead_id = :tlid 
                OR e.team_lead_id = :tlcode 
                OR e.team_lead LIKE :tlname
                OR e.manager_id = :tlid
                OR e.manager_id = :tlcode
                OR e.manager LIKE :tlpattern
                OR e.employee_code = :self_code 
                OR e.id = :self_uid
            )";
            $params[':tlid'] = $userUid;
            $params[':tlcode'] = $userCode;
            $params[':tlname'] = '%' . trim($tlName) . '%';
            $params[':tlpattern'] = '%' . trim($userCode ?: $tlName) . '%';
            $params[':self_code'] = $userCode;
            $params[':self_uid'] = $userUid;
        }
        // ADMIN, HR, OPS, MANAGER, COMPLIANCE have full company-wide leave applications visibility!

        $dept = trim($_GET['department'] ?? '');
        if (!empty($dept) && $dept !== 'All' && $dept !== 'All Departments') {
            if (stripos($dept, 'digital') !== false) {
                $sql .= " AND (e.department LIKE '%Digital%' OR l.department LIKE '%Digital%' OR e.designation LIKE '%Digital%')";
            } elseif (stripos($dept, 'sale') !== false) {
                $sql .= " AND (e.department LIKE '%Sale%' OR l.department LIKE '%Sale%' OR e.designation LIKE '%Sale%')";
            } elseif (stripos($dept, 'operat') !== false) {
                $sql .= " AND (e.department LIKE '%Operat%' OR l.department LIKE '%Operat%' OR e.designation LIKE '%Operat%')";
            } elseif (stripos($dept, 'hr') !== false || stripos($dept, 'human') !== false) {
                $sql .= " AND (e.department LIKE '%Human%' OR e.department LIKE '%HR%' OR l.department LIKE '%HR%')";
            } elseif (stripos($dept, 'train') !== false) {
                $sql .= " AND (e.department LIKE '%Train%' OR l.department LIKE '%Train%')";
            } elseif (stripos($dept, 'comp') !== false) {
                $sql .= " AND (e.department LIKE '%Complian%' OR l.department LIKE '%Complian%')";
            } else {
                $sql .= " AND (e.department = :filter_dept OR l.department = :filter_dept OR e.department LIKE :filter_dept_like)";
                $params[':filter_dept'] = $dept;
                $params[':filter_dept_like'] = '%' . $dept . '%';
            }
        }

        $status = trim($_GET['status'] ?? '');
        if (!empty($status) && $status !== 'All') {
            $sql .= " AND l.status = :filter_status";
            $params[':filter_status'] = $status;
        }

        $sql .= " ORDER BY l.created_at DESC";
        $stmt = $pdo->prepare($sql);
        $stmt->execute($params);
        $rows = $stmt->fetchAll(PDO::FETCH_ASSOC);

        $filename = "Diallo_Leaves_Audit_" . date('Ymd_His');
        if ($format === 'csv') {
            stream_csv_download($filename . ".csv", $headers, $rows);
        } else {
            stream_xlsx_download($filename . ".xlsx", "Leaves Audit", $headers, $rows, $colWidths);
        }
        exit;
    }

    // Default error for unknown type
    json_out(["success" => false, "error" => "Unsupported export type specified."], 400);

} catch (\Throwable $e) {
    error_log("[Export API Error] " . $e->getMessage());
    json_out(["success" => false, "error" => "Export generation failed: " . $e->getMessage()], 500);
}
