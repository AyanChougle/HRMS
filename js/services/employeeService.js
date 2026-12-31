
const employeeService = {
  // In-memory cache for high performance (30s TTL)
  _cachedEmployees: null,
  _cachedTimestamp: 0,
  _CACHE_TTL: 30000,

  invalidateCache() {
    this._cachedEmployees = null;
    this._cachedTimestamp = 0;
  },

  // Check if employee code is already taken within company (100% dynamic MySQL check)
  async isEmployeeCodeTaken(employeeCode, companyId, excludeDocId = null) {
    try {
      const list = await this.getAllEmployees(companyId);
      const target = (employeeCode || '').trim().toUpperCase();
      const found = list.find(e => (e.employeeCode || e.employee_code || '').toUpperCase() === target);
      if (!found) return false;
      if (excludeDocId && (found.id == excludeDocId || found.employee_id == excludeDocId || found.userId == excludeDocId)) {
        return false;
      }
      return true;
    } catch (e) {
      console.warn('Employee code uniqueness check warning:', e);
      return false;
    }
  },

  // Suggest next available employee code (e.g. D-001) dynamically from MySQL
  async getNextEmployeeCode() {
    const nums = (await this.getAllEmployees()).map(e => /^D-?(\d+)$/i.exec(e.employeeCode || '')).filter(Boolean).map(m => Number(m[1]));
    return 'D' + String(Math.max(0, ...nums) + 1).padStart(5, '0');
  },

  // One server row in the shape the screens use
  fromRow(e) {
    const name = e.full_name || `${e.first_name || ''} ${e.last_name || ''}`.trim();
    return {
      id: e.id, userId: e.id, employeeId: e.id, employeeCode: e.employee_code || e.id,
      firstName: e.first_name || '', lastName: e.last_name || '', fullName: name, name,
      email: e.email || e.work_email || '', workEmail: e.work_email || e.email || '', personalEmail: e.personal_email || '', phone: e.phone || '',
      profilePhotoUrl: e.profile_photo_url || null, companyId: e.company_id || 'comp_diallo_india', companyName: e.company_name || 'Diallo India Private Limited',
      branchId: e.branch_id || '', branchName: e.branch_name || '', location: e.branch_name || '',
      department: e.department || '', designation: e.designation || '', gradeId: e.grade_id || '', roleId: e.role_id || 'EMPLOYEE', role: e.role_id || 'EMPLOYEE',
      managerId: e.manager_id || '', manager_id: e.manager_id || '', manager: e.manager || '', reportingManager: e.manager || '', mentor: e.mentor || '',
      teamId: e.team_id || '', team_id: e.team_id || '', teamName: e.team_name || '', team_name: e.team_name || '',
      teamLeadId: e.team_lead_id || '', team_lead_id: e.team_lead_id || '', teamLead: e.team_lead || '', team_lead: e.team_lead || '',
      dateOfJoining: e.date_of_joining || '', joiningDate: e.date_of_joining || '', dateOfBirth: e.date_of_birth || '',
      emergencyContact: e.emergency_contact_name || '', emergencyContactPhone: e.emergency_contact_phone || '', address: e.current_address || '',
      pan: e.pan || '', uan: e.uan || '', bankName: e.bank_name || '', bankAccountNumber: e.bank_account_number || '', bankIfsc: e.bank_ifsc || '',
      employmentStatus: e.employment_status || 'ACTIVE', status: e.employment_status || 'ACTIVE', createdAt: e.created_at || null
    };
  },

  // Get employee list with multi-attribute filtering and pagination (MySQL First, In-Memory Cached)
  async getEmployees(filters = {}, pagination = null) {
    try {
      let records = [];

      // High-performance 30s in-memory cache check
      const now = Date.now();
      if (this._cachedEmployees && Array.isArray(this._cachedEmployees) && (now - this._cachedTimestamp < this._CACHE_TTL)) {
        records = [...this._cachedEmployees];
      } else {
        // 1. Primary: Fetch dynamically from Hostinger MySQL API if available
        if (typeof apiClient !== 'undefined') {
          try {
            const resp = await apiClient.get('employees.php');
            if (resp && resp.success && Array.isArray(resp.employees) && resp.employees.length > 0) {
              records = resp.employees.map(e => this.fromRow(e));
            }
          } catch (apiErr) {
            console.warn('[EmployeeService] MySQL fetch notice:', apiErr.message);
          }
        }

        // Filter out empty or corrupted records and strictly deduplicate by code & email
        const seenCodes = new Set();
        const seenEmails = new Set();
        records = records.filter(e => {
          if (!e || !(e.fullName || e.name || e.employeeCode || e.workEmail || e.email)) return false;
          const c = (e.employeeCode || '').trim().toUpperCase();
          const em = (e.workEmail || e.email || '').trim().toLowerCase();
          if (c && seenCodes.has(c)) return false;
          if (em && seenEmails.has(em)) return false;
          if (c) seenCodes.add(c);
          if (em) seenEmails.add(em);
          return true;
        });

        // Store into in-memory cache
        if (records.length > 0) {
          this._cachedEmployees = records;
          this._cachedTimestamp = now;
        }
      }

      // Client-side filtering for search & attributes
      if (filters.companyId) {
        records = records.filter(e => e.companyId === filters.companyId);
      }
      if (filters.department && filters.department !== 'All Departments') {
        const dTarget = filters.department.toLowerCase().trim();
        records = records.filter(e => (e.department || '').toLowerCase().trim() === dTarget);
      }
      if (filters.employmentStatus && filters.employmentStatus !== 'All Status') {
        records = records.filter(e => (e.employmentStatus || e.status) === filters.employmentStatus);
      }
      if (filters.status && filters.status !== 'All') {
        records = records.filter(e => (e.employmentStatus || e.status) === filters.status);
      }
      if (filters.branchId && filters.branchId !== 'All Branches') {
        records = records.filter(e => e.branchId === filters.branchId || (e.branchName && e.branchName.includes(filters.branchId)));
      }
      if (filters.managerId) {
        records = records.filter(e => e.managerId === filters.managerId);
      }
      if (filters.search && filters.search.trim() !== '') {
        const term = filters.search.toLowerCase().trim();
        records = records.filter(e => 
          (e.employeeCode && e.employeeCode.toLowerCase().includes(term)) ||
          (e.fullName && e.fullName.toLowerCase().includes(term)) ||
          (e.name && e.name.toLowerCase().includes(term)) ||
          (e.workEmail && e.workEmail.toLowerCase().includes(term)) ||
          (e.email && e.email.toLowerCase().includes(term)) ||
          (e.phone && e.phone.includes(term))
        );
      }

      return records;
    } catch (err) {
      console.error('Error fetching employees:', err);
      return [];
    }
  },

  // Dynamic Hierarchy Resolver: Resolve subordinates strictly reporting to the given user
  async getSubordinates(userProfile = null, allEmployees = null, options = { directOnly: false, forceScoped: false }) {
    try {
      const user = userProfile || (typeof AuthGuard !== 'undefined' ? AuthGuard.userProfile : null);
      if (!user) return [];

      const role = (user.roleId || user.role || '').toString().toUpperCase().trim();
      const isSuperAdminOrHR = ['SUPER_ADMIN', 'COMPANY_ADMIN', 'ADMIN', 'HR_MANAGER', 'HR'].includes(role);

      const emps = (Array.isArray(allEmployees) && allEmployees.length > 0) 
        ? allEmployees 
        : await this.getEmployees({});

      if (isSuperAdminOrHR && !options.forceScoped) {
        return emps;
      }

      const myId = (user.employeeId || user.id || user.uid || '').toString().trim();
      const myCode = (user.employeeCode || user.code || '').toString().toUpperCase().trim();
      const myName = (user.fullName || user.name || user.displayName || '').toString().toLowerCase().trim();
      const myEmail = (user.workEmail || user.email || '').toString().toLowerCase().trim();

      // Cross-match self record to guarantee all identifiers (id, employeeCode, full name variations)
      const matchedSelf = emps.find(e => 
        (myId && (String(e.id) === myId || String(e.userId) === myId)) ||
        (myCode && (e.employeeCode || '').toUpperCase() === myCode) ||
        (myEmail && (e.workEmail || e.email || '').toLowerCase() === myEmail)
      );

      const resolvedCode = (myCode || matchedSelf?.employeeCode || '').toUpperCase().trim();
      const resolvedId = (myId || matchedSelf?.id || matchedSelf?.userId || '').toString().trim();
      const resolvedName = (myName || matchedSelf?.fullName || matchedSelf?.name || '').toLowerCase().trim();

      function isDirect(child, pIds, pCodes, pNames) {
        if (!child) return false;
        const cId = (child.id || child.employeeId || '').toString().trim();
        const cCode = (child.employeeCode || child.code || '').toString().toUpperCase().trim();
        if (pIds.has(cId) || (cCode && pCodes.has(cCode))) return false;

        // Check Team ID link for Team Leads
        const myTeamId = user.teamId || user.team_id || matchedSelf?.team_id || matchedSelf?.teamId;
        const childTeamId = child.team_id || child.teamId;
        if (role === 'TL' && myTeamId && childTeamId && String(childTeamId) === String(myTeamId)) {
          return true;
        }

        // Check Team Lead link
        const tlId = (child.team_lead_id || child.teamLeadId || '').toString().trim();
        const tlStr = (child.team_lead || child.teamLead || '').toString().trim().toLowerCase();
        if (tlId && (pIds.has(tlId) || pCodes.has(tlId.toUpperCase()))) return true;
        for (const code of pCodes) {
          if (code && tlStr.includes(code.toLowerCase())) return true;
        }
        for (const name of pNames) {
          if (name && tlStr.includes(name)) return true;
        }

        // Check Reporting Manager link
        const mId = (child.managerId || child.manager_id || child.reporting_manager_id || '').toString().trim();
        const mStr = (child.manager || child.reportingManager || '').toString().trim().toLowerCase();
        if (mId && (pIds.has(mId) || pCodes.has(mId.toUpperCase()))) return true;
        for (const code of pCodes) {
          if (code && mStr.includes(code.toLowerCase())) return true;
        }
        for (const name of pNames) {
          if (name && mStr.includes(name)) return true;
          const parts = name.split(' ').filter(p => p.length > 2);
          if (parts.length >= 2 && parts.every(p => mStr.includes(p))) return true;
        }
        return false;
      }

      let searchIds = new Set([myId, resolvedId, matchedSelf?.id, matchedSelf?.userId].filter(Boolean).map(String));
      let searchCodes = new Set([myCode, resolvedCode, matchedSelf?.employeeCode].filter(Boolean).map(c => c.toUpperCase().trim()));
      let searchNames = new Set([myName, resolvedName].filter(Boolean).map(n => n.toLowerCase().trim()));
      if (matchedSelf?.fullName) searchNames.add(matchedSelf.fullName.toLowerCase().trim());
      if (matchedSelf?.name) searchNames.add(matchedSelf.name.toLowerCase().trim());
      if (user.displayName) searchNames.add(user.displayName.toLowerCase().trim());

      const subordinates = [];
      let remaining = [...emps];

      while (true) {
        const nextIds = new Set();
        const nextCodes = new Set();
        const nextNames = new Set();
        const stillRemaining = [];

        for (const emp of remaining) {
          if (isDirect(emp, searchIds, searchCodes, searchNames)) {
            subordinates.push(emp);
            const empId = (emp.id || emp.employeeId || '').toString().trim();
            const empCode = (emp.employeeCode || emp.code || '').toString().toUpperCase().trim();
            const empName = (emp.fullName || emp.name || emp.displayName || '').toString().toLowerCase().trim();
            if (empId) nextIds.add(empId);
            if (empCode) nextCodes.add(empCode);
            if (empName) nextNames.add(empName);
          } else {
            stillRemaining.push(emp);
          }
        }

        if (options.directOnly || (nextIds.size === 0 && nextCodes.size === 0 && nextNames.size === 0)) {
          break;
        }

        remaining = stillRemaining;
        searchIds = nextIds;
        searchCodes = nextCodes;
        searchNames = nextNames;
      }

      return subordinates;
    } catch (err) {
      console.warn('[employeeService] getSubordinates error:', err);
      return [];
    }
  },

  // Get all employees (alias for getEmployees)
  async getAllEmployees(companyId = null) {
    if (companyId) {
      return this.getEmployees({ companyId });
    }
    return this.getEmployees();
  },

  // Get single employee by ID, userId, employeeCode, or Email
  async getEmployee(employeeId) {
    try {
      const searchTarget = employeeId || AuthGuard.userProfile?.employeeId || AuthGuard.currentUser?.uid;
      // 0. Search in Hostinger MySQL API first if available
      if (typeof apiClient !== 'undefined') {
        try {
          const resp = await apiClient.get('employees.php', { id: searchTarget });
          if (resp && resp.success && resp.employee) {
            return this.fromRow(resp.employee);
          }
        } catch (_) {}
      }

      if (!searchTarget) return null;

      // Safe immediate fallback: if searchTarget matches current user, return userProfile
      if (typeof AuthGuard !== 'undefined' && AuthGuard.userProfile) {
        const u = AuthGuard.userProfile;
        if (searchTarget === u.employeeId || searchTarget === u.id || searchTarget === u.uid || searchTarget === u.employeeCode || searchTarget === u.email) {
          return {
            id: u.employeeId || u.id || u.uid,
            userId: u.uid || u.id,
            employeeCode: u.employeeCode || '',
            fullName: u.displayName || u.fullName || 'Employee',
            name: u.displayName || u.fullName || 'Employee',
            email: u.email || '',
            workEmail: u.workEmail || u.email || '',
            department: u.department || 'Operations',
            designation: u.designation || 'Staff',
            roleId: u.roleId || 'EMPLOYEE',
            dateOfJoining: u.dateOfJoining || u.joiningDate || '',
            employmentStatus: u.status || 'ACTIVE'
          };
        }
      }

      // 1. Fallback search against full MySQL employee list
      try {
        const all = await this.getAllEmployees();
        const targetStr = String(searchTarget).toLowerCase().trim();
        const match = all.find(e => 
          String(e.id || '').toLowerCase() === targetStr ||
          String(e.userId || '').toLowerCase() === targetStr ||
          String(e.employeeCode || e.employee_code || '').toLowerCase() === targetStr ||
          String(e.workEmail || e.email || '').toLowerCase() === targetStr
        );
        if (match) return match;
      } catch (_) {}

      return null;
    } catch (err) {
      console.error('Error getting employee:', err);
      return null;
    }
  },

  // Create new employee with validation & history log
  async createEmployee(d) {
    const fullName = d.fullName || [d.firstName, d.middleName, d.lastName].filter(Boolean).join(' ').trim() || d.name || '';
    const res = await apiClient.post('employees.php', {
      employee_code: d.employeeCode || '', first_name: d.firstName, last_name: d.lastName, full_name: fullName,
      work_email: d.workEmail || d.email, personal_email: d.personalEmail, phone: d.phone,
      department: d.department, designation: d.designation, role_id: d.roleId || 'EMPLOYEE',
      branch_id: d.branchId, manager_id: d.managerId, team_id: d.teamId || d.team_id, team_lead_id: d.teamLeadId || d.team_lead_id,
      date_of_joining: d.dateOfJoining || d.joiningDate, date_of_birth: d.dateOfBirth, current_address: d.address,
      pan: d.pan, uan: d.uan, employment_status: d.employmentStatus, password: d.password || d.initialPassword || ''
    });
    this.invalidateCache();
    if (typeof historyService !== 'undefined') await historyService.logChange(res.id, null, 'EMPLOYEE_CREATED', `Employee record created with code ${res.id} (${fullName})`);
    return { ...d, ...this.fromRow({ ...res.employee, date_of_joining: d.dateOfJoining || d.joiningDate }), temporaryPassword: res.employee.temporary_password || '' };
  },

  // Update employee with automated delta tracking & resilient upsert
  // Sends only the fields that were given. Everything else stays as it is.
  async updateEmployee(employeeId, updates) {
    const id = employeeId || AuthGuard.userProfile?.employeeId;
    const before = await this.getEmployee(id);
    const res = await apiClient.post('employees.php', { ...updates, id });
    this.invalidateCache();
    if (before && typeof historyService !== 'undefined') {
      for (const [field, type, text] of [['department', 'DEPARTMENT_CHANGED', 'Department changed'], ['designation', 'DESIGNATION_CHANGED', 'Designation changed'], ['manager', 'MANAGER_CHANGED', 'Reporting manager changed'], ['employmentStatus', 'STATUS_CHANGED', 'Status changed']]) {
        const now = this.fromRow(res.employee)[field];
        if (now !== before[field]) await historyService.logChange(res.id, null, type, text, before[field], now);
      }
    }
    return true;
  },

  // Deactivate employee
  async deactivateEmployee(employeeId, reason = 'Deactivated by HR') {
    try {
      await this.updateEmployee(employeeId, {
        employmentStatus: 'INACTIVE',
        status: 'INACTIVE',
        deactivationReason: reason
      });
      Toast.success('Employee record marked as INACTIVE.');
      return true;
    } catch (err) {
      Toast.error(`Deactivation failed: ${err.message}`);
      throw err;
    }
  },

  // Delete employee permanently from Hostinger MySQL
  async deleteEmployee(employeeId, employeeCode = '', employeeEmail = '') {
    await apiClient.post('employees.php?action=delete', { id: employeeId || '', employee_code: employeeCode, email: employeeEmail });
    this.invalidateCache();
    return true;
  }
};

window.employeeService = employeeService;
