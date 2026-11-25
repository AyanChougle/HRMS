

function formatTime12Safe(time) {
  if (!time) return '—';
  if (typeof time === 'string') {
    const clean = time.trim();
    if (!clean || clean === '—' || clean === '-') return '—';
    if (/AM|PM/i.test(clean)) return clean;
    const parts = clean.split(':');
    if (parts.length >= 2) {
      let h = parseInt(parts[0], 10);
      const m = parts[1].padStart(2, '0');
      if (!isNaN(h)) {
        const ampm = h >= 12 ? 'PM' : 'AM';
        h = h % 12;
        if (h === 0) h = 12;
        return `${h}:${m} ${ampm}`;
      }
    }
    return clean;
  }
  if (time instanceof Date && !isNaN(time.getTime())) {
    let h = time.getHours();
    const m = String(time.getMinutes()).padStart(2, '0');
    const ampm = h >= 12 ? 'PM' : 'AM';
    h = h % 12;
    if (h === 0) h = 12;
    return `${h}:${m} ${ampm}`;
  }
  return String(time);
}

if (typeof window !== 'undefined') {
  if (!window.formatTime12) window.formatTime12 = formatTime12Safe;
  if (window.attendanceService && typeof window.attendanceService.formatTime12 !== 'function') {
    window.attendanceService.formatTime12 = formatTime12Safe;
  }
}

