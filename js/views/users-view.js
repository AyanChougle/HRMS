const UsersView = {
  currentUsers: [],
  currentFilters: {
    search: '',
    role: 'All',
    status: 'All'
  },

  async render() {
    let users = [];
    try {
      users = (await apiClient.get('users.php')).users.map(u => ({
        id: u.uid, uid: u.uid, displayName: u.display_name || 'Unnamed User', email: u.email || '—', employeeCode: u.employee_code || '—', phone: u.phone || '',
        roleId: u.role_id || 'EMPLOYEE', department: u.department || '', designation: u.designation || '', branchName: u.branch_name || '',
        status: (u.status || 'ACTIVE').toUpperCase(), lastLoginAt: u.last_login_at || null, createdAt: u.created_at || null
      }));
    } catch (e) {
      console.error("Could not fetch users list:", e);
      Toast.error(`Users could not be loaded: ${e.message}`);
    }

    this.currentUsers = users;

    const roleCounts = {
      total: users.length,
      superAdmin: users.filter(u => ['ADMIN', 'SUPER_ADMIN', 'COMPANY_ADMIN'].includes(u.roleId)).length,
      admin: users.filter(u => ['ADMIN', 'SUPER_ADMIN', 'COMPANY_ADMIN'].includes(u.roleId)).length,
      hr: users.filter(u => ['HR', 'HR_MANAGER'].includes(u.roleId)).length,
      management: users.filter(u => ['MANAGER', 'OPS', 'OPERATIONS_MANAGER', 'TL', 'TEAM_LEAD'].includes(u.roleId)).length,
      compliance: users.filter(u => u.roleId === 'COMPLIANCE').length,
      employee: users.filter(u => ['EMPLOYEE', 'RELATIONSHIP_MANAGER', 'DIGITAL_MARKETING'].includes(u.roleId) || !u.roleId).length,
      trainee: users.filter(u => ['TRAINEE', 'MENTOR_TRAINER'].includes(u.roleId)).length,
      active: users.filter(u => (u.status || 'ACTIVE').toUpperCase() === 'ACTIVE').length
    };

    return `
      <!-- Scoped Styles for Users & Logins Management Page -->
      <style>
        .users-page-wrap {
          width: 100%;
          max-width: 100%;
          box-sizing: border-box;
        }
        .users-kpi-row {
          display: grid;
          grid-template-columns: repeat(4, 1fr);
          gap: 16px;
          margin-bottom: 24px;
        }
        @media (max-width: 1100px) {
          .users-kpi-row { grid-template-columns: repeat(2, 1fr); }
        }
        @media (max-width: 600px) {
          .users-kpi-row { grid-template-columns: 1fr; }
        }
        .users-kpi-card {
          background: var(--bg-card);
          border: 1px solid var(--border-main);
          border-radius: var(--radius-lg);
          padding: 16px 20px;
          box-shadow: var(--shadow-xs);
          display: flex;
          flex-direction: column;
          justify-content: space-between;
        }
        .users-kpi-label {
          font-size: 0.76rem;
          font-weight: 700;
          text-transform: uppercase;
          letter-spacing: 0.05em;
          color: var(--text-muted);
        }
        .users-kpi-val-row {
          display: flex;
          align-items: baseline;
          justify-content: space-between;
          margin-top: 10px;
        }
        .users-kpi-number {
          font-size: 1.85rem;
          font-weight: 800;
          line-height: 1;
        }
        .users-table-card {
          background: var(--bg-card);
          border: 1px solid var(--border-main);
          border-radius: var(--radius-lg);
          box-shadow: var(--shadow-xs);
          overflow: hidden;
        }
        .users-table-header-bar {
          padding: 16px 20px;
          border-bottom: 1px solid var(--border-main);
          background: var(--bg-card);
          display: flex;
          align-items: center;
          justify-content: space-between;
          flex-wrap: wrap;
          gap: 12px;
        }
        .users-filter-toolbar {
          padding: 12px 20px;
          background: var(--bg-hover);
          border-bottom: 1px solid var(--border-main);
          display: flex;
          flex-wrap: wrap;
          align-items: center;
          justify-content: space-between;
          gap: 12px;
        }
        .users-search-box {
          position: relative;
          flex: 1;
          min-width: 260px;
          max-width: 440px;
        }
        .users-search-box input {
          width: 100%;
          padding: 8px 12px 8px 36px;
          height: 38px;
          font-size: 0.85rem;
          background: var(--bg-input, #fff);
          border: 1px solid var(--border-main);
          border-radius: var(--radius-md);
          color: var(--text-main);
          outline: none;
        }
        .users-search-box input:focus {
          border-color: var(--primary);
          box-shadow: 0 0 0 3px var(--primary-light);
        }
        .users-search-icon {
          position: absolute;
          left: 12px;
          top: 50%;
          transform: translateY(-50%);
          color: var(--text-muted);
          pointer-events: none;
        }
        .users-scroll-pane {
          width: 100%;
          overflow-x: auto;
          -webkit-overflow-scrolling: touch;
        }
        .users-census-table {
          width: 100%;
          min-width: 900px;
          border-collapse: collapse;
          table-layout: auto;
        }
        .users-census-table th {
          background: var(--bg-table-header, #f8fafc);
          padding: 12px 16px;
          font-size: 0.72rem;
          font-weight: 700;
          text-transform: uppercase;
          letter-spacing: 0.05em;
          color: var(--text-secondary);
          border-bottom: 1px solid var(--border-main);
          white-space: nowrap;
          text-align: left;
        }
        .users-census-table td {
          padding: 12px 16px;
          border-bottom: 1px solid var(--border-light);
          vertical-align: middle;
          font-size: 0.84rem;
        }
        .users-census-table tr:hover td {
          background-color: var(--bg-hover);
        }
        .users-census-table tr:last-child td {
          border-bottom: none;
        }
        .user-identity-cell {
          display: flex;
          align-items: center;
          gap: 12px;
          min-width: 220px;
        }
        .user-avatar-circle {
          width: 36px;
          height: 36px;
          border-radius: 50%;
          background: var(--primary-light);
          color: var(--primary);
          font-weight: 700;
          display: flex;
          align-items: center;
          justify-content: center;
          flex-shrink: 0;
          font-size: 0.8rem;
        }
        .user-code-pill {
          display: inline-block;
          font-family: monospace;
          font-weight: 700;
          font-size: 0.75rem;
          padding: 2px 7px;
          border-radius: 6px;
          background: var(--bg-badge, #f1f5f9);
          border: 1px solid var(--border-main);
          color: var(--text-secondary);
        }
        .user-pwd-box {
          display: inline-flex;
          align-items: center;
          gap: 6px;
          font-family: monospace;
          font-size: 0.78rem;
          background: var(--bg-hover);
          padding: 3px 8px;
          border-radius: 6px;
          border: 1px solid var(--border-light);
          white-space: nowrap;
        }
        .user-pwd-label {
          display: inline-block;
          max-width: 110px;
          overflow: hidden;
          text-overflow: ellipsis;
          white-space: nowrap;
          letter-spacing: 1px;
          font-weight: 600;
        }
        .user-actions-cluster {
          display: inline-flex;
          align-items: center;
          justify-content: flex-end;
          gap: 6px;
          white-space: nowrap;
        }
      </style>

      <div class="users-page-wrap">
        <div class="page-header animate-fade-in" style="margin-bottom: 20px;">
          <div class="breadcrumb">
            <a href="#dashboard">Dashboard</a>
            <span class="breadcrumb-separator">/</span>
            <a href="#settings">Administration</a>
            <span class="breadcrumb-separator">/</span>
            <span class="breadcrumb-current">User Accounts & Logins</span>
          </div>
          <div class="page-title-row">
            <div>
              <h1 class="page-title">User Accounts & Role Governance</h1>
              <p class="page-subtitle">Inspect login IDs, assign system roles (RBAC), and manage credentials connected to Hostinger MySQL</p>
            </div>
            <div class="page-actions flex items-center gap-2">
              <button class="btn btn-secondary btn-sm" onclick="UsersView.importCSV()">
                <svg width="15" height="15" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                  <path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M4 16v1a3 3 0 003 3h10a3 3 0 003-3v-1m-4-8l-4-4m0 0L8 8m4-4v12"/>
                </svg>
                <span>Import CSV</span>
              </button>
              <button class="btn btn-secondary btn-sm" onclick="UsersView.exportCSV()">
                <svg width="15" height="15" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                  <path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M4 16v1a3 3 0 003 3h10a3 3 0 003-3v-1m-4-4l-4 4m0 0l-4-4m4 4V4"/>
                </svg>
                <span>Export Logins CSV</span>
              </button>
              <button class="btn btn-primary btn-sm" onclick="Router.navigate('create-employee')">
                <svg width="16" height="16" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                  <path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M12 4v16m8-8H4"/>
                </svg>
                <span>+ Create New Login</span>
              </button>
            </div>
          </div>
        </div>

        <!-- 4 Balanced KPI Metric Cards -->
        <div class="users-kpi-row animate-fade-in">
          <div class="users-kpi-card">
            <div class="users-kpi-label">Total Login Accounts</div>
            <div class="users-kpi-val-row">
              <span class="users-kpi-number" style="color: var(--text-main);">${roleCounts.total || 0}</span>
              <span class="badge badge-success" style="font-size: 0.72rem; padding: 3px 8px; font-weight: 600;">${roleCounts.active || 0} Active</span>
            </div>
          </div>

          <div class="users-kpi-card">
            <div class="users-kpi-label">Super Administrators</div>
            <div class="users-kpi-val-row">
              <span class="users-kpi-number" style="color: #7c3aed;">${roleCounts.superAdmin || 0}</span>
              <span class="badge badge-primary" style="font-size: 0.72rem; padding: 3px 8px; font-weight: 600;">Full Root</span>
            </div>
          </div>

          <div class="users-kpi-card">
            <div class="users-kpi-label">HR & Management</div>
            <div class="users-kpi-val-row">
              <span class="users-kpi-number" style="color: #059669;">${(roleCounts.hr || 0) + (roleCounts.management || 0)}</span>
              <span class="badge badge-info" style="font-size: 0.72rem; padding: 3px 8px; font-weight: 600;">${roleCounts.hr || 0} HR • ${roleCounts.management || 0} Mgr</span>
            </div>
          </div>

          <div class="users-kpi-card">
            <div class="users-kpi-label">Employees & Trainees</div>
            <div class="users-kpi-val-row">
              <span class="users-kpi-number" style="color: #2563eb;">${(roleCounts.employee || 0) + (roleCounts.trainee || 0)}</span>
              <span class="badge badge-neutral" style="font-size: 0.72rem; padding: 3px 8px; font-weight: 600;">${roleCounts.employee || 0} Staff • ${roleCounts.trainee || 0} Trainee</span>
            </div>
          </div>
        </div>

        <!-- Users Census Table Card -->
        <div class="users-table-card animate-fade-in">
          <div class="users-table-header-bar">
            <div>
              <div class="card-title" style="font-size: 1.05rem; font-weight: 700; color: var(--text-main);">
                Authorized Login Accounts (<span id="user-display-count">${users.length}</span>)
              </div>
              <div class="card-subtitle" style="font-size: 0.8rem; color: var(--text-muted); margin-top: 2px;">
                Active authentication credentials, designated system roles, and status states
              </div>
            </div>
            <div class="flex items-center gap-2">
              <span class="badge badge-success" style="font-size: 0.74rem; padding: 4px 10px; font-weight: 600;">
                <span class="badge-dot"></span> Hostinger MySQL Live
              </span>
            </div>
          </div>

          <!-- Integrated Filter Toolbar -->
          <div class="users-filter-toolbar">
            <div class="users-search-box">
              <input type="text" id="user-search-input" placeholder="Search by name, login email, employee code, department..." 
                oninput="UsersView.handleSearch(this.value)" />
              <svg class="users-search-icon" width="16" height="16" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                <path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M21 21l-6-6m2-5a7 7 0 11-14 0 7 7 0 0114 0z"/>
              </svg>
            </div>
            <div class="flex items-center gap-2">
              <select id="user-role-filter" class="form-control form-control-sm" style="width: 160px; height: 38px; font-size: 0.82rem;" onchange="UsersView.handleRoleFilter(this.value)">
                <option value="All">All Roles</option>
                <option value="ADMIN">Admin</option>
                <option value="HR">HR</option>
                <option value="OPS">OPS</option>
                <option value="COMPLIANCE">Compliance</option>
                <option value="MANAGER">Manager</option>
                <option value="TL">TL</option>
                <option value="EMPLOYEE">Employee</option>
              </select>

              <select id="user-status-filter" class="form-control form-control-sm" style="width: 140px; height: 38px; font-size: 0.82rem;" onchange="UsersView.handleStatusFilter(this.value)">
                <option value="All">All Statuses</option>
                <option value="ACTIVE">ACTIVE</option>
                <option value="SUSPENDED">SUSPENDED</option>
                <option value="INACTIVE">INACTIVE</option>
              </select>
            </div>
          </div>

          <!-- Table Container with Horizontal Scroll Barrier -->
          <div class="users-scroll-pane">
            <table class="users-census-table" id="users-data-table">
              <thead>
                <tr>
                  <th style="width: 25%;">User / Login ID</th>
                  <th style="width: 10%;">Emp Code</th>
                  <th style="width: 22%;">Department & Role</th>
                  <th style="width: 11%;">System Role</th>
                  <th style="width: 10%;">Status</th>
                  <th style="width: 12%;">Last sign-in</th>
                  <th style="width: 10%; text-align: right;">Actions</th>
                </tr>
              </thead>
              <tbody id="users-table-body">
                ${this.renderTableRows(users)}
              </tbody>
            </table>
          </div>
        </div>
      </div>
    `;
  },

  getRoleBadge(roleId) {
    const rKey = (roleId || 'EMPLOYEE').toString().toUpperCase().trim();
    const map = {
      ADMIN: { label: 'Admin', style: 'background: rgba(124, 58, 237, 0.12); color: #7c3aed; border: 1px solid rgba(124, 58, 237, 0.3);' },
      SUPER_ADMIN: { label: 'Admin', style: 'background: rgba(124, 58, 237, 0.12); color: #7c3aed; border: 1px solid rgba(124, 58, 237, 0.3);' },
      COMPANY_ADMIN: { label: 'Admin', style: 'background: rgba(124, 58, 237, 0.12); color: #7c3aed; border: 1px solid rgba(124, 58, 237, 0.3);' },
      HR: { label: 'HR', style: 'background: rgba(5, 150, 105, 0.12); color: #059669; border: 1px solid rgba(5, 150, 105, 0.3);' },
      HR_MANAGER: { label: 'HR', style: 'background: rgba(5, 150, 105, 0.12); color: #059669; border: 1px solid rgba(5, 150, 105, 0.3);' },
      OPS: { label: 'OPS', style: 'background: rgba(2, 132, 199, 0.12); color: #0284c7; border: 1px solid rgba(2, 132, 199, 0.3);' },
      OPERATIONS_MANAGER: { label: 'OPS', style: 'background: rgba(2, 132, 199, 0.12); color: #0284c7; border: 1px solid rgba(2, 132, 199, 0.3);' },
      PROCESS_OWNER: { label: 'OPS', style: 'background: rgba(2, 132, 199, 0.12); color: #0284c7; border: 1px solid rgba(2, 132, 199, 0.3);' },
      COMPLIANCE: { label: 'Compliance', style: 'background: rgba(16, 185, 129, 0.12); color: #10b981; border: 1px solid rgba(16, 185, 129, 0.3);' },
      MANAGER: { label: 'Manager', style: 'background: rgba(37, 99, 235, 0.12); color: #2563eb; border: 1px solid rgba(37, 99, 235, 0.3);' },
      TL: { label: 'TL', style: 'background: rgba(79, 70, 229, 0.12); color: #4f46e5; border: 1px solid rgba(79, 70, 229, 0.3);' },
      TEAM_LEAD: { label: 'TL', style: 'background: rgba(79, 70, 229, 0.12); color: #4f46e5; border: 1px solid rgba(79, 70, 229, 0.3);' },
      EMPLOYEE: { label: 'Employee', style: 'background: rgba(100, 116, 139, 0.12); color: #475569; border: 1px solid rgba(100, 116, 139, 0.3);' }
    };
    const r = map[rKey] || { label: 'Employee', style: 'background: rgba(100, 116, 139, 0.12); color: #475569; border: 1px solid rgba(100, 116, 139, 0.3);' };
    return `<span class="badge" style="font-weight: 700; font-size: 0.72rem; padding: 2px 7px; border-radius: 6px; ${r.style}">${r.label}</span>`;
  },

  renderTableRows(users) {
    if (!users || users.length === 0) {
      return `<tr><td colspan="7" style="text-align: center; padding: 36px 16px; color: var(--text-muted); font-size: 0.88rem;">No login accounts match your criteria.</td></tr>`;
    }

    return users.map(u => `
      <tr id="user-row-${u.uid || u.id}">
        <td>
          <div class="user-identity-cell">
            <div class="user-avatar-circle">
              ${(u.displayName || u.email || "US").substring(0, 2).toUpperCase()}
            </div>
            <div style="min-width: 0;">
              <div class="font-semibold text-main" style="font-size: 0.86rem; line-height: 1.3; font-weight: 600;">${u.displayName || "Unnamed User"}</div>
              <div class="flex items-center gap-1.5" style="margin-top: 2px;">
                <span class="font-mono" style="font-size: 0.74rem; color: var(--text-secondary); overflow: hidden; text-overflow: ellipsis; white-space: nowrap; max-width: 170px;">${u.email || "—"}</span>
                <button type="button" class="btn btn-ghost btn-sm" onclick="UsersView.copyText('${u.email}')" title="Copy Login Email" style="padding: 1px 4px; height: auto; line-height: 1; border: none;">
                  <svg width="12" height="12" fill="none" viewBox="0 0 24 24" stroke="currentColor"><path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M8 5H6a2 2 0 00-2 2v12a2 2 0 002 2h10a2 2 0 002-2v-1M8 5a2 2 0 002 2h2a2 2 0 002-2M8 5a2 2 0 012-2h2a2 2 0 012 2m0 0h2a2 2 0 012 2v3m2 4H10m0 0l3-3m-3 3l3 3" /></svg>
                </button>
              </div>
            </div>
          </div>
        </td>
        <td>
          <span class="user-code-pill">${u.employeeCode || '—'}</span>
        </td>
        <td>
          <div style="font-weight: 600; font-size: 0.84rem; color: var(--text-main); line-height: 1.3;">${u.department || '-'}</div>
          <div style="font-size: 0.74rem; color: var(--text-muted); margin-top: 2px;">${u.designation || 'Associate'}</div>
        </td>
        <td>
          ${this.getRoleBadge(u.roleId)}
        </td>
        <td>
          <span class="badge ${u.status === 'ACTIVE' ? 'badge-success' : u.status === 'SUSPENDED' ? 'badge-danger' : 'badge-warning'}" style="font-size: 0.72rem; padding: 2px 7px; font-weight: 600;">
            <span class="badge-dot"></span> ${u.status || 'ACTIVE'}
          </span>
        </td>
        <td>
          <span style="font-size: 0.76rem; color: var(--text-muted);">${u.lastLoginAt ? new Date(u.lastLoginAt.replace(' ', 'T')).toLocaleDateString('en-IN', { day: '2-digit', month: 'short', year: 'numeric' }) : 'Never'}</span>
        </td>
        <td style="text-align: right;">
          <div class="user-actions-cluster">
            <button class="btn btn-soft btn-sm" onclick="UsersView.openEditModal('${u.uid || u.id}')" title="Edit Role & Details" style="padding: 3px 8px; font-size: 0.74rem; font-weight: 600; border-radius: var(--radius-sm);">
              <svg width="12" height="12" fill="none" viewBox="0 0 24 24" stroke="currentColor"><path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M11 5H6a2 2 0 00-2 2v12a2 2 0 002 2h10a2 2 0 002-2v-5m-1.414-9.414a2 2 0 112.828 2.828L11.828 15H9v-2.828l8.586-8.586z" /></svg>
              <span>Edit</span>
            </button>
            <button class="btn btn-ghost btn-sm" onclick="UsersView.triggerPasswordReset('${u.uid}', '${u.displayName}')" title="Give a new temporary password" style="padding: 3px 6px; border: 1px solid var(--border-main); border-radius: var(--radius-sm);">
              <svg width="12" height="12" fill="none" viewBox="0 0 24 24" stroke="currentColor"><path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M15 7a2 2 0 012 2m4 0a6 6 0 01-7.743 5.743L11 17H9v2H7v2H4a1 1 0 01-1-1v-2.586a1 1 0 01.293-.707l5.964-5.964A6 6 0 1121 9z" /></svg>
            </button>
            <button class="btn btn-ghost btn-sm" onclick="UsersView.toggleStatus('${u.uid || u.id}', '${u.displayName}', '${u.status}')" title="${u.status === 'ACTIVE' ? 'Suspend Account' : 'Activate Account'}" style="padding: 3px 8px; font-size: 0.74rem; font-weight: 600; border-radius: var(--radius-sm); border: 1px solid ${u.status === 'ACTIVE' ? 'rgba(220, 38, 38, 0.25)' : 'rgba(22, 163, 74, 0.25)'}; background: ${u.status === 'ACTIVE' ? 'rgba(220, 38, 38, 0.05)' : 'rgba(22, 163, 74, 0.05)'}; color: ${u.status === 'ACTIVE' ? '#dc2626' : '#16a34a'};">
              <span>${u.status === 'ACTIVE' ? 'Suspend' : 'Activate'}</span>
            </button>
          </div>
        </td>
      </tr>
    `).join('');
  },

  handleSearch(val) {
    this.currentFilters.search = (val || '').toLowerCase().trim();
    this.applyFilters();
  },

  handleRoleFilter(role) {
    this.currentFilters.role = role;
    this.applyFilters();
  },

  handleStatusFilter(status) {
    this.currentFilters.status = status;
    this.applyFilters();
  },

  applyFilters() {
    const s = this.currentFilters.search;
    const r = this.currentFilters.role;
    const st = this.currentFilters.status;

    const filtered = this.currentUsers.filter(u => {
      const matchSearch = !s || (
        (u.displayName && u.displayName.toLowerCase().includes(s)) ||
        (u.email && u.email.toLowerCase().includes(s)) ||
        (u.employeeCode && u.employeeCode.toLowerCase().includes(s)) ||
        (u.department && u.department.toLowerCase().includes(s)) ||
        (u.designation && u.designation.toLowerCase().includes(s))
      );
      const matchRole = r === 'All' || u.roleId === r;
      const matchStatus = st === 'All' || u.status === st;
      return matchSearch && matchRole && matchStatus;
    });

    const body = document.getElementById('users-table-body');
    const countSpan = document.getElementById('user-display-count');
    if (body) body.innerHTML = this.renderTableRows(filtered);
    if (countSpan) countSpan.textContent = filtered.length;
  },

  async openEditModal(uid) {
    const user = this.currentUsers.find(u => (u.uid === uid || u.id === uid));
    if (!user) { Toast.error('User profile not found.'); return; }

    const roles = [
      { id: 'ADMIN', name: 'Admin' },
      { id: 'HR', name: 'HR' },
      { id: 'OPS', name: 'OPS' },
      { id: 'COMPLIANCE', name: 'Compliance' },
      { id: 'MANAGER', name: 'Manager' },
      { id: 'TL', name: 'TL' },
      { id: 'EMPLOYEE', name: 'Employee' }
    ];

    const departments = [...new Set([user.department, ...(await departmentService.getDepartments()).map(d => d.name)].filter(Boolean))];

    ModalManager.openModal({
      id: 'edit-user-modal',
      title: `Edit User & Role: ${user.displayName}`,
      subtitle: `Login ID: ${user.email} • Code: ${user.employeeCode || '—'}`,
      size: 'md',
      contentHtml: `
        <form id="edit-user-form" onsubmit="event.preventDefault(); UsersView.saveUserEdit('${user.uid || user.id}');">
          <div class="form-group mb-3">
            <label class="form-label required">Full Name / Display Name</label>
            <input type="text" id="edit-usr-name" class="form-control" value="${user.displayName || ''}" required />
          </div>

          <div class="form-group mb-3">
            <label class="form-label">Official Email / Login ID</label>
            <input type="email" id="edit-usr-email" class="form-control" value="${user.email || ''}" readonly disabled style="background: var(--bg-hover); font-family: monospace;" />
            <div style="font-size: 0.72rem; color: var(--text-muted); margin-top: 4px;">Primary account authentication address.</div>
          </div>

          <div class="form-group mb-3">
            <label class="form-label required">Assigned System Role (RBAC)</label>
            <select id="edit-usr-role" class="form-control" required>
              ${roles.map(r => `<option value="${r.id}" ${user.roleId === r.id ? 'selected' : ''}>${r.name}</option>`).join('')}
            </select>
          </div>

          <div class="grid mb-3" style="grid-template-columns: 1fr 1fr; gap: 12px;">
            <div class="form-group">
              <label class="form-label required">Department</label>
              <select id="edit-usr-dept" class="form-control">
                ${departments.map(d => `<option value="${d}" ${user.department === d ? 'selected' : ''}>${d}</option>`).join('')}
              </select>
            </div>
            <div class="form-group">
              <label class="form-label required">Designation / Title</label>
              <input type="text" id="edit-usr-desig" class="form-control" value="${user.designation || ''}" required />
            </div>
          </div>

          <div class="grid mb-3" style="grid-template-columns: 1fr 1fr; gap: 12px;">
            <div class="form-group">
              <label class="form-label">Phone Number</label>
              <input type="tel" id="edit-usr-phone" class="form-control" value="${user.phone || ''}" placeholder="+91 ..." />
            </div>
            <div class="form-group">
              <label class="form-label required">Account Status</label>
              <select id="edit-usr-status" class="form-control">
                <option value="ACTIVE" ${user.status === 'ACTIVE' ? 'selected' : ''}>ACTIVE</option>
                <option value="SUSPENDED" ${user.status === 'SUSPENDED' ? 'selected' : ''}>SUSPENDED</option>
                <option value="INACTIVE" ${user.status === 'INACTIVE' ? 'selected' : ''}>INACTIVE</option>
              </select>
            </div>
          </div>

          <div style="background: var(--bg-hover); padding: 12px; border-radius: var(--radius-sm); border: 1px solid var(--border-light); margin-top: 8px;">
            <div class="flex items-center justify-between">
              <div>
                <strong style="font-size: 0.82rem;">Need to reset password?</strong>
                <div style="font-size: 0.74rem; color: var(--text-muted);">You get a temporary password to share. They choose their own at the next sign-in.</div>
              </div>
              <button type="button" class="btn btn-soft btn-sm" onclick="UsersView.triggerPasswordReset('${user.uid}', '${user.displayName}')">New temporary password</button>
            </div>
          </div>
        </form>
      `,
      footerHtml: `
        <button class="btn btn-secondary btn-sm" data-modal-close>Cancel</button>
        <button class="btn btn-primary btn-sm" onclick="UsersView.saveUserEdit('${user.uid || user.id}')">Save Changes</button>
      `
    });
  },

  async saveUserEdit(uid) {
    const name = document.getElementById('edit-usr-name')?.value.trim();
    const roleId = document.getElementById('edit-usr-role')?.value;
    const department = document.getElementById('edit-usr-dept')?.value;
    const designation = document.getElementById('edit-usr-desig')?.value.trim();
    const phone = document.getElementById('edit-usr-phone')?.value.trim();
    const status = document.getElementById('edit-usr-status')?.value;

    if (!name || !roleId) {
      Toast.error('Please enter name and select a role.');
      return;
    }

    try {
      await userService.updateUserAndRole(uid, { displayName: name, roleId, department, designation, phone, status });
      Toast.success(`${name} was updated.`);
      ModalManager.closeModal();
      Router.mountView('users');
    } catch (err) {
      Toast.error(`Failed to update user: ${err.message}`);
    }
  },

  async triggerPasswordReset(uid, name) {
    if (!confirm(`Give ${name} a new temporary password? Their old password stops working and they are signed out.`)) return;
    try {
      const pass = await userService.resetPassword(uid);
      ModalManager.closeModal();
      this.showTemporaryPassword(name, this.currentUsers.find(u => u.uid === uid)?.email || '', pass);
    } catch (err) {
      Toast.error(`Password was not changed: ${err.message}`);
    }
  },

  // Shown once. The server keeps only an encrypted copy.
  showTemporaryPassword(name, email, pass) {
    if (!pass) return;
    ModalManager.openModal({
      id: 'temp-password-modal',
      title: `Temporary password for ${name}`,
      subtitle: 'Copy it now. It cannot be shown again.',
      contentHtml: `
        <div class="form-group"><label class="form-label">Login email</label><input class="form-control" readonly value="${email}" /></div>
        <div class="form-group"><label class="form-label">Temporary password</label><input class="form-control font-mono" id="temp-password-value" readonly value="${pass}" /></div>
        <p class="text-muted" style="font-size: 0.8rem;">They will be asked to choose their own password when they sign in.</p>`,
      footerHtml: `<button class="btn btn-secondary btn-sm" data-modal-close>Close</button>
        <button class="btn btn-primary btn-sm" onclick="UsersView.copyText(document.getElementById('temp-password-value').value)">Copy password</button>`
    });
  },

  async toggleStatus(uid, name, currentStatus) {
    const nextStatus = currentStatus === 'ACTIVE' ? 'SUSPENDED' : 'ACTIVE';
    if (!confirm(`Change ${name}'s status to ${nextStatus}?`)) return;
    try {
      await userService.updateUserProfile(uid, { status: nextStatus });
      Toast.success(`${name} is now ${nextStatus}.`);
      Router.mountView('users');
    } catch (err) {
      Toast.error(`Status change failed: ${err.message}`);
    }
  },



  copyText(txt) {
    if (!txt || txt === '—') return;
    navigator.clipboard?.writeText(txt).then(() => {
      Toast.info('Copied.');
    }).catch(() => {});
  },



  async exportCSV() {
    try {
      const users = this.currentUsers.length ? this.currentUsers : await userService.getUsers();
      const headers = ['UID', 'Employee Code', 'Full Name', 'Official Email', 'Role', 'Department', 'Designation', 'Status'];
      const rows = users.map(u => [
        `"${u.uid || u.id || ''}"`,
        `"${u.employeeCode || ''}"`,
        `"${u.displayName || u.fullName || ''}"`,
        `"${u.email || ''}"`,
        `"${u.roleId || 'EMPLOYEE'}"`,
        `"${u.department || ''}"`,
        `"${u.designation || ''}"`,
        `"${u.status || 'ACTIVE'}"`
      ]);

      const csv = [headers.join(','), ...rows.map(r => r.join(','))].join('\n');
      const blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' });
      const url = URL.createObjectURL(blob);
      const link = document.createElement('a');
      link.href = url;
      link.download = `${AppSettings.shortName}_Logins_${new Date().toISOString().slice(0, 10)}.csv`;
      document.body.appendChild(link);
      link.click();
      document.body.removeChild(link);
      Toast.success('Exported the user list.');
    } catch (e) {
      Toast.error(`Export failed: ${e.message}`);
    }
  },

  importCSV() {
    const companyId = AuthGuard.userProfile?.companyId || AppSettings.companyId;
    const newLogins = [];
    CsvImport.open({
      title: 'Import User Accounts & Logins from CSV',
      templateName: `${AppSettings.shortName}_Logins_Template.csv`,
      columns: [
        { key: 'fullName', label: 'Full Name', aliases: ['Name', 'Employee Name', 'User Name', 'Employee', 'Full Name'], required: true },
        { key: 'email', label: 'Official Email', aliases: ['Work Email', 'Email', 'Login ID', 'Email ID', 'EmailID', 'Official Email'], required: true },
        { key: 'employeeCode', label: 'Employee Code', aliases: ['Emp Code', 'Code', 'ID', 'Employee ID', 'EmployeeID', 'Emp ID', 'EmpID'] },
        { key: 'roleId', label: 'Role', aliases: ['System Role', 'Role ID', 'User Role'] },
        { key: 'department', label: 'Department', aliases: ['Dept'] },
        { key: 'designation', label: 'Designation', aliases: ['Title', 'Position'] },
        { key: 'loginPassword', label: 'Login Password', aliases: ['Password', 'Pass', 'Initial Password', 'User Password'] },
        { key: 'status', label: 'Status', aliases: ['Account Status'] }
      ],
      sampleRow: {
        fullName: 'Jane Doe',
        email: 'jane.doe@company.com',
        employeeCode: 'EMP-101',
        roleId: 'EMPLOYEE',
        department: 'Operations',
        designation: 'Operations Executive',
        loginPassword: '',
        status: 'ACTIVE'
      },
      prepare: async () => {
        let existingEmails = new Set();
        if (typeof apiClient !== 'undefined') {
          try {
            const resp = await apiClient.get('users.php');
            if (resp && resp.success && Array.isArray(resp.users)) {
              resp.users.forEach(u => {
                if (u.email) existingEmails.add(u.email.toLowerCase().trim());
              });
            }
          } catch (_) {}
        }
        return { existingEmails };
      },
      validate: (row, ctx, seen) => {
        seen.emails = seen.emails || new Set();
        let email = (row.email || '').toLowerCase().trim();
        if (email.includes(' ')) {
          const parts = email.split('@');
          if (parts.length === 2) {
            email = parts[0].trim().replace(/\s+/g, '.') + '@' + parts[1].trim().replace(/\s+/g, '');
            row.email = email;
          }
        }
        if (!email || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) return 'Invalid email address';
        if (seen.emails.has(email)) return 'Duplicate email in file';
        seen.emails.add(email);
        return null;
      },
      importRow: async (row, ctx) => {
        let email = (row.email || '').toLowerCase().trim();
        if (email.includes(' ')) {
          const parts = email.split('@');
          if (parts.length === 2) {
            email = parts[0].trim().replace(/\s+/g, '.') + '@' + parts[1].trim().replace(/\s+/g, '');
          }
        }
        const code = (row.employeeCode || '').toUpperCase().trim();
        const pass = (row.loginPassword || '').trim();
        const role = (row.roleId || '').toUpperCase().trim() || 'EMPLOYEE';
        const parts = (row.fullName || '').split(/\s+/);
        const firstName = parts[0] || '';
        const lastName = parts.slice(1).join(' ') || '';

        {
          const made = await apiClient.post('users.php?action=create', {
            email,
            password: pass,
            display_name: row.fullName,
            first_name: firstName,
            last_name: lastName,
            employee_code: code,
            role_id: role,
            department: row.department || '-',
            designation: row.designation || 'Associate',
            status: (row.status || 'ACTIVE').toUpperCase()
          });
          if (made.user.temporary_password) newLogins.push({ Name: row.fullName, Email: email, Code: made.user.employee_code, 'Temporary Password': made.user.temporary_password });
        }
      },
      onDone: async (r) => {
        if (r.imported) {
          if (newLogins.length) reportService.exportToCsv('New_Logins_Temporary_Passwords', newLogins);
          if (window.Router) {
            Router.mountView('users');
          }
        }
      }
    });
  }
};

window.UsersView = UsersView;
