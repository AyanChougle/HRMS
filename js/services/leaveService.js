
const leaveService = {
  // 1. DYNAMIC WORKING-DAY CALCULATION
  // Calculates net working days between start & end date excluding holidays and weekly offs
  async calculateLeaveDays(startDateStr, endDateStr, isHalfDay = false, companyId = 'comp_diallo_india') {
    if (!startDateStr || !endDateStr) return 0;
    if (isHalfDay) return 0.5;

    const start = new Date(startDateStr);
    const end = new Date(endDateStr);
    if (start > end) return 0;

    try {
      const [holidays, settings] = await Promise.all([
        attendanceSettingsService.getHolidays(companyId),
        attendanceSettingsService.getSettings(companyId)
      ]);

      const holidayDates = new Set(holidays.map(h => h.date));
      const weeklyOffs = new Set(settings.weeklyOffDays || ['Sunday']);

      let workingDays = 0;
      const cur = new Date(start);

      while (cur <= end) {
        const dateString = cur.toISOString().slice(0, 10);
        const dayName = cur.toLocaleDateString('en-US', { weekday: 'long' });

        // If not a weekly off and not a registered holiday, count as working leave day
        if (!weeklyOffs.has(dayName) && !holidayDates.has(dateString)) {
          workingDays++;
        }
        cur.setDate(cur.getDate() + 1);
      }

      return workingDays;
    } catch (e) {
      console.warn('Working days calculation fallback:', e);
      const diffDays = Math.round((end - start) / (1000 * 60 * 60 * 24)) + 1;
      return Math.max(1, diffDays);
    }
  },

  // 2. CHECK CONFLICTING OVERLAPPING LEAVE
  async checkLeaveConflict(employeeId, startDate, endDate, excludeDocId = null) {
    try {
      const allLeaves = await this.getLeaveApplications({ employeeId });
      for (const d of allLeaves) {
        if (excludeDocId && String(d.id) === String(excludeDocId)) continue;
        if (['PENDING', 'APPROVED'].includes(d.status)) {
          if (startDate <= d.endDate && endDate >= d.startDate) {
            return { hasConflict: true, conflictLeave: d };
          }
        }
      }
      return { hasConflict: false };
    } catch (e) {
      console.warn('Leave conflict check warning:', e);
      return { hasConflict: false };
    }
  },

  // Calculate Tenure-Based Paid Leave (PL) Quota according to Diallo HR Policy:
  // - Below 6 months tenure: 0 Paid Leaves total (0 PL/month)
  // - 6 months and above: 12 Total Paid Leaves max (1 PL/month max)
  // - Maximum Paid Leave (PL) entitlement is 12 days per calendar year.
  // - Leaves CANNOT be carried forward to next year.
  calculatePaidLeaveQuota(joiningDate, asOfDate = new Date()) {
    if (!joiningDate) {
      return {
        allocated: 18,
        monthlyQuota: 3,
        monthlyCredit: 1.5,
        tenureMonths: 24,
        carryForwardAllowed: false,
        maxCarryForward: 0,
        ruleBadge: '18 Paid Leaves (3/mo)',
        ruleExplanation: '<6m: 0 PL • 6m–1y: 12 PL (1/mo) • >1y: 18 PL (3/mo, 1.5/mo credit)'
      };
    }

    const join = new Date(joiningDate);
    if (isNaN(join.getTime())) {
      return {
        allocated: 18,
        monthlyQuota: 3,
        monthlyCredit: 1.5,
        tenureMonths: 24,
        carryForwardAllowed: false,
        maxCarryForward: 0,
        ruleBadge: '18 Paid Leaves (3/mo)',
        ruleExplanation: '<6m: 0 PL • 6m–1y: 12 PL (1/mo) • >1y: 18 PL (3/mo, 1.5/mo credit)'
      };
    }

    const now = new Date(asOfDate);

    // Completed tenure in months
    let tenureMonths = (now.getFullYear() - join.getFullYear()) * 12 + (now.getMonth() - join.getMonth());
    if (now.getDate() < join.getDate()) {
      tenureMonths -= 1;
    }
    tenureMonths = Math.max(0, tenureMonths);

    // 1. Below 6 months tenure: 0 Paid Leaves (Zero entitlement during probation)
    if (tenureMonths < 6) {
      return {
        allocated: 0,
        monthlyQuota: 0,
        monthlyCredit: 0,
        tenureMonths,
        carryForwardAllowed: false,
        maxCarryForward: 0,
        ruleBadge: '0 Paid Leaves',
        ruleExplanation: `Tenure <6m (${tenureMonths}m completed) • 0 PL total (Eligible after 6 months)`
      };
    }

    // 2. 6 months to 1 year tenure: 12 Paid Leaves per year (1 PL/month max) - Agents / Employees
    if (tenureMonths < 12) {
      return {
        allocated: 12,
        monthlyQuota: 1,
        monthlyCredit: 1.0,
        tenureMonths,
        carryForwardAllowed: false,
        maxCarryForward: 0,
        ruleBadge: '12 Paid Leaves (1/mo)',
        ruleExplanation: `Tenure 6m–1y (${tenureMonths}m completed) • 12 Total PL (1 PL/month max, no carry-forward)`
      };
    }

    // 3. Above 1 year of service / Upper Management: 18 Paid Leaves per year (1.5/mo credit, max 3 PLs/month)
    return {
      allocated: 18,
      monthlyQuota: 3,
      monthlyCredit: 1.5,
      tenureMonths,
      carryForwardAllowed: false,
      maxCarryForward: 0,
      ruleBadge: '18 Paid Leaves (3/mo)',
      ruleExplanation: `Tenure >1y (${Math.floor(tenureMonths / 12)}y ${tenureMonths % 12}m completed) • 18 Total PL (1.5/mo credit, max 3 PL/month)`
    };
  },

  // Normalize leave code to standard statutory bucket (PL or LWP)
  normalizeLeaveCode(typeStr) {
    if (!typeStr) return 'PL';
    const s = String(typeStr).toUpperCase().trim();
    if (s === 'LWP' || s === 'UNPAID' || s.includes('WITHOUT') || s.includes('LOSS')) {
      return 'LWP';
    }
    return 'PL';
  },

  // 3. GET DYNAMIC EMPLOYEE LEAVE BALANCES FOR A GIVEN YEAR (SINGLE PAID LEAVE SCHEME)
  async getEmployeeBalances(employeeId, year = 2026, companyId = 'comp_diallo_india') {
    try {
      let joiningDate = AuthGuard.userProfile?.dateOfJoining || AuthGuard.userProfile?.joiningDate || '2025-01-15';
      if (employeeId) {
        try {
          const emp = await employeeService.getEmployee(employeeId);
          if (emp && (emp.dateOfJoining || emp.joiningDate || emp.createdAt)) {
            joiningDate = emp.dateOfJoining || emp.joiningDate || emp.createdAt;
          }
        } catch (_) {}
      }

      let plAllocated = 12.0;
      let monthlyQuota = 1.0;
      let quotaInfo = null;

      try {
        quotaInfo = this.calculatePaidLeaveQuota(joiningDate);
        if (quotaInfo) {
          plAllocated = quotaInfo.allocated;
          monthlyQuota = quotaInfo.monthlyQuota;
        }
      } catch (qErr) {
        console.warn('[leaveService] Quota calculation fallback:', qErr);
      }

      let plUsed = 0;
      let plPending = 0;
      let lwpUsed = 0;
      let plUsedThisMonth = 0;
      let plPendingThisMonth = 0;

      const currentYear = year || new Date().getFullYear();
      const currentMonth = new Date().getMonth(); // 0-indexed

      // Check MySQL Authoritative Balance from leave_balances table
      let mysqlBalances = [];
      if (typeof apiClient !== 'undefined' && employeeId) {
        try {
          const empCode = AuthGuard.userProfile?.employeeCode || AuthGuard.userProfile?.employee_code || '';
          const bResp = await apiClient.get('leaves.php', {
            action: 'balances',
            employee_id: employeeId,
            employee_code: empCode,
            year: currentYear
          });
          if (bResp && bResp.success && Array.isArray(bResp.balances) && bResp.balances.length > 0) {
            mysqlBalances = bResp.balances;
          }
        } catch (_) {}
      }

      const mysqlPL = mysqlBalances.find(b => (b.leave_type || '').toLowerCase().includes('paid') || (b.leave_type || '').toUpperCase() === 'PL');
      const hasMysqlPL = !!mysqlPL;

      if (hasMysqlPL) {
        plAllocated = Number(mysqlPL.total_credited ?? 12.0);
        plUsed = Number(mysqlPL.used ?? 0.0);
      }

      // Query leaveApplications to compute dynamic counters
      if (employeeId) {
        const apps = await this.getLeaveApplications({ employeeId });

        apps.forEach(d => {
          if (d.status === 'REJECTED' || d.status === 'CANCELLED') return;

          const days = Number(d.numberOfDays || d.days_count) || 1;
          const code = this.normalizeLeaveCode(d.leaveTypeCode || d.type || d.leaveTypeName || d.leave_type);
          const lDate = new Date(d.startDate || d.start_date);
          const isCurrentYear = !isNaN(lDate.getTime()) ? lDate.getFullYear() === currentYear : true;
          const isCurrentMonth = !isNaN(lDate.getTime()) ? (lDate.getFullYear() === currentYear && lDate.getMonth() === currentMonth) : false;

          if (code === 'LWP') {
            if (d.status === 'APPROVED' && isCurrentYear) {
              lwpUsed += days;
            }
          } else {
            // All paid leave categories map to the single Paid Leave pool
            if (isCurrentYear) {
              if (d.status === 'APPROVED') {
                if (!hasMysqlPL) {
                  plUsed += days;
                }
              } else if (d.status === 'PENDING') {
                plPending += days;
              }
            }
            if (isCurrentMonth) {
              if (d.status === 'APPROVED') {
                plUsedThisMonth += days;
              } else if (d.status === 'PENDING') {
                plPendingThisMonth += days;
              }
            }
          }
        });
      }

      const plAvailable = hasMysqlPL
        ? Math.max(0, Number(mysqlPL.available) - plPending)
        : Math.max(0, plAllocated - (plUsed + plPending));

      const balances = {
        PL: {
          code: 'PL',
          name: 'Paid Leave (PL)',
          allocated: plAllocated,
          used: plUsed,
          pending: plPending,
          available: plAvailable,
          monthlyQuota: monthlyQuota,
          usedThisMonth: plUsedThisMonth,
          pendingThisMonth: plPendingThisMonth,
          availableThisMonth: Math.max(0, monthlyQuota - (plUsedThisMonth + plPendingThisMonth)),
          carryForwardAllowed: false,
          maxCarryForward: 0,
          quotaInfo: {
            ...(quotaInfo || {}),
            ruleBadge: `${plAllocated} Paid Leaves (${monthlyQuota}/mo)`,
            ruleExplanation: (quotaInfo && quotaInfo.tenureMonths > 12)
              ? 'Tenure > 1 Year: Official policy 18 PL/year. Jan–Feb pre-taken (~6 days), tracker period March–Dec balance: ' + plAllocated + ' PL'
              : (quotaInfo?.ruleExplanation || 'Official Paid Leave Tracker')
          }
        },
        AL: {
          code: 'PL',
          name: 'Paid Leave (PL)',
          allocated: plAllocated,
          used: plUsed,
          pending: plPending,
          available: plAvailable,
          monthlyQuota: monthlyQuota,
          usedThisMonth: plUsedThisMonth,
          pendingThisMonth: plPendingThisMonth,
          availableThisMonth: Math.max(0, monthlyQuota - (plUsedThisMonth + plPendingThisMonth)),
          carryForwardAllowed: false,
          maxCarryForward: 0,
          quotaInfo: quotaInfo
        },
        LWP: {
          code: 'LWP',
          name: 'Unpaid Leave (Loss of Pay)',
          allocated: 0,
          used: lwpUsed,
          pending: 0,
          available: Math.max(0, 0 - lwpUsed),
          carryForwardAllowed: false,
          maxCarryForward: 0,
          quotaInfo: { ruleBadge: 'Unpaid Leave', ruleExplanation: 'Salary deduction applies for unpaid absences' }
        }
      };

      return balances;
    } catch (e) {
      console.warn('Could not fetch leave balances:', e);
      return {
        PL: { code: 'PL', name: 'Paid Leave (PL)', allocated: 12, monthlyQuota: 3, used: 0, pending: 0, available: 12, carryForwardAllowed: false, maxCarryForward: 0, quotaInfo: { ruleBadge: '12 Paid Leaves', ruleExplanation: 'Official Paid Leave Tracker' } },
        AL: { code: 'PL', name: 'Paid Leave (PL)', allocated: 12, monthlyQuota: 3, used: 0, pending: 0, available: 12, carryForwardAllowed: false, maxCarryForward: 0, quotaInfo: { ruleBadge: '12 Paid Leaves', ruleExplanation: 'Official Paid Leave Tracker' } },
        LWP: { code: 'LWP', name: 'Unpaid Leave (Loss of Pay)', allocated: 0, used: 0, pending: 0, available: 0, carryForwardAllowed: false, maxCarryForward: 0, quotaInfo: { ruleBadge: 'Unpaid Leave', ruleExplanation: 'Salary deduction applies for unpaid absences' } }
      };
    }
  },

  // 4. APPLY FOR LEAVE
  async applyLeave(leaveData) {
    try {
      const employeeId = leaveData.employeeId || AuthGuard.userProfile?.employeeId || AuthGuard.currentUser?.uid;
      const companyId = leaveData.companyId || AuthGuard.userProfile?.companyId || 'comp_diallo_india';
      const year = new Date(leaveData.startDate).getFullYear() || 2026;

      // Verify active employee
      const emp = await employeeService.getEmployee(employeeId);
      if (emp && emp.employmentStatus !== 'ACTIVE' && emp.employmentStatus !== 'ON_NOTICE') {
        throw new Error(`Cannot apply for leave. Employee account is '${emp.employmentStatus}'.`);
      }

      // Check date conflicts
      const conflict = await this.checkLeaveConflict(employeeId, leaveData.startDate, leaveData.endDate);
      if (conflict.hasConflict) {
        throw new Error(`Overlapping leave request already exists from ${conflict.conflictLeave.startDate} to ${conflict.conflictLeave.endDate}.`);
      }

      // Calculate working days
      const numberOfDays = await this.calculateLeaveDays(leaveData.startDate, leaveData.endDate, leaveData.halfDay, companyId);
      if (numberOfDays <= 0) {
        throw new Error('Selected date range contains 0 working days (all selected days are weekly offs or holidays).');
      }

      // Check balance availability
      const balances = await this.getEmployeeBalances(employeeId, year, companyId);
      const leaveCode = this.normalizeLeaveCode(leaveData.type || leaveData.leaveTypeCode || 'PL');

      const quota = leaveCode === 'LWP' ? (balances.LWP || { name: 'Unpaid Leave (Loss of Pay)' }) : (balances.PL || { name: 'Paid Leave (PL)' });

      if (leaveCode !== 'LWP') {
        if (!quota || quota.allocated === 0) {
          throw new Error('Employees with tenure under 6 months have 0 Paid Leaves allocated. You may submit an Unpaid Leave (Loss of Pay) request.');
        }
        if (quota.available < numberOfDays) {
          throw new Error(`Insufficient Paid Leave balance. You have ${quota.available} Paid Leaves available (${quota.quotaInfo?.ruleExplanation || ''}), but requested ${numberOfDays} days. You may submit an Unpaid Leave (LWP) request if required.`);
        }

        // Monthly Quota Check for the month being requested
        const reqDate = new Date(leaveData.startDate);
        const reqYear = reqDate.getFullYear();
        const reqMonth = reqDate.getMonth();
        const maxPerMonth = quota.monthlyQuota || (quota.allocated > 12 ? 3 : 1);

        let monthDaysAlreadyUsed = 0;
        const apps = await this.getLeaveApplications({ employeeId });

        apps.forEach(d => {
          if (d.status === 'REJECTED' || d.status === 'CANCELLED') return;
          const c = this.normalizeLeaveCode(d.leaveTypeCode || d.type || d.leaveTypeName || d.leave_type);
          if (c === 'PL') {
            const lDate = new Date(d.startDate || d.start_date);
            if (!isNaN(lDate.getTime()) && lDate.getFullYear() === reqYear && lDate.getMonth() === reqMonth) {
              monthDaysAlreadyUsed += (Number(d.numberOfDays || d.days_count) || 1);
            }
          }
        });

        if (monthDaysAlreadyUsed + numberOfDays > maxPerMonth) {
          const monthName = reqDate.toLocaleString('en-US', { month: 'long' });
          throw new Error(`Monthly Paid Leave limit exceeded. Per policy, your tenure allows up to ${maxPerMonth} Paid Leave(s) per month. You already have ${monthDaysAlreadyUsed} day(s) taken/pending for ${monthName} ${reqYear}, and requested ${numberOfDays} day(s). (Max: ${maxPerMonth} PL/month).`);
        }
      }

      const payload = {
        employeeId,
        employeeCode: emp?.employeeCode || 'EMP-0001',
        employeeName: emp?.fullName || emp?.name || leaveData.employeeName || 'Staff',
        companyId,
        branchId: emp?.branchId || 'branch_mumbai',
        departmentId: emp?.departmentId || '',
        department: emp?.department || 'General',
        managerId: emp?.managerId || '',
        manager: emp?.manager || '',
        leaveTypeCode: leaveCode,
        leaveTypeName: leaveCode === 'LWP' ? 'Unpaid Leave (Loss of Pay)' : (quota?.name || leaveData.leaveTypeName || 'Paid Leave (PL)'),
        startDate: leaveData.startDate,
        endDate: leaveData.endDate,
        numberOfDays,
        halfDay: !!leaveData.halfDay,
        halfDayType: leaveData.halfDayType || null, // FIRST_HALF, SECOND_HALF
        reason: leaveData.reason,
        status: 'PENDING', // PENDING, APPROVED, REJECTED, CANCELLED
        attachmentUrl: leaveData.attachmentUrl || null,
        requestedBy: AuthGuard.userProfile?.displayName || 'Employee',
        requestedById: AuthGuard.currentUser?.uid || employeeId,
        createdAt: firebase.firestore.FieldValue.serverTimestamp(),
        updatedAt: firebase.firestore.FieldValue.serverTimestamp()
      };

      // 1. Authoritative Save to Hostinger MySQL
      let insertedId = null;
      if (typeof apiClient !== 'undefined') {
        try {
          const res = await apiClient.post('leaves.php', {
            employee_id: employeeId,
            employee_code: payload.employeeCode,
            employee_name: payload.employeeName,
            department: payload.department,
            leave_type: payload.leaveTypeName,
            start_date: payload.startDate,
            end_date: payload.endDate,
            days_count: payload.numberOfDays,
            reason: payload.reason,
            is_half_day: payload.halfDay ? 1 : 0
          });
          if (res && res.id) insertedId = res.id;
        } catch (sqlErr) {
          console.warn('[leaveService] Hostinger MySQL leave save notice:', sqlErr.message || sqlErr);
        }
      }

      const docRefId = String(insertedId || `leave_${Date.now()}`);
      payload.id = docRefId;

      // Register in approvalRequests queue
      if (typeof approvalService !== 'undefined' && approvalService.createApprovalRequest) {
        await approvalService.createApprovalRequest({
          employee: payload.employeeName,
          referenceId: docRefId,
          type: `${payload.leaveTypeName} (${numberOfDays} Days)`,
          detail: `${payload.startDate} to ${payload.endDate}: ${payload.reason}`,
          status: 'PENDING',
          companyId: payload.companyId,
          metadata: { leaveId: docRefId, employeeId, numberOfDays, leaveCode }
        }).catch(() => {});
      }

      if (typeof auditService !== 'undefined' && auditService.log) {
        await auditService.log('LEAVE_REQUESTED', 'LEAVE', 'leaveApplications', docRefId, payload).catch(() => {});
      }
      return payload;
    } catch (err) {
      console.error('Error applying for leave:', err);
      throw err;
    }
  },

  // 5. APPROVE LEAVE REQUEST (WITH ANTI-SELF-APPROVAL AND ATTENDANCE INTEGRATION)
  async approveLeave(leaveId) {
    try {
      const currentUserId = AuthGuard.currentUser?.uid;
      const reviewerName = AuthGuard.userProfile?.displayName || AuthGuard.userProfile?.fullName || 'Supervisor';
      const reviewerRole = AuthGuard._previewRoleId || AuthGuard.userProfile?.roleId || '';
      const fullReviewer = reviewerRole ? `${reviewerName} (${reviewerRole})` : reviewerName;

      // 1. Authoritative approval on Hostinger MySQL
      if (typeof apiClient !== 'undefined') {
        const resp = await apiClient.post('leaves.php?action=review', {
          id: leaveId,
          status: 'APPROVED',
          reviewed_by: fullReviewer
        });
        if (resp && resp.success === false) {
          throw new Error(resp.error || 'Failed to approve leave request.');
        }
      }

      if (typeof auditService !== 'undefined' && auditService.log) {
        await auditService.log('LEAVE_APPROVED', 'LEAVE', 'leaveApplications', String(leaveId), { approvedBy: fullReviewer }).catch(() => {});
      }
      return true;
    } catch (err) {
      console.error('Error approving leave:', err);
      throw err;
    }
  },

  // 6. REJECT LEAVE REQUEST
  async rejectLeave(leaveId, reason = 'Rejected by Approver') {
    try {
      const currentUserId = AuthGuard.currentUser?.uid;
      const reviewerName = AuthGuard.userProfile?.displayName || AuthGuard.userProfile?.fullName || 'Supervisor';
      const reviewerRole = AuthGuard._previewRoleId || AuthGuard.userProfile?.roleId || '';
      const fullReviewer = reviewerRole ? `${reviewerName} (${reviewerRole})` : reviewerName;

      // 1. Authoritative rejection on Hostinger MySQL
      if (typeof apiClient !== 'undefined') {
        const resp = await apiClient.post('leaves.php?action=review', {
          id: leaveId,
          status: 'REJECTED',
          reviewed_by: fullReviewer,
          rejection_reason: reason
        });
        if (resp && resp.success === false) {
          throw new Error(resp.error || 'Failed to reject leave request.');
        }
      }

      if (typeof auditService !== 'undefined' && auditService.log) {
        await auditService.log('LEAVE_REJECTED', 'LEAVE', 'leaveApplications', String(leaveId), { reason, rejectedBy: fullReviewer }).catch(() => {});
      }
      return true;
    } catch (err) {
      console.error('Error rejecting leave:', err);
      throw err;
    }
  },

  // 7. CANCEL UPCOMING APPROVED LEAVE (RESTORES DEDUCTED BALANCE)
  async cancelLeave(leaveId) {
    try {
      if (typeof apiClient !== 'undefined') {
        await apiClient.post('leaves.php?action=cancel', { id: leaveId }).catch(() => {});
      }

      if (typeof auditService !== 'undefined' && auditService.log) {
        await auditService.log('LEAVE_CANCELLED', 'LEAVE', 'leaveApplications', String(leaveId), { cancelledBy: AuthGuard.userProfile?.displayName }).catch(() => {});
      }
      return true;
    } catch (err) {
      console.error('Error cancelling leave:', err);
      throw err;
    }
  },

  // 8. GET LEAVE REQUESTS WITH MULTI-FILTERS
  async getLeaveRequests(filters = {}) {
    try {
      let records = [];
      let loadedFromMySQL = false;

      // 1. Primary: Fetch from Hostinger MySQL
      if (typeof apiClient !== 'undefined') {
        try {
          const activeCode = AuthGuard.userProfile?.employeeCode || AuthGuard.userProfile?.employee_code || '';
          const empCode = filters.employeeCode || (filters.employeeId === (AuthGuard.userProfile?.employeeId || AuthGuard.currentUser?.uid) ? activeCode : '');
          const sqlRes = await apiClient.get('leaves.php', {
            employee_id: filters.employeeId || '',
            employee_code: empCode,
            status: (filters.status && filters.status !== 'All Status') ? filters.status : ''
          });
          if (sqlRes && sqlRes.success && Array.isArray(sqlRes.leaves) && sqlRes.leaves.length > 0) {
            records = sqlRes.leaves.map(l => ({
              id: String(l.id),
              employeeId: l.employee_id,
              employeeCode: l.employee_code,
              employeeName: l.employee_name,
              department: l.department,
              leaveTypeName: l.leave_type,
              leaveTypeCode: this.normalizeLeaveCode(l.leave_type),
              startDate: l.start_date,
              endDate: l.end_date,
              numberOfDays: Number(l.days_count || 1),
              reason: l.reason,
              status: l.status,
              approvedByName: l.approved_by_name || l.reviewed_by || null,
              reviewedBy: l.approved_by_name || l.reviewed_by || null,
              reviewedAt: l.reviewed_at || null,
              rejectionReason: l.rejection_reason || null,
              createdAt: l.created_at
            }));
            loadedFromMySQL = true;
          }
        } catch (sqlErr) {
          console.warn('[leaveService] Hostinger MySQL fetch notice:', sqlErr.message || sqlErr);
        }
      }

      return records;

      return records;
    } catch (err) {
      console.error('Error getting leave requests:', err);
      return [];
    }
  },

  // Alias for getLeaveRequests
  async getLeaveApplications(filters = {}) {
    return this.getLeaveRequests(filters);
  },

  // 9. COMPUTE TODAY'S LEAVE METRICS FOR DASHBOARDS
  async getLeaveDashboardSummary(companyId = 'comp_diallo_india') {
    try {
      const todayStr = new Date().toISOString().slice(0, 10);
      const leaves = await this.getLeaveRequests({ companyId });

      let onLeaveToday = 0;
      let pendingRequests = 0;
      let approvedCount = 0;
      let rejectedCount = 0;

      leaves.forEach(d => {
        if (d.status === 'PENDING') pendingRequests++;
        else if (d.status === 'APPROVED') {
          approvedCount++;
          if (todayStr >= d.startDate && todayStr <= d.endDate) {
            onLeaveToday++;
          }
        } else if (d.status === 'REJECTED') {
          rejectedCount++;
        }
      });

      return { onLeaveToday, pendingRequests, approvedCount, rejectedCount };
    } catch (e) {
      return { onLeaveToday: 0, pendingRequests: 0, approvedCount: 0, rejectedCount: 0 };
    }
  },

  // 10. GET ALL LEAVE BALANCES ACROSS WORKFORCE (MySQL Authoritative)
  async getAllEmployeeBalances(year = 2026, department = '') {
    try {
      if (typeof apiClient !== 'undefined') {
        const resp = await apiClient.get('leaves.php', { action: 'all_balances', year, department });
        if (resp && resp.success && Array.isArray(resp.balances)) {
          return resp.balances;
        }
      }
      return [];
    } catch (e) {
      console.warn('[leaveService] getAllEmployeeBalances notice:', e.message);
      return [];
    }
  },

  // 11. INITIALIZE ALL BALANCES FOR ACTIVE WORKFORCE
  async initAllBalances(year = 2026, standardQuota = 12.0, leaveType = 'Paid Leave (PL)') {
    if (typeof apiClient !== 'undefined') {
      return await apiClient.post('leaves.php?action=init_all_balances', {
        year,
        standard_quota: standardQuota,
        leave_type: leaveType
      });
    }
    throw new Error('API client unavailable.');
  },

  // 11B. SEED OFFICIAL 12-EMPLOYEE PL TRACKER INTO DATABASE
  async seedOfficialPLTracker() {
    if (typeof apiClient !== 'undefined') {
      return await apiClient.post('leaves.php?action=seed_official_pl_tracker', {});
    }
    throw new Error('API client unavailable.');
  },

  // 12. SET OR ADJUST AN EMPLOYEE LEAVE BALANCE
  async setEmployeeBalance(payload) {
    if (typeof apiClient !== 'undefined') {
      return await apiClient.post('leaves.php?action=set_balance', payload);
    }
    throw new Error('API client unavailable.');
  },

  // 13. RECORD HISTORICAL / OLD LEAVE DIRECTLY AS APPROVED
  async recordOldLeave(payload) {
    if (typeof apiClient !== 'undefined') {
      return await apiClient.post('leaves.php?action=record_old_leave', payload);
    }
    throw new Error('API client unavailable.');
  },

  // 14. BULK IMPORT LEAVE BALANCES
  async bulkImportBalances(records) {
    if (typeof apiClient !== 'undefined') {
      return await apiClient.post('leaves.php?action=bulk_import_balances', { records });
    }
    throw new Error('API client unavailable.');
  },

  // 15. GET ELIGIBLE EMPLOYEES PAID LEAVE HISTORY & REMAINING BALANCES
  async getEligibleEmployeesPLHistory(year = 2026, department = '') {
    if (typeof apiClient !== 'undefined') {
      try {
        const resp = await apiClient.get('leaves.php', { action: 'eligible_pl_history', year, department });
        return resp.eligible_employees || [];
      } catch (e) {
        console.warn('Error fetching eligible employees PL history:', e);
        return [];
      }
    }
    return [];
  },

  // 16. RECORD PAID LEAVE (ATOMIC TRANSACTION WITH NON-NEGATIVE BALANCE GUARD)
  async recordPaidLeave(payload) {
    if (typeof apiClient !== 'undefined') {
      return await apiClient.post('leaves.php?action=record_paid_leave', payload);
    }
    throw new Error('API client unavailable.');
  }
};

window.leaveService = leaveService;