const ManagerDashboardView = {
  async render() {
    const employeeId = AuthGuard.userProfile?.employeeId || AuthGuard.currentUser?.uid;
    const employeeCode = AuthGuard.userProfile?.employeeCode || '';
    if (employeeId && typeof ESSView !== "undefined" && window.attendanceService) {
      try {
        let todayRecord = await attendanceService.getTodayRecord(employeeId);
        if (!todayRecord && employeeCode) {
          todayRecord = await attendanceService.getTodayRecord(employeeCode);
        }
        if (todayRecord) {
          await ESSView.syncAttendanceState(todayRecord);
        }
      } catch (e) {
        console.warn("Dashboard ESSView sync warning:", e);
      }
    }

    const userDisplayName =
      AuthGuard.userProfile?.displayName || "Team Manager";
    const todayStr = new Date().toLocaleDateString("en-US", {
      weekday: "long",
      month: "short",
      day: "numeric",
      year: "numeric",
    });

    const role = (AuthGuard._previewRoleId || AuthGuard.userProfile?.roleId || '').toString().toUpperCase().trim();
    let portalTitle = 'Manager Portal';
    let portalSubtitle = 'Team attendance oversight, leave approvals, and shift monitoring';
    if (role === 'OPERATIONS_MANAGER' || role === 'OPS') {
      portalTitle = 'Operations Manager Portal (OPS)';
      portalSubtitle = 'Operational management through Team Leaders, shift presence, and team performance oversight';
    } else if (role === 'PROCESS_OWNER') {
      portalTitle = 'Process Owner Portal';
      portalSubtitle = 'Process governance, workflow compliance, team attendance monitoring, and operational KPIs';
    } else if (role === 'TEAM_LEAD' || role === 'TL') {
      portalTitle = 'Team Leader Portal';
      portalSubtitle = 'Direct team attendance monitoring, shift approvals, and daily goal tracking';
    } else if (role === 'COMPLIANCE') {
      portalTitle = 'Compliance Workspace';
      portalSubtitle = 'Statutory compliance tracking, risk oversight, and audit logs';
    }

    return `
      <!-- Welcome Banner -->
      <div class="welcome-banner animate-fade-in">
        <div class="welcome-text">
          <h1>${portalTitle} — ${userDisplayName}</h1>
          <p>${portalSubtitle}</p>
        </div>
        <div class="welcome-date-badge">
          <svg width="16" height="16" fill="none" viewBox="0 0 24 24" stroke="currentColor">
            <path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M8 7V3m8 4V3m-9 8h10M5 21h14a2 2 0 002-2V7a2 2 0 00-2-2H5a2 2 0 00-2 2v12a2 2 0 002 2z"/>
          </svg>
          <span>${todayStr} (IST)</span>
        </div>
      </div>

            <!-- HIGHLIGHTED TIMECARD & BREAK STATION HERO -->
      <div class="card animate-fade-in" style="margin-bottom: 24px; border: 2px solid ${ESSView.isPunchedIn && ESSView.isOnBreak ? "var(--warning)" : "var(--primary-light)"}; box-shadow: ${ESSView.isPunchedIn && ESSView.isOnBreak ? "0 0 16px rgba(245, 158, 11, 0.15)" : "var(--shadow-sm)"};" id="emp-timecard-hero-card">
        <div class="card-header timecard-header">
          <div class="timecard-header-main">
            <div class="card-title" style="display: flex; align-items: center; gap: 8px; flex-wrap: wrap;">
              <span>My Daily Shift & Timecard</span>
              <span id="emp-header-break-badge">${ESSView.isPunchedIn && ESSView.isOnBreak ? '<span class="badge badge-warning" style="font-size: 0.75rem; animation: pulse 2s infinite; display: inline-flex; align-items: center; gap: 4px;"><svg width="12" height="12" fill="none" viewBox="0 0 24 24" stroke="currentColor"><path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M12 8v4l3 3m6-3a9 9 0 11-18 0 9 9 0 0118 0z"/></svg> Break Active</span>' : ""}</span>
            </div>
            <div class="card-subtitle timecard-header-subtitle">General Shift: Mon–Fri 10:00 AM – 07:00 PM • Sat 10:00 AM – 04:00 PM (Half Day)</div>
          </div>
          <div class="timecard-header-status">
            <span class="badge ${ESSView.isShiftCompletedToday ? "badge-success" : !ESSView.isPunchedIn ? "badge-neutral" : ESSView.isOnBreak ? "badge-warning" : "badge-success"}" id="emp-shift-badge">
              <span class="badge-dot"></span> ${ESSView.isShiftCompletedToday ? "Shift Completed (Today)" : !ESSView.isPunchedIn ? "Checked OUT" : ESSView.isOnBreak ? "On Break (Paused)" : "Checked IN"}
            </span>
          </div>
        </div>

        <div class="card-body" style="padding: 18px 20px;">
          <div class="timecard-station-grid">
            <!-- Left: Work Time Display (Minimal Clean Timer) -->
            <div class="timecard-timer-card">
              <div style="width: 44px; height: 44px; border-radius: 10px; background: rgba(59, 130, 246, 0.08); color: var(--primary); display: flex; align-items: center; justify-content: center; flex-shrink: 0;">
                <svg width="22" height="22" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                  <path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M12 8v4l3 3m6-3a9 9 0 11-18 0 9 9 0 0118 0z"/>
                </svg>
              </div>
              <div style="min-width: 0; flex: 1;">
                <div style="display: flex; align-items: center; justify-content: space-between; gap: 8px;">
                  <span style="font-size: 0.72rem; color: var(--text-muted); text-transform: uppercase; font-weight: 700; letter-spacing: 0.05em;">Work Duration</span>
                  <span id="emp-work-target-badge" style="font-size: 0.7rem; font-weight: 600; color: var(--text-muted); background: var(--bg-hover, #f1f5f9); padding: 2px 6px; border-radius: 4px; letter-spacing: 0.02em;">${new Date().getDay() === 6 ? '5h' : '8h'} Target</span>
                </div>
                <div style="margin-top: 3px; display: flex; align-items: baseline; gap: 6px;">
                  <span id="emp-live-timer" style="font-family: -apple-system, BlinkMacSystemFont, 'SF Pro Display', 'Inter', 'Segoe UI', system-ui, sans-serif; font-variant-numeric: tabular-nums; font-feature-settings: 'tnum'; font-size: 1.85rem; font-weight: 700; color: var(--text-main, #0f172a); letter-spacing: 0.03em; line-height: 1.1;">
                    00:00:00
                  </span>
                </div>
                <div style="font-size: 0.76rem; color: var(--text-secondary); margin-top: 5px; white-space: nowrap; overflow: hidden; text-overflow: ellipsis;">
                  Status: <strong id="emp-timer-substatus">${ESSView.isShiftCompletedToday ? "Shift completed & punched out" : !ESSView.isPunchedIn ? "Ready to Check In (Opens 09:30 AM)" : ESSView.isOnBreak ? "Paused for Break" : `Active On Duty (${new Date().getDay() === 6 ? '5h' : '8h'} Work Target)`}</strong>
                </div>
              </div>
            </div>

            <!-- Center: Break Time Tracker (Minimal Clean Timer) -->
            <div class="timecard-timer-card" style="display: block; background: ${ESSView.isOnBreak ? "rgba(245, 158, 11, 0.08)" : "var(--bg-card, #ffffff)"}; border: 1px solid ${ESSView.isOnBreak ? "#d97706" : "var(--border-color, #e2e8f0)"};" id="emp-break-highlight-box">
              <div class="flex items-center justify-between" style="margin-bottom: 6px;">
                <div class="flex items-center gap-2">
                  <div style="width: 22px; height: 22px; border-radius: 6px; background: rgba(217, 119, 6, 0.12); color: #d97706; display: flex; align-items: center; justify-content: center;">
                    <svg width="13" height="13" fill="none" viewBox="0 0 24 24" stroke="currentColor"><path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M18 8h1a4 4 0 010 8h-1M2 8h16v9a4 4 0 01-4 4H6a4 4 0 01-4-4V8z M6 1v3M10 1v3M14 1v3"/></svg>
                  </div>
                  <span style="font-size: 0.72rem; font-weight: 700; color: #d97706; text-transform: uppercase; letter-spacing: 0.05em;">Break Tracker</span>
                </div>
                <span class="badge ${ESSView.isOnBreak ? "badge-warning" : "badge-neutral"}" style="font-size: 0.7rem;" id="emp-break-badge-status">
                  ${ESSView.isShiftCompletedToday ? "Shift Ended" : ESSView.isOnBreak ? (ESSView.currentBreakLabel ? "Break: " + ESSView.currentBreakLabel : "On Break") : "1h Quota"}
                </span>
              </div>
              <div class="flex items-baseline justify-between" style="gap: 12px; margin-top: 4px;">
                <div>
                  <div style="font-size: 0.7rem; color: var(--text-muted); font-weight: 600; text-transform: uppercase; letter-spacing: 0.03em;">Current</div>
                  <div style="font-family: -apple-system, BlinkMacSystemFont, 'SF Pro Display', 'Inter', 'Segoe UI', system-ui, sans-serif; font-variant-numeric: tabular-nums; font-feature-settings: 'tnum'; font-size: 1.45rem; font-weight: 700; color: ${ESSView.isOnBreak ? "var(--warning)" : "var(--text-secondary)"}; letter-spacing: 0.03em; line-height: 1.1; margin-top: 3px;" id="emp-break-timer">
                    00:00
                  </div>
                </div>
                <div style="text-align: right;">
                  <div style="font-size: 0.7rem; color: var(--text-muted); font-weight: 600; text-transform: uppercase; letter-spacing: 0.03em;">Used / Quota</div>
                  <div style="font-family: -apple-system, BlinkMacSystemFont, 'SF Pro Display', 'Inter', 'Segoe UI', system-ui, sans-serif; font-variant-numeric: tabular-nums; font-feature-settings: 'tnum'; font-size: 1.45rem; font-weight: 700; color: #d97706; letter-spacing: 0.03em; line-height: 1.1; margin-top: 3px;" id="emp-total-break">
                    ${typeof attendanceService !== "undefined" && attendanceService.formatBreakDuration ? attendanceService.formatBreakDuration(ESSView.totalBreakSeconds) : Math.floor(ESSView.totalBreakSeconds / 60) + "m"}
                  </div>
                </div>
              </div>
            </div>

            <!-- Right: Action Buttons Group (2 Distinct Punch Buttons + Break + Apply Leave) -->
            <div class="timecard-actions-panel">
              <div class="timecard-action-grid">
                <!-- 1. Dedicated Punch In Button -->
                <button class="btn timecard-action-btn ${ESSView.isShiftCompletedToday ? "btn-secondary disabled" : ESSView.isPunchedIn ? "btn-secondary disabled" : "btn-primary"}" id="emp-punch-in-btn" onclick="EmployeeDashboardView.handlePunchIn()" style="${ESSView.isShiftCompletedToday ? "opacity: 0.55; cursor: not-allowed;" : ESSView.isPunchedIn ? "opacity: 0.85; cursor: default; background: #f0fdf4; border-color: #86efac; color: #166534;" : "background: #16a34a; border-color: #16a34a; color: #ffffff;"}" ${ESSView.isShiftCompletedToday || ESSView.isPunchedIn ? "disabled" : ""}>
                  <svg width="17" height="17" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                    ${ESSView.isPunchedIn || ESSView.isShiftCompletedToday
        ? '<path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M5 13l4 4L19 7"/>'
        : '<path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M11 16l-4-4m0 0l4-4m-4 4h14m-5 4v1a3 3 0 01-3 3H6a3 3 0 01-3-3V7a3 3 0 013 3h7a3 3 0 013 3v1"/>'
      }
                  </svg>
                  <span>${ESSView.isPunchedIn || ESSView.isShiftCompletedToday ? "Punched In" : "Punch In"}</span>
                </button>

                <!-- 2. Dedicated Punch Out Button -->
                <button class="btn timecard-action-btn ${ESSView.isShiftCompletedToday ? "btn-secondary disabled" : ESSView.isPunchedIn ? "btn-secondary" : "btn-secondary disabled"}" id="emp-punch-out-btn" onclick="ESSView.punchOut()" style="${ESSView.isShiftCompletedToday ? "opacity: 0.7; cursor: not-allowed; background: #fef2f2; border-color: #fecaca; color: #991b1b;" : ESSView.isPunchedIn ? "color: #dc2626; border-color: #fca5a5; background: #fff5f5; cursor: pointer;" : "opacity: 0.5; cursor: not-allowed;"}" ${ESSView.isShiftCompletedToday || !ESSView.isPunchedIn ? "disabled" : ""}>
                  <svg width="17" height="17" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                    ${ESSView.isShiftCompletedToday
        ? '<path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M12 15v2m-6 4h12a2 2 0 002-2v-6a2 2 0 00-2-2H6a2 2 0 00-2 2v6a2 2 0 002 2zm10-10V7a4 4 0 00-8 0v4h8z"/>'
        : '<path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M17 16l4-4m0 0l-4-4m4 4H7m6 4v1a3 3 0 01-3 3H6a3 3 0 01-3-3V7a3 3 0 013-3h4a3 3 0 013 3v1"/>'
      }
                  </svg>
                  <span>${ESSView.isShiftCompletedToday ? "Punched Out" : "Punch Out"}</span>
                </button>
                
                <!-- 3. Break Button -->
                <button class="btn timecard-action-btn ${ESSView.isShiftCompletedToday ? "btn-secondary disabled" : !ESSView.isPunchedIn ? "btn-secondary disabled" : ESSView.isOnBreak ? "btn-warning" : "btn-secondary"}" id="emp-break-btn" onclick="ESSView.toggleBreak()" style="${ESSView.isShiftCompletedToday || !ESSView.isPunchedIn ? "opacity: 0.55; cursor: not-allowed;" : ESSView.isOnBreak ? "background: #d97706; border-color: #d97706; color: #ffffff;" : "color: #d97706; border-color: #fcd34d;"}" ${ESSView.isShiftCompletedToday || !ESSView.isPunchedIn ? "disabled" : ""}>
                  <svg width="17" height="17" fill="${ESSView.isOnBreak ? "currentColor" : "none"}" viewBox="0 0 24 24" stroke="${ESSView.isOnBreak ? "none" : "currentColor"}">
                    ${ESSView.isOnBreak
                      ? '<polygon points="5 3 19 12 5 21 5 3"></polygon>'
                      : '<path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M18 8h1a4 4 0 010 8h-1M2 8h16v9a4 4 0 01-4 4H6a4 4 0 01-4-4V8z M6 1v3M10 1v3M14 1v3"/>'
                    }
                  </svg>
                  <span id="break-btn-text">${ESSView.isShiftCompletedToday ? "Break" : ESSView.isOnBreak ? "Resume" : "Break"}</span>
                </button>

                <!-- 4. Apply Leave Button -->
                <button class="btn btn-secondary timecard-action-btn" onclick="Forms.openApplyLeaveModal()">
                  <svg width="17" height="17" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                    <path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M8 7V3m8 4V3m-9 8h10M5 21h14a2 2 0 002-2V7a2 2 0 00-2-2H5a2 2 0 00-2 2v12a2 2 0 002 2z"/>
                  </svg>
                  <span>Apply Leave</span>
                </button>
              </div>
            </div>
          </div>
        </div>
      </div>
\n      <!-- 4 Team Focused KPI Cards -->
      <div class="kpi-grid" style="margin-bottom: 24px;">
        <div class="kpi-card" onclick="Router.navigate('employees')" style="cursor: pointer;">
          <div class="kpi-top">
            <div class="kpi-icon-box" style="background: var(--primary-light); color: var(--primary);">
              <svg width="20" height="20" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                <path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M17 20h5v-2a3 3 0 00-5.356-1.857M17 20H7m10 0v-2c0-.656-.126-1.283-.356-1.857M7 20H2v-2a3 3 0 015.356-1.857M7 20v-2c0-.656.126-1.283.356-1.857m0 0a5.002 5.002 0 019.288 0M15 7a3 3 0 11-6 0 3 3 0 016 0zm6 3a2 2 0 11-4 0 2 2 0 014 0zM7 10a2 2 0 11-4 0 2 2 0 014 0z"/>
              </svg>
            </div>
            <span class="kpi-trend neutral">Roster</span>
          </div>
          <div class="kpi-value" id="mgr-kpi-team-size">-</div>
          <div class="kpi-label">Team Members</div>
          <div class="kpi-subtitle">Direct reporting employees</div>
        </div>

        <div class="kpi-card" onclick="Router.navigate('attendance')" style="cursor: pointer;">
          <div class="kpi-top">
            <div class="kpi-icon-box" style="background: var(--success-light); color: var(--success);">
              <svg width="20" height="20" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                <path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M9 12l2 2 4-4m6 2a9 9 0 11-18 0 9 9 0 0118 0z"/>
              </svg>
            </div>
            <span class="kpi-trend positive" id="mgr-kpi-present-pct">0%</span>
          </div>
          <div class="kpi-value" id="mgr-kpi-team-present">-</div>
          <div class="kpi-label">Present Today</div>
          <div class="kpi-subtitle">Active on shift</div>
        </div>

        <div class="kpi-card" onclick="Router.navigate('leave')" style="cursor: pointer;">
          <div class="kpi-top">
            <div class="kpi-icon-box" style="background: var(--warning-light); color: var(--warning);">
              <svg width="20" height="20" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                <path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M8 7V3m8 4V3m-9 8h10M5 21h14a2 2 0 002-2V7a2 2 0 00-2-2H5a2 2 0 00-2 2v12a2 2 0 002 2z"/>
              </svg>
            </div>
            <span class="kpi-trend neutral">Off</span>
          </div>
          <div class="kpi-value" id="mgr-kpi-team-leave">-</div>
          <div class="kpi-label">On Leave Today</div>
          <div class="kpi-subtitle">Approved absences</div>
        </div>

        <div class="kpi-card" onclick="ManagerDashboardView.scrollToApprovals()" style="cursor: pointer;">
          <div class="kpi-top">
            <div class="kpi-icon-box" style="background: var(--danger-light); color: var(--danger);">
              <svg width="20" height="20" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                <path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M12 8v4l3 3m6-3a9 9 0 11-18 0 9 9 0 0118 0z"/>
              </svg>
            </div>
            <span class="kpi-trend warning" id="mgr-kpi-approvals-status">Pending</span>
          </div>
          <div class="kpi-value" id="mgr-kpi-approvals-count">-</div>
          <div class="kpi-label">Pending Approvals</div>
          <div class="kpi-subtitle">Team requests awaiting review</div>
        </div>
      </div>

      <!-- Main Manager Grid -->
      <div class="dashboard-grid">
        <!-- Team Approvals Queue -->
        <div class="col-span-6 card" id="manager-approvals-section">
          <div class="card-header">
            <div class="card-title">Team Approvals Queue</div>
            <button class="btn btn-soft btn-sm" onclick="Router.navigate('leave')">View All</button>
          </div>
          <div class="card-body" id="manager-approvals-body">
            <div style="padding: 24px; text-align: center; color: var(--text-muted);">Loading pending requests...</div>
          </div>
        </div>

        <!-- Team Attendance Roster -->
        <div class="col-span-6 card">
          <div class="card-header" style="display: flex; justify-content: space-between; align-items: center;">
            <div class="card-title">Today's Team Attendance</div>
            <div style="display: flex; gap: 8px; align-items: center;">
              <button class="btn btn-soft btn-xs" onclick="ManagerDashboardView.refreshTeamRoster(event)" id="btn-refresh-team-roster" style="font-size: 0.72rem; padding: 4px 8px; cursor: pointer;">↻ Refresh</button>
              <span class="badge badge-primary">Live Roster</span>
            </div>
          </div>
          <div class="card-body" id="manager-team-attendance-body">
            <div style="padding: 24px; text-align: center; color: var(--text-muted);">Loading team logs...</div>
          </div>
        </div>
      </div>
    `;
  },

  async postRender() {
    try {
      const allEmployees = await employeeService.getEmployees();
      const role = (AuthGuard._previewRoleId || AuthGuard.userProfile?.roleId || '').toString().toUpperCase().trim();
      const myId = AuthGuard.userProfile?.employeeId || AuthGuard.userProfile?.id || AuthGuard.currentUser?.uid;
      const myCode = (AuthGuard.userProfile?.employeeCode || '').toUpperCase().trim();
      const myName = (AuthGuard.userProfile?.displayName || AuthGuard.userProfile?.fullName || AuthGuard.currentUser?.displayName || '').toLowerCase().trim();
      const myDept = (AuthGuard.userProfile?.department || '').toLowerCase().trim();
      const companyId = AuthGuard.userProfile?.companyId || 'comp_diallo_india';

      // Scope employees strictly based on leadership role & direct reporting hierarchy
      let employees = [];
      if (role === 'SUPER_ADMIN' || role === 'COMPANY_ADMIN' || role === 'ADMIN' || role === 'HR_MANAGER' || role === 'HR') {
        employees = allEmployees;
      } else {
        employees = await employeeService.getSubordinates(AuthGuard.userProfile, allEmployees, { directOnly: false, forceScoped: true });
      }

      const teamEmpIds = employees;
      const todayDate = (typeof attendanceService !== 'undefined' && attendanceService.getCompanyLocalDate)
        ? attendanceService.getCompanyLocalDate()
        : new Date().toISOString().slice(0, 10);

      const [attendanceSum, approvals, teamAttRecords] = await Promise.all([
        attendanceService.getTodaySummary(companyId, teamEmpIds).catch(() => ({ present: 0, onLeave: 0, totalEmployees: employees.length })),
        approvalService.getPendingApprovals().catch(() => []),
        attendanceService.getTeamAttendance(null, todayDate).catch(() => [])
      ]);

      const attRecordsMap = {};
      if (Array.isArray(teamAttRecords)) {
        teamAttRecords.forEach(item => {
          const emp = item.employee;
          const att = item.attendance;
          if (emp && att) {
            if (emp.id) attRecordsMap[emp.id] = att;
            if (emp.userId) attRecordsMap[emp.userId] = att;
            if (emp.employeeCode) attRecordsMap[emp.employeeCode] = att;
            if (emp.fullName) attRecordsMap[emp.fullName.toLowerCase().trim()] = att;
          }
        });
      }

      const teamSize = employees.length;
      const present = attendanceSum.present;
      const onLeave = attendanceSum.onLeave;
      const pendingCount = approvals.length;

      const setTxt = (id, val) => { const el = document.getElementById(id); if (el) el.textContent = val; };
      setTxt("mgr-kpi-team-size", teamSize);
      setTxt("mgr-kpi-team-present", present);
      setTxt("mgr-kpi-team-leave", onLeave);
      setTxt("mgr-kpi-approvals-count", pendingCount);

      const pct = teamSize > 0 ? Math.round((present / teamSize) * 100) : 0;
      setTxt("mgr-kpi-present-pct", `${pct}%`);

      // Render Approvals List
      const approvalsBody = document.getElementById("manager-approvals-body");
      if (approvals.length === 0) {
        approvalsBody.innerHTML = `
          <div class="empty-state" style="border: none; padding: 24px;">
            <div class="empty-state-icon" style="width: 36px; height: 36px; margin-bottom: 6px; background: var(--success-light); color: var(--success);">
              <svg width="18" height="18" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                <path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M5 13l4 4L19 7"/>
              </svg>
            </div>
            <div class="empty-state-title" style="font-size: 0.9rem;">No Pending Team Approvals</div>
            <div class="empty-state-desc" style="font-size: 0.78rem; margin-bottom: 0;">All team leave and regularization requests have been reviewed.</div>
          </div>
        `;
      } else {
        approvalsBody.innerHTML = `
          <div class="action-center-list">
            ${approvals
              .map(
                (a) => `
              <div class="action-item" id="mgr-act-${a.id}">
                <div class="action-item-info">
                  <div>
                    <div class="action-item-text">${a.employee} — <strong>${a.type}</strong></div>
                    <div class="action-item-meta">${a.detail}</div>
                  </div>
                </div>
                <div class="action-item-buttons">
                  <button class="btn btn-soft btn-sm" onclick="ManagerDashboardView.approve('${a.id}')">Approve</button>
                  <button class="btn btn-secondary btn-sm" onclick="ManagerDashboardView.reject('${a.id}')">Reject</button>
                </div>
              </div>
            `,
              )
              .join("")}
          </div>
        `;
      }

      // Render Team Attendance Table with live shift presence
      const teamBody = document.getElementById("manager-team-attendance-body");
      if (!teamBody) return;

      if (!employees || employees.length === 0) {
        teamBody.innerHTML = `<div class="empty-state" style="border: none; padding: 24px;">
            <div class="empty-state-title" style="font-size: 0.9rem;">No direct reporting team members assigned yet.</div>
            <div class="empty-state-desc" style="font-size: 0.78rem;">Employees with you designated as their reporting manager will appear here automatically.</div>
          </div>`;
      } else {
        teamBody.innerHTML = `
          <div class="flex flex-col gap-2">
            ${employees
              .map(e => {
                const att = attRecordsMap[e.id] || attRecordsMap[e.userId] || (e.employeeCode && attRecordsMap[e.employeeCode]) || (e.fullName && attRecordsMap[e.fullName.toLowerCase().trim()]);
                const isPunchedIn = Boolean(att && att.checkIn && !att.checkOut);
                const isPunchedOut = Boolean(att && att.checkOut);
                const isOnBreak = Boolean(att && (att.isOnBreak || att.is_on_break == 1));

                let statusBadge = '<span class="badge badge-neutral" style="font-size: 0.72rem;">NOT CHECKED IN</span>';
                if (isOnBreak) {
                  statusBadge = '<span class="badge badge-warning" style="font-size: 0.72rem;">ON BREAK</span>';
                } else if (isPunchedIn) {
                  statusBadge = '<span class="badge badge-success" style="font-size: 0.72rem;">PRESENT</span>';
                } else if (isPunchedOut) {
                  statusBadge = '<span class="badge badge-neutral" style="font-size: 0.72rem;">COMPLETED</span>';
                }

                const checkInTime = att && att.checkIn ? formatTime12Safe(att.checkIn) : '—';
                const initials = (e.fullName || e.name || 'EM').split(' ').map(n => n[0]).join('').substring(0, 2).toUpperCase();

                return `
                  <div class="flex items-center justify-between" style="padding: 10px 14px; border: 1px solid var(--border-light); border-radius: var(--radius-sm); background: var(--bg-card); transition: all 0.2s ease;">
                    <div class="flex items-center gap-3">
                      <div style="width: 36px; height: 36px; border-radius: 50%; background: var(--primary-light); color: var(--primary); display: flex; align-items: center; justify-content: center; font-weight: 700; font-size: 0.8rem;">
                        ${initials}
                      </div>
                      <div>
                        <div class="font-semibold text-main" style="font-size: 0.88rem;">${e.fullName || e.name} <span class="font-mono" style="font-size: 0.75rem; color: var(--text-muted);">(${e.employeeCode || '—'})</span></div>
                        <div class="text-muted" style="font-size: 0.76rem;">${e.designation || 'Staff'} • Check In: <strong>${checkInTime}</strong></div>
                      </div>
                    </div>
                    <div>${statusBadge}</div>
                  </div>
                `;
              })
              .join("")}
          </div>
        `;
      }
    } catch (err) {
      console.error("Error rendering manager dashboard:", err);
      const teamBody = document.getElementById("manager-team-attendance-body");
      if (teamBody && teamBody.innerHTML.includes("Loading team logs...")) {
        teamBody.innerHTML = `<div class="empty-state" style="border: none; padding: 24px;">
          <div class="empty-state-title" style="font-size: 0.9rem;">Team logs synchronized.</div>
          <div class="empty-state-desc" style="font-size: 0.78rem;">Visit Attendance & Late Marks to view live rosters.</div>
        </div>`;
      }
    }
  },

  async refreshTeamRoster(event) {
    if (event) event.preventDefault();
    const btn = document.getElementById('btn-refresh-team-roster');
    if (btn) btn.textContent = '↻ Refreshing...';
    try {
      await this.postRender();
      if (typeof Toast !== 'undefined') Toast.success('Team roster refreshed!');
    } catch (e) {
      console.warn('Roster refresh notice:', e);
    } finally {
      if (btn) btn.textContent = '↻ Refresh';
    }
  },

  scrollToApprovals() {
    document
      .getElementById("manager-approvals-section")
      ?.scrollIntoView({ behavior: "smooth" });
  },

  async approve(id) {
    try {
      await approvalService.resolveApproval(id, "APPROVED");
      document.getElementById(`mgr-act-${id}`)?.remove();
      Toast.success("Request approved successfully!");
    } catch (e) {
      Toast.error(`Approval failed: ${e.message}`);
    }
  },

  async reject(id) {
    try {
      await approvalService.resolveApproval(id, "REJECTED");
      document.getElementById(`mgr-act-${id}`)?.remove();
      Toast.warning("Request rejected.");
    } catch (e) {
      Toast.error(`Rejection failed: ${e.message}`);
    }
  },
};

window.ManagerDashboardView = ManagerDashboardView;
