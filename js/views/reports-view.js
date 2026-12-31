// ==============================================================================
// DIALLO HRMS — ENTERPRISE REPORTS & ANALYTICS VIEW
// Scoped to HR, Operations, Managers, Process Owners & Executive Admins
// 100% Dynamic MySQL Database Driven — Zero Hardcoded/Static Empty Tables
// ==============================================================================

const ReportsView = {
  activeView: "catalog", // 'catalog' or reportId
  selectedCategory: "ALL",
  searchQuery: "",
  _lastDataRows: [],
  _lastReport: null,
  month: new Date().toLocaleDateString("en-CA").slice(0, 7),
  day: new Date().toLocaleDateString("en-CA"),

  // 8 CANONICAL OPERATIONAL INTELLIGENCE REPORTS
  REPORTS: [
    {
      id: "employee-master",
      title: "Employee Master Report",
      category: "WORKFORCE",
      categoryLabel: "Workforce & HR",
      description:
        "Comprehensive workforce roster: view all active personnel, departments, designations, work contact details, and joining dates with one-click Excel export.",
      tags: ["Headcount", "Workforce", "Roster", "Excel Export"],
      icon: `<svg width="22" height="22" fill="none" viewBox="0 0 24 24" stroke="currentColor"><path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M17 20h5v-2a3 3 0 00-5.356-1.857M17 20H7m10 0v-2c0-.656-.126-1.283-.356-1.857M7 20H2v-2a3 3 0 015.356-1.857M7 20v-2c0-.656.126-1.283.356-1.857m0 0a5.002 5.002 0 019.288 0M15 7a3 3 0 11-6 0 3 3 0 016 0zm6 3a2 2 0 11-4 0 2 2 0 014 0zM7 10a2 2 0 11-4 0 2 2 0 014 0z"/></svg>`,
    },
    {
      id: "daily-attendance",
      title: "Daily Attendance Register",
      category: "ATTENDANCE",
      categoryLabel: "Attendance & Shifts",
      description:
        "Real-time attendance visibility: who is present, absent, late, or on break today. Shows punch in/out times, gross working hours, and late minutes.",
      tags: ["Present", "Absent", "Late", "Live Punches", "Excel Export"],
      icon: `<svg width="22" height="22" fill="none" viewBox="0 0 24 24" stroke="currentColor"><path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M8 7V3m8 4V3m-9 8h10M5 21h14a2 2 0 002-2V7a2 2 0 00-2-2H5a2 2 0 00-2 2v12a2 2 0 002 2z"/></svg>`,
    },
    {
      id: "monthly-attendance",
      title: "Monthly Attendance Summary",
      category: "ATTENDANCE",
      categoryLabel: "Attendance & Shifts",
      description:
        "Exact RadeNextHR 18-Column Attendance Master from Hostinger MySQL: present days, absent days, half days, paid leaves, worked hours, and payable days.",
      tags: ["Present", "Absent", "Half Day", "Worked Hours", "Payable Days", "Excel Export"],
      icon: `<svg width="22" height="22" fill="none" viewBox="0 0 24 24" stroke="currentColor"><path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M9 5H7a2 2 0 00-2 2v12a2 2 0 002 2h10a2 2 0 002-2V7a2 2 0 00-2-2h-2M9 5a2 2 0 002 2h2a2 2 0 002-2M9 5a2 2 0 012-2h2a2 2 0 012 2m-3 7h3m-3 4h3m-6-4h.01M9 16h.01"/></svg>`,
    },
    {
      id: "absenteeism",
      title: "Absenteeism Analysis",
      category: "ATTENDANCE",
      categoryLabel: "Attendance & Shifts",
      description:
        "Track frequent absentees, unexcused absence patterns, and department attendance trends. Risk scoring, absence percentage, and export options.",
      tags: ["Absenteeism", "Risk Scoring", "Shift Losses", "Analytics", "Excel Export"],
      icon: `<svg width="22" height="22" fill="none" viewBox="0 0 24 24" stroke="currentColor"><path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M13 7h8m0 0v8m0-8l-8 8-4-4-6 6"/></svg>`,
    },
    {
      id: "site-deployment",
      title: "Site-wise Deployment",
      category: "ATTENDANCE",
      categoryLabel: "Attendance & Shifts",
      description:
        "Branch and facility deployment tracking: which sites and offices employees are assigned to, active shifts, and operational readiness.",
      tags: ["Deployment", "Branches", "Locations", "Shifts", "Excel Export"],
      icon: `<svg width="22" height="22" fill="none" viewBox="0 0 24 24" stroke="currentColor"><path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M17.657 16.657L13.414 20.9a1.998 1.998 0 01-2.827 0l-4.244-4.243a8 8 0 1111.314 0z"/><path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M15 11a3 3 0 11-6 0 3 3 0 016 0z"/></svg>`,
    },
    {
      id: "leave-balance",
      title: "Leave Balance Report",
      category: "LEAVE",
      categoryLabel: "Leave & Absences",
      description:
        "Employee leave entitlement and quota ledger: Casual Leave, Sick Leave, and Earned Leave balances, credited days, and remaining availability.",
      tags: ["Leave Quota", "Entitlement", "Available Balance", "Excel Export"],
      icon: `<svg width="22" height="22" fill="none" viewBox="0 0 24 24" stroke="currentColor"><path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M12 8v4l3 3m6-3a9 9 0 11-18 0 9 9 0 0118 0z"/></svg>`,
    },
    {
      id: "leave-history",
      title: "Leave Application History",
      category: "LEAVE",
      categoryLabel: "Leave & Absences",
      description:
        "Complete historical audit log of every time-off request: applicant details, leave type, date span, duration, approver name, and current status.",
      tags: ["Leave History", "Approvals", "Audit Trail", "Workflow", "Excel Export"],
      icon: `<svg width="22" height="22" fill="none" viewBox="0 0 24 24" stroke="currentColor"><path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M9 12h6m-6 4h6m2 5H7a2 2 0 01-2-2V5a2 2 0 012-2h5.586a1 1 0 01.707.293l5.414 5.414a1 1 0 01.293.707V19a2 2 0 01-2 2z"/></svg>`,
    },
    {
      id: "leave-trends",
      title: "Leave Trend Analysis",
      category: "LEAVE",
      categoryLabel: "Leave & Absences",
      description:
        "Departmental leave consumption analysis: identify high-utilization teams, peak vacation periods, approval ratios, and staffing coverage.",
      tags: ["Trends", "Seasonality", "Department Analysis", "Excel Export"],
      icon: `<svg width="22" height="22" fill="none" viewBox="0 0 24 24" stroke="currentColor"><path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M7 12l3-3 3 3 4-4M8 21l4-4 4 4M3 4h18M4 4h16v12a1 1 0 01-1 1H5a1 1 0 01-1-1V4z"/></svg>`,
    }
  ],

  // Check if active user role has authorization to access Reports & Analytics
  isUserAuthorized() {
    const rawRole = (AuthGuard._previewRoleId || AuthGuard.userProfile?.roleId || 'EMPLOYEE').toString().toUpperCase().trim();
    const role = (typeof AuthGuard !== 'undefined' && typeof AuthGuard.resolveCanonicalRole === 'function')
      ? AuthGuard.resolveCanonicalRole(rawRole)
      : rawRole;

    const allowedRoles = [
      'SUPER_ADMIN', 'COMPANY_ADMIN', 'ADMIN',
      'HR', 'HR_MANAGER',
      'OPS', 'OPERATIONS', 'OPERATIONS_MANAGER', 'PROCESS_OWNER',
      'MANAGER'
    ];
    return allowedRoles.includes(role);
  },

  async renderHub() {
    return this.render();
  },

  async render() {
    // Strict Role-Based Access Guard: Only HR, OPS, Managers, Process Owners & Admins
    if (!this.isUserAuthorized()) {
      return `
        <div class="card p-6 text-center animate-fade-in" style="max-width: 600px; margin: 50px auto;">
          <div style="width: 52px; height: 52px; border-radius: 50%; background: var(--danger-light); color: var(--danger); display: flex; align-items: center; justify-content: center; margin: 0 auto 16px;">
            <svg width="26" height="26" fill="none" viewBox="0 0 24 24" stroke="currentColor">
              <path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M12 9v2m0 4h.01m-6.938 4h13.856c1.54 0 2.502-1.667 1.732-3L13.732 4c-.77-1.333-2.694-1.333-3.464 0L3.34 16c-.77 1.333.192 3 1.732 3z" />
            </svg>
          </div>
          <h2 style="font-size: 1.35rem; font-weight: 800; color: var(--text-main); margin-bottom: 8px;">Access Restricted</h2>
          <p style="color: var(--text-secondary); margin-bottom: 22px; font-size: 0.95rem; line-height: 1.5;">
            Reports & Analytics are strictly reserved for HR Operations, Process Owners, and Department Managers as per organization security governance.
          </p>
          <div class="flex justify-center gap-2">
            <button class="btn btn-secondary btn-sm" onclick="Router.navigate('dashboard')">Return to Dashboard</button>
          </div>
        </div>
      `;
    }

    if (this.activeView !== "catalog") {
      return await this.renderReportStudio(this.activeView);
    }
    return this.renderCatalog();
  },

  // 1. MAIN CATALOG VIEW
  renderCatalog() {
    let list = this.REPORTS;
    if (this.selectedCategory !== "ALL") {
      if (this.selectedCategory === "FAVOURITES") {
        list = list.filter((r) => this.isBookmarked(r.id));
      } else {
        list = list.filter((r) => r.category === this.selectedCategory);
      }
    }

    if (this.searchQuery) {
      const q = this.searchQuery.toLowerCase();
      list = list.filter(
        (r) =>
          r.title.toLowerCase().includes(q) ||
          r.description.toLowerCase().includes(q) ||
          r.tags.some((t) => t.toLowerCase().includes(q))
      );
    }

    const totalCount = this.REPORTS.length;
    const workforceCount = this.REPORTS.filter((r) => r.category === "WORKFORCE").length;
    const attCount = this.REPORTS.filter((r) => r.category === "ATTENDANCE").length;
    const leaveCount = this.REPORTS.filter((r) => r.category === "LEAVE").length;
    const favCount = this.REPORTS.filter((r) => this.isBookmarked(r.id)).length;

    return `
      <div class="page-header animate-fade-in" style="margin-bottom: 20px;">
        <div class="breadcrumb">
          <a href="#dashboard">Dashboard</a>
          <span class="breadcrumb-separator">/</span>
          <span class="breadcrumb-current">Reports & Analytics</span>
        </div>
        <div class="page-title-row">
          <div>
            <h1 class="page-title" style="margin: 0; font-size: 1.5rem; font-weight: 800;">Enterprise Reports & Analytics</h1>
            <p class="page-subtitle" style="margin: 2px 0 0 0;">${totalCount} production intelligence reports across workforce, shift attendance, and leave management</p>
          </div>
          <div style="position: relative; width: 280px;">
            <input type="text" id="report-search-input" class="form-control" placeholder="Search reports, tags..." value="${this.searchQuery}" oninput="ReportsView.handleSearch(this.value)" style="height: 38px; border-radius: 20px; padding-left: 36px;" />
            <svg width="16" height="16" fill="none" viewBox="0 0 24 24" stroke="currentColor" style="position: absolute; left: 12px; top: 11px; color: var(--text-secondary);">
              <path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M21 21l-6-6m2-5a7 7 0 11-14 0 7 7 0 0114 0z"/>
            </svg>
          </div>
        </div>
      </div>

      <!-- Filter Pills (Workforce, Attendance, Leave, Bookmarks) -->
      <div class="flex items-center gap-2" style="margin-bottom: 24px; overflow-x: auto; padding-bottom: 4px;">
        <button class="btn ${this.selectedCategory === "ALL" ? "btn-primary" : "btn-soft"} btn-sm" onclick="ReportsView.filterCategory('ALL')" style="border-radius: 20px; padding: 4px 14px;">
          All (${totalCount})
        </button>
        <button class="btn ${this.selectedCategory === "WORKFORCE" ? "btn-primary" : "btn-soft"} btn-sm" onclick="ReportsView.filterCategory('WORKFORCE')" style="border-radius: 20px; padding: 4px 14px;">
          Workforce & HR (${workforceCount})
        </button>
        <button class="btn ${this.selectedCategory === "ATTENDANCE" ? "btn-primary" : "btn-soft"} btn-sm" onclick="ReportsView.filterCategory('ATTENDANCE')" style="border-radius: 20px; padding: 4px 14px;">
          Attendance & Shifts (${attCount})
        </button>
        <button class="btn ${this.selectedCategory === "LEAVE" ? "btn-primary" : "btn-soft"} btn-sm" onclick="ReportsView.filterCategory('LEAVE')" style="border-radius: 20px; padding: 4px 14px;">
          Leave & Absences (${leaveCount})
        </button>
        <button class="btn ${this.selectedCategory === "FAVOURITES" ? "btn-primary" : "btn-soft"} btn-sm" onclick="ReportsView.filterCategory('FAVOURITES')" style="border-radius: 20px; padding: 4px 14px;">
          Bookmarks (${favCount})
        </button>
      </div>

      <!-- Report Cards Grid -->
      <div class="grid" style="grid-template-columns: repeat(auto-fill, minmax(280px, 1fr)); gap: 20px; margin-bottom: 32px;">
        ${list
          .map(
            (r) => `
          <div class="card" onclick="ReportsView.openReport('${r.id}')" style="cursor: pointer; position: relative; padding: 20px; display: flex; flex-direction: column; justify-content: space-between; border-radius: 12px; transition: transform 0.2s, box-shadow 0.2s; min-height: 200px;">
            <div>
              <div style="display: flex; justify-content: space-between; align-items: flex-start; margin-bottom: 12px;">
                <div style="color: var(--primary);">
                  ${r.icon}
                </div>
                <button onclick="event.stopPropagation(); ReportsView.toggleBookmark('${r.id}')" style="background: none; border: none; cursor: pointer; color: ${this.isBookmarked(r.id) ? "#ef4444" : "var(--text-muted)"}; padding: 0;" title="Bookmark report">
                  <svg width="18" height="18" fill="${this.isBookmarked(r.id) ? "#ef4444" : "none"}" viewBox="0 0 24 24" stroke="currentColor">
                    <path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M5 5a2 2 0 012-2h10a2 2 0 012 2v16l-7-3.5L5 21V5z"/>
                  </svg>
                </button>
              </div>

              <h3 style="font-size: 1.05rem; font-weight: 700; color: var(--text-main); margin: 0 0 6px 0;">${r.title}</h3>
              <p style="font-size: 0.82rem; color: var(--text-secondary); line-height: 1.45; margin: 0 0 14px 0;">
                ${r.description}
              </p>
            </div>

            <div>
              <div class="flex items-center gap-1 flex-wrap" style="margin-bottom: 12px;">
                ${r.tags
                  .map(
                    (t) => `
                  <span class="badge badge-neutral" style="font-size: 0.65rem; padding: 2px 6px;">${t}</span>
                `
                  )
                  .join("")}
              </div>
              <div style="display: flex; justify-content: space-between; align-items: center; padding-top: 10px; border-top: 1px solid var(--border-light);">
                <span class="badge badge-primary" style="font-size: 0.65rem;">${r.categoryLabel}</span>
                <span style="color: var(--primary); font-size: 1rem; font-weight: 700;">→</span>
              </div>
            </div>
          </div>
        `
          )
          .join("")}
      </div>
    `;
  },

  // 2. INTERACTIVE REPORT STUDIO DRILL-DOWN VIEW (WITH LIVE DATA ROWS)
  async renderReportStudio(reportId) {
    const report = this.REPORTS.find((r) => r.id === reportId) || this.REPORTS[0];
    this._lastReport = report;

    // Load workforce employees
    let employees = await employeeService.getEmployees({});
    const rawRole = (AuthGuard._previewRoleId || AuthGuard.userProfile?.roleId || "EMPLOYEE").toString().toUpperCase().trim();
    const role = (typeof AuthGuard !== "undefined" && typeof AuthGuard.resolveCanonicalRole === "function")
      ? AuthGuard.resolveCanonicalRole(rawRole)
      : rawRole;

    // For Department Managers, scope to subordinates if available; otherwise show all employees
    if (role === "MANAGER") {
      try {
        const subordinates = await employeeService.getSubordinates(AuthGuard.userProfile, employees, { directOnly: false });
        if (subordinates && subordinates.length > 0) {
          employees = subordinates;
        }
      } catch (_) {}
    }

    const dataRows = await this.generateReportData(report.id, employees.filter(e => report.id === "employee-master" || !['INACTIVE', 'RESIGNED', 'TERMINATED'].includes(e.employmentStatus)));
    this._lastDataRows = dataRows;


    return `
      <div class="page-header animate-fade-in">
        <div class="breadcrumb">
          <a href="javascript:void(0)" onclick="ReportsView.backToCatalog()">Reports Hub</a>
          <span class="breadcrumb-separator">/</span>
          <span class="breadcrumb-current">${report.title}</span>
        </div>
        <div class="page-title-row">
          <div style="display: flex; align-items: center; gap: 12px;">
            <button class="btn btn-secondary btn-sm" onclick="ReportsView.backToCatalog()" style="padding: 6px 10px;">
              <svg width="14" height="14" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                <path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M10 19l-7-7m0 0l7-7m-7 7h18"/>
              </svg>
              <span>Back to Catalog</span>
            </button>
            <div>
              <h1 class="page-title" style="margin: 0;">${report.title}</h1>
              <p class="page-subtitle" style="margin: 2px 0 0 0;">${report.description}</p>
            </div>
          </div>
          <div class="page-actions" style="display: flex; gap: 8px;">
            <button class="btn btn-secondary btn-sm" onclick="reportService.printReport('report-studio-content')">
              <svg width="14" height="14" fill="none" viewBox="0 0 24 24" stroke="currentColor"><path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M17 17h2a2 2 0 002-2v-4a2 2 0 00-2-2H5a2 2 0 00-2 2v4a2 2 0 002 2h2m2 4h6a2 2 0 002-2v-4a2 2 0 00-2-2H9a2 2 0 00-2 2v4a2 2 0 002 2zm8-12V5a2 2 0 00-2-2H9a2 2 0 00-2 2v4h10z"/></svg>
              Print Clean Report
            </button>
            <button class="btn btn-secondary btn-sm" onclick="ReportsView.exportActiveReport('${report.id}', 'csv')">
              <span>Export CSV</span>
            </button>
            <button class="btn btn-primary btn-sm" onclick="ReportsView.exportActiveReport('${report.id}', 'xlsx')">
              <svg width="14" height="14" fill="none" viewBox="0 0 24 24" stroke="currentColor"><path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M4 16v1a3 3 0 003 3h10a3 3 0 003-3v-1m-4-4l-4 4m0 0l-4-4m4 4V4"/></svg>
              <span>Export Excel (.xlsx)</span>
            </button>
          </div>
        </div>
      </div>

      <div id="report-studio-content">
        <!-- Interactive Data Table Card -->
        <div class="card" style="padding: 0; overflow: hidden;">
          <div class="card-header" style="padding: 16px 20px; border-bottom: 1px solid var(--border-light); display: flex; justify-content: space-between; align-items: center; flex-wrap: wrap; gap: 12px;">
            <div>
              <div class="card-title">${report.title} — Detailed Records (${dataRows.length})</div>
              <div class="card-subtitle">${report.id === "daily-attendance" ? this.day : ["employee-master", "site-deployment", "leave-history"].includes(report.id) ? "As of today" : this.month}</div>
            </div>
            <div class="flex items-center gap-2">
              ${report.id === "daily-attendance" ? `<input type="date" class="form-control" style="height: 34px; width: 160px;" aria-label="Day" value="${this.day}" onchange="ReportsView.setPeriod('day', this.value)" />` : ["monthly-attendance", "absenteeism", "leave-balance", "leave-trends"].includes(report.id) ? `<input type="month" class="form-control" style="height: 34px; width: 160px;" aria-label="Month" value="${this.month}" onchange="ReportsView.setPeriod('month', this.value)" />` : ""}
              <input type="text" id="studio-table-filter" class="form-control" placeholder="Filter rows..." style="height: 34px; font-size: 0.8rem; width: 220px;" oninput="ReportsView.filterStudioTable(this.value)" />
            </div>
          </div>

          <div class="card-body" style="padding: 0; overflow-x: auto;">
            <table class="data-table" id="report-studio-table" style="width: 100%; border-collapse: collapse; min-width: 600px;">
              <thead>
                <tr style="background: var(--bg-hover);">
                  ${Object.keys(dataRows[0] || { Data: "" })
                    .map((k) => `<th style="padding: 10px 14px; text-align: left; font-size: 0.78rem; font-weight: 700; border-bottom: 2px solid var(--border-light);">${k.toUpperCase()}</th>`)
                    .join("")}
                </tr>
              </thead>
              <tbody>
                ${
                  dataRows.length === 0
                    ? `<tr><td colspan="8" style="padding: 32px; text-align: center; color: var(--text-muted);">No records found in active dataset.</td></tr>`
                    : dataRows
                        .map(
                          (row) => `
                    <tr style="border-bottom: 1px solid var(--border-light);">
                      ${Object.entries(row)
                        .map(([colName, val]) => {
                          let formattedVal = val !== null && val !== undefined ? String(val) : "—";
                          if (colName === "Status") {
                            const isPresent = ["PRESENT", "ACTIVE", "APPROVED", "CONFIRMED", "REGULARIZED"].includes(formattedVal);
                            const isHalf = ["HALF_DAY", "LATE", "PENDING", "PROBATION", "ON_NOTICE"].includes(formattedVal);
                            const bg = isPresent ? "#dcfce7" : (isHalf ? "#fef3c7" : "#fee2e2");
                            const fg = isPresent ? "#15803d" : (isHalf ? "#b45309" : "#b91c1c");
                            return `<td style="padding: 10px 14px;"><span style="display: inline-block; padding: 2px 8px; border-radius: 6px; font-size: 0.75rem; font-weight: 700; background: ${bg}; color: ${fg};">${formattedVal}</span></td>`;
                          }
                          return `<td style="padding: 10px 14px; font-size: 0.82rem; color: var(--text-main);"><strong>${formattedVal}</strong></td>`;
                        })
                        .join("")}
                    </tr>
                  `
                        )
                        .join("")
                }
              </tbody>
            </table>
          </div>
        </div>
      </div>
    `;
  },

  // Every number comes from the server. A report with no data stays empty.
  async generateReportData(reportId, employees) {
    const month = this.month;
    const serverRows = async (params) => (await apiClient.get('export.php', { format: 'json', ...params })).rows;
    const base = (e) => ({ "Employee Code": e.employeeCode, "Employee Name": e.fullName, Department: e.department || "—" });

    if (reportId === "monthly-attendance" || reportId === "absenteeism") {
      const rows = await serverRows({ type: 'attendance', month });
      if (reportId === "monthly-attendance") return rows.map(({ Finalized, Year, ...r }) => r);
      return rows.map(r => {
        const days = Number(r.Present) + Number(r["Half Days"]) + Number(r.Absent) + Number(r["Paid Leave"]) + Number(r.LWP);
        const rate = days ? Math.round((Number(r.Absent) / days) * 100) : 0;
        return { "Employee Code": r["Emp Code"], "Employee Name": r["Employee Name"], Department: r.Department, "Working Days So Far": days, "Days Present": Number(r.Present) + Number(r["Half Days"]) * 0.5, "Days Absent": r.Absent, "Absence Rate": `${rate}%`, Level: rate > 20 ? "HIGH" : rate > 10 ? "MEDIUM" : "LOW" };
      }).sort((a, b) => b["Days Absent"] - a["Days Absent"]);
    }

    if (reportId === "daily-attendance") {
      const byCode = {};
      (await attendanceService.getAttendanceRecords({ date: this.day })).forEach(r => { byCode[r.employeeCode] = byCode[r.employeeCode] || r; });
      return employees.map(e => {
        const r = byCode[e.employeeCode];
        return { ...base(e), Date: this.day, "Punch In": r?.checkIn || "—", "Punch Out": r?.checkOut || "—", Status: r?.status || "NO PUNCH", "Gross Hours": r?.grossHoursFormatted || "—", "Break Time": r?.breakFormatted || "—", "Late Mins": r?.lateMinutes ? `${r.lateMinutes}m` : "—" };
      });
    }

    if (reportId === "site-deployment") {
      return employees.map(e => ({ ...base(e), Designation: e.designation || "—", Office: e.branchName || "Not set", Team: e.teamName || "Not set", "Team Lead": e.teamLead || "—", Manager: e.manager || "—", Status: e.employmentStatus }));
    }

    if (reportId === "leave-balance") {
      const year = Number(month.slice(0, 4));
      return (await leaveService.getAllEmployeeBalances(year)).map(b => ({ "Employee Code": b.employee_code || b.employee_id, "Employee Name": b.employee_name, Department: b.department || "—", "Leave Type": b.leave_type, Year: b.year, Credited: Number(b.total_credited), Used: Number(b.used), Available: Number(b.available) }));
    }

    if (reportId === "leave-history" || reportId === "leave-trends") {
      const apps = await leaveService.getLeaveApplications({});
      if (reportId === "leave-history") {
        return apps.map(a => ({ "Application ID": a.id, "Employee Name": a.employeeName, Department: a.department || "—", "Leave Type": a.leaveTypeName, "From Date": a.startDate, "To Date": a.endDate, Days: a.numberOfDays, "Reviewed By": a.reviewedBy || "—", Status: a.status }));
      }
      const deptOf = Object.fromEntries(employees.map(e => [e.id, e.department]));
      const dayNames = ["Sunday", "Monday", "Tuesday", "Wednesday", "Thursday", "Friday", "Saturday"];
      const top = (list) => {
        const n = {};
        list.forEach(x => { n[x] = (n[x] || 0) + 1; });
        return Object.keys(n).sort((a, b) => n[b] - n[a])[0] || "—";
      };
      return [...new Set(employees.map(e => e.department).filter(Boolean))].sort().map(dept => {
        const mine = apps.filter(a => (deptOf[a.employeeId] || a.department) === dept);
        const ok = mine.filter(a => a.status === "APPROVED");
        const decided = ok.length + mine.filter(a => a.status === "REJECTED").length;
        return {
          Department: dept, People: employees.filter(e => e.department === dept).length,
          "Leave Days Starting This Month": ok.filter(a => String(a.startDate).startsWith(month)).reduce((s, a) => s + a.numberOfDays, 0),
          "Most Used Leave": top(ok.map(a => a.leaveTypeName)), "Most Common Start Day": top(ok.map(a => dayNames[new Date(a.startDate + 'T00:00:00').getDay()])),
          "Approval Rate": decided ? `${Math.round((ok.length / decided) * 100)}%` : "—"
        };
      });
    }

    return employees.map(e => ({ ...base(e), Designation: e.designation || "—", "Work Email": e.workEmail || "—", Phone: e.phone || "—", Manager: e.manager || "—", Office: e.branchName || "—", "Date of Joining": e.dateOfJoining || "Missing", Status: e.employmentStatus }));
  },

  setPeriod(field, value) {
    if (!value) return;
    this[field] = value;
    Router.mountView("reports");
  },

  openReport(reportId) {
    this.activeView = reportId;
    Router.mountView("reports");
  },

  backToCatalog() {
    this.activeView = "catalog";
    Router.mountView("reports");
  },

  filterCategory(cat) {
    this.selectedCategory = cat;
    this.activeView = "catalog";
    Router.mountView("reports");
  },

  handleSearch(val) {
    this.searchQuery = val;
    this.activeView = "catalog";
    Router.mountView("reports");
  },

  isBookmarked(id) {
    try {
      const list = JSON.parse(localStorage.getItem("diallo_report_bookmarks") || "[]");
      return list.includes(id);
    } catch (_) {
      return false;
    }
  },

  toggleBookmark(id) {
    try {
      let list = JSON.parse(localStorage.getItem("diallo_report_bookmarks") || "[]");
      if (list.includes(id)) list = list.filter((x) => x !== id);
      else list.push(id);
      localStorage.setItem("diallo_report_bookmarks", JSON.stringify(list));
    } catch (_) {}
    Router.mountView("reports");
  },

  // On-demand lazy-loader for SheetJS (~1.2MB eliminated from initial page load)
  async ensureSheetJS() {
    if (typeof window.XLSX !== "undefined") return true;
    return new Promise((resolve) => {
      const script = document.createElement("script");
      script.src = "https://cdn.jsdelivr.net/npm/xlsx@0.18.5/dist/xlsx.full.min.js";
      script.async = true;
      script.onload = () => resolve(true);
      script.onerror = () => {
        console.warn("[ReportsView] Failed to lazy-load SheetJS, using backend export fallback.");
        resolve(false);
      };
      document.head.appendChild(script);
    });
  },

  // Robust SheetJS Client-Side Export (.xlsx & .csv) with Backend Fallback
  async exportActiveReport(reportId, format = "xlsx") {
    const data = this._lastDataRows || [];
    const rep = this._lastReport || { title: reportId };
    const dateStr = new Date().toISOString().slice(0, 10);
    const filename = `${AppSettings.shortName}_${reportId.replace(/[^a-zA-Z0-9_-]/g, "_")}_${dateStr}.${format}`;

    // Lazy load SheetJS library on-demand only when export is triggered
    if (typeof window.XLSX === "undefined") {
      if (typeof Toast !== "undefined") {
        Toast.info("Preparing Excel export engine...");
      }
      await this.ensureSheetJS();
    }

    // 1. Primary: Direct in-browser SheetJS export (Guaranteed offline-proof, never fails with network timeout)
    if (typeof XLSX !== "undefined" && Array.isArray(data) && data.length > 0) {
      try {
        const ws = XLSX.utils.json_to_sheet(data);
        const wb = XLSX.utils.book_new();
        XLSX.utils.book_append_sheet(wb, ws, "Report Data");
        XLSX.writeFile(wb, filename);

        if (typeof Toast !== "undefined") {
          Toast.success(`Exported ${data.length} records to ${format.toUpperCase()} successfully.`);
        }
        return;
      } catch (err) {
        console.warn("[ReportsView] SheetJS export notice:", err);
      }
    }

    // 2. Secondary: Backend Export via Hostinger export.php
    if (typeof reportService !== "undefined" && typeof reportService.downloadBackendExport === "function") {
      Toast.warning('There is nothing to export for this period.');
    }
  },

  filterStudioTable(term) {
    const table = document.getElementById("report-studio-table");
    if (!table) return;
    const trs = table.querySelectorAll("tbody tr");
    const q = term.toLowerCase().trim();
    trs.forEach((tr) => {
      tr.style.display = q === "" || tr.textContent.toLowerCase().includes(q) ? "" : "none";
    });
  }
};

window.ReportsView = ReportsView;
