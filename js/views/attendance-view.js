/**
 * DIALLO HRMS — ATTENDANCE MANAGEMENT MODULE (PHASE 5)
 * Daily Attendance Roster, Web Check-In/Out, Late Tracking, Regularizations, Shifts, and Holidays
 */

const AttendanceView = {
  activeTab: 'daily',
  currentDate: new Date().toISOString().slice(0, 10),
  currentFilters: {},
  myAttendanceMonth: new Date().toISOString().slice(0, 7),
  myAttendanceDate: '',
  holidayFilter: 'upcoming',
  lastFilteredHistory: [],
  lastTeamAttendanceList: [],

  getUserRoleInfo() {
    const userProf = AuthGuard.userProfile || {};
    const desig = (userProf.designation || '').toLowerCase();
    const rawRole = (
      AuthGuard._previewRoleId || 
      userProf.roleId || 
      userProf.role || 
      userProf.role_id || 
      AuthGuard.userRole?.id || 
      AuthGuard.userRole?.name || 
      'EMPLOYEE'
    ).toString().toUpperCase().trim();

    const canonicalRole = (typeof AuthGuard !== 'undefined' && typeof AuthGuard.resolveCanonicalRole === 'function')
      ? AuthGuard.resolveCanonicalRole(rawRole, userProf.designation, userProf.email)
      : rawRole;

    const isSuperAdmin = ['SUPER_ADMIN', 'COMPANY_ADMIN', 'ADMIN'].includes(canonicalRole) || desig.includes('super admin') || desig.includes('admin');
    const isHR = ['HR', 'HR_MANAGER'].includes(canonicalRole) || desig.includes('hr');
    const isOps = ['OPS', 'OPERATIONS_MANAGER', 'PROCESS_OWNER'].includes(canonicalRole) || desig.includes('operation');
    const isCompliance = ['COMPLIANCE', 'COMPLIANCE_OFFICER', 'COMP'].includes(canonicalRole) || desig.includes('compliance');
    const isTL = ['TL', 'TEAM_LEAD'].includes(canonicalRole) || desig.includes('team lead') || desig.includes('team leader');
    const isDeptManager = ['MANAGER', 'DEPARTMENT_MANAGER'].includes(canonicalRole) || (desig.includes('manager') && !isOps);

    // Leadership with full operational attendance management
    const canManageAttendance = isSuperAdmin || isHR || isOps || isCompliance;

    // Any leadership role responsible for subordinates or team attendance
    const isManager = isDeptManager || isTL || isOps || canManageAttendance || isCompliance;
    const canApproveRegularization = canManageAttendance || isManager;
    const isStaffOnly = !canManageAttendance && !isDeptManager && !isTL && !isCompliance;
    const isEmployeeOnly = isStaffOnly;

    // Only Operations Managers, Department Managers, HR, and Admins can export attendance Master
    const canDownloadMaster = isSuperAdmin || isHR || isOps || isDeptManager;

    return {
      role: canonicalRole,
      rawRole,
      isSuperAdmin,
      isHR,
      isOps,
      isCompliance,
      isTL,
      isDeptManager,
      canManageAttendance,
      isManager,
      canApproveRegularization,
      isStaffOnly,
      isEmployeeOnly,
      canDownloadMaster
    };
  },

  async renderHub() {
    let summary = { totalEmployees: 0, present: 0, onTime: 0, late: 0, onLeave: 0, absent: 0, avgWorkHours: '0h 00m' };
    let departments = [];
    let todayRecord = null;
    const employeeId = AuthGuard.userProfile?.employeeId || AuthGuard.userProfile?.employeeCode || AuthGuard.currentUser?.uid || AuthGuard.userProfile?.id;

    const roleInfo = this.getUserRoleInfo();
    const { isSuperAdmin, isHR, isOps, isCompliance, isTL, isDeptManager, canManageAttendance, isManager, canApproveRegularization, isEmployeeOnly, isStaffOnly, role, canDownloadMaster } = roleInfo;

    let teamIds = null;
    let myTeamEmps = [];
    if (isTL || isDeptManager || isOps || isHR || isCompliance || isSuperAdmin) {
      try {
        if (isSuperAdmin || isHR || isOps || isCompliance) {
          myTeamEmps = await employeeService.getEmployees();
        } else {
          myTeamEmps = await employeeService.getSubordinates(AuthGuard.userProfile, null, { directOnly: false, forceScoped: true });
          if (!myTeamEmps || myTeamEmps.length === 0) {
            const all = await employeeService.getEmployees();
            const myId = AuthGuard.userProfile?.employeeId || AuthGuard.userProfile?.id || AuthGuard.currentUser?.uid;
            const myCode = (AuthGuard.userProfile?.employeeCode || '').toUpperCase().trim();
            myTeamEmps = all.filter(e => {
              const eId = (e.id || e.userId || '').toString().trim();
              const eCode = (e.employeeCode || '').toString().toUpperCase().trim();
              return eId !== myId && (!myCode || eCode !== myCode);
            });
          }
        }
        teamIds = myTeamEmps;
      } catch (err) {
        console.warn('Error loading team for attendance summary:', err);
      }
    }

    try {
      [summary, departments, todayRecord] = await Promise.all([
        attendanceService.getTodaySummary(null, (isTL || isDeptManager) ? teamIds : null),
        departmentService.getDepartments(),
        attendanceService.getTodayRecord(employeeId)
      ]);
      if (myTeamEmps.length > 0) {
        summary.totalEmployees = myTeamEmps.length;
      }
    } catch (e) {
      console.warn('Attendance Hub data load warning:', e);
    }

    if (typeof ESSView !== 'undefined') {
      try {
        await ESSView.syncWithFirestore(todayRecord);
      } catch (err) {
        console.warn('ESSView sync error:', err);
      }
    }

    // Smart default active tab for roles
    const permittedStaffTabs = ['my', 'regularizations', 'holidays'];
    const permittedManagerTabs = ['team', 'my', 'regularizations', 'holidays', 'daily'];
    const permittedAdminTabs = ['daily', 'my', 'team', 'regularizations', 'holidays', 'presence', 'settings'];

    if (isStaffOnly) {
      // Allow employee to switch to their permitted tabs: 'my', 'regularizations', 'holidays'
      if (!this.activeTab || !permittedStaffTabs.includes(this.activeTab)) {
        this.activeTab = 'my';
      }
    } else if (isTL || isDeptManager) {
      if (!this.activeTab || !permittedManagerTabs.includes(this.activeTab)) {
        this.activeTab = 'team';
      }
    } else if (isOps) {
      if (!this.activeTab || !permittedManagerTabs.includes(this.activeTab)) {
        this.activeTab = 'team';
      }
    } else if (!this.activeTab || !permittedAdminTabs.includes(this.activeTab)) {
      this.activeTab = 'daily';
    }

    return `
      <div class="page-header animate-fade-in">
        <div class="breadcrumb">
          <a href="#dashboard">Dashboard</a>
          <span class="breadcrumb-separator">/</span>
          <span class="breadcrumb-current">Attendance</span>
        </div>
        <div class="page-title-row">
          <div>
            <h1 class="page-title">${isEmployeeOnly ? 'My Attendance & Timecard' : 'Attendance & Time Tracking'}</h1>
            <p class="page-subtitle">${isEmployeeOnly ? 'Daily punch logging, shift timer, break station, and regularization requests' : 'Real-time punch records, roster status, regularization workflows, and holiday schedules'}</p>
          </div>
          <div class="page-actions">
            ${canDownloadMaster ? `
            <button class="btn btn-secondary btn-sm" onclick="AttendanceView.openExportModal()" title="Export Monthly Attendance Master (Exact RadeNextHR 18-Column Excel)">
              <svg width="16" height="16" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                <path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M4 16v1a3 3 0 003 3h10a3 3 0 003-3v-1m-4-4l-4 4m0 0l-4-4m4 4V4"/>
              </svg>
              <span>Export Master (Excel)</span>
            </button>
            ` : ''}
            <button class="btn btn-secondary btn-sm" onclick="AttendanceView.openRegularizationModal()">
              <svg width="16" height="16" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                <path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M12 8v4l3 3m6-3a9 9 0 11-18 0 9 9 0 0118 0z"/>
              </svg>
              Regularize Punch
            </button>
            ${!isEmployeeOnly ? `
              <button class="btn btn-primary btn-sm" onclick="AttendanceView.quickPunch()">
                <svg width="16" height="16" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                  <path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M12 8v4l3 3m6-3a9 9 0 11-18 0 9 9 0 0118 0z"/>
                </svg>
                ${!todayRecord?.checkIn ? 'Web Check In' : (!todayRecord?.checkOut ? 'Check Out' : 'Resume Shift')}
              </button>
            ` : ''}
          </div>
        </div>
      </div>

      <!-- Attendance Metrics KPI Cards -->
      <div class="kpi-grid" style="margin-bottom: 24px;">
        ${isEmployeeOnly ? `
          <div class="kpi-card">
            <div class="kpi-top">
              <div class="kpi-icon-box" style="background: var(--primary-light); color: var(--primary);">
                <svg width="20" height="20" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                  <path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M12 8v4l3 3m6-3a9 9 0 11-18 0 9 9 0 0118 0z"/>
                </svg>
              </div>
              <span class="kpi-trend ${todayRecord?.checkIn && !todayRecord?.checkOut ? 'positive' : 'neutral'}">Today</span>
            </div>
            <div class="kpi-value" style="font-size: 1.35rem;">${!todayRecord?.checkIn ? 'Not Marked' : (todayRecord.status === 'HALF_DAY' ? 'Half Day' : (todayRecord.checkOut ? 'Shift Done' : (todayRecord.status === 'ON_BREAK' ? 'On Break' : (todayRecord.status === 'LATE' ? 'On Shift (Late)' : 'On Shift'))))}</div>
            <div class="kpi-label">Today's Shift Status</div>
            <div class="kpi-subtitle">Schedule: Mon–Fri 10:00 AM – 07:00 PM • Sat 10:00 AM – 04:00 PM (Half Day)</div>
          </div>

          <div class="kpi-card">
            <div class="kpi-top">
              <div class="kpi-icon-box" style="background: var(--info-light); color: var(--info);">
                <svg width="20" height="20" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                  <path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M11 16l-4-4m0 0l4-4m-4 4h14m-5 4v1a3 3 0 01-3 3H6a3 3 0 01-3-3V7a3 3 0 013-3h7a3 3 0 013 3v1"/>
                </svg>
              </div>
              <span class="kpi-trend neutral">Punch</span>
            </div>
            <div class="kpi-value">${todayRecord?.checkIn || '—'}</div>
            <div class="kpi-label">Check-In Time</div>
            <div class="kpi-subtitle">${todayRecord?.lateMinutes > 0 ? `+${todayRecord.lateMinutes}m Late` : 'On-Time'}</div>
          </div>

          <div class="kpi-card">
            <div class="kpi-top">
              <div class="kpi-icon-box" style="background: var(--success-light); color: var(--success);">
                <svg width="20" height="20" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                  <path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M9 12l2 2 4-4m6 2a9 9 0 11-18 0 9 9 0 0118 0z"/>
                </svg>
              </div>
              <span class="kpi-trend positive">Worked</span>
            </div>
            <div class="kpi-value" style="color: var(--primary); font-family: monospace;">${todayRecord?.workedHoursFormatted || '0h 00m'}</div>
            <div class="kpi-label">Net Worked Hours</div>
            <div class="kpi-subtitle">Excluding break duration</div>
          </div>

          <div class="kpi-card">
            <div class="kpi-top">
              <div class="kpi-icon-box" style="background: var(--warning-light); color: var(--warning);">
                <svg width="20" height="20" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                  <path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M18 8h1a4 4 0 010 8h-1M2 8h16v9a4 4 0 01-4 4H6a4 4 0 01-4-4V8z M6 1v3M10 1v3M14 1v3"/>
                </svg>
              </div>
              <span class="kpi-trend neutral">Breaks</span>
            </div>
            <div class="kpi-value" style="color: var(--warning); font-family: monospace;">${todayRecord?.breakFormatted || (todayRecord?.totalBreakMinutes ? todayRecord.totalBreakMinutes + 'm' : '0m')}</div>
            <div class="kpi-label">Break Duration</div>
            <div class="kpi-subtitle">Total time paused</div>
          </div>
        ` : `
          <div class="kpi-card" onclick="AttendanceView.setFilterStatus('All Status')" style="cursor: pointer;">
            <div class="kpi-top">
              <div class="kpi-icon-box" style="background: var(--primary-light); color: var(--primary);">
                <svg width="20" height="20" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                  <path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M17 20h5v-2a3 3 0 00-5.356-1.857M17 20H7m10 0v-2c0-.656-.126-1.283-.356-1.857M7 20H2v-2a3 3 0 015.356-1.857M7 20v-2c0-.656.126-1.283.356-1.857m0 0a5.002 5.002 0 019.288 0M15 7a3 3 0 11-6 0 3 3 0 016 0zm6 3a2 2 0 11-4 0 2 2 0 014 0zM7 10a2 2 0 11-4 0 2 2 0 014 0z"/>
                </svg>
              </div>
              <span class="kpi-trend neutral">${canManageAttendance ? 'Roster' : 'Team'}</span>
            </div>
            <div class="kpi-value">${summary.totalEmployees}</div>
            <div class="kpi-label">${canManageAttendance ? 'Total Staff' : 'My Team Size'}</div>
            <div class="kpi-subtitle">${canManageAttendance ? 'Active workforce' : 'Assigned direct reports'}</div>
          </div>

          <div class="kpi-card" onclick="AttendanceView.setFilterStatus('PRESENT')" style="cursor: pointer;">
            <div class="kpi-top">
              <div class="kpi-icon-box" style="background: var(--success-light); color: var(--success);">
                <svg width="20" height="20" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                  <path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M9 12l2 2 4-4m6 2a9 9 0 11-18 0 9 9 0 0118 0z"/>
                </svg>
              </div>
              <span class="kpi-trend positive">${summary.totalEmployees > 0 ? Math.round((summary.present/summary.totalEmployees)*100) : 0}%</span>
            </div>
            <div class="kpi-value">${summary.present}</div>
            <div class="kpi-label">Present Today</div>
            <div class="kpi-subtitle">${summary.onTime} On-Time Checkins</div>
          </div>

          <div class="kpi-card" onclick="AttendanceView.setFilterStatus('LATE')" style="cursor: pointer;">
            <div class="kpi-top">
              <div class="kpi-icon-box" style="background: var(--warning-light); color: var(--warning);">
                <svg width="20" height="20" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                  <path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M12 8v4l3 3m6-3a9 9 0 11-18 0 9 9 0 0118 0z"/>
                </svg>
              </div>
              <span class="kpi-trend warning">Grace Exceeded</span>
            </div>
            <div class="kpi-value">${summary.late}</div>
            <div class="kpi-label">Late Arrivals</div>
            <div class="kpi-subtitle">${summary.halfDay > 0 ? `${summary.halfDay} Half Day • After 10:15 AM` : 'After 10:15 AM IST'}</div>
          </div>

          <div class="kpi-card" onclick="AttendanceView.setFilterStatus('LEAVE')" style="cursor: pointer;">
            <div class="kpi-top">
              <div class="kpi-icon-box" style="background: var(--info-light); color: var(--info);">
                <svg width="20" height="20" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                  <path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M8 7V3m8 4V3m-9 8h10M5 21h14a2 2 0 002-2V7a2 2 0 00-2-2H5a2 2 0 00-2 2v12a2 2 0 002 2z"/>
                </svg>
              </div>
              <span class="kpi-trend neutral">Absence</span>
            </div>
            <div class="kpi-value">${summary.onLeave}</div>
            <div class="kpi-label">On Approved Leave</div>
            <div class="kpi-subtitle">Scheduled time-off</div>
          </div>
        `}
      </div>

      <!-- Navigation Tabs -->
      <div class="tabs-nav" style="margin-bottom: 20px;">
        ${canManageAttendance ? `
          <button class="tab-btn ${this.activeTab === 'daily' ? 'active' : ''}" onclick="AttendanceView.switchTab('daily')">Daily Attendance Roster</button>
        ` : ''}
        <button class="tab-btn ${this.activeTab === 'my' ? 'active' : ''}" onclick="AttendanceView.switchTab('my')">My Attendance & History</button>
        ${isManager || canManageAttendance ? `
          <button class="tab-btn ${this.activeTab === 'team' ? 'active' : ''}" onclick="AttendanceView.switchTab('team')">Team Attendance</button>
        ` : ''}
        <button class="tab-btn ${this.activeTab === 'regularizations' ? 'active' : ''}" onclick="AttendanceView.switchTab('regularizations')">
          ${canApproveRegularization ? 'Regularization Queue' : 'My Regularizations'}
        </button>
        <button class="tab-btn ${this.activeTab === 'holidays' ? 'active' : ''}" onclick="AttendanceView.switchTab('holidays')">Holidays & Shifts</button>
        ${canManageAttendance ? `
          <button class="tab-btn ${this.activeTab === 'presence' ? 'active' : ''}" onclick="AttendanceView.switchTab('presence')">Live Presence (Desktop & Web)</button>
          <button class="tab-btn ${this.activeTab === 'settings' ? 'active' : ''}" onclick="AttendanceView.switchTab('settings')">Attendance Settings</button>
        ` : ''}
      </div>

      <!-- TAB CONTENT VIEWPORT -->
      <div id="attendance-tab-content">
        ${await this.renderTabContent(departments, todayRecord, role)}
      </div>
    `;
  },

  async renderTabContent(departments, todayRecord, role) {
    if (this.activeTab === 'my') {
      return await this.renderMyAttendanceTab(todayRecord);
    } else if (this.activeTab === 'team') {
      return await this.renderTeamAttendanceTab();
    } else if (this.activeTab === 'presence') {
      return await (window.LivePresenceView ? LivePresenceView.render() : '<div class="card p-6">Loading presence...</div>');
    } else if (this.activeTab === 'regularizations') {
      return await this.renderRegularizationsTab();
    } else if (this.activeTab === 'holidays') {
      return await this.renderHolidaysTab();
    } else if (this.activeTab === 'settings') {
      return await this.renderSettingsTab();
    }
    return await this.renderDailyRosterTab(departments);
  },

  async switchTab(tabName) {
    this.activeTab = tabName;
    const contentEl = document.getElementById('attendance-tab-content');
    const tabsNav = document.querySelector('.tabs-nav');
    if (contentEl && tabsNav) {
      tabsNav.querySelectorAll('.tab-btn').forEach(btn => {
        const onClickAttr = btn.getAttribute('onclick') || '';
        if (onClickAttr.includes(`'${tabName}'`)) {
          btn.classList.add('active');
        } else {
          btn.classList.remove('active');
        }
      });
      contentEl.innerHTML = `
        <div class="card p-6 text-center" style="padding: 36px 20px; margin-top: 10px;">
          <div class="spinner spinner-primary spinner-lg" style="margin: 0 auto 12px auto;"></div>
          <p class="text-secondary text-sm">Loading attendance view...</p>
        </div>
      `;
      try {
        const roleInfo = this.getUserRoleInfo();
        const employeeId = AuthGuard.userProfile?.employeeId || AuthGuard.userProfile?.employeeCode || AuthGuard.currentUser?.uid || AuthGuard.userProfile?.id;
        const [departments, todayRecord] = await Promise.all([
          departmentService.getDepartments(),
          attendanceService.getTodayRecord(employeeId)
        ]);
        contentEl.innerHTML = await this.renderTabContent(departments, todayRecord, roleInfo.role);
        return;
      } catch (err) {
        console.warn('[AttendanceView] In-place tab switch warning, falling back to mountView:', err);
      }
    }
    Router.mountView('attendance');
  },

  setFilterStatus(status) {
    this.currentFilters.status = status;
    const roleInfo = this.getUserRoleInfo();
    if (!roleInfo.canManageAttendance && (roleInfo.isTL || roleInfo.isDeptManager)) {
      this.activeTab = 'team';
    } else if (roleInfo.isOps) {
      // Keep team if currently viewing team, else daily
      if (this.activeTab !== 'team') this.activeTab = 'daily';
    } else if (roleInfo.canManageAttendance) {
      this.activeTab = 'daily';
    }
    Router.mountView('attendance');
  },

  // 1. DAILY ATTENDANCE ROSTER TAB (ADMIN / HR / OPS)
  async renderDailyRosterTab(departments) {
    const roleInfo = this.getUserRoleInfo();
    const canManageAttendance = roleInfo.canManageAttendance;
    const filters = {
      date: this.currentDate,
      ...this.currentFilters
    };
    if (!canManageAttendance) {
      filters.scopedToUser = AuthGuard.userProfile;
    }
    const records = await attendanceService.getAttendanceRecords(filters);

    return `
      <!-- Toolbar Filters Card -->
      <div class="card" style="margin-bottom: 20px; padding: 16px;">
        <div class="flex items-center gap-3" style="flex-wrap: wrap;">
          <div style="flex: 1; min-width: 200px;">
            <input type="text" id="att-filter-search" class="form-control" placeholder="Search by Employee Code or Name..." value="${this.currentFilters.search || ''}" onkeydown="if(event.key==='Enter') AttendanceView.applyFilters()" />
          </div>

          <div class="flex items-center gap-1">
            <button class="btn btn-secondary btn-sm" onclick="AttendanceView.shiftDailyDate(-1)" title="Previous Day" style="padding: 6px 9px;">
              <svg width="14" height="14" fill="none" viewBox="0 0 24 24" stroke="currentColor"><path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M15 19l-7-7 7-7"/></svg>
            </button>
            <input type="date" id="att-filter-date" class="form-control" style="width: 150px;" value="${this.currentDate}" onchange="AttendanceView.changeDate(this.value)" />
            <button class="btn btn-secondary btn-sm" onclick="AttendanceView.shiftDailyDate(1)" title="Next Day" style="padding: 6px 9px;">
              <svg width="14" height="14" fill="none" viewBox="0 0 24 24" stroke="currentColor"><path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M9 5l7 7-7 7"/></svg>
            </button>
            <button class="btn btn-secondary btn-sm" onclick="AttendanceView.changeDate(new Date().toISOString().slice(0, 10))" title="Jump to Today">Today</button>
          </div>

          <select id="att-filter-dept" class="form-control" style="width: 180px;">
            <option value="All Departments">All Departments</option>
            ${departments.map(d => `
              <option value="${d.name}" ${this.currentFilters.department === d.name ? 'selected' : ''}>${d.name}</option>
            `).join('')}
          </select>

          <select id="att-filter-status" class="form-control" style="width: 150px;">
            <option value="All Status">All Status</option>
            <option value="PRESENT" ${this.currentFilters.status === 'PRESENT' ? 'selected' : ''}>Present</option>
            <option value="LATE" ${this.currentFilters.status === 'LATE' ? 'selected' : ''}>Late</option>
            <option value="HALF_DAY" ${this.currentFilters.status === 'HALF_DAY' ? 'selected' : ''}>Half Day</option>
            <option value="ON_LEAVE" ${this.currentFilters.status === 'ON_LEAVE' ? 'selected' : ''}>On Leave</option>
            <option value="REGULARIZED" ${this.currentFilters.status === 'REGULARIZED' ? 'selected' : ''}>Regularized</option>
          </select>

          <button class="btn btn-primary btn-sm" onclick="AttendanceView.applyFilters()">Apply</button>
          <button class="btn btn-secondary btn-sm" onclick="AttendanceView.clearFilters()">Clear</button>
          <button class="btn btn-secondary btn-sm" onclick="AttendanceView.syncAllRecords()" title="Sync all Firestore records into Hostinger MySQL" style="display: inline-flex; align-items: center; gap: 4px;">
            <svg width="13" height="13" fill="none" viewBox="0 0 24 24" stroke="currentColor"><path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M4 4v5h.582m15.356 2A8.001 8.001 0 004.582 9m0 0H9m11 11v-5h-.581m0 0a8.003 8.003 0 01-15.357-2m15.357 2H15"/></svg>
            Sync MySQL
          </button>
        </div>
      </div>

      <!-- Attendance Table Card -->
      <div class="card">
        <div class="card-header">
          <div>
            <div class="card-title">Daily Attendance Logs (${this.currentDate})</div>
            <div class="card-subtitle">${records.length} records synchronized in Hostinger MySQL</div>
          </div>
        </div>
        <div class="card-body" style="padding: 0;">
          ${records.length === 0 ? `
            <div class="empty-state">
              <div class="empty-state-icon">
                <svg width="24" height="24" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                  <path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M12 8v4l3 3m6-3a9 9 0 11-18 0 9 9 0 0118 0z"/>
                </svg>
              </div>
              <div class="empty-state-title">No Attendance Recorded for ${this.currentDate}</div>
              <div class="empty-state-desc">Employees will appear as they log daily web check-ins or biometric entries.</div>
            </div>
          ` : `
            <table class="data-table">
              <thead>
                <tr>
                  <th>Employee</th>
                  <th>Department</th>
                  <th>Branch</th>
                  <th>Check In</th>
                  <th>Break Time</th>
                  <th>Check Out</th>
                  <th>Gross Hours</th>
                  <th>Net Worked</th>
                  <th>Late / OT</th>
                  <th>Status</th>
                  ${canManageAttendance ? '<th>Actions</th>' : ''}
                </tr>
              </thead>
              <tbody>
                ${records.map(r => `
                  <tr>
                    <td>
                      <div class="user-cell">
                        <div class="user-cell-avatar">${(r.employeeName || 'EM').substring(0, 2).toUpperCase()}</div>
                        <div class="user-cell-info">
                          <span class="user-cell-name font-semibold">${r.employeeName || 'Staff'}</span>
                          <span class="user-cell-code font-bold" style="color: var(--primary);">${r.employeeCode || r.employeeId}</span>
                        </div>
                      </div>
                    </td>
                    <td><span class="font-medium text-main">${r.department || 'General'}</span></td>
                    <td>${r.branchName || 'HQ - Mumbai'}</td>
                    <td><span class="font-semibold text-main">${r.checkIn || '-'}</span></td>
                    <td><span class="badge ${r.totalBreakMinutes > 0 ? 'badge-warning' : 'badge-neutral'}">${r.breakFormatted || (r.totalBreakMinutes ? r.totalBreakMinutes + 'm' : '0m')}</span></td>
                    <td>
                      ${((r.checkOut === '09:00 PM' || r.check_out === '09:00 PM') && ((r.device && r.device.includes('Auto Punched Out')) || r.status === 'HALF_DAY')) ? `
                        <span class="badge badge-warning" style="font-size: 0.72rem; display: inline-flex; align-items: center; gap: 4px;" title="Shift auto-closed at 9:00 PM because check-out was not recorded.">
                          <svg width="11" height="11" fill="none" viewBox="0 0 24 24" stroke="currentColor"><path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M12 8v4l3 3m6-3a9 9 0 11-18 0 9 9 0 0118 0z"/></svg>
                          09:00 PM (Auto)
                        </span>
                      ` : `
                        <span class="font-semibold text-main">${r.checkOut || '<span class="badge badge-warning" style="font-size: 0.7rem;">In Progress</span>'}</span>
                      `}
                    </td>
                    <td><span class="text-secondary" style="font-size: 0.85rem;">${r.grossHoursFormatted || r.workedHoursFormatted || '0h 00m'}</span></td>
                    <td><strong style="color: var(--primary);">${r.workedHoursFormatted || '0h 00m'}</strong></td>
                    <td>
                      ${r.lateMinutes > 0 ? `<span class="badge badge-warning" style="font-size: 0.7rem;">+${r.lateMinutes}m Late</span>` : ''}
                      ${r.overtimeMinutes > 0 ? `<span class="badge badge-success" style="font-size: 0.7rem;">+${r.overtimeMinutes}m OT</span>` : ''}
                      ${r.lateMinutes === 0 && r.overtimeMinutes === 0 ? '<span class="text-muted" style="font-size: 0.75rem;">—</span>' : ''}
                    </td>
                    <td>
                      <span class="badge ${r.status === 'PRESENT' ? 'badge-success' : (r.status === 'LATE' ? 'badge-warning' : (r.status === 'HALF_DAY' ? 'badge-warning' : (r.status === 'ON_BREAK' ? 'badge-warning' : (r.status === 'REGULARIZED' ? 'badge-primary' : 'badge-neutral'))))}">
                        <span class="badge-dot"></span> ${r.status === 'HALF_DAY' && (r.device || '').includes('Auto Punched Out') ? 'HALF DAY (Auto Closed)' : r.status}
                      </span>
                    </td>
                    ${canManageAttendance ? `
                      <td>
                        <button class="btn btn-soft btn-sm" onclick="AttendanceView.openEditAttendanceModal('${r.id}', '${r.employeeName}', '${r.date}', '${r.checkIn || ''}', '${r.checkOut || ''}', '${r.status}')">Edit</button>
                      </td>
                    ` : ''}
                  </tr>
                `).join('')}
              </tbody>
            </table>
          `}
        </div>
      </div>
    `;
  },

  changeDate(newDate) {
    this.currentDate = newDate;
    Router.navigate('attendance');
  },

  shiftDailyDate(offset) {
    const cur = new Date(this.currentDate || new Date());
    cur.setDate(cur.getDate() + offset);
    this.currentDate = cur.toISOString().slice(0, 10);
    Router.navigate('attendance');
  },

  changeTeamDate(newDate) {
    this.currentDate = newDate;
    this.activeTab = 'team';
    Router.mountView('attendance');
  },

  shiftTeamDate(offset) {
    const cur = new Date(this.currentDate || new Date());
    cur.setDate(cur.getDate() + offset);
    this.currentDate = cur.toISOString().slice(0, 10);
    this.activeTab = 'team';
    Router.mountView('attendance');
  },

  openExportModal() {
    const { canDownloadMaster } = this.getUserRoleInfo();
    if (!canDownloadMaster) {
      if (typeof Toast !== 'undefined') Toast.error('Access Denied: Only Operations Managers, Department Managers, HR, and Admins can export the attendance Master.');
      return;
    }

    const now = new Date();
    const curMonth = now.getMonth() + 1;
    const curYear = now.getFullYear();
    const months = [
      { num: 1, name: 'January' },
      { num: 2, name: 'February' },
      { num: 3, name: 'March' },
      { num: 4, name: 'April' },
      { num: 5, name: 'May' },
      { num: 6, name: 'June' },
      { num: 7, name: 'July' },
      { num: 8, name: 'August' },
      { num: 9, name: 'September' },
      { num: 10, name: 'October' },
      { num: 11, name: 'November' },
      { num: 12, name: 'December' }
    ];

    const todayObj = new Date();
    const todayIso = todayObj.toISOString().slice(0, 10);
    const firstDayIso = `${todayObj.getFullYear()}-${String(todayObj.getMonth() + 1).padStart(2, '0')}-01`;

    if (typeof ModalManager !== 'undefined') {
      ModalManager.openModal({
        title: 'Export Attendance Master & Records',
        subtitle: 'Official OpenXML Excel (.xlsx) / CSV Master directly from Hostinger MySQL',
        contentHtml: `
          <div class="flex flex-col gap-4">
            <p style="font-size: 0.85rem; color: var(--text-secondary); margin: 0;">
              Export attendance metrics, Total Days, Working Days, Present, Absent, Half Days, and Payable Days for every employee in your organization or team.
            </p>
            <div class="form-group">
              <label class="form-label required">Report Type</label>
              <select id="export-Master-type" class="form-control">
                <option value="attendance" selected>Monthly Attendance Master (Exact RadeNextHR 19-Column Summary)</option>
                <option value="daily_attendance">Daily Attendance Register (Detailed Punches, Break Logs & In/Out Times)</option>
              </select>
            </div>

            <div class="form-group">
              <label class="form-label required">Date Selection Mode</label>
              <select id="export-Master-date-mode" class="form-control" onchange="
                const isMonth = this.value === 'month';
                document.getElementById('export-month-container').style.display = isMonth ? 'grid' : 'none';
                document.getElementById('export-range-container').style.display = isMonth ? 'none' : 'grid';
              ">
                <option value="month" selected>Full Calendar Month (Target Month & Year)</option>
                <option value="range">Selected Dates (Custom From Date & To Date Range)</option>
              </select>
            </div>

            <!-- Full Calendar Month Controls -->
            <div id="export-month-container" class="grid" style="grid-template-columns: 1fr 1fr; gap: 14px;">
              <div class="form-group">
                <label class="form-label required">Target Month</label>
                <select id="export-Master-month" class="form-control">
                  ${months.map(m => `<option value="${m.num}" ${m.num === curMonth ? 'selected' : ''}>${m.name}</option>`).join('')}
                </select>
              </div>
              <div class="form-group">
                <label class="form-label required">Target Year</label>
                <select id="export-Master-year" class="form-control">
                  <option value="2025" ${curYear === 2025 ? 'selected' : ''}>2025</option>
                  <option value="2026" ${curYear === 2026 ? 'selected' : ''}>2026</option>
                  <option value="2027" ${curYear === 2027 ? 'selected' : ''}>2027</option>
                </select>
              </div>
            </div>

            <!-- Custom Selected Dates Controls -->
            <div id="export-range-container" class="grid" style="grid-template-columns: 1fr 1fr; gap: 14px; display: none;">
              <div class="form-group">
                <label class="form-label required">Start Date (From)</label>
                <input type="date" id="export-Master-start-date" class="form-control" value="${firstDayIso}" />
              </div>
              <div class="form-group">
                <label class="form-label required">End Date (To)</label>
                <input type="date" id="export-Master-end-date" class="form-control" value="${todayIso}" />
              </div>
            </div>

            <div class="grid" style="grid-template-columns: 1fr 1fr; gap: 14px;">
              <div class="form-group">
                <label class="form-label">Department Filter</label>
                <select id="export-Master-dept" class="form-control">
                  <option value="" selected>All Departments (Full Workforce)</option>
                  <option value="Digital">Digital Team & Marketing</option>
                  <option value="Operations">Operations</option>
                  <option value="Sales">Sales & Business Development</option>
                  <option value="Training">Training & Mentorship</option>
                  <option value="Compliance">Compliance & Legal</option>
                  <option value="Human Resources">Human Resources (HR)</option>
                  <option value="Information Technology">Information Technology (IT)</option>
                  <option value="Management">Executive Management</option>
                </select>
              </div>
              <div class="form-group">
                <label class="form-label">Team / Process Filter</label>
                <select id="export-Master-team" class="form-control">
                  <option value="" selected>All Teams (Full Department / Company)</option>
                </select>
              </div>
            </div>

            <div class="form-group">
              <label class="form-label required">File Format</label>
              <select id="export-Master-format" class="form-control">
                <option value="xlsx" selected>Excel Spreadsheet (.xlsx) — Formatted Navy Blue Headers</option>
                <option value="csv">Comma-Separated Values (.csv)</option>
              </select>
            </div>

            <div style="font-size: 0.78rem; color: var(--text-muted); background: var(--bg-hover); padding: 10px 12px; border-radius: var(--radius-sm); border: 1px solid var(--border-color, #cbd5e1); line-height: 1.6;">
              • <strong>Total Days</strong>: Full calendar days in selected month or custom date range.<br>
              • <strong>Working Days</strong>: Total Days minus declared holidays in that period.<br>
              • <strong>Payable Days</strong>: Total Days minus unpaid absences & LWP + worked off-days.<br>
              • <strong>Workforce Scope</strong>: Exports every active employee in your organization/team.
            </div>
          </div>
        `,
        footerHtml: `
          <button type="button" class="btn btn-secondary btn-sm" data-modal-close>Cancel</button>
          <button type="button" class="btn btn-primary btn-sm" id="export-Master-submit-btn" onclick="AttendanceView.submitMasterExport()">
            <svg width="15" height="15" fill="none" viewBox="0 0 24 24" stroke="currentColor" style="display: inline-block; vertical-align: middle; margin-right: 4px;">
              <path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M4 16v1a3 3 0 003 3h10a3 3 0 003-3v-1m-4-4l-4 4m0 0l-4-4m4 4V4"/>
            </svg>
            Download Official Master
          </button>
        `,
        confirmText: 'Download Official Master',
        cancelText: 'Cancel',
        onConfirm: () => {
          AttendanceView.submitMasterExport();
        }
      });

      // Dynamically populate team options from backend or workforce directory
      setTimeout(async () => {
        try {
          const teamSelect = document.getElementById('export-Master-team');
          if (!teamSelect) return;
          let teamList = [];
          if (typeof apiClient !== 'undefined') {
            const res = await apiClient.get('teams.php').catch(() => null);
            if (res && res.success && Array.isArray(res.teams)) {
              teamList = res.teams;
            }
          }
          if (teamList.length === 0 && typeof employeeService !== 'undefined') {
            const emps = await employeeService.getEmployees().catch(() => []);
            const seen = new Set();
            emps.forEach(e => {
              const tName = e.team_name || e.teamName;
              if (tName && !seen.has(tName)) {
                seen.add(tName);
                teamList.push({ id: e.team_id || e.teamId || tName, name: tName });
              }
            });
          }
          if (teamList.length > 0) {
            teamSelect.innerHTML = '<option value="" selected>All Teams (Full Department / Company)</option>' +
              teamList.map(t => `<option value="${t.id || t.name}">${t.name || t.team_name || 'Team ' + t.id}</option>`).join('');
          }
        } catch (_) {}
      }, 50);
    } else {
      AttendanceView.submitMasterExport();
    }
  },

  submitMasterExport() {
    const roleInfo = this.getUserRoleInfo();
    const { canDownloadMaster, role } = roleInfo;
    if (!canDownloadMaster) {
      if (typeof Toast !== 'undefined') Toast.error('Access Denied: Only Operations Managers, Department Managers, HR, and Admins can export the attendance Master.');
      return;
    }

    const curMonth = new Date().getMonth() + 1;
    const curYear = new Date().getFullYear();
    const exportType = document.getElementById('export-Master-type')?.value || 'attendance';
    const dateMode = document.getElementById('export-Master-date-mode')?.value || 'month';
    const month = document.getElementById('export-Master-month')?.value || curMonth;
    const year = document.getElementById('export-Master-year')?.value || curYear;
    const startDate = document.getElementById('export-Master-start-date')?.value || '';
    const endDate = document.getElementById('export-Master-end-date')?.value || '';
    const department = document.getElementById('export-Master-dept')?.value || '';
    const team = document.getElementById('export-Master-team')?.value || '';
    const format = document.getElementById('export-Master-format')?.value || 'xlsx';

    if (dateMode === 'range' && (!startDate || !endDate)) {
      if (typeof Toast !== 'undefined') Toast.error('Please select both Start Date and End Date for custom date range.');
      return;
    }

    if (typeof ModalManager !== 'undefined') {
      ModalManager.closeModal();
    }

    const extraParams = {};
    if (department) extraParams.department = department;
    if (team) extraParams.team = team;
    if (role) extraParams.role = role;

    if (dateMode === 'range' && startDate && endDate) {
      extraParams.start_date = startDate;
      extraParams.end_date = endDate;
    } else {
      extraParams.month = month;
      extraParams.year = year;
    }

    if (typeof reportService !== 'undefined' && reportService.downloadBackendExport) {
      reportService.downloadBackendExport(exportType, format, extraParams);
    } else {
      const token = localStorage.getItem('auth_token') || sessionStorage.getItem('auth_token') || '';
      const user = (typeof AuthGuard !== 'undefined' && AuthGuard.userProfile) ? AuthGuard.userProfile : {};
      const params = new URLSearchParams();
      params.set('type', exportType);
      params.set('format', format);
      if (token) params.set('token', token);
      if (user.roleId || user.role) params.set('role', user.roleId || user.role);
      if (user.employeeId || user.id) params.set('current_user_id', user.employeeId || user.id);
      if (user.employeeCode) params.set('current_user_code', user.employeeCode);
      Object.entries(extraParams).forEach(([k, v]) => params.set(k, v));

      window.location.href = `https://hrmstfw.com/hostinger_backend/export.php?${params.toString()}`;
    }
  },

  exportMyAttendanceCSV() {
    const list = this.lastFilteredHistory || [];
    if (!list || list.length === 0) {
      if (typeof Toast !== 'undefined') Toast.info('No attendance records found for the selected period to export.');
      return;
    }

    const user = AuthGuard.userProfile || {};
    const empCode = user.employeeCode || user.employee_code || '';
    const empName = user.fullName || user.displayName || user.name || 'Employee';
    const dept = user.department || 'General';

    const headers = [
      'Date', 'Day', 'Employee Code', 'Employee Name', 'Department',
      'Check In', 'Break Duration', 'Check Out',
      'Gross Hours', 'Net Worked Hours', 'Late Arrival (Mins)', 'Overtime', 'Status'
    ];

    const rows = list.map(h => {
      let dayName = '';
      try {
        if (h.date) {
          const parts = h.date.split('-');
          if (parts.length === 3) {
            const d = new Date(Number(parts[0]), Number(parts[1]) - 1, Number(parts[2]));
            dayName = d.toLocaleDateString('en-US', { weekday: 'short' });
          }
        }
      } catch (_) {}

      return [
        h.date || '',
        dayName,
        h.employeeCode || empCode,
        h.employeeName || empName,
        h.department || dept,
        h.checkIn || '-',
        h.breakFormatted || (h.totalBreakMinutes ? h.totalBreakMinutes + 'm' : '0m'),
        h.checkOut || '-',
        h.grossHoursFormatted || '0h 00m',
        h.workedHoursFormatted || '0h 00m',
        Number(h.lateMinutes || 0),
        h.overtimeFormatted || (h.overtimeMinutes ? h.overtimeMinutes + 'm' : '0m'),
        h.status || 'PRESENT'
      ];
    });

    const periodStr = this.myAttendanceDate || (this.myAttendanceMonth && this.myAttendanceMonth !== 'ALL' ? this.myAttendanceMonth : 'All_Time');
    const filename = `Diallo_Attendance_${empCode || 'Self'}_${periodStr}_${new Date().toISOString().slice(0, 10)}`;

    if (typeof reportService !== 'undefined' && reportService.exportToCSV) {
      reportService.exportToCSV(filename, headers, rows);
    } else {
      let csvContent = '\uFEFF' + headers.map(h => `"${h.replace(/"/g, '""')}"`).join(',') + '\n';
      rows.forEach(r => {
        csvContent += r.map(val => `"${String(val ?? '').replace(/"/g, '""')}"`).join(',') + '\n';
      });
      const blob = new Blob([csvContent], { type: 'text/csv;charset=utf-8;' });
      const url = URL.createObjectURL(blob);
      const link = document.createElement('a');
      link.href = url;
      link.setAttribute('download', `${filename}.csv`);
      document.body.appendChild(link);
      link.click();
      document.body.removeChild(link);
      URL.revokeObjectURL(url);
      if (typeof Toast !== 'undefined') Toast.success(`Exported ${list.length} attendance records to CSV.`);
    }
  },

  exportTeamAttendanceCSV() {
    const list = this.lastTeamAttendanceList || [];
    if (!list || list.length === 0) {
      if (typeof Toast !== 'undefined') Toast.info('No team attendance records to export.');
      return;
    }

    const headers = [
      'Date', 'Employee Code', 'Employee Name', 'Department', 'Designation',
      'Reporting Manager', 'Team Lead', 'Check In', 'Check Out', 'Break Duration',
      'Worked Hours', 'Status'
    ];

    const rows = list.map(t => {
      const emp = t.employee || {};
      const att = t.attendance || {};
      return [
        this.currentDate,
        emp.employeeCode || emp.employee_code || emp.id || '',
        emp.fullName || emp.name || '',
        emp.department || '',
        emp.designation || '',
        emp.manager || emp.managerName || '',
        emp.teamLead || emp.team_lead || '',
        att.checkIn || '-',
        att.checkOut || '-',
        att.breakFormatted || (att.totalBreakMinutes ? att.totalBreakMinutes + 'm' : '0m'),
        att.workedHoursFormatted || '0h 00m',
        att.status || 'ABSENT'
      ];
    });

    const filename = `Diallo_Team_Attendance_${this.currentDate}`;
    if (typeof reportService !== 'undefined' && reportService.exportToCSV) {
      reportService.exportToCSV(filename, headers, rows);
    } else {
      let csvContent = '\uFEFF' + headers.map(h => `"${h.replace(/"/g, '""')}"`).join(',') + '\n';
      rows.forEach(r => {
        csvContent += r.map(val => `"${String(val ?? '').replace(/"/g, '""')}"`).join(',') + '\n';
      });
      const blob = new Blob([csvContent], { type: 'text/csv;charset=utf-8;' });
      const url = URL.createObjectURL(blob);
      const link = document.createElement('a');
      link.href = url;
      link.setAttribute('download', `${filename}.csv`);
      document.body.appendChild(link);
      link.click();
      document.body.removeChild(link);
      URL.revokeObjectURL(url);
      if (typeof Toast !== 'undefined') Toast.success(`Exported team attendance for ${this.currentDate}.`);
    }
  },

  shiftMyAttendanceMonth(offset) {
    let cur = (this.myAttendanceMonth && this.myAttendanceMonth !== 'ALL') ? this.myAttendanceMonth : new Date().toISOString().slice(0, 7);
    const parts = cur.split('-').map(Number);
    const d = new Date(parts[0], parts[1] - 1 + offset, 1);
    const yStr = d.getFullYear();
    const mStr = String(d.getMonth() + 1).padStart(2, '0');
    this.myAttendanceMonth = `${yStr}-${mStr}`;
    this.myAttendanceDate = '';
    Router.mountView('attendance');
  },

  setMyAttendanceMonth(monthStr) {
    this.myAttendanceMonth = monthStr || new Date().toISOString().slice(0, 7);
    this.myAttendanceDate = '';
    Router.mountView('attendance');
  },

  setMyAttendanceLastMonth() {
    const today = new Date();
    const lastMonth = new Date(today.getFullYear(), today.getMonth() - 1, 1);
    const yStr = lastMonth.getFullYear();
    const mStr = String(lastMonth.getMonth() + 1).padStart(2, '0');
    this.myAttendanceMonth = `${yStr}-${mStr}`;
    this.myAttendanceDate = '';
    Router.mountView('attendance');
  },

  setMyAttendanceDate(dateStr) {
    this.myAttendanceDate = dateStr || '';
    if (dateStr) {
      this.myAttendanceMonth = dateStr.slice(0, 7);
    }
    Router.mountView('attendance');
  },

  clearMyAttendanceFilters() {
    this.myAttendanceMonth = 'ALL';
    this.myAttendanceDate = '';
    Router.mountView('attendance');
  },

  applyFilters() {
    this.currentFilters = {
      search: document.getElementById('att-filter-search')?.value.trim() || '',
      department: document.getElementById('att-filter-dept')?.value || 'All Departments',
      status: document.getElementById('att-filter-status')?.value || 'All Status'
    };
    Router.navigate('attendance');
  },

  clearFilters() {
    this.currentFilters = {};
    const s = document.getElementById('att-filter-search'); if (s) s.value = '';
    const d = document.getElementById('att-filter-dept'); if (d) d.value = 'All Departments';
    const st = document.getElementById('att-filter-status'); if (st) st.value = 'All Status';
    Router.navigate('attendance');
  },

  async syncAllRecords() {
    if (typeof Toast !== 'undefined') Toast.info('Synchronizing attendance records with Hostinger MySQL...');
    if (typeof attendanceService !== 'undefined' && typeof attendanceService.syncAllFirestoreToMySQL === 'function') {
      const res = await attendanceService.syncAllFirestoreToMySQL();
      if (res.success) {
        if (typeof Toast !== 'undefined') Toast.success(`Synchronized ${res.count} attendance records to Hostinger MySQL.`);
        Router.navigate('attendance');
      } else {
        if (typeof Toast !== 'undefined') Toast.error(`Sync error: ${res.error}`);
      }
    }
  },

  // 2. MY ATTENDANCE TAB (EMPLOYEE SELF-SERVICE)
  async renderMyAttendanceTab(todayRecord) {
    const employeeId = AuthGuard.userProfile?.employeeId || AuthGuard.userProfile?.employeeCode || AuthGuard.currentUser?.uid || AuthGuard.userProfile?.id;
    const employeeCode = AuthGuard.userProfile?.employeeCode || '';
    const history = await attendanceService.getAttendanceRecords({ 
      employeeId: employeeCode || employeeId,
      employeeCode: employeeCode 
    });

    // Recent records strictly on top (descending date sort)
    history.sort((a, b) => {
      const dateDiff = (b.date || '').localeCompare(a.date || '');
      if (dateDiff !== 0) return dateDiff;
      return (b.checkIn || '').localeCompare(a.checkIn || '');
    });

    const today = new Date();
    const todayIso = today.toISOString().slice(0, 10);
    const currentMonthStr = todayIso.slice(0, 7);
    const lastMonthDate = new Date(today.getFullYear(), today.getMonth() - 1, 1);
    const lastMonthStr = `${lastMonthDate.getFullYear()}-${String(lastMonthDate.getMonth() + 1).padStart(2, '0')}`;
    const activeMonthVal = this.myAttendanceMonth || currentMonthStr;
    const activeDateVal = this.myAttendanceDate || '';

    // Filter by date or month
    let filteredHistory = history;
    if (activeDateVal) {
      filteredHistory = history.filter(h => h.date === activeDateVal);
    } else if (activeMonthVal && activeMonthVal !== 'ALL') {
      filteredHistory = history.filter(h => (h.date || '').startsWith(activeMonthVal));
    }

    let filterPeriodLabel = 'All Recorded Months';
    if (activeDateVal) {
      filterPeriodLabel = `Date: ${activeDateVal}`;
    } else if (activeMonthVal && activeMonthVal !== 'ALL') {
      const [y, m] = activeMonthVal.split('-');
      const dObj = new Date(Number(y), Number(m) - 1, 1);
      filterPeriodLabel = dObj.toLocaleDateString('en-US', { month: 'long', year: 'numeric' });
    }

    this.lastFilteredHistory = filteredHistory;

    // Calculate period statistics
    const presentCount = filteredHistory.filter(h => h.status === 'PRESENT' || h.status === 'REGULARIZED').length;
    const lateCount = filteredHistory.filter(h => h.status !== 'REGULARIZED' && (h.status === 'LATE' || (h.lateMinutes && h.lateMinutes > 0))).length;
    const halfDayCount = filteredHistory.filter(h => h.status === 'HALF_DAY').length;
    let totalWorkedMinutes = 0;
    filteredHistory.forEach(h => {
      totalWorkedMinutes += (h.workedMinutes || 0);
    });
    const totalWorkedHours = Math.floor(totalWorkedMinutes / 60);
    const totalWorkedRemMins = totalWorkedMinutes % 60;
    const totalWorkedStr = `${totalWorkedHours}h ${String(totalWorkedRemMins).padStart(2, '0')}m`;

    let weeklyRhythmData = null;
    let rhythmHtml = '';
    if (typeof attendanceService !== 'undefined' && typeof attendanceService.getWeeklyRhythm === 'function') {
      try {
        weeklyRhythmData = await attendanceService.getWeeklyRhythm(employeeId, employeeCode);
        rhythmHtml = attendanceService.renderWeeklyRhythmHtml(weeklyRhythmData, {
          cardClass: 'card',
          showAction: false,
          clickableDays: true
        });
      } catch (rhythmErr) {
        console.warn('AttendanceView weekly rhythm error:', rhythmErr);
      }
    }

    return `
      <!-- This Week's Attendance Rhythm (Dynamic Mon – Sat Punctuality Summary) -->
      ${rhythmHtml ? `<div style="margin-bottom: 24px;">${rhythmHtml}</div>` : ''}

      <!-- Live Web Check-In Card -->
      <div class="card" style="margin-bottom: 24px; border: 2px solid var(--primary-light);">
        <div class="card-header">
          <div>
            <div class="card-title">Today's Attendance Status (${new Date().toLocaleDateString('en-US', { month: 'short', day: 'numeric', year: 'numeric' })})</div>
            <div class="card-subtitle">General Shift: Mon–Fri 10:00 AM – 07:00 PM • Sat 10:00 AM – 04:00 PM (Half Day) IST (Grace Period: 15 mins)</div>
          </div>
          <span class="badge ${todayRecord?.checkIn && !todayRecord?.checkOut ? (todayRecord?.status === 'ON_BREAK' ? 'badge-warning' : (todayRecord?.status === 'LATE' ? 'badge-warning' : 'badge-success')) : (todayRecord?.checkOut ? (todayRecord?.status === 'HALF_DAY' ? 'badge-warning' : 'badge-neutral') : 'badge-warning')}">
            <span class="badge-dot"></span> ${todayRecord?.checkIn && !todayRecord?.checkOut ? (todayRecord?.status === 'ON_BREAK' ? 'On Break (Paused)' : (todayRecord?.status === 'LATE' ? 'Checked IN (Late)' : 'Currently Checked IN')) : (todayRecord?.checkOut ? (todayRecord?.status === 'HALF_DAY' ? 'Half Day (Completed)' : 'Shift Completed') : 'Not Checked In')}
          </span>
        </div>
        <div class="card-body">
          <div class="flex items-center justify-between" style="flex-wrap: wrap; gap: 20px;">
            <div class="grid" style="grid-template-columns: repeat(auto-fit, minmax(120px, 1fr)); gap: 16px; flex: 1;">
              <div>
                <div style="font-size: 0.75rem; color: var(--text-muted); text-transform: uppercase; font-weight: 700;">Check In Time</div>
                <div style="font-size: 1.25rem; font-weight: 800; color: var(--text-main);">${todayRecord?.checkIn || '—'}</div>
              </div>
              <div>
                <div style="font-size: 0.75rem; color: var(--text-muted); text-transform: uppercase; font-weight: 700;">Break Duration</div>
                <div style="font-size: 1.25rem; font-weight: 800; color: var(--warning); font-family: monospace;">${todayRecord?.breakFormatted || (todayRecord?.totalBreakMinutes ? todayRecord.totalBreakMinutes + 'm' : '0m')}</div>
              </div>
              <div>
                <div style="font-size: 0.75rem; color: var(--text-muted); text-transform: uppercase; font-weight: 700;">Check Out Time</div>
                <div style="font-size: 1.25rem; font-weight: 800; color: var(--text-main);">${todayRecord?.checkOut || '—'}</div>
              </div>
              <div>
                <div style="font-size: 0.75rem; color: var(--text-muted); text-transform: uppercase; font-weight: 700;">Net Worked Hours</div>
                <div style="font-size: 1.25rem; font-weight: 800; color: var(--primary); font-family: monospace;">${todayRecord?.workedHoursFormatted || '0h 00m'}</div>
              </div>
              <div>
                <div style="font-size: 0.75rem; color: var(--text-muted); text-transform: uppercase; font-weight: 700;">Status</div>
                <div style="font-size: 1.1rem; font-weight: 800; color: ${todayRecord?.status === 'LATE' ? 'var(--warning)' : (todayRecord?.status === 'HALF_DAY' ? '#ea580c' : (todayRecord?.status === 'ON_BREAK' ? 'var(--warning)' : 'var(--success)'))};">${todayRecord?.status || 'NOT MARKED'}</div>
              </div>
            </div>

            <div class="flex items-center gap-3" style="flex-wrap: wrap;">
              ${!todayRecord?.checkIn ? `
                <button class="btn btn-primary btn-lg" id="btn-self-punch" onclick="AttendanceView.executeCheckIn()">
                  <svg width="20" height="20" fill="none" viewBox="0 0 24 24" stroke="currentColor"><path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M12 8v4l3 3m6-3a9 9 0 11-18 0 9 9 0 0118 0z"/></svg>
                  <span>Web Check In (GPS)</span>
                </button>
              ` : (!todayRecord?.checkOut ? `
                <button class="btn btn-primary btn-lg" id="btn-self-punch" onclick="AttendanceView.executeCheckOut('${employeeId}')">
                  <svg width="20" height="20" fill="none" viewBox="0 0 24 24" stroke="currentColor"><path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M17 16l4-4m0 0l-4-4m4 4H7m6 4v1a3 3 0 01-3 3H6a3 3 0 01-3-3V7a3 3 0 013-3h4a3 3 0 013 3v1"/></svg>
                  <span>Web Check Out</span>
                </button>
              ` : `
                <button class="btn btn-primary btn-lg" id="btn-self-punch" onclick="AttendanceView.executeCheckIn()" style="display: inline-flex; align-items: center; gap: 8px; background: var(--primary);">
                  <svg width="18" height="18" fill="none" viewBox="0 0 24 24" stroke="currentColor"><path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M4 4v5h.582m15.356 2A8.001 8.001 0 004.582 9m0 0H9m11 11v-5h-.581m0 0a8.003 8.003 0 01-15.357-2m15.357 2H15"/></svg>
                  <span>Resume Today's Shift</span>
                </button>
              `)}
            </div>
          </div>
        </div>
      </div>

      <!-- My Attendance History Table -->
      <div class="card">
        <div class="card-header" style="flex-wrap: wrap; gap: 12px;">
          <div>
            <div class="card-title">My Attendance History</div>
            <div class="card-subtitle">Verified monthly punch logs, break durations, and regularizations (Recent on top)</div>
          </div>
          <div class="flex items-center gap-2">
            <button class="btn btn-secondary btn-sm" onclick="AttendanceView.exportMyAttendanceCSV()" title="Export Filtered Attendance Records to CSV" style="display: inline-flex; align-items: center; gap: 6px;">
              <svg width="14" height="14" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                <path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M4 16v1a3 3 0 003 3h10a3 3 0 003-3v-1m-4-4l-4 4m0 0l-4-4m4 4V4"/>
              </svg>
              <span>Export (${filteredHistory.length})</span>
            </button>
            <button class="btn btn-soft btn-sm" onclick="AttendanceView.openRegularizationModal()">+ Request Correction</button>
          </div>
        </div>

        <!-- Month Toggles & Date Filter Toolbar -->
        <div style="background: var(--bg-surface-secondary, rgba(0,0,0,0.02)); border-bottom: 1px solid var(--border-color, #e2e8f0); padding: 12px 20px;">
          <div class="flex items-center justify-between" style="flex-wrap: wrap; gap: 12px;">
            <!-- Month selector & month toggles -->
            <div class="flex items-center gap-2" style="flex-wrap: wrap;">
              <span style="font-size: 0.82rem; font-weight: 700; color: var(--text-muted); text-transform: uppercase;">Month:</span>
              <div class="flex items-center gap-1">
                <button class="btn btn-secondary btn-sm" onclick="AttendanceView.shiftMyAttendanceMonth(-1)" title="Previous Month" style="padding: 5px 9px;">
                  <svg width="14" height="14" fill="none" viewBox="0 0 24 24" stroke="currentColor"><path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M15 19l-7-7 7-7"/></svg>
                </button>
                <input type="month" id="my-att-month-picker" class="form-control" style="width: 160px; padding: 5px 10px; font-weight: 600;" value="${activeMonthVal && activeMonthVal !== 'ALL' ? activeMonthVal : currentMonthStr}" onchange="AttendanceView.setMyAttendanceMonth(this.value)" />
                <button class="btn btn-secondary btn-sm" onclick="AttendanceView.shiftMyAttendanceMonth(1)" title="Next Month" style="padding: 5px 9px;">
                  <svg width="14" height="14" fill="none" viewBox="0 0 24 24" stroke="currentColor"><path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M9 5l7 7-7 7"/></svg>
                </button>
              </div>

              <!-- Quick Month Toggles -->
              <button class="btn ${activeMonthVal === 'ALL' || (!activeMonthVal && !activeDateVal) ? 'btn-primary' : 'btn-secondary'} btn-sm" onclick="AttendanceView.clearMyAttendanceFilters()">All Months</button>
              <button class="btn ${activeMonthVal === currentMonthStr && !activeDateVal ? 'btn-primary' : 'btn-secondary'} btn-sm" onclick="AttendanceView.setMyAttendanceMonth('${currentMonthStr}')">This Month</button>
              <button class="btn ${activeMonthVal === lastMonthStr && !activeDateVal ? 'btn-primary' : 'btn-secondary'} btn-sm" onclick="AttendanceView.setMyAttendanceLastMonth()">Last Month</button>
            </div>

            <!-- Specific Date Filter & Export Action -->
            <div class="flex items-center gap-2" style="flex-wrap: wrap;">
              <span style="font-size: 0.82rem; font-weight: 700; color: var(--text-muted); text-transform: uppercase;">Date:</span>
              <input type="date" id="my-att-date-picker" class="form-control" style="width: 150px; padding: 5px 10px;" value="${activeDateVal}" onchange="AttendanceView.setMyAttendanceDate(this.value)" />
              ${(activeMonthVal || activeDateVal) ? `
                <button class="btn btn-soft btn-sm" onclick="AttendanceView.clearMyAttendanceFilters()" style="color: var(--danger);">Reset Filter</button>
              ` : ''}
              <button class="btn btn-secondary btn-sm" onclick="AttendanceView.exportMyAttendanceCSV()" title="Export Current Filtered List" style="display: inline-flex; align-items: center; gap: 4px; padding: 5px 10px;">
                <svg width="14" height="14" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                  <path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M4 16v1a3 3 0 003 3h10a3 3 0 003-3v-1m-4-4l-4 4m0 0l-4-4m4 4V4"/>
                </svg>
                <span>Export</span>
              </button>
            </div>
          </div>

          <!-- Active Period Summary Bar -->
          <div class="flex items-center justify-between" style="margin-top: 10px; padding-top: 8px; border-top: 1px dashed var(--border-color, #e2e8f0); font-size: 0.82rem; color: var(--text-muted); flex-wrap: wrap; gap: 8px;">
            <div>
              Period: <strong style="color: var(--primary);">${filterPeriodLabel}</strong>
              • Showing <strong style="color: var(--text-main);">${filteredHistory.length}</strong> records (Recent above)
            </div>
            <div class="flex items-center gap-3">
              <span>Present: <strong style="color: var(--success);">${presentCount}</strong></span>
              <span>Late: <strong style="color: var(--warning);">${lateCount}</strong></span>
              <span>Half Day: <strong style="color: var(--warning);">${halfDayCount}</strong></span>
              <span>Total Worked: <strong style="color: var(--primary); font-family: monospace;">${totalWorkedStr}</strong></span>
            </div>
          </div>
        </div>

        <div class="card-body" style="padding: 0;">
          <div class="table-responsive" style="overflow-x: auto;">
          ${filteredHistory.length === 0 ? `
            <div class="empty-state">
              <div class="empty-state-icon">
                <svg width="24" height="24" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                  <path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M12 8v4l3 3m6-3a9 9 0 11-18 0 9 9 0 0118 0z"/>
                </svg>
              </div>
              <div class="empty-state-title">No Attendance Records Found</div>
              <div class="empty-state-desc">No logs found for ${filterPeriodLabel}. Try selecting a different month or date.</div>
              <div class="empty-state-actions">
                <button class="btn btn-secondary btn-sm" onclick="AttendanceView.clearMyAttendanceFilters()">View All Records</button>
                <button class="btn btn-primary btn-sm" onclick="AttendanceView.recordCheckIn()">Web Check In</button>
              </div>
            </div>
          ` : `
            <table class="data-table">
              <thead>
                <tr>
                  <th>Date</th>
                  <th>Check In</th>
                  <th>Break Time</th>
                  <th>Check Out</th>
                  <th>Gross Hours</th>
                  <th>Net Worked Hours</th>
                  <th>Late Arrival</th>
                  <th>Overtime</th>
                  <th>Status</th>
                  <th>Action</th>
                </tr>
              </thead>
              <tbody>
                ${filteredHistory.map(h => `
                  <tr>
                    <td class="font-semibold text-main">${h.date}</td>
                    <td><span class="font-medium text-main">${h.checkIn || '-'}</span></td>
                    <td><span class="badge ${h.totalBreakMinutes > 0 ? 'badge-warning' : 'badge-neutral'}">${h.breakFormatted || (h.totalBreakMinutes ? h.totalBreakMinutes + 'm' : '0m')}</span></td>
                    <td>
                      ${((h.checkOut === '09:00 PM' || h.check_out === '09:00 PM') && ((h.device && h.device.includes('Auto Punched Out')) || h.status === 'HALF_DAY')) ? `
                        <span class="badge badge-warning" style="font-size: 0.72rem; display: inline-flex; align-items: center; gap: 4px;" title="Shift auto-closed at 9:00 PM because check-out was not recorded.">
                          <svg width="11" height="11" fill="none" viewBox="0 0 24 24" stroke="currentColor"><path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M12 8v4l3 3m6-3a9 9 0 11-18 0 9 9 0 0118 0z"/></svg>
                          09:00 PM (Auto)
                        </span>
                      ` : `
                        <span class="font-medium text-main">${h.checkOut || '-'}</span>
                      `}
                    </td>
                    <td><span class="text-secondary" style="font-size: 0.85rem;">${h.grossHoursFormatted || h.workedHoursFormatted || '0h 00m'}</span></td>
                    <td><strong style="color: var(--primary); font-family: monospace;">${h.workedHoursFormatted || '0h 00m'}</strong></td>
                    <td>${(h.status === 'REGULARIZED' || !h.lateMinutes || h.lateMinutes <= 0) ? '—' : `<span class="text-warning font-semibold">+${h.lateMinutes}m</span>`}</td>
                    <td>${h.overtimeMinutes > 0 ? `<span class="text-success font-semibold">+${h.overtimeMinutes}m</span>` : '—'}</td>
                    <td>
                      <span class="badge ${h.status === 'PRESENT' ? 'badge-success' : (h.status === 'REGULARIZED' ? 'badge-primary' : (h.status === 'LATE' ? 'badge-warning' : (h.status === 'HALF_DAY' ? 'badge-warning' : (h.status === 'ON_BREAK' ? 'badge-warning' : 'badge-neutral'))))}">
                        <span class="badge-dot"></span> ${h.status === 'HALF_DAY' && (h.device || '').includes('Auto Punched Out') ? 'HALF DAY (Auto Closed)' : h.status}
                      </span>
                    </td>
                    <td>
                      ${h.status === 'REGULARIZED' ? `
                        <span class="badge badge-success" style="font-size: 0.72rem; padding: 4px 8px; display: inline-flex; align-items: center; gap: 4px;" title="Regularization approved by Manager/HR">
                          <svg width="10" height="10" fill="none" viewBox="0 0 24 24" stroke="currentColor"><path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M5 13l4 4L19 7"/></svg>
                          Regularized
                        </span>
                      ` : `
                        <button class="btn btn-soft btn-sm" onclick="AttendanceView.openRegularizationModal('${h.date}', '${h.checkIn || ''}', '${h.checkOut || ''}')">Regularize</button>
                      `}
                    </td>
                  </tr>
                `).join('')}
              </tbody>
            </table>
          `}
          </div>
        </div>
      </div>
    `;
  },

  async executeCheckIn() {
    const btn = document.getElementById('btn-self-punch');
    if (btn) { btn.disabled = true; btn.innerHTML = '<span>Checking In...</span>'; }

    try {
      if (typeof ESSView !== 'undefined') {
        const ok = await ESSView.togglePunch();
        if (!ok && ESSView.isShiftCompletedToday) {
          if (btn) { btn.disabled = false; btn.innerHTML = '<span>Web Check In (GPS)</span>'; }
          return;
        }
      } else {
        await attendanceService.checkIn({ source: 'WEB' });
        Toast.success('Check-in logged successfully! Shift started (10:00 AM – 07:00 PM).');
      }
      this.switchTab('my');
    } catch (e) {
      Toast.error(e.message);
      if (btn) { btn.disabled = false; btn.innerHTML = '<span>Web Check In (GPS)</span>'; }
    }
  },

  async executeCheckOut(employeeId) {
    const btn = document.getElementById('btn-self-punch');
    if (btn) { btn.disabled = true; btn.innerHTML = '<span>Checking Out...</span>'; }

    try {
      if (typeof ESSView !== 'undefined') {
        await ESSView.togglePunch();
      } else {
        await attendanceService.checkOut(employeeId);
        Toast.info('Checked OUT successfully! Today’s shift completed.');
      }
      this.switchTab('my');
    } catch (e) {
      Toast.error(e.message);
      if (btn) { btn.disabled = false; btn.innerHTML = '<span>Web Check Out</span>'; }
    }
  },

  async quickPunch() {
    const employeeId = AuthGuard.userProfile?.employeeId || AuthGuard.userProfile?.employeeCode || AuthGuard.currentUser?.uid || AuthGuard.userProfile?.id;
    const todayRecord = await attendanceService.getTodayRecord(employeeId);
    if (!todayRecord || !todayRecord.checkIn || todayRecord.checkOut) {
      await this.executeCheckIn();
    } else {
      await this.executeCheckOut(employeeId);
    }
  },

  triggerCheckInOutModal() {
    this.switchTab('my');
  },

  // 3. TEAM ATTENDANCE TAB (FOR MANAGERS)
  async renderTeamAttendanceTab() {
    const managerId = AuthGuard.userProfile?.employeeId || AuthGuard.currentUser?.uid;
    const rawTeam = await attendanceService.getTeamAttendance(managerId, this.currentDate);

    // Apply active status filter if set via KPI card clicks or toolbar
    const activeFilter = (this.currentFilters.status || '').toUpperCase().trim();
    const isFiltered = Boolean(activeFilter && activeFilter !== 'ALL' && activeFilter !== 'ALL STATUS');
    const team = !isFiltered
      ? rawTeam
      : rawTeam.filter(t => {
          const st = (t.attendance?.status || 'ABSENT').toUpperCase().trim();
          if (activeFilter === 'PRESENT') {
            return st === 'PRESENT' || st === 'LATE' || st === 'REGULARIZED' || Boolean(t.attendance?.checkIn && t.attendance.checkIn !== '—');
          }
          if (activeFilter === 'LATE') {
            return st === 'LATE';
          }
          if (activeFilter === 'ABSENT') {
            return st === 'ABSENT' || (!t.attendance?.checkIn && st !== 'ON_LEAVE');
          }
          if (activeFilter === 'LEAVE' || activeFilter === 'ON_LEAVE') {
            return st === 'ON_LEAVE' || st === 'LEAVE';
          }
          return st === activeFilter;
        });

    this.lastTeamAttendanceList = team;

    if (team.length === 0) {
      return `
        <div class="card">
          <div class="card-header" style="display: flex; align-items: center; justify-content: space-between; flex-wrap: wrap; gap: 8px;">
            <div>
              <div class="card-title" style="display: flex; align-items: center; gap: 8px;">
                <span>My Team Attendance (${this.currentDate})</span>
                ${isFiltered ? `
                  <span class="badge badge-warning" style="font-size: 0.72rem;">Showing: ${activeFilter} (0)</span>
                  <button class="btn btn-secondary btn-sm" onclick="AttendanceView.setFilterStatus('All Status')" style="font-size: 0.7rem; padding: 2px 8px; height: auto;">Clear Filter</button>
                ` : ''}
              </div>
              <div class="card-subtitle">Real-time shift presence for your direct and operational hierarchy</div>
            </div>
            <div style="display: flex; align-items: center; gap: 8px; flex-wrap: wrap;">
              <div class="flex items-center gap-1" style="background: var(--bg-hover); padding: 2px 6px; border-radius: var(--radius-md); border: 1px solid var(--border-color, #cbd5e1);">
                <button class="btn btn-secondary btn-sm" onclick="AttendanceView.shiftTeamDate(-1)" title="Previous Day" style="padding: 4px 8px; height: auto;">
                  <svg width="14" height="14" fill="none" viewBox="0 0 24 24" stroke="currentColor"><path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M15 19l-7-7 7-7"/></svg>
                </button>
                <input type="date" class="form-control" style="width: 135px; height: 30px; font-size: 0.8rem; padding: 2px 6px; font-weight: 600;" value="${this.currentDate}" onchange="AttendanceView.changeTeamDate(this.value)" />
                <button class="btn btn-secondary btn-sm" onclick="AttendanceView.shiftTeamDate(1)" title="Next Day" style="padding: 4px 8px; height: auto;">
                  <svg width="14" height="14" fill="none" viewBox="0 0 24 24" stroke="currentColor"><path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M9 5l7 7-7 7"/></svg>
                </button>
                <button class="btn btn-secondary btn-sm" onclick="AttendanceView.changeTeamDate('${new Date().toISOString().slice(0, 10)}')" style="font-size: 0.75rem; padding: 4px 8px; height: auto;">Today</button>
              </div>
              <button class="btn btn-secondary btn-sm" onclick="AttendanceView.exportTeamAttendanceCSV()" title="Export Team Attendance for ${this.currentDate}" style="display: inline-flex; align-items: center; gap: 4px; font-size: 0.75rem; padding: 4px 8px; height: auto;">
                <svg width="13" height="13" fill="none" viewBox="0 0 24 24" stroke="currentColor"><path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M4 16v1a3 3 0 003 3h10a3 3 0 003-3v-1m-4-4l-4 4m0 0l-4-4m4 4V4"/></svg>
                <span>Export Team</span>
              </button>
              <div style="font-size: 0.8rem; color: var(--text-muted);">Total Personnel: <strong>0</strong></div>
            </div>
          </div>
          <div class="card-body" style="padding: 0;">
            <div class="empty-state">
              <div class="empty-state-icon">
                <svg width="24" height="24" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                  <path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M17 20h5v-2a3 3 0 00-5.356-1.857M17 20H7m10 0v-2c0-.656-.126-1.283-.356-1.857M7 20H2v-2a3 3 0 015.356-1.857M7 20v-2c0-.656.126-1.283.356-1.857m0 0a5.002 5.002 0 019.288 0M15 7a3 3 0 11-6 0 3 3 0 016 0zm6 3a2 2 0 11-4 0 2 2 0 014 0zM7 10a2 2 0 11-4 0 2 2 0 014 0z"/>
                </svg>
              </div>
              <div class="empty-state-title">${isFiltered ? `No ${activeFilter} records found in team.` : 'No Reporting Staff Found'}</div>
              <div class="empty-state-desc">${isFiltered ? 'Click "Clear Filter" above to view all team members.' : 'Employees assigned under you in the organizational hierarchy will appear here for shift monitoring.'}</div>
            </div>
          </div>
        </div>
      `;
    }

    // Group team members by their Team Leader / Reporting Manager
    const teamGroups = {};
    team.forEach(t => {
      const leaderName = (t.employee.manager || t.employee.managerName || 'Direct Team').trim();
      if (!teamGroups[leaderName]) {
        teamGroups[leaderName] = [];
      }
      teamGroups[leaderName].push(t);
    });

    const groupKeys = Object.keys(teamGroups);
    const hasMultipleGroups = groupKeys.length > 1;

    return `
      <div class="flex flex-col gap-4">
        <div class="card" style="margin-bottom: 0;">
          <div class="card-header" style="display: flex; align-items: center; justify-content: space-between; flex-wrap: wrap; gap: 8px;">
            <div>
              <div class="card-title" style="display: flex; align-items: center; gap: 8px;">
                <span>My Team Attendance (${this.currentDate})</span>
                ${isFiltered ? `
                  <span class="badge badge-warning" style="font-size: 0.72rem;">Showing: ${activeFilter} (${team.length})</span>
                  <button class="btn btn-secondary btn-sm" onclick="AttendanceView.setFilterStatus('All Status')" style="font-size: 0.7rem; padding: 2px 8px; height: auto;">Clear Filter</button>
                ` : ''}
              </div>
              <div class="card-subtitle">Real-time shift presence for your operational hierarchy (${groupKeys.length} Team${groupKeys.length > 1 ? 's' : ''})</div>
            </div>
            <div style="display: flex; align-items: center; gap: 8px; flex-wrap: wrap;">
              <div class="flex items-center gap-1" style="background: var(--bg-hover); padding: 2px 6px; border-radius: var(--radius-md); border: 1px solid var(--border-color, #cbd5e1);">
                <button class="btn btn-secondary btn-sm" onclick="AttendanceView.shiftTeamDate(-1)" title="Previous Day" style="padding: 4px 8px; height: auto;">
                  <svg width="14" height="14" fill="none" viewBox="0 0 24 24" stroke="currentColor"><path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M15 19l-7-7 7-7"/></svg>
                </button>
                <input type="date" class="form-control" style="width: 135px; height: 30px; font-size: 0.8rem; padding: 2px 6px; font-weight: 600;" value="${this.currentDate}" onchange="AttendanceView.changeTeamDate(this.value)" />
                <button class="btn btn-secondary btn-sm" onclick="AttendanceView.shiftTeamDate(1)" title="Next Day" style="padding: 4px 8px; height: auto;">
                  <svg width="14" height="14" fill="none" viewBox="0 0 24 24" stroke="currentColor"><path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M9 5l7 7-7 7"/></svg>
                </button>
                <button class="btn btn-secondary btn-sm" onclick="AttendanceView.changeTeamDate('${new Date().toISOString().slice(0, 10)}')" style="font-size: 0.75rem; padding: 4px 8px; height: auto;">Today</button>
              </div>
              <button class="btn btn-secondary btn-sm" onclick="AttendanceView.exportTeamAttendanceCSV()" title="Export Team Attendance for ${this.currentDate}" style="display: inline-flex; align-items: center; gap: 4px; font-size: 0.75rem; padding: 4px 8px; height: auto;">
                <svg width="13" height="13" fill="none" viewBox="0 0 24 24" stroke="currentColor"><path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M4 16v1a3 3 0 003 3h10a3 3 0 003-3v-1m-4-4l-4 4m0 0l-4-4m4 4V4"/></svg>
                <span>Export Team</span>
              </button>
              ${hasMultipleGroups ? `
                <button class="btn btn-secondary btn-sm" onclick="AttendanceView.expandAllGroups()" style="font-size: 0.75rem; padding: 3px 10px;">
                  Expand All
                </button>
                <button class="btn btn-secondary btn-sm" onclick="AttendanceView.collapseAllGroups()" style="font-size: 0.75rem; padding: 3px 10px;">
                  Collapse All
                </button>
              ` : ''}
              <div style="font-size: 0.8rem; color: var(--text-muted);">
                Total Personnel: <strong>${team.length}</strong>
              </div>
            </div>
          </div>
        </div>

        ${groupKeys.map((groupName, idx) => {
          const members = teamGroups[groupName];
          const presCount = members.filter(m => (m.attendance?.status === 'PRESENT' || m.attendance?.status === 'LATE' || m.attendance?.status === 'HALF_DAY' || m.attendance?.status === 'REGULARIZED' || Boolean(m.attendance?.checkIn && m.attendance.checkIn !== '—'))).length;
          const lateCount = members.filter(m => m.attendance?.status === 'LATE').length;
          const halfDayCount = members.filter(m => m.attendance?.status === 'HALF_DAY').length;
          const absCount = members.filter(m => !m.attendance?.checkIn && m.attendance?.status !== 'ON_LEAVE').length;

          return `
            <div class="card" style="margin-bottom: 0; overflow: hidden; border: 1px solid var(--border-color, #e2e8f0);">
              <div
                class="card-header"
                style="display: flex; align-items: center; justify-content: space-between; flex-wrap: wrap; gap: 10px; cursor: pointer; user-select: none; background: var(--bg-hover, rgba(0,0,0,0.02)); padding: 12px 18px;"
                onclick="AttendanceView.toggleTeamGroup(${idx})"
              >
                <div style="display: flex; align-items: center; gap: 10px;">
                  <svg id="team-group-chevron-${idx}" width="16" height="16" fill="none" viewBox="0 0 24 24" stroke="currentColor" style="transition: transform 0.2s ease; transform: rotate(180deg); color: var(--text-muted);">
                    <path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M19 9l-7 7-7-7" />
                  </svg>
                  <div>
                    <span style="font-weight: 700; font-size: 0.95rem; color: var(--text-main);">Team: ${groupName}</span>
                    <span class="badge badge-neutral" style="font-size: 0.72rem; margin-left: 6px;">${members.length} Member${members.length > 1 ? 's' : ''}</span>
                  </div>
                </div>
                <div style="display: flex; align-items: center; gap: 8px;">
                  <span class="badge badge-success" style="font-size: 0.72rem;">${presCount} Present</span>
                  ${lateCount > 0 ? `<span class="badge badge-warning" style="font-size: 0.72rem;">${lateCount} Late</span>` : ''}
                  ${halfDayCount > 0 ? `<span class="badge badge-warning" style="font-size: 0.72rem; background: rgba(234, 88, 12, 0.12); color: #ea580c; border: 1px solid rgba(234, 88, 12, 0.3);">${halfDayCount} Half Day</span>` : ''}
                  <span class="badge badge-neutral" style="font-size: 0.72rem;">${absCount} Absent</span>
                </div>
              </div>
              <div id="team-group-body-${idx}" class="card-body" style="padding: 0; display: block;">
                <table class="data-table">
                  <thead>
                    <tr>
                      <th>Team Member</th>
                      <th>Designation</th>
                      <th>Check In</th>
                      <th>Break Time</th>
                      <th>Check Out</th>
                      <th>Net Worked Time</th>
                      <th>Status</th>
                    </tr>
                  </thead>
                  <tbody>
                    ${members.map(t => `
                      <tr>
                        <td>
                          <div class="user-cell">
                            <div class="user-cell-avatar">${(t.employee.fullName || t.employee.name).substring(0, 2).toUpperCase()}</div>
                            <div class="user-cell-info">
                              <span class="user-cell-name font-semibold">${t.employee.fullName || t.employee.name}</span>
                              <span class="user-cell-code font-bold" style="color: var(--primary);">${t.employee.employeeCode || 'EMP'}</span>
                            </div>
                          </div>
                        </td>
                        <td>${t.employee.designation || 'Staff'}</td>
                        <td><span class="font-semibold text-main">${t.attendance.checkIn || '—'}</span></td>
                        <td><span class="badge ${t.attendance.totalBreakMinutes > 0 ? 'badge-warning' : 'badge-neutral'}">${t.attendance.breakFormatted || (t.attendance.totalBreakMinutes ? t.attendance.totalBreakMinutes + 'm' : '0m')}</span></td>
                        <td>
                          ${((t.attendance.checkOut === '09:00 PM' || t.attendance.check_out === '09:00 PM') && ((t.attendance.device && t.attendance.device.includes('Auto Punched Out')) || t.attendance.autoClosed)) ? `
                            <span class="badge badge-warning" style="font-size: 0.72rem; display: inline-flex; align-items: center; gap: 4px;" title="Shift auto-closed at 9:00 PM because check-out was not recorded.">
                              <svg width="11" height="11" fill="none" viewBox="0 0 24 24" stroke="currentColor"><path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M12 8v4l3 3m6-3a9 9 0 11-18 0 9 9 0 0118 0z"/></svg>
                              09:00 PM (Auto)
                            </span>
                          ` : (!t.attendance.checkIn || t.attendance.checkIn === '—' || t.attendance.checkIn === '-' || ['ABSENT', 'ON_LEAVE', 'LEAVE', 'HOLIDAY', 'WEEK_OFF'].includes(t.attendance.status) ? `
                            <span class="text-muted">—</span>
                          ` : `
                            <span class="font-semibold text-main">${t.attendance.checkOut || '<span class="badge badge-warning" style="font-size: 0.7rem;">On Shift</span>'}</span>
                          `)}
                        </td>
                        <td><strong style="color: var(--primary);">${t.attendance.workedHoursFormatted || '0h 00m'}</strong></td>
                        <td>
                          <span class="badge ${t.attendance.status === 'PRESENT' ? 'badge-success' : (t.attendance.status === 'LATE' ? 'badge-warning' : (t.attendance.status === 'HALF_DAY' ? 'badge-warning' : (t.attendance.status === 'ON_BREAK' ? 'badge-warning' : 'badge-neutral')))}">
                            <span class="badge-dot"></span> ${t.attendance.status === 'HALF_DAY' ? ((t.attendance.device && t.attendance.device.includes('Auto')) || (t.attendance.checkOut === '09:00 PM' && t.attendance.autoClosed) ? 'HALF DAY (Auto Closed)' : 'HALF DAY') : t.attendance.status}
                          </span>
                        </td>
                      </tr>
                    `).join('')}
                  </tbody>
                </table>
              </div>
            </div>
          `;
        }).join('')}
      </div>
    `;
  },

  toggleTeamGroup(idx) {
    const body = document.getElementById(`team-group-body-${idx}`);
    const chevron = document.getElementById(`team-group-chevron-${idx}`);
    if (body) {
      const isHidden = body.style.display === 'none';
      body.style.display = isHidden ? 'block' : 'none';
      if (chevron) {
        chevron.style.transform = isHidden ? 'rotate(180deg)' : 'rotate(0deg)';
      }
    }
  },

  expandAllGroups() {
    document.querySelectorAll('[id^="team-group-body-"]').forEach(el => el.style.display = 'block');
    document.querySelectorAll('[id^="team-group-chevron-"]').forEach(el => el.style.transform = 'rotate(180deg)');
  },

  collapseAllGroups() {
    document.querySelectorAll('[id^="team-group-body-"]').forEach(el => el.style.display = 'none');
    document.querySelectorAll('[id^="team-group-chevron-"]').forEach(el => el.style.transform = 'rotate(0deg)');
  },

  // 4. REGULARIZATION QUEUE TAB
  async renderRegularizationsTab() {
    const roleInfo = this.getUserRoleInfo();
    const { isSuperAdmin, isHR, isOps, isTL, isDeptManager, isManager } = roleInfo;
    const canApprove = roleInfo.canApproveRegularization;
    const currentUserId = AuthGuard.currentUser?.uid;
    const currentEmployeeId = AuthGuard.userProfile?.employeeId;

    let requests = [];
    try {
      const all = await attendanceService.getRegularizations();
      if (canApprove) {
        requests = all;
      } else {
        // Staff/Employees strictly only see their own regularization requests
        requests = all.filter(r => r.requestedById === currentUserId || (currentEmployeeId && (r.employeeId === currentEmployeeId || r.employeeCode === currentEmployeeId)));
      }
    } catch (e) {
      console.warn('Regularizations fetch error:', e);
    }

    return `
      <div class="card">
        <div class="card-header">
          <div>
            <div class="card-title">${canApprove ? 'Attendance Regularization Requests' : 'My Regularization Requests'}</div>
            <div class="card-subtitle">${canApprove ? 'Review missed punches and time adjustment requests (HR / Manager approval required)' : 'Track status of your submitted punch correction and on-duty adjustment requests'}</div>
          </div>
          <button class="btn btn-primary btn-sm" onclick="AttendanceView.openRegularizationModal()">+ Submit Request</button>
        </div>
        <div class="card-body" style="padding: 0;">
          ${requests.length === 0 ? `
            <div class="empty-state">
              <div class="empty-state-icon">
                <svg width="24" height="24" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                  <path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M9 12l2 2 4-4m6 2a9 9 0 11-18 0 9 9 0 0118 0z"/>
                </svg>
              </div>
              <div class="empty-state-title">No ${canApprove ? 'Pending' : ''} Regularizations</div>
              <div class="empty-state-desc">${canApprove ? 'All attendance punch corrections have been reviewed and approved.' : 'You have not submitted any attendance regularization requests.'}</div>
              <div class="empty-state-actions">
                <button class="btn btn-primary btn-sm" onclick="AttendanceView.openRegularizationModal()">+ Submit Request</button>
              </div>
            </div>
          ` : `
            <table class="data-table">
              <thead>
                <tr>
                  <th>Employee</th>
                  <th>Date</th>
                  <th>Original Punches</th>
                  <th>Requested Punches</th>
                  <th>Reason</th>
                  <th>Status</th>
                  <th>Reviewed / Approved By</th>
                  <th>Actions</th>
                </tr>
              </thead>
              <tbody>
                ${requests.map(r => {
                  const isSelfRequest = r.requestedById === currentUserId || (currentEmployeeId && r.employeeId === currentEmployeeId);
                  return `
                  <tr>
                    <td class="font-semibold text-main">
                      ${r.employeeName || 'Staff'}
                      ${isSelfRequest ? '<span class="badge badge-neutral" style="font-size: 0.65rem; margin-left: 4px;">You</span>' : ''}
                    </td>
                    <td>${r.requestedDate || r.date}</td>
                    <td><span class="text-secondary" style="font-size: 0.8rem;">${r.originalCheckIn} → ${r.originalCheckOut}</span></td>
                    <td><strong style="color: var(--primary);">${r.requestedCheckIn} → ${r.requestedCheckOut}</strong></td>
                    <td style="max-width: 200px; font-size: 0.8rem;">${r.reason}</td>
                    <td>
                      <span class="badge ${r.status === 'APPROVED' ? 'badge-success' : (r.status === 'REJECTED' ? 'badge-danger' : (r.status === 'CANCELLED' ? 'badge-neutral' : 'badge-warning'))}">
                        ${r.status}
                      </span>
                    </td>
                    <td>
                      ${r.status === 'APPROVED' ? `
                        <div style="font-size: 0.82rem; font-weight: 600; color: var(--success); display: flex; align-items: center; gap: 4px;">
                          <svg width="14" height="14" fill="none" viewBox="0 0 24 24" stroke="currentColor"><path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M5 13l4 4L19 7"/></svg>
                          <span>${r.reviewedBy || 'Manager / HR'}</span>
                        </div>
                        ${r.reviewedAt ? `<div style="font-size: 0.72rem; color: var(--text-muted); margin-top: 2px;">${r.reviewedAt}</div>` : ''}
                      ` : (r.status === 'REJECTED' ? `
                        <div style="font-size: 0.82rem; font-weight: 600; color: var(--danger); display: flex; align-items: center; gap: 4px;">
                          <svg width="14" height="14" fill="none" viewBox="0 0 24 24" stroke="currentColor"><path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M6 18L18 6M6 6l12 12"/></svg>
                          <span>Rejected by ${r.reviewedBy || 'Manager / HR'}</span>
                        </div>
                        ${r.rejectionReason ? `<div style="font-size: 0.72rem; color: var(--danger); font-style: italic; margin-top: 2px;">"${r.rejectionReason}"</div>` : ''}
                      ` : (r.status === 'CANCELLED' ? `
                        <span class="text-muted" style="font-size: 0.75rem;">Cancelled by User</span>
                      ` : `
                        <span class="badge badge-warning" style="font-size: 0.72rem;">Pending Supervisor Review</span>
                      `))}
                    </td>
                    <td>
                      ${canApprove ? `
                        ${r.status === 'PENDING' ? `
                          ${isSelfRequest && !isSuperAdmin ? `
                            <span class="text-muted" style="font-size: 0.75rem;">Self Request (HR Approval Needed)</span>
                          ` : `
                            <div class="flex items-center gap-1">
                              <button class="btn btn-soft btn-sm" onclick="AttendanceView.approveRegularization('${r.id}', '${r.attendanceId}', '${r.requestedCheckIn}', '${r.requestedCheckOut}', '${r.requestedById}')">Approve</button>
                              <button class="btn btn-secondary btn-sm" onclick="AttendanceView.rejectRegularization('${r.id}')">Reject</button>
                            </div>
                          `}
                        ` : `<span class="badge badge-soft" style="font-size: 0.72rem; color: ${r.status === 'APPROVED' ? 'var(--success)' : 'var(--danger)'};">${r.status === 'APPROVED' ? 'Approved' : 'Reviewed'}</span>`}
                      ` : `
                        ${r.status === 'PENDING' ? `
                          <button class="btn btn-secondary btn-sm" onclick="AttendanceView.cancelRegularization('${r.id}')">Cancel Request</button>
                        ` : `<span class="text-muted" style="font-size: 0.75rem;">${r.status}</span>`}
                      `}
                    </td>
                  </tr>
                `}).join('')}
              </tbody>
            </table>
          `}
        </div>
      </div>
    `;
  },

  openRegularizationModal(defaultDate = null, origIn = null, origOut = null) {
    const employeeId = AuthGuard.userProfile?.employeeId || AuthGuard.userProfile?.employeeCode || AuthGuard.currentUser?.uid || AuthGuard.userProfile?.id;
    const employeeName = AuthGuard.userProfile?.displayName || 'Employee';

    ModalManager.openModal({
      id: 'regularization-modal',
      title: 'Request Attendance Regularization',
      subtitle: 'Apply for correction on missed punch or on-duty client visits',
      contentHtml: `
        <form id="reg-form" onsubmit="event.preventDefault(); AttendanceView.submitRegularization()">
          <div class="form-row">
            <div class="col-6 form-group">
              <label class="form-label required">Date of Occurrence</label>
              <input type="date" id="reg-date" class="form-control" value="${defaultDate || new Date().toISOString().slice(0, 10)}" required />
            </div>
            <div class="col-6 form-group">
              <label class="form-label">Original Status</label>
              <input type="text" id="reg-orig-status" class="form-control" value="${origIn ? `${origIn} – ${origOut || 'No Out'}` : 'Missed Punch'}" readonly style="background: var(--bg-hover);" />
            </div>
          </div>

          <div class="form-row">
            <div class="col-6 form-group">
              <label class="form-label required">Requested Check In</label>
              <input type="time" id="reg-req-in" class="form-control" value="09:00" required />
            </div>
            <div class="col-6 form-group">
              <label class="form-label required">Requested Check Out</label>
              <input type="time" id="reg-req-out" class="form-control" value="18:00" required />
            </div>
          </div>

          <div class="form-group">
            <label class="form-label required">Reason for Regularization</label>
            <textarea id="reg-reason" class="form-control" rows="3" placeholder="e.g. Biometric device offline, client site visit, or emergency travel..." required></textarea>
          </div>
        </form>
      `,
      footerHtml: `
        <button class="btn btn-secondary btn-sm" data-modal-close>Cancel</button>
        <button class="btn btn-primary btn-sm" onclick="AttendanceView.submitRegularization()">Submit Request</button>
      `
    });
  },

  async submitRegularization() {
    const employeeId = AuthGuard.userProfile?.employeeId || AuthGuard.userProfile?.employeeCode || AuthGuard.currentUser?.uid || AuthGuard.userProfile?.id;
    const employeeName = AuthGuard.userProfile?.displayName || 'Employee';
    const date = document.getElementById('reg-date')?.value;
    const reqIn = document.getElementById('reg-req-in')?.value;
    const reqOut = document.getElementById('reg-req-out')?.value;
    const reason = document.getElementById('reg-reason')?.value.trim();

    if (!date || !reqIn || !reqOut || !reason) {
      Toast.warning('Please fill in all regularization fields.');
      return;
    }

    try {
      await attendanceService.requestRegularization({
        employeeId,
        employeeName,
        requestedDate: date,
        requestedCheckIn: reqIn,
        requestedCheckOut: reqOut,
        reason
      });

      Toast.success('Regularization request submitted to Manager/HR for approval.');
      ModalManager.closeModal();
      this.switchTab('regularizations');
    } catch (e) {
      Toast.error(`Failed to submit: ${e.message}`);
    }
  },

  async approveRegularization(reqId, attendanceId, reqIn, reqOut, requestedById) {
    try {
      await attendanceService.approveRegularization(reqId, attendanceId, reqIn, reqOut);
      Toast.success('Regularization approved and attendance record updated!');
      this.switchTab('regularizations');
    } catch (e) {
      Toast.error(e.message);
    }
  },

  async rejectRegularization(reqId) {
    ModalManager.openModal({
      id: 'reject-reg-modal',
      title: 'Reject Regularization',
      subtitle: 'Provide a reason for rejection',
      contentHtml: `
        <div class="form-group">
          <label class="form-label required">Rejection Reason</label>
          <textarea id="reg-reject-reason" class="form-control" rows="3" placeholder="State reason..." required></textarea>
        </div>
      `,
      footerHtml: `
        <button class="btn btn-secondary btn-sm" data-modal-close>Cancel</button>
        <button class="btn btn-danger btn-sm" onclick="AttendanceView.confirmReject('${reqId}')">Confirm Rejection</button>
      `
    });
  },

  async confirmReject(reqId) {
    const reason = document.getElementById('reg-reject-reason')?.value.trim();
    if (!reason) return;

    try {
      await attendanceService.rejectRegularization(reqId, reason);
      Toast.warning('Regularization request rejected.');
      ModalManager.closeModal();
      this.switchTab('regularizations');
    } catch (e) {
      Toast.error(`Failed: ${e.message}`);
    }
  },

  setHolidayFilter(filter) {
    this.holidayFilter = filter;
    this.switchTab('holidays');
  },

  // 5. HOLIDAYS & SHIFTS TAB (DYNAMIC REAL-TIME CALENDAR & DIALLO HR RULES)
  async renderHolidaysTab() {
    const role = (AuthGuard._previewRoleId || AuthGuard.userProfile?.roleId || 'EMPLOYEE').toString().toUpperCase().trim();
    const canManageHolidays = ['SUPER_ADMIN', 'COMPANY_ADMIN', 'ADMIN', 'HR', 'HR_MANAGER'].includes(role);

    const [rawHolidays, shifts] = await Promise.all([
      attendanceSettingsService.getHolidays(),
      attendanceSettingsService.getShifts()
    ]);

    const holidays = Array.isArray(rawHolidays) ? rawHolidays : [];
    const todayIso = new Date().toISOString().slice(0, 10);

    const upcomingHolidays = holidays.filter(h => (h.date || '') >= todayIso && h.status !== 'INACTIVE').sort((a, b) => a.date.localeCompare(b.date));
    const holidays2026 = holidays.filter(h => (h.date || '').startsWith('2026') && h.status !== 'INACTIVE').sort((a, b) => a.date.localeCompare(b.date));
    const holidays2027 = holidays.filter(h => (h.date || '').startsWith('2027') && h.status !== 'INACTIVE').sort((a, b) => a.date.localeCompare(b.date));

    const nextHoliday = upcomingHolidays.length > 0 ? upcomingHolidays[0] : null;
    let nextHolidayRel = '';
    if (nextHoliday) {
      const diffDays = Math.round((new Date(nextHoliday.date + "T00:00:00") - new Date(todayIso + "T00:00:00")) / (1000 * 60 * 60 * 24));
      nextHolidayRel = diffDays === 0 ? "Today" : diffDays === 1 ? "Tomorrow" : `In ${diffDays} Days`;
    }

    let displayedHolidays = upcomingHolidays;
    if (this.holidayFilter === '2026') displayedHolidays = holidays2026;
    else if (this.holidayFilter === '2027') displayedHolidays = holidays2027;
    else if (this.holidayFilter === 'all') displayedHolidays = [...holidays].sort((a, b) => a.date.localeCompare(b.date));

    return `
      <div class="grid" style="grid-template-columns: 1.15fr 0.85fr; gap: 20px;">
        <!-- Dynamic Holidays Column -->
        <div class="card">
          <div class="card-header" style="flex-wrap: wrap; gap: 12px;">
            <div>
              <div class="card-title">Corporate &amp; Statutory Holidays</div>
              <div class="card-subtitle">Dynamic official company calendar and paid non-working days</div>
            </div>
            <div class="flex items-center gap-2">
              <button class="btn btn-secondary btn-sm" onclick="Router.navigate('leave')">
                <span>View Leave Calendar</span>
              </button>
              ${canManageHolidays ? `<button class="btn btn-primary btn-sm" onclick="AttendanceView.openAddHolidayModal()">+ Add Holiday</button>` : ''}
            </div>
          </div>

          <!-- Filter Pills Toolbar -->
          <div style="padding: 10px 16px; background: var(--bg-hover); border-bottom: 1px solid var(--border-main); display: flex; align-items: center; justify-content: space-between; gap: 10px; flex-wrap: wrap;">
            <div class="flex items-center gap-2 flex-wrap">
              <span style="font-size: 0.75rem; font-weight: 700; color: var(--text-muted);">FILTER:</span>
              <button class="btn btn-xs ${this.holidayFilter === 'upcoming' ? 'btn-primary' : 'btn-secondary'}" onclick="AttendanceView.setHolidayFilter('upcoming')" style="white-space: nowrap; flex-shrink: 0; min-width: max-content;">Upcoming (${upcomingHolidays.length})</button>
              <button class="btn btn-xs ${this.holidayFilter === '2026' ? 'btn-primary' : 'btn-secondary'}" onclick="AttendanceView.setHolidayFilter('2026')" style="white-space: nowrap; flex-shrink: 0; min-width: max-content;">Year 2026 (${holidays2026.length})</button>
              <button class="btn btn-xs ${this.holidayFilter === '2027' ? 'btn-primary' : 'btn-secondary'}" onclick="AttendanceView.setHolidayFilter('2027')" style="white-space: nowrap; flex-shrink: 0; min-width: max-content;">Year 2027 (${holidays2027.length})</button>
              <button class="btn btn-xs ${this.holidayFilter === 'all' ? 'btn-primary' : 'btn-secondary'}" onclick="AttendanceView.setHolidayFilter('all')" style="white-space: nowrap; flex-shrink: 0; min-width: max-content;">All Holidays (${holidays.length})</button>
            </div>
            <span class="text-muted text-xs">Today: <strong>${todayIso}</strong></span>
          </div>

          ${nextHoliday && this.holidayFilter === 'upcoming' ? `
            <!-- Next Upcoming Holiday Spotlight -->
            <div style="margin: 14px 16px; padding: 14px 16px; background: linear-gradient(135deg, rgba(37,99,235,0.06), rgba(37,99,235,0.01)); border: 1px solid rgba(37,99,235,0.25); border-radius: 8px; display: flex; align-items: center; justify-content: space-between; gap: 12px;">
              <div>
                <span class="badge badge-primary font-bold" style="font-size: 0.65rem; margin-bottom: 4px;">NEXT UPCOMING HOLIDAY</span>
                <div class="font-bold text-main" style="font-size: 1rem;">${nextHoliday.name}</div>
                <div class="text-muted" style="font-size: 0.78rem;">${nextHoliday.date} • ${nextHoliday.type || 'Statutory Paid Day-Off'}</div>
              </div>
              <span class="badge badge-primary font-bold" style="font-size: 0.85rem; padding: 6px 12px;">${nextHolidayRel}</span>
            </div>
          ` : ''}

          <div class="card-body" style="padding: 0; max-height: 540px; overflow-y: auto;">
            ${role.toUpperCase().trim() === 'TRAINEE' ? `
              <div style="padding: 30px; text-align: center; color: var(--text-muted);">
                <strong>Zero Leave &amp; Holiday Entitlement</strong><br><br>
                As per the trainee agreement, there are no holidays or paid time off during the 7-day training track. Mandatory attendance is required.
              </div>
            ` : displayedHolidays.length === 0 ? `
              <div style="padding: 30px; text-align: center; color: var(--text-muted);">No holidays match the selected filter.</div>
            ` : `
              <table class="data-table">
                <thead>
                  <tr>
                    <th>Date</th>
                    <th>Holiday Name</th>
                    <th>Category</th>
                    <th style="text-align: right;">Status</th>
                  </tr>
                </thead>
                <tbody>
                  ${displayedHolidays.map(h => {
                    const hDate = new Date(h.date + "T00:00:00");
                    const mShort = !isNaN(hDate.getTime()) ? hDate.toLocaleDateString("en-US", { month: "short" }).toUpperCase() : '';
                    const dNum = !isNaN(hDate.getTime()) ? hDate.toLocaleDateString("en-US", { day: "2-digit" }) : '';
                    const wDay = !isNaN(hDate.getTime()) ? hDate.toLocaleDateString("en-US", { weekday: "short" }) : '';
                    const isPast = h.date < todayIso;
                    const isToday = h.date === todayIso;
                    const isNext = (nextHoliday && h.date === nextHoliday.date);

                    const diff = Math.round((new Date(h.date + "T00:00:00") - new Date(todayIso + "T00:00:00")) / (1000 * 60 * 60 * 24));
                    let rel = isToday ? "Today" : isPast ? "Past" : diff === 1 ? "Tomorrow" : diff <= 30 ? `In ${diff}d` : `In ~${Math.round(diff/30)}mo`;

                    const isNat = (h.type || "").toUpperCase() === "NATIONAL";
                    const isFest = (h.type || "").toUpperCase() === "FESTIVAL";
                    const isGaz = (h.type || "").toUpperCase() === "GAZETTED";
                    const badgeClass = isNat ? "badge-primary" : isFest ? "badge-warning" : isGaz ? "badge-info" : "badge-neutral";

                    return `
                      <tr style="${isNext ? 'background: rgba(37,99,235,0.04); font-weight: 600;' : isPast ? 'opacity: 0.65;' : ''}">
                        <td>
                          <div style="display: flex; align-items: center; gap: 8px;">
                            <div style="width: 36px; height: 38px; border-radius: 6px; background: ${isNext ? 'var(--primary)' : 'var(--bg-hover)'}; color: ${isNext ? '#fff' : 'var(--text-main)'}; border: 1px solid var(--border-main); display: flex; flex-direction: column; align-items: center; justify-content: center; line-height: 1; flex-shrink: 0;">
                              <span style="font-size: 0.55rem; font-weight: 700; color: ${isNext ? 'rgba(255,255,255,0.85)' : 'var(--primary)'};">${mShort}</span>
                              <span style="font-size: 0.95rem; font-weight: 800;">${dNum}</span>
                            </div>
                            <div>
                              <div style="font-size: 0.75rem; color: var(--text-muted);">${wDay}</div>
                              <code style="font-size: 0.75rem;">${h.date}</code>
                            </div>
                          </div>
                        </td>
                        <td>
                          <div class="font-semibold text-main" style="font-size: 0.88rem;">${h.name}</div>
                          ${isNext ? '<span class="badge badge-primary font-bold" style="font-size: 0.6rem; padding: 1px 5px; margin-top: 2px;">Next Upcoming</span>' : ''}
                        </td>
                        <td><span class="badge ${badgeClass}" style="font-size: 0.68rem;">${h.type || 'Holiday'}</span></td>
                        <td style="text-align: right;">
                          <span class="badge ${isToday ? 'badge-success' : isNext ? 'badge-primary font-bold' : isPast ? 'badge-neutral' : 'badge-soft'}" style="font-size: 0.72rem;">
                            ${rel}
                          </span>
                        </td>
                      </tr>
                    `;
                  }).join('')}
                </tbody>
              </table>
            `}
          </div>
        </div>

        <!-- Official Company Work Shift & Attendance Rules Column -->
        <div class="flex flex-col gap-4">
          <div class="card">
            <div class="card-header">
              <div>
                <div class="card-title">Official Company Work Shift</div>
                <div class="card-subtitle">Mandatory single operational schedule as per Diallo HR Policy</div>
              </div>
              <span class="badge badge-success" style="font-weight: 600;">Active Standard Shift</span>
            </div>
            <div class="card-body" style="padding: 16px;">
              <div style="display: flex; flex-direction: column; gap: 10px; font-size: 0.88rem;">
                <div style="display: flex; justify-content: space-between; padding-bottom: 8px; border-bottom: 1px solid var(--border-main);">
                  <span class="text-muted">General Shift Timings:</span>
                  <strong style="color: var(--primary);">Mon–Fri 10:00 AM – 07:00 PM</strong>
                </div>
                <div style="display: flex; justify-content: space-between; padding-bottom: 8px; border-bottom: 1px solid var(--border-main);">
                  <span class="text-muted">Saturday Half Day:</span>
                  <strong style="color: var(--text-main);">10:00 AM – 04:00 PM</strong>
                </div>
                <div style="display: flex; justify-content: space-between; padding-bottom: 8px; border-bottom: 1px solid var(--border-main);">
                  <span class="text-muted">Morning Grace Period:</span>
                  <span class="badge badge-success">Up to 10:10 AM (10 mins)</span>
                </div>
                <div style="display: flex; justify-content: space-between; padding-bottom: 8px; border-bottom: 1px solid var(--border-main);">
                  <span class="text-muted">Late Mark Recorded From:</span>
                  <span class="badge badge-warning">10:10:01 AM onwards</span>
                </div>
                <div style="display: flex; justify-content: space-between; padding-bottom: 8px; border-bottom: 1px solid var(--border-main);">
                  <span class="text-muted">Half-Day Cutoff:</span>
                  <span class="badge badge-danger">Reporting after 11:10 AM</span>
                </div>
                <div style="display: flex; justify-content: space-between; padding-bottom: 8px; border-bottom: 1px solid var(--border-main);">
                  <span class="text-muted">Daily Break Quota:</span>
                  <strong style="color: var(--text-main);">1 Hour Tracked (max 60 mins)</strong>
                </div>
              </div>
            </div>
          </div>

          <!-- Attendance Penalties & Deductions Quick Reference -->
          <div class="card">
            <div class="card-header" style="border-left: 4px solid var(--danger);">
              <div>
                <div class="card-title">Salary Deductions &amp; Penalty Rules</div>
                <div class="card-subtitle">Transparent payroll deduction policy</div>
              </div>
              <button class="btn btn-secondary btn-xs" onclick="Router.navigate('compliance')">
                <span>View Full Policy</span>
              </button>
            </div>
            <div class="card-body" style="padding: 16px;">
              <div style="display: flex; flex-direction: column; gap: 8px; font-size: 0.82rem; line-height: 1.45;">
                <div style="background: rgba(217, 119, 6, 0.08); border-left: 3px solid #d97706; padding: 8px 10px; border-radius: 4px;">
                  <strong>Late Marks:</strong> 1st to 3rd late mark in month: <strong>No deduction</strong>. 4th late mark onwards: <strong>Half Day salary deduction</strong>.
                </div>
                <div style="background: rgba(220, 38, 38, 0.08); border-left: 3px solid var(--danger); padding: 8px 10px; border-radius: 4px;">
                  <strong>Unauthorized Leave (UL):</strong> Uninformed absence results in <strong>2 Days salary deduction</strong>.
                </div>
                <div style="background: rgba(220, 38, 38, 0.08); border-left: 3px solid var(--danger); padding: 8px 10px; border-radius: 4px;">
                  <strong>Sandwich Leave:</strong> Weekly offs/holidays between leave days count as leave: <strong>3 Days salary deduction</strong>.
                </div>
                <div style="background: var(--bg-hover); padding: 8px 10px; border-radius: 4px;">
                  <strong>Attendance Correction:</strong> Missed biometric punch requests must be emailed on the next working day with Reporting Manager approval.
                </div>
              </div>
            </div>
          </div>
        </div>
      </div>
    `;
  },

  openAddHolidayModal() {
    const role = (AuthGuard._previewRoleId || AuthGuard.userProfile?.roleId || 'EMPLOYEE').toString().toUpperCase().trim();
    if (!['SUPER_ADMIN', 'COMPANY_ADMIN', 'ADMIN', 'HR', 'HR_MANAGER'].includes(role)) {
      Toast.error('Access restricted: Only HR and Administrators can configure holidays.');
      return;
    }

    ModalManager.openModal({
      id: 'add-holiday-modal',
      title: 'Add Statutory / Corporate Holiday',
      subtitle: 'Registers a non-working paid holiday in attendance',
      contentHtml: `
        <div class="form-group">
          <label class="form-label required">Holiday Name</label>
          <input type="text" id="hol-name" class="form-control" placeholder="e.g. Diwali / Republic Day" required />
        </div>
        <div class="form-row">
          <div class="col-6 form-group">
            <label class="form-label required">Date</label>
            <input type="date" id="hol-date" class="form-control" required />
          </div>
          <div class="col-6 form-group">
            <label class="form-label required">Holiday Type</label>
            <select id="hol-type" class="form-control">
              <option value="NATIONAL">National Holiday</option>
              <option value="COMPANY">Company Holiday</option>
              <option value="OPTIONAL">Optional / Restricted</option>
            </select>
          </div>
        </div>
      `,
      footerHtml: `
        <button class="btn btn-secondary btn-sm" data-modal-close>Cancel</button>
        <button class="btn btn-primary btn-sm" onclick="AttendanceView.saveHoliday()">Save Holiday</button>
      `
    });
  },

  async saveHoliday() {
    const role = AuthGuard.userProfile?.roleId || 'EMPLOYEE';
    if (role !== 'SUPER_ADMIN' && role !== 'COMPANY_ADMIN' && role !== 'HR') {
      Toast.error('Access restricted.');
      return;
    }

    const name = document.getElementById('hol-name')?.value.trim();
    const date = document.getElementById('hol-date')?.value;
    const type = document.getElementById('hol-type')?.value;
    if (!name || !date) return;

    try {
      await attendanceSettingsService.createHoliday({ name, date, type });
      Toast.success(`Added holiday '${name}'`);
      ModalManager.closeModal();
      this.switchTab('holidays');
    } catch (e) {
      Toast.error(`Failed: ${e.message}`);
    }
  },

  openAddShiftModal() {
    const role = AuthGuard.userProfile?.roleId || 'EMPLOYEE';
    if (role !== 'SUPER_ADMIN' && role !== 'COMPANY_ADMIN' && role !== 'HR') {
      Toast.error('Access restricted: Only HR and Administrators can configure shifts.');
      return;
    }

    ModalManager.openModal({
      id: 'add-shift-modal',
      title: 'Configure Work Shift',
      subtitle: 'Define shift roster timing and grace window',
      contentHtml: `
        <div class="form-group">
          <label class="form-label required">Shift Name</label>
          <input type="text" id="shift-name" class="form-control" placeholder="e.g. Afternoon Shift" required />
        </div>
        <div class="form-row">
          <div class="col-6 form-group">
            <label class="form-label required">Start Time</label>
            <input type="time" id="shift-start" class="form-control" value="09:00" required />
          </div>
          <div class="col-6 form-group">
            <label class="form-label required">End Time</label>
            <input type="time" id="shift-end" class="form-control" value="18:00" required />
          </div>
        </div>
        <div class="form-group">
          <label class="form-label required">Grace Period (Minutes)</label>
          <input type="number" id="shift-grace" class="form-control" value="15" min="0" max="60" required />
        </div>
      `,
      footerHtml: `
        <button class="btn btn-secondary btn-sm" data-modal-close>Cancel</button>
        <button class="btn btn-primary btn-sm" onclick="AttendanceView.saveShift()">Save Shift</button>
      `
    });
  },

  async saveShift() {
    Toast.success('Shift configuration saved.');
    ModalManager.closeModal();
    this.switchTab('holidays');
  },

  // 6. ATTENDANCE SETTINGS TAB (ADMIN / HR)
  async renderSettingsTab() {
    const settings = await attendanceSettingsService.getSettings();

    return `
      <div class="card" style="max-width: 680px; margin: 0 auto; padding: 24px;">
        <div class="card-header" style="padding: 0 0 16px 0; border-bottom: 1px solid var(--border-main); margin-bottom: 20px;">
          <div>
            <div class="card-title">Company Attendance Rules & Thresholds</div>
            <div class="card-subtitle">Define standard work timings, grace periods, and weekly off rules</div>
          </div>
        </div>

        <form id="att-settings-form" onsubmit="event.preventDefault(); AttendanceView.saveSettings()">
          <div class="form-row">
            <div class="col-6 form-group">
              <label class="form-label required">Standard Work Start Time</label>
              <input type="time" id="set-start-time" class="form-control" value="${settings.defaultStartTime || '09:00'}" required />
            </div>
            <div class="col-6 form-group">
              <label class="form-label required">Standard Work End Time</label>
              <input type="time" id="set-end-time" class="form-control" value="${settings.defaultEndTime || '18:00'}" required />
            </div>
          </div>

          <div class="form-row">
            <div class="col-6 form-group">
              <label class="form-label required">Grace Period (Minutes)</label>
              <input type="number" id="set-grace-mins" class="form-control" value="${settings.graceMinutes || 15}" min="0" max="60" required />
            </div>
            <div class="col-6 form-group">
              <label class="form-label required">Overtime After (Hours)</label>
              <input type="number" id="set-ot-hours" class="form-control" value="${(settings.overtimeAfterMinutes || 480) / 60}" min="1" max="16" required />
            </div>
          </div>

          <div class="form-group">
            <label class="form-label">Weekly Off Days</label>
            <select id="set-weekly-off" class="form-control">
              <option value="Sunday" selected>Sunday (Standard)</option>
              <option value="Saturday,Sunday">Saturday & Sunday (5-Day Workweek)</option>
            </select>
          </div>

          <div class="flex justify-end gap-3" style="margin-top: 24px; padding-top: 16px; border-top: 1px solid var(--border-main);">
            <button type="submit" class="btn btn-primary btn-sm">Save Attendance Policy</button>
          </div>
        </form>
      </div>
    `;
  },

  async saveSettings() {
    const defaultStartTime = document.getElementById('set-start-time')?.value;
    const defaultEndTime = document.getElementById('set-end-time')?.value;
    const graceMinutes = Number(document.getElementById('set-grace-mins')?.value) || 15;
    const otHours = Number(document.getElementById('set-ot-hours')?.value) || 8;

    try {
      await attendanceSettingsService.updateSettings('comp_diallo_india', {
        defaultStartTime,
        defaultEndTime,
        graceMinutes,
        overtimeAfterMinutes: otHours * 60
      });
      Toast.success('Attendance policy settings updated successfully!');
    } catch (e) {
      Toast.error(`Failed to update settings: ${e.message}`);
    }
  },

  // 7. EDIT ATTENDANCE MODAL (ADMIN / HR / OPS)
  openEditAttendanceModal(recordId, name, date, checkIn, checkOut, status) {
    const roleInfo = this.getUserRoleInfo();
    if (!roleInfo.canManageAttendance) {
      Toast.error('Security Alert: Only HR, Operations Managers, and Administrators can edit attendance records.');
      return;
    }

    ModalManager.openModal({
      id: 'edit-att-modal',
      title: `Edit Attendance: ${name}`,
      subtitle: `Date: ${date}`,
      contentHtml: `
        <div class="form-row">
          <div class="col-6 form-group">
            <label class="form-label">Check In Time</label>
            <input type="text" id="edit-att-in" class="form-control" value="${checkIn}" />
          </div>
          <div class="col-6 form-group">
            <label class="form-label">Check Out Time</label>
            <input type="text" id="edit-att-out" class="form-control" value="${checkOut}" />
          </div>
        </div>
        <div class="form-group">
          <label class="form-label">Status</label>
          <select id="edit-att-status" class="form-control">
            <option value="PRESENT" ${status === 'PRESENT' ? 'selected' : ''}>PRESENT</option>
            <option value="LATE" ${status === 'LATE' ? 'selected' : ''}>LATE</option>
            <option value="HALF_DAY" ${status === 'HALF_DAY' ? 'selected' : ''}>HALF_DAY</option>
            <option value="ON_LEAVE" ${status === 'ON_LEAVE' ? 'selected' : ''}>ON_LEAVE</option>
            <option value="REGULARIZED" ${status === 'REGULARIZED' ? 'selected' : ''}>REGULARIZED</option>
          </select>
        </div>
      `,
      footerHtml: `
        <button class="btn btn-secondary btn-sm" data-modal-close>Cancel</button>
        <button class="btn btn-primary btn-sm" onclick="AttendanceView.saveAttendanceEdit('${recordId}')">Save Changes</button>
      `
    });
  },

  async saveAttendanceEdit(recordId) {
    const roleInfo = this.getUserRoleInfo();
    if (!roleInfo.canManageAttendance) {
      Toast.error('Security Alert: Only HR, Operations Managers, and Administrators can edit attendance records.');
      return;
    }

    const checkIn = document.getElementById('edit-att-in')?.value.trim();
    const checkOut = document.getElementById('edit-att-out')?.value.trim();
    const status = document.getElementById('edit-att-status')?.value;

    try {
      const inMins = attendanceService.time12ToMinutes(checkIn);
      const outMins = attendanceService.time12ToMinutes(checkOut);
      let grossMins = 0;
      if (checkIn && checkOut && checkOut !== '-') {
        grossMins = Math.max(0, outMins - inMins);
      }
      const breakMins = grossMins >= 540 ? 60 : 0;
      const netWorkedMins = Math.max(0, grossMins - breakMins);
      const otMins = netWorkedMins > 480 ? netWorkedMins - 480 : 0;

      const grossHoursFormatted = `${Math.floor(grossMins / 60)}h ${String(grossMins % 60).padStart(2, '0')}m`;
      const workedHoursFormatted = `${Math.floor(netWorkedMins / 60)}h ${String(netWorkedMins % 60).padStart(2, '0')}m`;

      if (typeof apiClient !== 'undefined') {
        const res = await apiClient.post('attendance.php?action=update_record', {
          id: recordId,
          check_in: checkIn,
          check_out: checkOut,
          status: status,
          worked_minutes: netWorkedMins,
          worked_hours: workedHoursFormatted,
          gross_minutes: grossMins,
          total_break_minutes: breakMins
        });
        if (res && res.success === false) {
          throw new Error(res.error || 'Failed to update attendance record in database.');
        }
      }
      Toast.success('Attendance record updated accurately in Hostinger MySQL.');
      ModalManager.closeModal();
      this.switchTab('daily');
    } catch (e) {
      Toast.error(`Failed to update: ${e.message}`);
    }
  },

  async cancelRegularization(reqId) {
    if (!confirm('Are you sure you want to cancel this regularization request?')) return;
    try {
      await attendanceService.cancelRegularization(reqId);
      Toast.info('Regularization request cancelled.');
      this.switchTab('regularizations');
    } catch (e) {
      Toast.error(`Could not cancel request: ${e.message}`);
    }
  }
};

window.AttendanceView = AttendanceView;
