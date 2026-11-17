
const LeaveView = {
  activeTab: "my",
  currentFilters: {},
  calendarFilter: "upcoming",
  calendarType: "ALL",
  calendarSearch: "",
  calendarSubTab: "holidays",
  _cachedHolidays: [],
  _cachedRequests: [],

  async renderHub() {
    const role = (AuthGuard._previewRoleId || AuthGuard.userProfile?.roleId || "EMPLOYEE").toString().toUpperCase().trim();
    const employeeId =
      AuthGuard.userProfile?.employeeId || AuthGuard.currentUser?.uid;
    const isEmployeeOnly = role === "EMPLOYEE" || role === "TRAINEE";
    const canManageSchemes =
      ["SUPER_ADMIN", "COMPANY_ADMIN", "ADMIN", "HR", "HR_MANAGER"].includes(role);
    const canViewTeam =
      ["SUPER_ADMIN", "COMPANY_ADMIN", "ADMIN", "HR", "HR_MANAGER", "OPS", "OPERATIONS_MANAGER", "MANAGER", "TEAM_LEAD", "TL", "PROCESS_OWNER"].includes(role);

    if (!canManageSchemes) {
      if (canViewTeam && (this.activeTab === "all" || this.activeTab === "types" || this.activeTab === "balances")) {
        this.activeTab = "team";
      } else if (isEmployeeOnly && (this.activeTab === "all" || this.activeTab === "team" || this.activeTab === "types" || this.activeTab === "balances")) {
        this.activeTab = "my";
      }
    }

    let summary = {
      onLeaveToday: 0,
      pendingRequests: 0,
      approvedCount: 0,
      rejectedCount: 0,
    };
    let balances = {};

    try {
      [summary, balances] = await Promise.all([
        leaveService.getLeaveDashboardSummary(),
        leaveService.getEmployeeBalances(employeeId),
      ]);
    } catch (e) {
      console.warn("Leave Hub data load warning:", e);
    }

    return `
      <div class="page-header animate-fade-in">
        <div class="breadcrumb">
          <a href="#dashboard">Dashboard</a>
          <span class="breadcrumb-separator">/</span>
          <span class="breadcrumb-current">Leave</span>
        </div>
        <div class="page-title-row">
          <div>
            <h1 class="page-title">Leave & Time-Off Management</h1>
            <p class="page-subtitle">Statutory leave entitlements, holiday calendars, working-day calculations, and multi-tier approval workflows</p>
          </div>
          <div class="page-actions">
            <button class="btn btn-primary btn-sm" onclick="LeaveView.openApplyLeaveModal()">
              <svg width="16" height="16" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                <path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M12 4v16m8-8H4"/>
              </svg>
              Apply Leave
            </button>
          </div>
        </div>
      </div>

      <!-- Leave Metrics KPI Cards -->
      <div class="kpi-grid" style="margin-bottom: 24px;">
        ${
          isEmployeeOnly
            ? `
          <div class="kpi-card">
            <div class="kpi-top">
              <div class="kpi-icon-box" style="background: var(--primary-light); color: var(--primary);">
                <svg width="20" height="20" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                  <path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M8 7V3m8 4V3m-9 8h10M5 21h14a2 2 0 002-2V7a2 2 0 00-2-2H5a2 2 0 00-2 2v12a2 2 0 002 2z"/>
                </svg>
              </div>
              <span class="badge badge-primary font-bold" style="font-size: 0.72rem;">${balances.PL?.quotaInfo?.ruleBadge || 'Statutory'}</span>
            </div>
            <div class="kpi-value">${balances.PL?.available ?? 0} Days</div>
            <div class="kpi-label">Available Paid Leave (PL)</div>
            <div class="kpi-subtitle">${balances.PL?.used || 0} Used of ${balances.PL?.allocated || 0} Allocated</div>
          </div>

          <div class="kpi-card">
            <div class="kpi-top">
              <div class="kpi-icon-box" style="background: var(--info-light); color: var(--info);">
                <svg width="20" height="20" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                  <path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M12 8v4l3 3m6-3a9 9 0 11-18 0 9 9 0 0118 0z"/>
                </svg>
              </div>
              <span class="kpi-trend neutral">Tenure Rule</span>
            </div>
            <div class="kpi-value" style="font-size: 1.15rem; font-weight: 700; margin-top: 4px;">
              ${balances.PL?.allocated ?? 0} Days Quota
            </div>
            <div class="kpi-label">Tenure Policy Bracket</div>
            <div class="kpi-subtitle">${balances.PL?.quotaInfo?.ruleExplanation || 'Tenure entitlement'}</div>
          </div>

          <div class="kpi-card">
            <div class="kpi-top">
              <div class="kpi-icon-box" style="background: var(--success-light); color: var(--success);">
                <svg width="20" height="20" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                  <path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M9 12l2 2 4-4m6 2a9 9 0 11-18 0 9 9 0 0118 0z"/>
                </svg>
              </div>
              <span class="kpi-trend positive">Approved</span>
            </div>
            <div class="kpi-value">${balances.PL?.used || 0} Days</div>
            <div class="kpi-label">Approved Leaves Taken</div>
            <div class="kpi-subtitle">Current calendar year</div>
          </div>

          <div class="kpi-card">
            <div class="kpi-top">
              <div class="kpi-icon-box" style="background: var(--warning-light); color: var(--warning);">
                <svg width="20" height="20" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                  <path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M12 8v4l3 3m6-3a9 9 0 11-18 0 9 9 0 0118 0z"/>
                </svg>
              </div>
              <span class="kpi-trend ${(balances.PL?.pending || 0) > 0 ? "warning" : "neutral"}">${(balances.PL?.pending || 0) > 0 ? "In Review" : "None"}</span>
            </div>
            <div class="kpi-value">${balances.PL?.pending || 0} Days</div>
            <div class="kpi-label">Pending Requests</div>
            <div class="kpi-subtitle">Awaiting supervisor review</div>
          </div>
        `
            : `
          <div class="kpi-card" onclick="LeaveView.setFilterStatus('All Status')" style="cursor: pointer;">
            <div class="kpi-top">
              <div class="kpi-icon-box" style="background: var(--primary-light); color: var(--primary);">
                <svg width="20" height="20" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                  <path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M8 7V3m8 4V3m-9 8h10M5 21h14a2 2 0 002-2V7a2 2 0 00-2-2H5a2 2 0 00-2 2v12a2 2 0 002 2z"/>
                </svg>
              </div>
              <span class="kpi-trend neutral">Absence</span>
            </div>
            <div class="kpi-value">${summary.onLeaveToday}</div>
            <div class="kpi-label">On Leave Today</div>
            <div class="kpi-subtitle">Approved absences</div>
          </div>

          <div class="kpi-card" onclick="LeaveView.setFilterStatus('PENDING')" style="cursor: pointer;">
            <div class="kpi-top">
              <div class="kpi-icon-box" style="background: var(--warning-light); color: var(--warning);">
                <svg width="20" height="20" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                  <path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M12 8v4l3 3m6-3a9 9 0 11-18 0 9 9 0 0118 0z"/>
                </svg>
              </div>
              <span class="kpi-trend warning">${summary.pendingRequests > 0 ? "Needs Action" : "Clear"}</span>
            </div>
            <div class="kpi-value">${summary.pendingRequests}</div>
            <div class="kpi-label">Pending Requests</div>
            <div class="kpi-subtitle">Awaiting manager review</div>
          </div>

          <div class="kpi-card" onclick="LeaveView.setFilterStatus('APPROVED')" style="cursor: pointer;">
            <div class="kpi-top">
              <div class="kpi-icon-box" style="background: var(--success-light); color: var(--success);">
                <svg width="20" height="20" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                  <path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M9 12l2 2 4-4m6 2a9 9 0 11-18 0 9 9 0 0118 0z"/>
                </svg>
              </div>
              <span class="kpi-trend positive">Approved</span>
            </div>
            <div class="kpi-value">${summary.approvedCount}</div>
            <div class="kpi-label">Approved Applications</div>
            <div class="kpi-subtitle">Current financial year</div>
          </div>

          <div class="kpi-card" onclick="LeaveView.setFilterStatus('REJECTED')" style="cursor: pointer;">
            <div class="kpi-top">
              <div class="kpi-icon-box" style="background: var(--danger-light); color: var(--danger);">
                <svg width="20" height="20" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                  <path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M6 18L18 6M6 6l12 12"/>
                </svg>
              </div>
              <span class="kpi-trend neutral">Declined</span>
            </div>
            <div class="kpi-value">${summary.rejectedCount}</div>
            <div class="kpi-label">Rejected Requests</div>
            <div class="kpi-subtitle">Historical records</div>
          </div>
        `
        }
      </div>

      <!-- Navigation Sub-Tabs -->
      <div class="tabs-nav" style="margin-bottom: 20px;">
        ${
          canManageSchemes
            ? `
          <button class="tab-btn ${this.activeTab === "all" ? "active" : ""}" onclick="LeaveView.switchTab('all')">All Leave Requests</button>
        `
            : ""
        }
        <button class="tab-btn ${this.activeTab === "my" ? "active" : ""}" onclick="LeaveView.switchTab('my')">My Leave & Balances</button>
        ${
          canViewTeam
            ? `
          <button class="tab-btn ${this.activeTab === "team" ? "active" : ""}" onclick="LeaveView.switchTab('team')">Team Leave Roster</button>
        `
            : ""
        }
        <button class="tab-btn ${this.activeTab === "calendar" ? "active" : ""}" onclick="LeaveView.switchTab('calendar')">Leave Calendar</button>
        ${
          canManageSchemes
            ? `
          <button class="tab-btn ${this.activeTab === "balances" ? "active" : ""}" onclick="LeaveView.switchTab('balances')">Leave Balances & Old Leaves</button>
          <button class="tab-btn ${this.activeTab === "types" ? "active" : ""}" onclick="LeaveView.switchTab('types')">Leave Schemes & Policy</button>
        `
            : ""
        }
      </div>

      <!-- TAB CONTENT VIEWPORT -->
      <div id="leave-tab-content">
        ${await this.renderTabContent(balances, role)}
      </div>
    `;
  },

  async renderTabContent(balances, role) {
    if (this.activeTab === "my") {
      return await this.renderMyLeaveTab(balances);
    } else if (this.activeTab === "team") {
      return await this.renderTeamLeaveTab();
    } else if (this.activeTab === "calendar") {
      return await this.renderCalendarTab();
    } else if (this.activeTab === "balances") {
      return await this.renderBalancesTab();
    } else if (this.activeTab === "types") {
      return await this.renderLeaveTypesTab();
    }
    return await this.renderAllRequestsTab();
  },

  async switchTab(tabName) {
    this.activeTab = tabName;
    const contentEl = document.getElementById('leave-tab-content');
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
          <p class="text-secondary text-sm">Loading leave view...</p>
        </div>
      `;
      try {
        const userRole = (AuthGuard._previewRoleId || AuthGuard.userProfile?.roleId || 'EMPLOYEE').toUpperCase().trim();
        const employeeId = AuthGuard.userProfile?.employeeId || AuthGuard.currentUser?.uid;
        const balances = await leaveService.getEmployeeBalances(employeeId);
        contentEl.innerHTML = await this.renderTabContent(balances, userRole);
        return;
      } catch (err) {
        console.warn('[LeaveView] In-place tab switch warning, falling back to mountView:', err);
      }
    }
    Router.mountView("leave");
  },

  setFilterStatus(status) {
    this.currentFilters.status = status;
    this.activeTab = "all";
    Router.navigate("leave");
  },

  // 1. ALL LEAVE REQUESTS TAB (ADMIN / HR)
  async renderAllRequestsTab() {
    const requests = await leaveService.getLeaveRequests(this.currentFilters);

    return `
      <!-- Toolbar Filters Card -->
      <div class="card" style="margin-bottom: 20px; padding: 16px;">
        <div class="flex items-center gap-3" style="flex-wrap: wrap;">
          <div style="flex: 1; min-width: 200px;">
            <input type="text" id="leave-filter-search" class="form-control" placeholder="Search by Employee Code or Name..." value="${this.currentFilters.search || ""}" onkeydown="if(event.key==='Enter') LeaveView.applyFilters()" />
          </div>

          <select id="leave-filter-status" class="form-control" style="width: 160px;">
            <option value="All Status">All Status</option>
            <option value="PENDING" ${this.currentFilters.status === "PENDING" ? "selected" : ""}>Pending Review</option>
            <option value="APPROVED" ${this.currentFilters.status === "APPROVED" ? "selected" : ""}>Approved</option>
            <option value="REJECTED" ${this.currentFilters.status === "REJECTED" ? "selected" : ""}>Rejected</option>
            <option value="CANCELLED" ${this.currentFilters.status === "CANCELLED" ? "selected" : ""}>Cancelled</option>
          </select>

          <select id="leave-filter-type" class="form-control" style="width: 180px;">
            <option value="All Types">All Leave Types</option>
            <option value="PL" ${this.currentFilters.leaveTypeCode === "PL" ? "selected" : ""}>Paid Leave (PL)</option>
            <option value="LWP" ${this.currentFilters.leaveTypeCode === "LWP" ? "selected" : ""}>Unpaid Leave (LWP)</option>
          </select>

          <button class="btn btn-primary btn-sm" onclick="LeaveView.applyFilters()">Apply</button>
          <button class="btn btn-secondary btn-sm" onclick="LeaveView.clearFilters()">Clear</button>
        </div>
      </div>

      <!-- Leave Requests Table Card -->
      <div class="card">
        <div class="card-header">
          <div>
            <div class="card-title">Leave Applications (${requests.length})</div>
            <div class="card-subtitle">Verified in MySQL Database</div>
          </div>
          <button class="btn btn-primary btn-sm" onclick="LeaveView.openApplyLeaveModal()">+ Apply Leave</button>
        </div>
        <div class="card-body" style="padding: 0;">
          ${
            requests.length === 0
              ? `
            <div class="empty-state">
              <div class="empty-state-icon">
                <svg width="24" height="24" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                  <path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M8 7V3m8 4V3m-9 8h10M5 21h14a2 2 0 002-2V7a2 2 0 00-2-2H5a2 2 0 00-2 2v12a2 2 0 002 2z"/>
                </svg>
              </div>
              <div class="empty-state-title">No Leave Requests Found</div>
              <div class="empty-state-desc">No leave applications match the selected filter criteria.</div>
            </div>
          `
              : `
            <table class="data-table">
              <thead>
                <tr>
                  <th>Employee</th>
                  <th>Department</th>
                  <th>Leave Scheme</th>
                  <th>Duration / Dates</th>
                  <th>Working Days</th>
                  <th>Reason</th>
                  <th>Status</th>
                  <th>Actions</th>
                </tr>
              </thead>
              <tbody>
                ${requests
                  .map(
                    (r) => `
                  <tr>
                    <td>
                      <div class="user-cell">
                        <div class="user-cell-avatar">${(r.employeeName || "EM").substring(0, 2).toUpperCase()}</div>
                        <div class="user-cell-info">
                          <span class="user-cell-name font-semibold">${r.employeeName || "Staff"}</span>
                          <span class="user-cell-code font-bold" style="color: var(--primary);">${r.employeeCode || r.employeeId}</span>
                        </div>
                      </div>
                    </td>
                    <td><span class="font-medium text-main">${r.department || "General"}</span></td>
                    <td><span class="badge badge-neutral">${r.leaveTypeName || r.leaveTypeCode}</span></td>
                    <td><strong class="text-main">${r.startDate}</strong> to <strong>${r.endDate}</strong></td>
                    <td><strong style="color: var(--primary);">${r.numberOfDays} ${r.numberOfDays === 1 ? "Day" : "Days"}</strong></td>
                    <td style="max-width: 180px; font-size: 0.8rem;">${r.reason}</td>
                    <td>
                      <span class="badge ${r.status === "APPROVED" ? "badge-success" : r.status === "PENDING" ? "badge-warning" : r.status === "REJECTED" ? "badge-danger" : "badge-neutral"}">
                        <span class="badge-dot"></span> ${r.status}
                      </span>
                    </td>
                    <td>
                      ${
                        r.status === "PENDING"
                          ? `
                        <div class="flex items-center gap-1">
                          <button class="btn btn-soft btn-sm" onclick="LeaveView.approveLeave('${r.id}')">Approve</button>
                          <button class="btn btn-secondary btn-sm" onclick="LeaveView.openRejectModal('${r.id}')">Reject</button>
                        </div>
                      `
                          : r.status === "APPROVED" &&
                              r.startDate >
                                new Date().toISOString().slice(0, 10)
                            ? `
                        <button class="btn btn-ghost btn-sm text-danger" onclick="LeaveView.cancelLeave('${r.id}')">Cancel</button>
                      `
                            : '<span class="text-muted" style="font-size: 0.75rem;">Completed</span>'
                      }
                    </td>
                  </tr>
                `,
                  )
                  .join("")}
              </tbody>
            </table>
          `
          }
        </div>
      </div>
    `;
  },

  applyFilters() {
    this.currentFilters = {
      search:
        document.getElementById("leave-filter-search")?.value.trim() || "",
      status:
        document.getElementById("leave-filter-status")?.value || "All Status",
      leaveTypeCode:
        document.getElementById("leave-filter-type")?.value || "All Types",
    };
    Router.navigate("leave");
  },

  clearFilters() {
    this.currentFilters = {};
    const s = document.getElementById("leave-filter-search");
    if (s) s.value = "";
    const st = document.getElementById("leave-filter-status");
    if (st) st.value = "All Status";
    const t = document.getElementById("leave-filter-type");
    if (t) t.value = "All Types";
    Router.navigate("leave");
  },

  // 2. MY LEAVE TAB (EMPLOYEE SELF-SERVICE)
  async renderMyLeaveTab(balances) {
    const employeeId =
      AuthGuard.userProfile?.employeeId || AuthGuard.currentUser?.uid;
    const employeeCode =
      AuthGuard.userProfile?.employeeCode || AuthGuard.userProfile?.employee_code || '';
    const requests = await leaveService.getLeaveRequests({ employeeId, employeeCode });
    const todayStr = new Date().toISOString().slice(0, 10);
    const upcoming = requests.filter(
      (r) => r.status === "APPROVED" && r.startDate >= todayStr,
    );

    return `
      <!-- Single Official Statutory Paid Leave Scheme + Tenure Entitlement Cards -->
      <div class="kpi-grid" style="margin-bottom: 24px; grid-template-columns: repeat(auto-fit, minmax(260px, 1fr));">
        <div class="kpi-card">
          <div class="kpi-top">
            <div class="kpi-icon-box" style="background: var(--primary-light); color: var(--primary);">
              <svg width="20" height="20" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                <path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M8 7V3m8 4V3m-9 8h10M5 21h14a2 2 0 002-2V7a2 2 0 00-2-2H5a2 2 0 00-2 2v12a2 2 0 002 2z"/>
              </svg>
            </div>
            <span class="badge badge-primary font-bold" style="font-size: 0.72rem;">${(balances.PL || balances.AL)?.quotaInfo?.ruleBadge || 'Statutory Scheme'}</span>
          </div>
          <div class="kpi-value">${(balances.PL || balances.AL)?.available ?? 0} Days</div>
          <div class="kpi-label">Paid Leave (PL) Balance</div>
          <div class="kpi-subtitle">${(balances.PL || balances.AL)?.used || 0} Days Used of ${(balances.PL || balances.AL)?.allocated || 0} • ${(balances.PL || balances.AL)?.pending || 0} Pending</div>
        </div>

        <div class="kpi-card">
          <div class="kpi-top">
            <div class="kpi-icon-box" style="background: var(--info-light); color: var(--info);">
              <svg width="20" height="20" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                <path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M9 12l2 2 4-4m5.618-4.016A11.955 11.955 0 0112 2.944a11.955 11.955 0 01-8.618 3.04A12.02 12.02 0 003 9c0 5.591 3.824 10.29 9 11.622 5.176-1.332 9-6.03 9-11.622 0-1.042-.133-2.052-.382-3.016z"/>
              </svg>
            </div>
            <span class="kpi-trend neutral">Tenure Policy</span>
          </div>
          <div class="kpi-value">${(balances.PL || balances.AL)?.allocated ?? 0} Days / Year</div>
          <div class="kpi-label">Tenure Policy Bracket</div>
          <div class="kpi-subtitle">${(balances.PL || balances.AL)?.quotaInfo?.ruleExplanation || 'Tenure-based entitlement policy'}</div>
        </div>
      </div>

      <!-- Upcoming Approved Leaves Alert -->
      ${
        upcoming.length > 0
          ? `
        <div class="card" style="margin-bottom: 20px; background: #f0fdf4; border: 1px solid #86efac;">
          <div class="card-body" style="padding: 16px;">
            <div class="flex items-center justify-between" style="flex-wrap: wrap; gap: 12px;">
              <div>
                <strong style="color: #15803d; font-size: 0.95rem;">Upcoming Approved Time-Off</strong>
                <div style="font-size: 0.85rem; color: #334155; margin-top: 2px;">
                  You have scheduled leave from <strong>${upcoming[0].startDate}</strong> to <strong>${upcoming[0].endDate}</strong> (${upcoming[0].numberOfDays} Days — ${upcoming[0].leaveTypeName}).
                </div>
              </div>
              <button class="btn btn-secondary btn-sm" style="color: #dc2626; border-color: #fca5a5;" onclick="LeaveView.cancelLeave('${upcoming[0].id}')">Cancel This Leave</button>
            </div>
          </div>
        </div>
      `
          : ""
      }

      <!-- My Leave History Table Card -->
      <div class="card">
        <div class="card-header">
          <div>
            <div class="card-title">My Leave History & Status</div>
            <div class="card-subtitle">Personal applications ledger</div>
          </div>
          <button class="btn btn-primary btn-sm" onclick="LeaveView.openApplyLeaveModal()">+ Apply Leave</button>
        </div>
        <div class="card-body" style="padding: 0;">
          ${
            requests.length === 0
              ? `
            <div class="empty-state">
              <div class="empty-state-icon">
                <svg width="24" height="24" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                  <path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M8 7V3m8 4V3m-9 8h10M5 21h14a2 2 0 002-2V7a2 2 0 00-2-2H5a2 2 0 00-2 2v12a2 2 0 002 2z"/>
                </svg>
              </div>
              <div class="empty-state-title">No Leave Requests Submitted</div>
              <div class="empty-state-desc">Schedule planned vacation, personal time-off, or statutory sick absence.</div>
              <div class="empty-state-actions">
                <button class="btn btn-primary btn-sm" onclick="LeaveView.openApplyLeaveModal()">+ Apply Leave</button>
              </div>
            </div>
          `
              : `
            <table class="data-table">
              <thead>
                <tr>
                  <th>Leave Type</th>
                  <th>Dates Range</th>
                  <th>Days</th>
                  <th>Reason</th>
                  <th>Status</th>
                  <th>Reviewed / Approved By</th>
                  <th>Action</th>
                </tr>
              </thead>
              <tbody>
                ${requests
                  .map(
                    (r) => `
                  <tr>
                    <td><span class="badge badge-neutral font-semibold">${r.leaveTypeName || r.leaveTypeCode}</span></td>
                    <td><strong class="text-main">${r.startDate}</strong> to <strong>${r.endDate}</strong></td>
                    <td><strong style="color: var(--primary);">${r.numberOfDays} ${r.numberOfDays === 1 ? "Day" : "Days"}</strong></td>
                    <td style="max-width: 220px; font-size: 0.8rem;">${r.reason}</td>
                    <td>
                      <span class="badge ${r.status === "APPROVED" ? "badge-success" : r.status === "PENDING" ? "badge-warning" : r.status === "REJECTED" ? "badge-danger" : "badge-neutral"}">
                        <span class="badge-dot"></span> ${r.status}
                      </span>
                    </td>
                    <td>
                      ${r.status === "APPROVED" ? `
                        <div style="font-size: 0.82rem; font-weight: 600; color: var(--success); display: flex; align-items: center; gap: 4px;">
                          <svg width="14" height="14" fill="none" viewBox="0 0 24 24" stroke="currentColor"><path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M5 13l4 4L19 7"/></svg>
                          <span>${r.approvedByName || r.reviewedBy || 'Manager / HR'}</span>
                        </div>
                        ${r.reviewedAt ? `<div style="font-size: 0.72rem; color: var(--text-muted); margin-top: 2px;">${r.reviewedAt}</div>` : ''}
                      ` : (r.status === "REJECTED" ? `
                        <div style="font-size: 0.82rem; font-weight: 600; color: var(--danger); display: flex; align-items: center; gap: 4px;">
                          <svg width="14" height="14" fill="none" viewBox="0 0 24 24" stroke="currentColor"><path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M6 18L18 6M6 6l12 12"/></svg>
                          <span>Rejected by ${r.approvedByName || r.reviewedBy || 'Manager / HR'}</span>
                        </div>
                        ${r.rejectionReason ? `<div style="font-size: 0.72rem; color: var(--danger); font-style: italic; margin-top: 2px;">"${r.rejectionReason}"</div>` : ''}
                      ` : (r.status === "CANCELLED" ? `
                        <span class="text-muted" style="font-size: 0.75rem;">Cancelled</span>
                      ` : `
                        <span class="badge badge-warning" style="font-size: 0.72rem;">Pending Review</span>
                      `))}
                    </td>
                    <td>
                      ${
                        r.status === "APPROVED" && r.startDate >= todayStr
                          ? `
                        <button class="btn btn-ghost btn-sm text-danger" onclick="LeaveView.cancelLeave('${r.id}')">Cancel</button>
                      `
                          : r.status === "PENDING"
                            ? `
                        <button class="btn btn-ghost btn-sm text-danger" onclick="LeaveView.cancelLeave('${r.id}')">Withdraw</button>
                      `
                            : '<span class="text-muted" style="font-size: 0.75rem;">—</span>'
                      }
                    </td>
                  </tr>
                `,
                  )
                  .join("")}
              </tbody>
            </table>
          `
          }
        </div>
      </div>
    `;
  },

  // 3. TEAM LEAVE TAB (MANAGER PORTAL)
  async renderTeamLeaveTab() {
    const subordinates = await employeeService.getSubordinates(AuthGuard.userProfile, null, { directOnly: false, forceScoped: true });
    const subIds = new Set(subordinates.map(e => e.id));
    const subCodes = new Set(subordinates.map(e => (e.employeeCode || '').toUpperCase()));
    const subNames = new Set(subordinates.map(e => (e.fullName || e.name || '').toLowerCase().trim()));
    const allRequests = await leaveService.getLeaveRequests({});
    const teamRequests = allRequests.filter(r => 
      (r.employeeId && subIds.has(r.employeeId)) ||
      (r.employeeCode && subCodes.has(r.employeeCode.toUpperCase())) ||
      (r.employeeName && subNames.has(r.employeeName.toLowerCase().trim()))
    );

    return `
      <div class="card">
        <div class="card-header">
          <div>
            <div class="card-title">Team Leave Requests & Absences</div>
            <div class="card-subtitle">Review time-off requests submitted by your direct reporting staff</div>
          </div>
        </div>
        <div class="card-body" style="padding: 0;">
          ${
            teamRequests.length === 0
              ? `
            <div class="empty-state">
              <div class="empty-state-icon">
                <svg width="24" height="24" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                  <path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M9 12l2 2 4-4m6 2a9 9 0 11-18 0 9 9 0 0118 0z"/>
                </svg>
              </div>
              <div class="empty-state-title">No Team Leave Requests</div>
              <div class="empty-state-desc">All team member leave requests have been reviewed and resolved.</div>
            </div>
          `
              : `
            <table class="data-table">
              <thead>
                <tr>
                  <th>Employee</th>
                  <th>Leave Type</th>
                  <th>Dates</th>
                  <th>Days</th>
                  <th>Reason</th>
                  <th>Status</th>
                  <th>Reviewed / Approved By</th>
                  <th>Actions</th>
                </tr>
              </thead>
              <tbody>
                ${teamRequests
                  .map(
                    (r) => `
                  <tr>
                    <td>
                      <div class="user-cell">
                        <div class="user-cell-avatar">${(r.employeeName || "EM").substring(0, 2).toUpperCase()}</div>
                        <div class="user-cell-info">
                          <span class="user-cell-name font-semibold">${r.employeeName || "Staff"}</span>
                          <span class="user-cell-code font-bold" style="color: var(--primary);">${r.employeeCode || r.employeeId}</span>
                        </div>
                      </div>
                    </td>
                    <td><span class="badge badge-neutral">${r.leaveTypeName || r.leaveTypeCode}</span></td>
                    <td>${r.startDate} to ${r.endDate}</td>
                    <td><strong style="color: var(--primary);">${r.numberOfDays} Days</strong></td>
                    <td style="max-width: 180px; font-size: 0.8rem;">${r.reason}</td>
                    <td>
                      <span class="badge ${r.status === "APPROVED" ? "badge-success" : r.status === "PENDING" ? "badge-warning" : "badge-danger"}">
                        ${r.status}
                      </span>
                    </td>
                    <td>
                      ${r.status === "APPROVED" ? `
                        <div style="font-size: 0.82rem; font-weight: 600; color: var(--success); display: flex; align-items: center; gap: 4px;">
                          <svg width="14" height="14" fill="none" viewBox="0 0 24 24" stroke="currentColor"><path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M5 13l4 4L19 7"/></svg>
                          <span>${r.approvedByName || r.reviewedBy || 'Manager / HR'}</span>
                        </div>
                        ${r.reviewedAt ? `<div style="font-size: 0.72rem; color: var(--text-muted); margin-top: 2px;">${r.reviewedAt}</div>` : ''}
                      ` : (r.status === "REJECTED" ? `
                        <div style="font-size: 0.82rem; font-weight: 600; color: var(--danger); display: flex; align-items: center; gap: 4px;">
                          <svg width="14" height="14" fill="none" viewBox="0 0 24 24" stroke="currentColor"><path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M6 18L18 6M6 6l12 12"/></svg>
                          <span>Rejected by ${r.approvedByName || r.reviewedBy || 'Manager / HR'}</span>
                        </div>
                        ${r.rejectionReason ? `<div style="font-size: 0.72rem; color: var(--danger); font-style: italic; margin-top: 2px;">"${r.rejectionReason}"</div>` : ''}
                      ` : (r.status === "CANCELLED" ? `
                        <span class="text-muted" style="font-size: 0.75rem;">Cancelled</span>
                      ` : `
                        <span class="badge badge-warning" style="font-size: 0.72rem;">Pending Review</span>
                      `))}
                    </td>
                    <td>
                      ${
                        r.status === "PENDING"
                          ? `
                        <div class="flex items-center gap-1">
                          <button class="btn btn-soft btn-sm" onclick="LeaveView.approveLeave('${r.id}')">Approve</button>
                          <button class="btn btn-secondary btn-sm" onclick="LeaveView.openRejectModal('${r.id}')">Reject</button>
                        </div>
                      `
                          : `<span class="badge badge-soft" style="font-size: 0.72rem; color: ${r.status === "APPROVED" ? "var(--success)" : "var(--danger)"};">${r.status === "APPROVED" ? "Approved" : "Reviewed"}</span>`
                      }
                    </td>
                  </tr>
                `,
                  )
                  .join("")}
              </tbody>
            </table>
          `
          }
        </div>
      </div>
    `;
  },

  // 4. LEAVE CALENDAR TAB
  async renderCalendarTab() {
    let holidays = [];
    let requests = [];
    try {
      [holidays, requests] = await Promise.all([
        attendanceSettingsService.getHolidays(),
        leaveService.getLeaveRequests({ status: "APPROVED" })
      ]);
    } catch (e) {
      console.warn("Calendar load error:", e);
    }

    this._cachedHolidays = holidays || [];
    this._cachedRequests = requests || [];

    const now = new Date();
    const curYear = now.getFullYear();
    const curMonth = String(now.getMonth() + 1).padStart(2, "0");
    const curDay = String(now.getDate()).padStart(2, "0");
    const todayIso = `${curYear}-${curMonth}-${curDay}`;

    const sortedHolidays = [...(this._cachedHolidays || [])].sort((a, b) => (a.date || "").localeCompare(b.date || ""));
    const upcomingHolidays = sortedHolidays.filter(h => (h.date || "") >= todayIso && h.status !== 'INACTIVE');
    const nextHoliday = upcomingHolidays[0];
    const holidays2026 = sortedHolidays.filter(h => (h.date || "").startsWith("2026"));
    const holidays2027 = sortedHolidays.filter(h => (h.date || "").startsWith("2027"));
    const remaining2026 = holidays2026.filter(h => (h.date || "") >= todayIso).length;

    let nextHolidayRel = "None";
    if (nextHoliday) {
      const diff = Math.round((new Date(nextHoliday.date + "T00:00:00") - new Date(todayIso + "T00:00:00")) / (1000 * 60 * 60 * 24));
      nextHolidayRel = diff === 0 ? "Today" : diff === 1 ? "Tomorrow" : `In ${diff} Days`;
    }

    return `
      <div class="card animate-fade-in" style="padding: 24px;">
        <!-- Calendar Header & Real-time Indicator -->
        <div style="display: flex; justify-content: space-between; align-items: flex-start; gap: 16px; margin-bottom: 20px; flex-wrap: wrap;">
          <div>
            <div class="flex items-center gap-2" style="margin-bottom: 4px;">
              <h2 style="font-size: 1.25rem; font-weight: 700; margin: 0; color: var(--text-main);">
                Organization Time-Off & Statutory Holiday Calendar
              </h2>
              <span class="badge badge-primary font-bold" style="font-size: 0.7rem;">Live Calendar (India)</span>
            </div>
            <p style="font-size: 0.85rem; color: var(--text-muted); margin: 0;">
              Official statutory gazetted paid days-off, company holidays, and approved workforce leave schedules
            </p>
          </div>

          <!-- View Mode Toggle: Holidays vs Team Leaves -->
          <div class="flex items-center gap-2" style="background: var(--bg-hover); padding: 4px; border-radius: 8px; border: 1px solid var(--border-main);">
            <button 
              class="btn btn-sm ${this.calendarSubTab === 'holidays' ? 'btn-primary' : 'btn-ghost'}" 
              style="padding: 6px 14px; font-weight: 600;"
              onclick="LeaveView.setCalendarSubTab('holidays')">
              Company Holidays (${sortedHolidays.length})
            </button>
            <button 
              class="btn btn-sm ${this.calendarSubTab === 'leaves' ? 'btn-primary' : 'btn-ghost'}" 
              style="padding: 6px 14px; font-weight: 600;"
              onclick="LeaveView.setCalendarSubTab('leaves')">
              Approved Leaves (${(this._cachedRequests || []).length})
            </button>
          </div>
        </div>

        <!-- 4 Quick Stats KPI Cards -->
        <div class="kpi-grid" style="margin-bottom: 24px; grid-template-columns: repeat(auto-fit, minmax(210px, 1fr));">
          <div class="kpi-card" style="padding: 14px 16px;">
            <div class="kpi-top">
              <span class="badge badge-primary font-bold" style="font-size: 0.68rem;">Today</span>
              <span style="color: var(--primary); display: flex;"><svg width="18" height="18" fill="none" viewBox="0 0 24 24" stroke="currentColor"><path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M8 7V3m8 4V3m-9 8h10M5 21h14a2 2 0 002-2V7a2 2 0 00-2-2H5a2 2 0 00-2 2v12a2 2 0 002 2z"/></svg></span>
            </div>
            <div class="kpi-value" style="font-size: 1.15rem; margin-top: 4px;">${now.toLocaleDateString("en-US", { month: "short", day: "numeric", year: "numeric" })}</div>
            <div class="kpi-label">Regular Work Day (IST)</div>
          </div>

          <div class="kpi-card" style="padding: 14px 16px; border: 1px solid rgba(37,99,235,0.25); background: linear-gradient(135deg, rgba(37,99,235,0.04), var(--bg-surface));">
            <div class="kpi-top">
              <span class="badge badge-primary font-bold" style="font-size: 0.68rem;">${nextHolidayRel}</span>
              <span style="color: var(--primary); display: flex;"><svg width="18" height="18" fill="none" viewBox="0 0 24 24" stroke="currentColor"><path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M5 3v4M3 5h4M6 17v4m-2-2h4m5-16l2.286 6.857L21 12l-5.714 2.143L13 21l-2.286-6.857L5 12l5.714-2.143L13 3z"/></svg></span>
            </div>
            <div class="kpi-value" style="font-size: 1.1rem; color: var(--primary); margin-top: 4px; white-space: nowrap; overflow: hidden; text-overflow: ellipsis;" title="${nextHoliday?.name || 'None'}">
              ${nextHoliday?.name || 'No Upcoming Holiday'}
            </div>
            <div class="kpi-label">${nextHoliday ? `${nextHoliday.date} • Next Paid Holiday` : 'All finished'}</div>
          </div>

          <div class="kpi-card" style="padding: 14px 16px;">
            <div class="kpi-top">
              <span class="badge badge-neutral" style="font-size: 0.68rem;">Remaining Holidays</span>
              <span style="color: var(--accent-attendance); display: flex;"><svg width="18" height="18" fill="none" viewBox="0 0 24 24" stroke="currentColor"><path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M12 8v4l3 3m6-3a9 9 0 11-18 0 9 9 0 0118 0z"/></svg></span>
            </div>
            <div class="kpi-value" style="font-size: 1.15rem; margin-top: 4px;">${remaining2026} Days Left</div>
            <div class="kpi-label">Remaining in 2026 (Nov 24 & Dec 25)</div>
          </div>

          <div class="kpi-card" style="padding: 14px 16px;">
            <div class="kpi-top">
              <span class="badge badge-neutral" style="font-size: 0.68rem;">2027 Calendar</span>
              <span style="color: var(--accent-leave); display: flex;"><svg width="18" height="18" fill="none" viewBox="0 0 24 24" stroke="currentColor"><path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M9 12l2 2 4-4m6 2a9 9 0 11-18 0 9 9 0 0118 0z"/></svg></span>
            </div>
            <div class="kpi-value" style="font-size: 1.15rem; margin-top: 4px;">${holidays2027.length} Holidays</div>
            <div class="kpi-label">Statutory Paid Days-Off in 2027</div>
          </div>
        </div>

        ${
          this.calendarSubTab === 'leaves'
            ? this.renderApprovedLeavesHtml(this._cachedRequests || [])
            : `
          <!-- Modern Holiday Controls & Filtering Toolbar -->
          <div class="calendar-toolbar">
            <!-- Timing Filter Pills -->
            <div class="calendar-toolbar-pills">
              <span class="calendar-toolbar-label">VIEW:</span>
              <button 
                class="btn btn-sm holiday-filter-btn ${this.calendarFilter === 'upcoming' ? 'active btn-primary' : 'btn-secondary'}" 
                data-filter="upcoming" 
                onclick="LeaveView.setHolidayFilter('upcoming')">
                Upcoming (${upcomingHolidays.length})
              </button>
              <button 
                class="btn btn-sm holiday-filter-btn ${this.calendarFilter === '2026' ? 'active btn-primary' : 'btn-secondary'}" 
                data-filter="2026" 
                onclick="LeaveView.setHolidayFilter('2026')">
                Year 2026 (${holidays2026.length})
              </button>
              <button 
                class="btn btn-sm holiday-filter-btn ${this.calendarFilter === '2027' ? 'active btn-primary' : 'btn-secondary'}" 
                data-filter="2027" 
                onclick="LeaveView.setHolidayFilter('2027')">
                Year 2027 (${holidays2027.length})
              </button>
              <button 
                class="btn btn-sm holiday-filter-btn ${this.calendarFilter === 'all' ? 'active btn-primary' : 'btn-secondary'}" 
                data-filter="all" 
                onclick="LeaveView.setHolidayFilter('all')">
                All Holidays (${sortedHolidays.length})
              </button>
            </div>

            <!-- Category & Search Filters -->
            <div class="calendar-toolbar-controls">
              <select 
                class="form-control calendar-filter-select" 
                onchange="LeaveView.setHolidayType(this.value)">
                <option value="ALL" ${this.calendarType === 'ALL' ? 'selected' : ''}>All Categories</option>
                <option value="NATIONAL" ${this.calendarType === 'NATIONAL' ? 'selected' : ''}>National Gazetted</option>
                <option value="FESTIVAL" ${this.calendarType === 'FESTIVAL' ? 'selected' : ''}>Festivals</option>
                <option value="GAZETTED" ${this.calendarType === 'GAZETTED' ? 'selected' : ''}>Gazetted</option>
                <option value="REGIONAL" ${this.calendarType === 'REGIONAL' ? 'selected' : ''}>Regional</option>
              </select>

              <div class="calendar-search-wrapper">
                <input 
                  type="text" 
                  id="holiday-search-box"
                  class="form-control" 
                  placeholder="Search holiday..." 
                  value="${this.calendarSearch || ''}"
                  oninput="LeaveView.onSearchHolidays(this.value)" />
              </div>
            </div>
          </div>

          <!-- Dynamic Holiday Cards Grid Viewport -->
          <div id="holiday-calendar-grid-container">
            ${this.renderHolidaysGridHtml(sortedHolidays, todayIso)}
          </div>
        `
        }
      </div>
    `;
  },

  renderHolidaysGridHtml(holidays, todayIso) {
    let filtered = [...(holidays || [])];

    // 1. Time Filter
    if (this.calendarFilter === 'upcoming') {
      filtered = filtered.filter(h => (h.date || '') >= todayIso && h.status !== 'INACTIVE');
    } else if (this.calendarFilter === '2026') {
      filtered = filtered.filter(h => (h.date || '').startsWith('2026'));
    } else if (this.calendarFilter === '2027') {
      filtered = filtered.filter(h => (h.date || '').startsWith('2027'));
    }

    // 2. Type Filter
    if (this.calendarType && this.calendarType !== 'ALL') {
      filtered = filtered.filter(h => (h.type || '').toUpperCase() === this.calendarType.toUpperCase());
    }

    // 3. Search Filter
    if (this.calendarSearch) {
      const q = this.calendarSearch.toLowerCase().trim();
      filtered = filtered.filter(h => 
        (h.name || '').toLowerCase().includes(q) ||
        (h.date || '').toLowerCase().includes(q) ||
        (h.type || '').toLowerCase().includes(q)
      );
    }

    if (filtered.length === 0) {
      return `
        <div style="text-align: center; padding: 48px 20px; background: var(--bg-hover); border-radius: 12px; border: 1px dashed var(--border-main);">
          <div style="display: flex; justify-content: center; margin-bottom: 12px; color: var(--text-muted);">
            <svg width="40" height="40" fill="none" viewBox="0 0 24 24" stroke="currentColor"><path stroke-linecap="round" stroke-linejoin="round" stroke-width="1.5" d="M8 7V3m8 4V3m-9 8h10M5 21h14a2 2 0 002-2V7a2 2 0 00-2-2H5a2 2 0 00-2 2v12a2 2 0 002 2z"/></svg>
          </div>
          <h4 style="font-size: 1rem; font-weight: 700; margin-bottom: 6px; color: var(--text-main);">No Holidays Found</h4>
          <p style="font-size: 0.85rem; color: var(--text-muted); margin-bottom: 14px;">No holidays match the selected filter criteria or search query.</p>
          <button class="btn btn-secondary btn-sm" onclick="LeaveView.setHolidayFilter('all'); LeaveView.setHolidayType('ALL'); LeaveView.onSearchHolidays('');">Reset Filters</button>
        </div>
      `;
    }

    // Group by Year-Month
    const groups = {};
    filtered.forEach(h => {
      const ym = (h.date || '').slice(0, 7);
      if (!groups[ym]) groups[ym] = [];
      groups[ym].push(h);
    });

    const sortedGroups = Object.keys(groups).sort();
    const upcomingList = holidays.filter(h => (h.date || '') >= todayIso && h.status !== 'INACTIVE').sort((a,b) => a.date.localeCompare(b.date));
    const nextUpDate = upcomingList.length > 0 ? upcomingList[0].date : null;

    return sortedGroups.map(ym => {
      const mDate = new Date(ym + "-01T00:00:00");
      const monthTitle = mDate.toLocaleDateString("en-US", { month: "long", year: "numeric" });
      const items = groups[ym];

      return `
        <div style="margin-bottom: 24px;">
          <!-- Month Banner Header -->
          <div style="display: flex; align-items: center; justify-content: space-between; border-bottom: 2px solid var(--border-main); padding-bottom: 8px; margin-bottom: 14px;">
            <div class="flex items-center gap-2">
              <span style="color: var(--primary); display: flex;">
                <svg width="18" height="18" fill="none" viewBox="0 0 24 24" stroke="currentColor"><path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M8 7V3m8 4V3m-9 8h10M5 21h14a2 2 0 002-2V7a2 2 0 00-2-2H5a2 2 0 00-2 2v12a2 2 0 002 2z"/></svg>
              </span>
              <h3 style="font-size: 1rem; font-weight: 700; margin: 0; color: var(--text-main);">${monthTitle}</h3>
            </div>
            <span class="badge badge-soft" style="font-size: 0.72rem; color: var(--text-muted); font-weight: 600;">
              ${items.length} ${items.length === 1 ? 'Day-off' : 'Days-off'}
            </span>
          </div>

          <!-- Cards Grid for Month -->
          <div style="display: grid; grid-template-columns: repeat(auto-fill, minmax(290px, 1fr)); gap: 14px;">
            ${items.map(h => {
              const hDate = new Date(h.date + "T00:00:00");
              const mShort = hDate.toLocaleDateString("en-US", { month: "short" }).toUpperCase();
              const dNum = hDate.toLocaleDateString("en-US", { day: "2-digit" });
              const wDay = hDate.toLocaleDateString("en-US", { weekday: "short" });
              const isPast = h.date < todayIso;
              const isToday = h.date === todayIso;
              const isNextUp = (h.date === nextUpDate);

              const diff = Math.round((new Date(h.date + "T00:00:00") - new Date(todayIso + "T00:00:00")) / (1000 * 60 * 60 * 24));
              let relText = "";
              if (isToday) relText = "Today";
              else if (isPast) relText = "Past";
              else if (diff === 1) relText = "Tomorrow";
              else if (diff <= 30) relText = `In ${diff} days`;
              else if (diff <= 60) relText = `In ~${Math.round(diff/30)} months`;
              else relText = `In ${Math.round(diff/30)} months`;

              const isNat = (h.type || "").toUpperCase() === "NATIONAL";
              const isFest = (h.type || "").toUpperCase() === "FESTIVAL";
              const isGaz = (h.type || "").toUpperCase() === "GAZETTED";
              const isReg = (h.type || "").toUpperCase() === "REGIONAL";
              const typeClass = isNat ? "badge-primary" : isFest ? "badge-warning" : isGaz ? "badge-info" : isReg ? "badge-neutral" : "badge-soft";
              const typeLabel = isNat ? "National Holiday" : isFest ? "Festival" : isGaz ? "Gazetted" : isReg ? "Regional" : (h.type || "Paid Holiday");

              return `
                <div class="card holiday-grid-card" style="
                  padding: 14px;
                  border-radius: 10px;
                  position: relative;
                  transition: all 0.2s ease;
                  ${isNextUp 
                    ? 'border: 2px solid var(--primary); box-shadow: 0 4px 16px rgba(37,99,235,0.15); background: linear-gradient(135deg, rgba(37,99,235,0.04), var(--bg-surface));' 
                    : isPast 
                    ? 'opacity: 0.65; background: var(--bg-hover); border: 1px dashed var(--border-main);' 
                    : 'border: 1px solid var(--border-main); background: var(--bg-surface);'}
                ">
                  ${isNextUp ? `
                    <div style="position: absolute; top: -10px; right: 12px; background: var(--primary); color: #fff; font-size: 0.62rem; font-weight: 800; padding: 2px 8px; border-radius: 12px; letter-spacing: 0.5px; box-shadow: 0 2px 4px rgba(37,99,235,0.3);">
                      NEXT UPCOMING
                    </div>
                  ` : ''}

                  <div class="flex items-center justify-between" style="gap: 12px;">
                    <div class="flex items-center gap-3" style="min-width: 0;">
                      <!-- Date Tile -->
                      <div style="
                        width: 44px;
                        height: 48px;
                        border-radius: 8px;
                        background: ${isNextUp ? 'var(--primary)' : 'var(--bg-hover)'};
                        color: ${isNextUp ? '#fff' : 'var(--text-main)'};
                        border: ${isNextUp ? 'none' : '1px solid var(--border-main)'};
                        display: flex;
                        flex-direction: column;
                        align-items: center;
                        justify-content: center;
                        line-height: 1.1;
                        flex-shrink: 0;
                        box-shadow: 0 1px 3px rgba(0,0,0,0.05);
                      ">
                        <span style="font-size: 0.58rem; font-weight: 700; text-transform: uppercase; color: ${isNextUp ? 'rgba(255,255,255,0.85)' : 'var(--primary)'};">${mShort}</span>
                        <span style="font-size: 1.15rem; font-weight: 800;">${dNum}</span>
                        <span style="font-size: 0.55rem; font-weight: 600; color: ${isNextUp ? 'rgba(255,255,255,0.85)' : 'var(--text-muted)'};">${wDay}</span>
                      </div>

                      <div style="min-width: 0;">
                        <div class="font-bold text-main" style="font-size: 0.88rem; white-space: nowrap; overflow: hidden; text-overflow: ellipsis;" title="${h.name}">
                          ${h.name}
                        </div>
                        <div class="flex items-center gap-2" style="margin-top: 3px; flex-wrap: wrap;">
                          <span class="badge ${typeClass}" style="font-size: 0.65rem; padding: 1px 6px;">${typeLabel}</span>
                          <span class="text-muted" style="font-size: 0.72rem;">${h.date}</span>
                        </div>
                      </div>
                    </div>

                    <div style="flex-shrink: 0; text-align: right;">
                      <span class="badge ${isToday ? 'badge-success' : isNextUp ? 'badge-primary font-bold' : isPast ? 'badge-neutral' : 'badge-soft'}" style="font-size: 0.72rem; white-space: nowrap;">
                        ${relText}
                      </span>
                    </div>
                  </div>
                </div>
              `;
            }).join("")}
          </div>
        </div>
      `;
    }).join("");
  },

  renderApprovedLeavesHtml(requests) {
    if (!requests || requests.length === 0) {
      return `
        <div style="text-align: center; padding: 48px 20px; background: var(--bg-hover); border-radius: 12px; border: 1px dashed var(--border-main);">
          <div style="display: flex; justify-content: center; margin-bottom: 12px; color: var(--text-muted);">
            <svg width="40" height="40" fill="none" viewBox="0 0 24 24" stroke="currentColor"><path stroke-linecap="round" stroke-linejoin="round" stroke-width="1.5" d="M12 8v4l3 3m6-3a9 9 0 11-18 0 9 9 0 0118 0z"/></svg>
          </div>
          <h4 style="font-size: 1rem; font-weight: 700; margin-bottom: 6px; color: var(--text-main);">No Approved Leaves Scheduled</h4>
          <p style="font-size: 0.85rem; color: var(--text-muted); margin-bottom: 16px; max-width: 440px; margin-left: auto; margin-right: auto;">
            There are currently no active or upcoming approved leave records scheduled across the workforce.
          </p>
          <button class="btn btn-primary btn-sm" onclick="LeaveView.openApplyLeaveModal()">+ Apply For Leave</button>
        </div>
      `;
    }

    return `
      <div class="table-responsive" style="margin-top: 12px; border: 1px solid var(--border-main); border-radius: 8px;">
        <table class="data-table">
          <thead>
            <tr>
              <th>Employee Name</th>
              <th>Department</th>
              <th>Leave Type</th>
              <th>Schedule Period</th>
              <th>Duration</th>
              <th>Status</th>
            </tr>
          </thead>
          <tbody>
            ${requests.map(r => `
              <tr>
                <td class="font-bold text-main">
                  <div>${r.employeeName || 'Employee'}</div>
                  <div class="text-muted text-xs">${r.employeeCode || ''}</div>
                </td>
                <td><span class="badge badge-neutral">${r.department || 'Operations'}</span></td>
                <td><span class="font-semibold text-sm">${r.leaveTypeName || r.leaveType || 'Paid Leave'}</span></td>
                <td>
                  <div class="font-semibold text-sm">${r.startDate} to ${r.endDate}</div>
                </td>
                <td style="font-weight: 700;">
                  <span class="badge badge-success">${r.numberOfDays || r.daysCount || 1} Days</span>
                </td>
                <td><span class="badge badge-soft font-semibold" style="color: var(--success);">Approved</span></td>
              </tr>
            `).join("")}
          </tbody>
        </table>
      </div>
    `;
  },

  setCalendarSubTab(subTab) {
    this.calendarSubTab = subTab;
    Router.mountView("leave");
  },

  setHolidayFilter(filter) {
    this.calendarFilter = filter;
    this.refreshHolidayGrid();
  },

  setHolidayType(type) {
    this.calendarType = type;
    this.refreshHolidayGrid();
  },

  onSearchHolidays(val) {
    this.calendarSearch = val;
    this.refreshHolidayGrid();
  },

  refreshHolidayGrid() {
    const container = document.getElementById('holiday-calendar-grid-container');
    if (!container) {
      Router.mountView("leave");
      return;
    }
    const now = new Date();
    const curYear = now.getFullYear();
    const curMonth = String(now.getMonth() + 1).padStart(2, "0");
    const curDay = String(now.getDate()).padStart(2, "0");
    const todayIso = `${curYear}-${curMonth}-${curDay}`;

    container.innerHTML = this.renderHolidaysGridHtml(this._cachedHolidays || [], todayIso);

    // Update filter buttons styling
    const buttons = document.querySelectorAll('.holiday-filter-btn');
    buttons.forEach(btn => {
      const f = btn.getAttribute('data-filter');
      if (f === this.calendarFilter) {
        btn.classList.add('active', 'btn-primary');
        btn.classList.remove('btn-secondary');
      } else {
        btn.classList.remove('active', 'btn-primary');
        btn.classList.add('btn-secondary');
      }
    });
  },

  // 5. LEAVE TYPES MASTER TAB
  async renderLeaveTypesTab() {
    const role = (AuthGuard._previewRoleId || AuthGuard.userProfile?.roleId || "EMPLOYEE").toString().toUpperCase().trim();
    const canManage =
      ["SUPER_ADMIN", "COMPANY_ADMIN", "ADMIN", "HR", "HR_MANAGER"].includes(role);
    const types = await leavePolicyService.getLeaveTypes();

    return `
      <div class="card">
        <div class="card-header">
          <div>
            <div class="card-title">Statutory Leave Schemes & Quotas</div>
            <div class="card-subtitle">Indian Labour Law compliant leave types and carry forward policies</div>
          </div>
          ${canManage ? `<button class="btn btn-primary btn-sm" onclick="LeaveView.openAddLeaveTypeModal()">+ Add Scheme</button>` : ""}
        </div>
        <div class="card-body" style="padding: 0;">
          <table class="data-table">
            <thead>
              <tr>
                <th>Code</th>
                <th>Scheme Name</th>
                <th>Annual Quota</th>
                <th>Paid</th>
                <th>Carry Forward</th>
                <th>Half-Day</th>
                <th>Status</th>
              </tr>
            </thead>
            <tbody>
              ${types
                .map((t) => {
                  const code = t.code || t.typeCode || t.leaveTypeCode || "LS";
                  const name =
                    t.name || t.typeName || t.leaveTypeName || "Leave Scheme";
                  const quota =
                    t.annualQuota !== undefined
                      ? t.annualQuota
                      : t.daysPerYear !== undefined
                        ? t.daysPerYear
                        : t.quota !== undefined
                          ? t.quota
                          : 12;
                  const isPaid =
                    t.paid !== undefined
                      ? t.paid
                      : t.isPaid !== undefined
                        ? t.isPaid
                        : true;
                  const carryFwd = t.carryForwardAllowed
                    ? `Max ${t.maxCarryForward || 10} Days`
                    : "No";
                  const halfDay =
                    t.allowHalfDay !== false ? "Allowed" : "Full Day Only";
                  const status = t.status || "ACTIVE";

                  return `
                  <tr>
                    <td class="font-bold" style="font-family: monospace; color: var(--primary);">${code}</td>
                    <td class="font-semibold text-main">${name}</td>
                    <td><strong>${quota} Days / yr</strong></td>
                    <td><span class="badge ${isPaid ? "badge-success" : "badge-neutral"}">${isPaid ? "Paid" : "Unpaid"}</span></td>
                    <td>${carryFwd}</td>
                    <td>${halfDay}</td>
                    <td><span class="badge badge-success">${status}</span></td>
                  </tr>
                `;
                })
                .join("")}
            </tbody>
          </table>
        </div>
      </div>
    `;
  },

  openAddLeaveTypeModal() {
    const role = (AuthGuard._previewRoleId || AuthGuard.userProfile?.roleId || "EMPLOYEE").toString().toUpperCase().trim();
    const canManage =
      ["SUPER_ADMIN", "COMPANY_ADMIN", "ADMIN", "HR", "HR_MANAGER"].includes(role);
    if (!canManage) {
      Toast.error(
        "Access Denied: Only HR and Organization Administrators can create leave schemes.",
      );
      return;
    }

    ModalManager.openModal({
      id: "add-leave-type-modal",
      title: "Create Leave Scheme",
      subtitle: "Define quota and rules for a new leave type",
      contentHtml: `
        <div class="form-row">
          <div class="col-6 form-group">
            <label class="form-label required">Scheme Name</label>
            <input type="text" id="lt-name" class="form-control" placeholder="e.g. Bereavement Leave" required />
          </div>
          <div class="col-6 form-group">
            <label class="form-label required">Code</label>
            <input type="text" id="lt-code" class="form-control" placeholder="e.g. BL" style="text-transform: uppercase;" required />
          </div>
        </div>
        <div class="form-row">
          <div class="col-6 form-group">
            <label class="form-label required">Annual Quota (Days)</label>
            <input type="number" id="lt-quota" class="form-control" value="5" min="1" max="365" required />
          </div>
          <div class="col-6 form-group">
            <label class="form-label required">Paid Status</label>
            <select id="lt-paid" class="form-control">
              <option value="true">Paid Leave</option>
              <option value="false">Unpaid Leave</option>
            </select>
          </div>
        </div>
      `,
      footerHtml: `
        <button class="btn btn-secondary btn-sm" data-modal-close>Cancel</button>
        <button class="btn btn-primary btn-sm" onclick="LeaveView.saveLeaveType()">Save Scheme</button>
      `,
    });
  },

  async saveLeaveType() {
    const role = (AuthGuard._previewRoleId || AuthGuard.userProfile?.roleId || "EMPLOYEE").toString().toUpperCase().trim();
    const canManage =
      ["SUPER_ADMIN", "COMPANY_ADMIN", "ADMIN", "HR", "HR_MANAGER"].includes(role);
    if (!canManage) {
      Toast.error(
        "Access Denied: Only HR and Organization Administrators can create leave schemes.",
      );
      return;
    }

    const name = document.getElementById("lt-name")?.value.trim();
    const code = document.getElementById("lt-code")?.value.trim().toUpperCase();
    const annualQuota = Number(document.getElementById("lt-quota")?.value) || 5;
    const paid = document.getElementById("lt-paid")?.value === "true";

    if (!name || !code) return;

    try {
      await leavePolicyService.createLeaveType({
        name,
        code,
        annualQuota,
        paid,
      });
      Toast.success(`Created leave scheme '${name}'`);
      ModalManager.closeModal();
      this.switchTab("types");
    } catch (e) {
      Toast.error(`Failed: ${e.message}`);
    }
  },

  // 6. APPLY LEAVE MODAL WITH DYNAMIC DAY CALCULATION
  async openApplyLeaveModal() {
    const employeeId =
      AuthGuard.userProfile?.employeeId || AuthGuard.currentUser?.uid;
    const balances = await leaveService.getEmployeeBalances(employeeId);
    const leaveTypes = await leavePolicyService.getLeaveTypes();

    const todayStr = new Date().toISOString().slice(0, 10);

    ModalManager.openModal({
      id: "apply-leave-wizard-modal",
      title: "Apply for Leave / Time-Off",
      subtitle:
        "Working days calculated dynamically (excluding weekends and official holidays)",
      contentHtml: `
        <form id="apply-leave-full-form" onsubmit="event.preventDefault(); LeaveView.submitLeaveApplication()">
          <div class="form-group">
            <label class="form-label required">Select Leave Scheme</label>
            <select id="alf-type" class="form-control" onchange="LeaveView.recalculateWorkingDays()">
              ${leaveTypes
                .map((lt) => {
                  const isUnpaid = lt.paid === false || lt.code === "LWP" || lt.code === "UL" || lt.code === "UNPAID" || (lt.name && lt.name.toLowerCase().includes("unpaid")) || (lt.name && lt.name.toLowerCase().includes("loss of pay"));
                  if (isUnpaid) {
                    return `<option value="${lt.code}">${lt.name} (${lt.code})</option>`;
                  }
                  const b = balances ? balances[lt.code] : null;
                  const avail =
                    b && typeof b.available === "number"
                      ? b.available
                      : typeof b === "number"
                        ? b
                        : lt.annualQuota || 12;
                  return `<option value="${lt.code}">${lt.name} (${lt.code}) (Available: ${avail} Days)</option>`;
                })
                .join("")}
            </select>
            <div style="font-size: 0.78rem; color: var(--text-secondary); margin-top: 6px; line-height: 1.4; padding: 6px 10px; background: var(--bg-hover); border-radius: var(--radius-sm); border-left: 3px solid var(--primary);">
              <div><strong>Official Paid Leave (PL) Policy:</strong> &lt;6m: <strong>0 PL</strong> • 6m–1y: <strong>12 PL (1/mo max)</strong> • &gt;1y (Upper Management): <strong>18 PL (3/mo max, 1.5/mo credit)</strong>. <em>No carry forward • Monthly utilization (lapses at end of month) • Prior approval required.</em></div>
              ${balances?.PL?.quotaInfo?.ruleExplanation ? `<div style="color: var(--primary); font-weight: 600; margin-top: 3px;">Your Status: ${balances.PL.quotaInfo.ruleExplanation}</div>` : ''}
            </div>
          </div>

          <div class="form-row">
            <div class="col-6 form-group">
              <label class="form-label required">Start Date</label>
              <input type="date" id="alf-start-date" class="form-control" value="${todayStr}" onchange="LeaveView.recalculateWorkingDays()" required />
            </div>
            <div class="col-6 form-group">
              <label class="form-label required">End Date</label>
              <input type="date" id="alf-end-date" class="form-control" value="${todayStr}" onchange="LeaveView.recalculateWorkingDays()" required />
            </div>
          </div>

          <div class="form-row items-center" style="margin-bottom: 12px;">
            <div class="col-6 form-group" style="margin-bottom: 0;">
              <label class="flex items-center gap-2" style="cursor: pointer;">
                <input type="checkbox" id="alf-halfday" onchange="LeaveView.toggleHalfDay(this.checked)" />
                <span class="font-semibold text-main" style="font-size: 0.85rem;">Half Day Leave</span>
              </label>
            </div>
            <div class="col-6 form-group" id="alf-halfday-type-group" style="display: none; margin-bottom: 0;">
              <select id="alf-halfday-type" class="form-control">
                <option value="FIRST_HALF">First Half (Morning)</option>
                <option value="SECOND_HALF">Second Half (Afternoon)</option>
              </select>
            </div>
          </div>

          <!-- Live Day Calculation Box -->
          <div class="card" style="padding: 12px 16px; background: var(--bg-hover); margin-bottom: 16px; border: 1px solid var(--border-main);">
            <div class="flex items-center justify-between">
              <span class="font-semibold text-main" style="font-size: 0.85rem;">Calculated Leave Duration:</span>
              <strong id="alf-calc-days-display" style="font-size: 1.1rem; color: var(--primary);">1 Working Day</strong>
            </div>
          </div>

          <div class="form-group">
            <label class="form-label required">Reason for Absence</label>
            <textarea id="alf-reason" class="form-control" rows="3" placeholder="Provide reason for time-off..." required></textarea>
          </div>
        </form>
      `,
      footerHtml: `
        <button class="btn btn-secondary btn-sm" data-modal-close>Cancel</button>
        <button class="btn btn-primary btn-sm" id="btn-submit-leave-app" onclick="LeaveView.submitLeaveApplication()">Submit Leave Application</button>
      `,
    });

    this.recalculateWorkingDays();
  },

  toggleHalfDay(isHalf) {
    const group = document.getElementById("alf-halfday-type-group");
    if (group) group.style.display = isHalf ? "block" : "none";
    this.recalculateWorkingDays();
  },

  async recalculateWorkingDays() {
    const startDate = document.getElementById("alf-start-date")?.value;
    const endDate = document.getElementById("alf-end-date")?.value;
    const isHalfDay = document.getElementById("alf-halfday")?.checked;
    const display = document.getElementById("alf-calc-days-display");

    if (!startDate || !endDate) return;

    const days = await leaveService.calculateLeaveDays(
      startDate,
      endDate,
      isHalfDay,
    );
    if (display) {
      display.textContent = `${days} ${days === 1 ? "Working Day" : "Working Days"}`;
    }
  },

  async submitLeaveApplication() {
    const type = document.getElementById("alf-type")?.value;
    const startDate = document.getElementById("alf-start-date")?.value;
    const endDate = document.getElementById("alf-end-date")?.value;
    const isHalfDay = document.getElementById("alf-halfday")?.checked;
    const halfDayType = isHalfDay
      ? document.getElementById("alf-halfday-type")?.value
      : null;
    const reason = document.getElementById("alf-reason")?.value.trim();

    if (!startDate || !endDate || !reason) {
      Toast.warning("Please complete all required fields.");
      return;
    }

    const btn = document.getElementById("btn-submit-leave-app");
    if (btn) {
      btn.disabled = true;
      btn.textContent = "Submitting...";
    }

    try {
      await leaveService.applyLeave({
        type,
        startDate,
        endDate,
        halfDay: isHalfDay,
        halfDayType,
        reason,
      });

      Toast.success("Leave application submitted successfully!");
      ModalManager.closeModal();
      this.switchTab("my");
    } catch (e) {
      Toast.error(e.message);
      if (btn) {
        btn.disabled = false;
        btn.textContent = "Submit Leave Application";
      }
    }
  },

  async approveLeave(leaveId) {
    try {
      await leaveService.approveLeave(leaveId);
      Toast.success("Leave approved and attendance synchronized!");
      Router.navigate("leave");
    } catch (e) {
      Toast.error(e.message);
    }
  },

  openRejectModal(leaveId) {
    ModalManager.openModal({
      id: "reject-leave-modal",
      title: "Reject Leave Request",
      subtitle: "Provide a reason for rejection",
      contentHtml: `
        <div class="form-group">
          <label class="form-label required">Rejection Reason</label>
          <textarea id="leave-reject-reason" class="form-control" rows="3" placeholder="State reason..." required></textarea>
        </div>
      `,
      footerHtml: `
        <button class="btn btn-secondary btn-sm" data-modal-close>Cancel</button>
        <button class="btn btn-danger btn-sm" onclick="LeaveView.confirmRejectLeave('${leaveId}')">Confirm Rejection</button>
      `,
    });
  },

  async confirmRejectLeave(leaveId) {
    const reason = document.getElementById("leave-reject-reason")?.value.trim();
    if (!reason) return;

    try {
      await leaveService.rejectLeave(leaveId, reason);
      Toast.warning("Leave request rejected.");
      ModalManager.closeModal();
      Router.navigate("leave");
    } catch (e) {
      Toast.error(`Failed: ${e.message}`);
    }
  },

  async cancelLeave(leaveId) {
    ModalManager.confirm({
      title: "Cancel Leave Request",
      message:
        "Are you sure you want to cancel this leave application? Any deducted leave quota will be restored.",
      confirmText: "Cancel Leave",
      confirmClass: "btn-danger",
      onConfirm: async () => {
        try {
          await leaveService.cancelLeave(leaveId);
          Toast.success("Leave request cancelled and quota balance restored.");
          Router.navigate("leave");
        } catch (e) {
          Toast.error(`Cancellation failed: ${e.message}`);
        }
      },
    });
  },

  // ---------------------------------------------------------------------------
  // 6. WORKFORCE LEAVE BALANCES & HISTORICAL/OLD LEAVES (MYSQL AUTHORITATIVE)
  // ---------------------------------------------------------------------------
  async renderBalancesTab() {
    let balances = [];
    let eligiblePlStaff = [];
    const currentYear = new Date().getFullYear();
    try {
      [balances, eligiblePlStaff] = await Promise.all([
        leaveService.getAllEmployeeBalances(currentYear),
        leaveService.getEligibleEmployeesPLHistory(currentYear)
      ]);
    } catch (e) {
      console.warn('Error fetching all balances:', e);
    }

    const totalEmployeesTracked = new Set(balances.map(b => b.employee_id)).size;
    const totalLeavesCredited = balances.reduce((acc, b) => acc + Number(b.total_credited || 0), 0);
    const totalLeavesUsed = balances.reduce((acc, b) => acc + Number(b.used || 0), 0);
    const totalLeavesAvailable = balances.reduce((acc, b) => acc + Number(b.available || 0), 0);

    return `
      <!-- Action Toolbar -->
      <div class="card p-4" style="margin-bottom: 20px;">
        <div class="flex items-center justify-between flex-wrap gap-4">
          <div>
            <h3 class="font-bold text-lg" style="margin: 0; color: var(--text-primary);">Workforce Leave Balances & Paid Leave Tracker</h3>
            <p class="text-secondary text-sm" style="margin: 2px 0 0 0;">
              Live Hostinger MySQL <code>leave_balances</code> ledger • Eligible employees, historical leaves taken (March–Present), and atomic balance tracking
            </p>
          </div>
          <div class="flex items-center gap-2 flex-wrap">
            <button class="btn btn-primary btn-sm" onclick="LeaveView.openRecordOldLeaveModal()">
              <svg width="15" height="15" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                <path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M12 4v16m8-8H4"/>
              </svg>
              <span>+ Record Paid Leave</span>
            </button>
            <button class="btn btn-secondary btn-sm" onclick="LeaveView.seedOfficialPLTracker()">
              <svg width="15" height="15" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                <path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M4 4v5h.582m15.356 2A8.001 8.001 0 004.582 9m0 0H9m11 11v-5h-.581m0 0a8.003 8.003 0 01-15.357-2m15.357 2H15"/>
              </svg>
              <span>Sync 12-Employee PL Tracker</span>
            </button>
            <button class="btn btn-secondary btn-sm" onclick="LeaveView.openBulkImportModal()">
              <svg width="15" height="15" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                <path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M7 16a4 4 0 01-.88-7.903A5 5 0 1115.9 6L16 6a5 5 0 011 9.9M9 19l3 3m0 0l3-3m-3 3V10"/>
              </svg>
              <span>Bulk Import</span>
            </button>
          </div>
        </div>
      </div>

      <!-- Quick KPI Strip -->
      <div class="kpi-grid" style="margin-bottom: 20px;">
        <div class="kpi-card">
          <div class="kpi-label">Eligible PL Employees</div>
          <div class="kpi-value">${eligiblePlStaff.length} Staff</div>
          <div class="kpi-subtitle">Tenure Eligible (Year ${currentYear})</div>
        </div>
        <div class="kpi-card">
          <div class="kpi-label">Total Credited Days</div>
          <div class="kpi-value">${totalLeavesCredited.toFixed(1)} Days</div>
          <div class="kpi-subtitle">Allocated Quota Across Team</div>
        </div>
        <div class="kpi-card">
          <div class="kpi-label">Total Leaves Taken</div>
          <div class="kpi-value text-warning" style="color: #d97706;">${totalLeavesUsed.toFixed(1)} Days</div>
          <div class="kpi-subtitle">March to Present</div>
        </div>
        <div class="kpi-card">
          <div class="kpi-label">Net Available Balance</div>
          <div class="kpi-value text-success" style="color: #16a34a;">${totalLeavesAvailable.toFixed(1)} Days</div>
          <div class="kpi-subtitle">Current Usable Pool</div>
        </div>
      </div>

      <!-- 1. PRIMARY: ELIGIBLE EMPLOYEES PAID LEAVE HISTORY & BALANCES -->
      <div class="card" style="margin-bottom: 24px;">
        <div class="card-header flex items-center justify-between" style="border-bottom: 1px solid var(--border-color, #e5e7eb);">
          <div>
            <h3 class="card-title font-bold" style="display: flex; items-center: center; gap: 8px;">
              <span>Official Paid Leave (PL) Eligible Employees & History</span>
              <span class="badge badge-primary font-bold">${eligiblePlStaff.length} Eligible</span>
            </h3>
            <div class="card-subtitle">
              Showing only employees eligible for paid leave with their leave history (March 2026 – Present) and live balances
            </div>
          </div>
          <div class="flex items-center gap-2">
            <button class="btn btn-primary btn-sm" onclick="LeaveView.openRecordOldLeaveModal()">
              + Record Paid Leave
            </button>
          </div>
        </div>

        <div class="table-responsive">
          <table class="data-table">
            <thead>
              <tr>
                <th style="width: 220px;">EMPLOYEE</th>
                <th style="width: 140px;">DOJ & ENTITLEMENT</th>
                <th>PAID LEAVES TAKEN (MARCH–OCTOBER 2026)</th>
                <th style="text-align: right; width: 110px;">USED</th>
                <th style="text-align: right; width: 120px;">REMAINING BAL</th>
                <th style="text-align: right; width: 140px;">ACTIONS</th>
              </tr>
            </thead>
            <tbody>
              ${eligiblePlStaff.length === 0 ? `
                <tr>
                  <td colspan="6" style="text-align: center; padding: 36px 20px;">
                    <p class="text-secondary text-sm">No eligible employees found or leave tracker uninitialized.</p>
                    <button class="btn btn-primary btn-sm" style="margin-top: 10px;" onclick="LeaveView.seedOfficialPLTracker()">Seed Official 12-Employee PL Tracker</button>
                  </td>
                </tr>
              ` : eligiblePlStaff.map(emp => {
                const leaves = emp.leaves || [];
                const avail = parseFloat(emp.available || 0);
                const used = parseFloat(emp.used || 0);
                const cred = parseFloat(emp.total_credited || 0);
                const dojFormatted = emp.date_of_joining ? new Date(emp.date_of_joining).toLocaleDateString('en-GB') : '—';

                return `
                  <tr>
                    <td>
                      <div class="flex items-center gap-2">
                        <div class="avatar avatar-sm font-bold" style="background: var(--primary-light, #e0f2fe); color: var(--primary, #0284c7);">
                          ${(emp.employee_name || 'E').slice(0, 2).toUpperCase()}
                        </div>
                        <div>
                          <div class="font-bold text-sm">${emp.employee_name}</div>
                          <div class="text-secondary text-xs">${emp.employee_code} • ${emp.department || 'Operations'}</div>
                        </div>
                      </div>
                    </td>
                    <td>
                      <div class="font-semibold text-sm">${cred.toFixed(1)} Days</div>
                      <div class="text-secondary text-xs">DOJ: ${dojFormatted}</div>
                    </td>
                    <td>
                      <div style="display: flex; flex-wrap: wrap; gap: 4px; max-width: 500px;">
                        ${leaves.length === 0 ? `
                          <span class="text-secondary text-xs" style="font-style: italic;">No paid leaves recorded yet</span>
                        ` : leaves.map(l => `
                          <span class="badge badge-neutral" style="font-size: 0.72rem; padding: 2px 6px; border-radius: 4px; border: 1px solid var(--border-color, #e2e8f0); white-space: nowrap;" title="${l.start_date === l.end_date ? l.start_date : l.start_date + ' to ' + l.end_date} (${l.days_count} day) - ${l.reason || 'Approved PL'}">
                            ${l.start_date.slice(5)} (${Number(l.days_count).toFixed(0)}d)
                          </span>
                        `).join('')}
                      </div>
                    </td>
                    <td style="text-align: right; font-weight: 700; color: #d97706;">
                      ${used.toFixed(1)} Days
                    </td>
                    <td style="text-align: right;">
                      <span class="badge ${avail > 0 ? 'badge-success' : 'badge-neutral'}" style="font-size: 0.85rem; font-weight: 700;">
                        ${avail.toFixed(1)} Days
                      </span>
                    </td>
                    <td style="text-align: right;">
                      <div class="flex items-center justify-end gap-1">
                        <button class="btn btn-xs btn-primary" onclick="LeaveView.openRecordOldLeaveModal('${emp.employee_id}')" title="Record Paid Leave">
                          + Record PL
                        </button>
                        <button class="btn btn-xs btn-secondary" onclick="LeaveView.openAdjustBalanceModal('${emp.employee_id}', '${emp.employee_code || ''}', '${(emp.employee_name || '').replace(/'/g, "\\'")}', '${emp.leave_type}', ${emp.year || currentYear}, ${cred}, ${used}, ${avail})" title="Edit Balance">
                          Edit
                        </button>
                      </div>
                    </td>
                  </tr>
                `;
              }).join('')}
            </tbody>
          </table>
        </div>
      </div>

      <!-- 2. SECONDARY: ALL WORKFORCE LEAVE BALANCES LEDGER -->
      <div class="card">
        <div class="card-header flex items-center justify-between">
          <div>
            <h3 class="card-title font-bold">All Workforce Leave Balances (${balances.length} Records)</h3>
            <div class="card-subtitle">Master ledger across all leave schemes in MySQL <code>leave_balances</code></div>
          </div>
          <div class="flex items-center gap-2">
            <input type="text" id="balance-search-input" class="form-control form-control-sm" placeholder="Search employee, code, dept..." oninput="LeaveView.filterBalancesTable(this.value)" style="width: 240px;" />
          </div>
        </div>

        <div class="table-responsive">
          <table class="data-table" id="leave-balances-table">
            <thead>
              <tr>
                <th>EMPLOYEE</th>
                <th>DEPARTMENT</th>
                <th>SCHEME / LEAVE TYPE</th>
                <th>YEAR</th>
                <th style="text-align: right;">TOTAL CREDITED</th>
                <th style="text-align: right;">USED (OLD LEAVES)</th>
                <th style="text-align: right;">AVAILABLE</th>
                <th>LAST UPDATED</th>
                <th style="text-align: right;">ACTIONS</th>
              </tr>
            </thead>
            <tbody>
              ${balances.length === 0 ? `
                <tr>
                  <td colspan="9" style="text-align: center; padding: 48px 24px;">
                    <div style="max-width: 480px; margin: 0 auto;">
                      <div style="display: flex; justify-content: center; margin-bottom: 12px; color: var(--text-muted);">
                        <svg width="42" height="42" fill="none" viewBox="0 0 24 24" stroke="currentColor"><path stroke-linecap="round" stroke-linejoin="round" stroke-width="1.5" d="M9 19v-6a2 2 0 00-2-2H5a2 2 0 00-2 2v6a2 2 0 002 2h2a2 2 0 002-2zm0 0V9a2 2 0 012-2h2a2 2 0 012 2v10m-6 0a2 2 0 002 2h2a2 2 0 002-2m0 0V5a2 2 0 012-2h2a2 2 0 012 2v14a2 2 0 01-2 2h-2a2 2 0 01-2-2z"/></svg>
                      </div>
                      <h4 class="font-bold text-base" style="margin-bottom: 6px;">MySQL <code>leave_balances</code> Table is Currently Empty</h4>
                      <p class="text-secondary text-sm" style="margin-bottom: 16px;">
                        No leave balance records exist in the database yet. Click below to automatically seed the official 12-employee PL Tracker (Max 12 PL), initialize standard quotas, or log historical leaves.
                      </p>
                      <div class="flex items-center justify-center gap-2 flex-wrap">
                        <button class="btn btn-primary btn-sm" onclick="LeaveView.seedOfficialPLTracker()">
                          <span>Seed Official 12-Employee PL Tracker</span>
                        </button>
                        <button class="btn btn-secondary btn-sm" onclick="LeaveView.openInitBalancesModal()">
                          <span>Initialize 12-Day Quotas</span>
                        </button>
                        <button class="btn btn-secondary btn-sm" onclick="LeaveView.openRecordOldLeaveModal()">
                          <span>+ Record Old Leave</span>
                        </button>
                      </div>
                    </div>
                  </td>
                </tr>
              ` : balances.map(b => `
                <tr>
                  <td>
                    <div class="flex items-center gap-2">
                      <div class="avatar avatar-sm font-bold" style="background: var(--primary-light, #e0f2fe); color: var(--primary, #0284c7);">
                        ${(b.employee_name || 'E').slice(0, 2).toUpperCase()}
                      </div>
                      <div>
                        <div class="font-bold text-sm">${b.employee_name || 'Unnamed Employee'}</div>
                        <div class="text-secondary text-xs">${b.employee_code || b.employee_id || '—'}</div>
                      </div>
                    </div>
                  </td>
                  <td>
                    <span class="badge badge-neutral">${b.department || 'Operations'}</span>
                  </td>
                  <td>
                    <span class="font-semibold text-sm">${b.leave_type || 'Paid Leave'}</span>
                  </td>
                  <td>
                    <span class="badge badge-primary">${b.year || currentYear}</span>
                  </td>
                  <td style="text-align: right; font-weight: 600;">
                    ${Number(b.total_credited || 0).toFixed(1)} Days
                  </td>
                  <td style="text-align: right; font-weight: 600; color: #d97706;">
                    ${Number(b.used || 0).toFixed(1)} Days
                  </td>
                  <td style="text-align: right; font-weight: 700; color: #16a34a;">
                    ${Number(b.available || 0).toFixed(1)} Days
                  </td>
                  <td class="text-secondary text-xs">
                    ${b.updated_at ? new Date(b.updated_at).toLocaleString() : '—'}
                  </td>
                  <td style="text-align: right;">
                    <div class="flex items-center justify-end gap-1">
                      <button class="btn btn-sm btn-secondary" onclick="LeaveView.openAdjustBalanceModal('${b.employee_id}', '${b.employee_code || ''}', '${(b.employee_name || '').replace(/'/g, "\\'")}', '${b.leave_type}', ${b.year || currentYear}, ${b.total_credited || 12}, ${b.used || 0}, ${b.available || 12})" title="Adjust Balance">
                        Edit Balance
                      </button>
                      <button class="btn btn-sm btn-secondary" onclick="LeaveView.openRecordOldLeaveModal('${b.employee_id}')" title="Log Past / Old Leave">
                        + Old Leave
                      </button>
                    </div>
                  </td>
                </tr>
              `).join('')}
            </tbody>
          </table>
        </div>
      </div>
    `;
  },

  openInitBalancesModal() {
    ModalManager.openModal({
      id: "init-balances-modal",
      title: "Initialize 2026 Leave Quotas",
      subtitle: "Seed standard annual leave balance ledgers in MySQL for all active employees",
      contentHtml: `
        <div style="background: rgba(59, 130, 246, 0.08); border-left: 4px solid var(--primary); padding: 12px; border-radius: 4px; margin-bottom: 16px;">
          <p class="text-sm font-semibold" style="margin: 0; color: var(--primary);">
            This will populate MySQL table <code>leave_balances</code> for all active workforce members.
          </p>
          <p class="text-xs text-secondary" style="margin: 4px 0 0 0;">
            Existing balances will be preserved without resetting any past recorded leaves.
          </p>
        </div>

        <div class="form-row">
          <div class="col-6 form-group">
            <label class="form-label required">Calendar Year</label>
            <input type="number" id="init-bal-year" class="form-control" value="2026" min="2024" max="2030" required />
          </div>
          <div class="col-6 form-group">
            <label class="form-label required">Leave Scheme</label>
            <select id="init-bal-type" class="form-control">
              <option value="Paid Leave (PL)" selected>Paid Leave (PL) — Official 12-Day Scheme</option>
              <option value="Casual Leave">Casual Leave (CL)</option>
              <option value="Sick Leave">Sick Leave (SL)</option>
              <option value="Earned Leave">Earned Leave (EL)</option>
            </select>
          </div>
        </div>

        <div class="form-group">
          <label class="form-label required">Standard Annual Quota (Days)</label>
          <input type="number" id="init-bal-days" class="form-control" value="12" min="1" max="365" step="0.5" required />
          <div class="form-hint">Diallo standard policy allocates 12 Paid Leaves annually (1 day accrued per month, max 12).</div>
        </div>
      `,
      footerHtml: `
        <button class="btn btn-secondary" onclick="ModalManager.closeModal()">Cancel</button>
        <button class="btn btn-primary" onclick="LeaveView.submitInitBalances()">Initialize Quotas in MySQL</button>
      `
    });
  },

  async submitInitBalances() {
    const year = parseInt(document.getElementById('init-bal-year')?.value || '2026', 10);
    const leaveType = document.getElementById('init-bal-type')?.value || 'Paid Leave (PL)';
    const days = parseFloat(document.getElementById('init-bal-days')?.value || '12');

    try {
      if (typeof Toast !== 'undefined') Toast.info('Seeding workforce leave balances into MySQL...');
      const res = await leaveService.initAllBalances(year, days, leaveType);
      if (typeof Toast !== 'undefined') Toast.success(res.message || 'Leave balances initialized successfully!');
      ModalManager.closeModal();
      this.switchTab('balances');
    } catch (err) {
      if (typeof Toast !== 'undefined') Toast.error(`Initialization failed: ${err.message}`);
    }
  },

  async openRecordOldLeaveModal(preSelectedEmployeeId = null) {
    let employees = [];
    try {
      employees = await employeeService.getEmployees();
    } catch (_) {}

    ModalManager.openModal({
      id: "record-old-leave-modal",
      title: "Record Old / Historical Leave",
      subtitle: "Log past leave taken before HRMS deployment (Auto-Approved & Deducted)",
      contentHtml: `
        <div class="form-group">
          <label class="form-label required">Employee</label>
          <select id="old-leave-emp" class="form-control" required>
            <option value="">-- Select Employee --</option>
            ${employees.map(e => `
              <option value="${e.id}" ${preSelectedEmployeeId === e.id ? 'selected' : ''}>
                ${e.fullName || e.name} (${e.employeeCode || e.id}) • ${e.department || 'Operations'}
              </option>
            `).join('')}
          </select>
        </div>

        <div class="form-row">
          <div class="col-6 form-group">
            <label class="form-label required">Leave Type</label>
            <select id="old-leave-type" class="form-control">
              <option value="Paid Leave" selected>Paid Leave (PL)</option>
              <option value="Casual Leave">Casual Leave (CL)</option>
              <option value="Sick Leave">Sick Leave (SL)</option>
              <option value="Unpaid Leave (LWP)">Unpaid Leave (Loss of Pay)</option>
            </select>
          </div>
          <div class="col-6 form-group">
            <label class="form-label required">Number of Days Taken</label>
            <input type="number" id="old-leave-days" class="form-control" value="1.0" min="0.5" max="365" step="0.5" required />
          </div>
        </div>

        <div class="form-row">
          <div class="col-6 form-group">
            <label class="form-label required">Start Date</label>
            <input type="date" id="old-leave-start" class="form-control" required />
          </div>
          <div class="col-6 form-group">
            <label class="form-label required">End Date</label>
            <input type="date" id="old-leave-end" class="form-control" required />
          </div>
        </div>

        <div class="form-group">
          <label class="form-label required">Reason / Notes</label>
          <input type="text" id="old-leave-reason" class="form-control" value="Historical leave taken prior to HRMS" required />
        </div>

        <div class="form-group">
          <label class="form-label">Recorded & Approved By</label>
          <input type="text" id="old-leave-approved-by" class="form-control" value="${AuthGuard.userProfile?.displayName || 'HR Admin'}" />
        </div>
      `,
      footerHtml: `
        <button class="btn btn-secondary" onclick="ModalManager.closeModal()">Cancel</button>
        <button class="btn btn-primary" onclick="LeaveView.submitRecordOldLeave()">Record & Deduct from Balance</button>
      `
    });

    // Auto-sync start and end date default
    const todayStr = new Date().toISOString().slice(0, 10);
    const sEl = document.getElementById('old-leave-start');
    const eEl = document.getElementById('old-leave-end');
    if (sEl) sEl.value = todayStr;
    if (eEl) eEl.value = todayStr;
  },

  async submitRecordOldLeave() {
    const empId = document.getElementById('old-leave-emp')?.value;
    const leaveType = document.getElementById('old-leave-type')?.value || 'Paid Leave';
    const days = parseFloat(document.getElementById('old-leave-days')?.value || '1');
    const startDate = document.getElementById('old-leave-start')?.value;
    const endDate = document.getElementById('old-leave-end')?.value || startDate;
    const reason = document.getElementById('old-leave-reason')?.value || 'Historical leave';
    const approvedBy = document.getElementById('old-leave-approved-by')?.value || 'HR Admin';

    if (!empId || !startDate) {
      if (typeof Toast !== 'undefined') Toast.error('Please select an employee and date.');
      return;
    }

    try {
      const res = await leaveService.recordOldLeave({
        employee_id: empId,
        leave_type: leaveType,
        days_count: days,
        start_date: startDate,
        end_date: endDate,
        reason: reason,
        approved_by: approvedBy
      });
      if (typeof Toast !== 'undefined') Toast.success(res.message || 'Historical leave recorded successfully.');
      ModalManager.closeModal();
      this.switchTab('balances');
    } catch (err) {
      if (typeof Toast !== 'undefined') Toast.error(`Failed to record leave: ${err.message}`);
    }
  },

  openAdjustBalanceModal(empId, empCode, empName, leaveType, year, credited, used, available) {
    ModalManager.openModal({
      id: "adjust-balance-modal",
      title: `Adjust Leave Balance`,
      subtitle: `${empName} (${empCode || empId}) • Year ${year}`,
      contentHtml: `
        <div class="form-group">
          <label class="form-label">Employee</label>
          <input type="text" class="form-control" value="${empName} (${empCode || empId})" disabled />
          <input type="hidden" id="adj-emp-id" value="${empId}" />
          <input type="hidden" id="adj-year" value="${year}" />
        </div>

        <div class="form-group">
          <label class="form-label required">Leave Scheme</label>
          <input type="text" id="adj-leave-type" class="form-control" value="${leaveType || 'Paid Leave'}" />
        </div>

        <div class="form-row">
          <div class="col-4 form-group">
            <label class="form-label required">Total Credited</label>
            <input type="number" id="adj-credited" class="form-control" value="${credited}" min="0" max="365" step="0.5" oninput="LeaveView.recalcAdjustAvailable()" required />
          </div>
          <div class="col-4 form-group">
            <label class="form-label required">Used / Old Leaves</label>
            <input type="number" id="adj-used" class="form-control" value="${used}" min="0" max="365" step="0.5" oninput="LeaveView.recalcAdjustAvailable()" required />
          </div>
          <div class="col-4 form-group">
            <label class="form-label required">Net Available</label>
            <input type="number" id="adj-available" class="form-control font-bold" style="color: #16a34a;" value="${available}" min="0" max="365" step="0.5" required />
          </div>
        </div>
        <div class="form-hint">Available balance updates automatically as Total Credited minus Used. You can also manually override it if needed.</div>
      `,
      footerHtml: `
        <button class="btn btn-secondary" onclick="ModalManager.closeModal()">Cancel</button>
        <button class="btn btn-primary" onclick="LeaveView.submitAdjustBalance()">Save to MySQL Ledger</button>
      `
    });
  },

  recalcAdjustAvailable() {
    const c = parseFloat(document.getElementById('adj-credited')?.value || '0');
    const u = parseFloat(document.getElementById('adj-used')?.value || '0');
    const availEl = document.getElementById('adj-available');
    if (availEl) {
      availEl.value = Math.max(0, c - u).toFixed(1);
    }
  },

  async submitAdjustBalance() {
    const empId = document.getElementById('adj-emp-id')?.value;
    const year = parseInt(document.getElementById('adj-year')?.value || '2026', 10);
    const leaveType = document.getElementById('adj-leave-type')?.value || 'Paid Leave';
    const credited = parseFloat(document.getElementById('adj-credited')?.value || '0');
    const used = parseFloat(document.getElementById('adj-used')?.value || '0');
    const available = parseFloat(document.getElementById('adj-available')?.value || '0');

    try {
      const res = await leaveService.setEmployeeBalance({
        employee_id: empId,
        leave_type: leaveType,
        year: year,
        total_credited: credited,
        used: used,
        available: available
      });
      if (typeof Toast !== 'undefined') Toast.success(res.message || 'Leave balance updated successfully.');
      ModalManager.closeModal();
      this.switchTab('balances');
    } catch (err) {
      if (typeof Toast !== 'undefined') Toast.error(`Update failed: ${err.message}`);
    }
  },

  openBulkImportModal() {
    ModalManager.openModal({
      id: "bulk-import-modal",
      title: "Bulk Import Employee Leave Balances",
      subtitle: "Paste or enter rows: EmployeeCode, CreditedDays, UsedDays, AvailableDays",
      contentHtml: `
        <div class="form-row">
          <div class="col-6 form-group">
            <label class="form-label required">Calendar Year</label>
            <input type="number" id="bulk-year" class="form-control" value="2026" />
          </div>
          <div class="col-6 form-group">
            <label class="form-label required">Leave Scheme</label>
            <input type="text" id="bulk-type" class="form-control" value="Paid Leave (PL)" />
          </div>
        </div>

        <div class="form-group">
          <label class="form-label required">Paste Rows (CSV or Comma / Tab Separated)</label>
          <textarea id="bulk-rows" class="form-control font-mono" rows="8" placeholder="D02122, 12, 12, 0&#10;D02119, 12, 7, 5&#10;D03592, 12, 10, 2&#10;D04677, 12, 7, 5"></textarea>
          <div class="form-hint">Format per line: <code>EmployeeCode, TotalCredited, UsedDays, AvailableDays</code></div>
        </div>
      `,
      footerHtml: `
        <button class="btn btn-secondary" onclick="ModalManager.closeModal()">Cancel</button>
        <button class="btn btn-primary" onclick="LeaveView.submitBulkImport()">Import to MySQL</button>
      `
    });
  },

  async submitBulkImport() {
    const raw = document.getElementById('bulk-rows')?.value || '';
    const year = parseInt(document.getElementById('bulk-year')?.value || '2026', 10);
    const leaveType = document.getElementById('bulk-type')?.value || 'Paid Leave (PL)';

    const lines = raw.split('\n').map(l => l.trim()).filter(l => l.length > 0 && !l.toLowerCase().startsWith('employee'));
    if (lines.length === 0) {
      if (typeof Toast !== 'undefined') Toast.error('Please enter at least one row of employee balance data.');
      return;
    }

    const records = [];
    lines.forEach(line => {
      const parts = line.split(/[,\t]+/).map(p => p.trim());
      if (parts.length >= 1) {
        const code = parts[0];
        const credited = parts.length >= 2 ? parseFloat(parts[1]) : 12.0;
        const used = parts.length >= 3 ? parseFloat(parts[2]) : 0.0;
        const avail = parts.length >= 4 ? parseFloat(parts[3]) : Math.max(0, credited - used);
        records.push({
          employee_code: code,
          leave_type: leaveType,
          year: year,
          total_credited: credited,
          used: used,
          available: avail
        });
      }
    });

    try {
      if (typeof Toast !== 'undefined') Toast.info(`Importing ${records.length} employee balances...`);
      const res = await leaveService.bulkImportBalances(records);
      if (typeof Toast !== 'undefined') Toast.success(res.message || 'Balances imported successfully!');
      ModalManager.closeModal();
      this.switchTab('balances');
    } catch (err) {
      if (typeof Toast !== 'undefined') Toast.error(`Bulk import failed: ${err.message}`);
    }
  },

  async seedOfficialPLTracker() {
    try {
      if (typeof Toast !== 'undefined') Toast.info('Seeding 12-employee official PL tracker into MySQL...');
      const res = await leaveService.seedOfficialPLTracker();
      if (typeof Toast !== 'undefined') Toast.success(res.message || 'Official PL Tracker seeded successfully!');
      this.switchTab('balances');
    } catch (err) {
      if (typeof Toast !== 'undefined') Toast.error(`Seeding failed: ${err.message}`);
    }
  },

  filterBalancesTable(term) {
    const table = document.getElementById('leave-balances-table');
    if (!table) return;
    const trs = table.querySelectorAll('tbody tr');
    const q = term.toLowerCase().trim();
    trs.forEach(tr => {
      tr.style.display = q === '' || tr.textContent.toLowerCase().includes(q) ? '' : 'none';
    });
  },
};

window.LeaveView = LeaveView;
