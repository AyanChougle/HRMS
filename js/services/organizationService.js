
const organizationService = {
  get DEFAULT_COMPANY_ID() { return AppSettings.companyId; },

  // 1. COMPANY PROFILE & REGIONAL SETTINGS
  async getCompany(companyId = this.DEFAULT_COMPANY_ID) {
    try {
      return { ...AppSettings.company };
    } catch (err) {
      console.error('Error fetching company profile:', err);
      return null;
    }
  },

  async updateCompany(companyId, updateData) {
    await AppSettings.save('company', updateData);
    return true;
  },

  async uploadCompanyLogo(companyId, file) {
    try {
      const uploadRecord = await hostingerStorageService.uploadFile(file, {
        category: 'COMPANY_DOCUMENTS',
        companyId
      });
      const logoUrl = uploadRecord.fileUrl;
      await this.updateCompany(companyId, { logoUrl });
      return logoUrl;
    } catch (err) {
      console.error('Error uploading company logo:', err);
      throw err;
    }
  },

  // 2. BRANCH MANAGEMENT
  async getBranches(companyId = this.DEFAULT_COMPANY_ID) {
    try {
      const snap = await db.collection('branches')
        .where('companyId', '==', companyId)
        .get();
      
      const list = snap.docs.map(d => ({ id: d.id, ...d.data() }));
      return list.sort((a, b) => (a.name || '').localeCompare(b.name || ''));
    } catch (err) {
      console.error('Error fetching branches:', err);
      return [];
    }
  },

  async createBranch(data) {
    try {
      const companyId = data.companyId || this.DEFAULT_COMPANY_ID;
      // Duplicate code check
      const codeCheck = await db.collection('branches')
        .where('companyId', '==', companyId)
        .where('code', '==', data.code.toUpperCase())
        .get();
      if (!codeCheck.empty) {
        throw new Error(`Branch code "${data.code}" is already in use.`);
      }

      const payload = {
        name: data.name.trim(),
        code: data.code.trim().toUpperCase(),
        address: data.address || '',
        city: data.city || '',
        state: data.state || '',
        country: data.country || 'India',
        postalCode: data.postalCode || '',
        phone: data.phone || '',
        email: data.email || '',
        managerId: data.managerId || '',
        managerName: data.managerName || '',
        timezone: data.timezone || 'Asia/Kolkata',
        status: data.status || 'ACTIVE',
        companyId,
        createdAt: new Date().toISOString(),
        updatedAt: new Date().toISOString()
      };

      const docRef = await db.collection('branches').add(payload);
      if (typeof auditService !== 'undefined') {
        await auditService.log('BRANCH_CREATED', 'ORGANIZATION', 'branches', docRef.id, payload);
      }
      return { id: docRef.id, ...payload };
    } catch (err) {
      console.error('Error creating branch:', err);
      throw err;
    }
  },

  async updateBranch(id, data) {
    try {
      const payload = {
        ...data,
        updatedAt: new Date().toISOString()
      };
      await db.collection('branches').doc(id).update(payload);
      if (typeof auditService !== 'undefined') {
        await auditService.log('BRANCH_UPDATED', 'ORGANIZATION', 'branches', id, data);
      }
      return true;
    } catch (err) {
      console.error('Error updating branch:', err);
      throw err;
    }
  },

  async deactivateBranch(id) {
    return this.updateBranch(id, { status: 'INACTIVE' });
  },

  // 3. DEPARTMENT & SUB-DEPARTMENT MANAGEMENT
  async getDepartments(companyId = this.DEFAULT_COMPANY_ID) {
    try {
      const snap = await db.collection('departments')
        .where('companyId', '==', companyId)
        .get();
      
      const list = snap.docs.map(d => ({ id: d.id, ...d.data() }));
      return list.sort((a, b) => (a.name || '').localeCompare(b.name || ''));
    } catch (err) {
      console.error('Error fetching departments:', err);
      return [];
    }
  },

  async createDepartment(data) {
    try {
      const companyId = data.companyId || this.DEFAULT_COMPANY_ID;
      const codeCheck = await db.collection('departments')
        .where('companyId', '==', companyId)
        .where('code', '==', data.code.toUpperCase())
        .get();
      if (!codeCheck.empty) {
        throw new Error(`Department code "${data.code}" is already in use.`);
      }

      const payload = {
        name: data.name.trim(),
        code: data.code.trim().toUpperCase(),
        description: data.description || '',
        headEmployeeId: data.headEmployeeId || '',
        headEmployeeName: data.headEmployeeName || '',
        parentDepartmentId: data.parentDepartmentId || '',
        status: data.status || 'ACTIVE',
        companyId,
        createdAt: new Date().toISOString(),
        updatedAt: new Date().toISOString()
      };

      const docRef = await db.collection('departments').add(payload);
      if (typeof auditService !== 'undefined') {
        await auditService.log('DEPARTMENT_CREATED', 'ORGANIZATION', 'departments', docRef.id, payload);
      }
      return { id: docRef.id, ...payload };
    } catch (err) {
      console.error('Error creating department:', err);
      throw err;
    }
  },

  async updateDepartment(id, data) {
    try {
      // Circular hierarchy check
      if (data.parentDepartmentId && data.parentDepartmentId === id) {
        throw new Error('A department cannot be its own parent department.');
      }
      const payload = {
        ...data,
        updatedAt: new Date().toISOString()
      };
      await db.collection('departments').doc(String(id)).set(payload, { merge: true });
      if (typeof auditService !== 'undefined') {
        await auditService.log('DEPARTMENT_UPDATED', 'ORGANIZATION', 'departments', id, data);
      }
      return true;
    } catch (err) {
      console.error('Error updating department:', err);
      throw err;
    }
  },

  // 4. DESIGNATION & JOB LEVELS
  async getJobLevels(companyId = this.DEFAULT_COMPANY_ID) {
    try {
      const snap = await db.collection('jobLevels')
        .where('companyId', '==', companyId)
        .get();
      
      let list = snap.docs.map(d => ({ id: d.id, ...d.data() }));
      if (list.length === 0) {
        const defaults = (AppSettings.lists.jobLevels || []).map(l => ({ ...l, companyId }));
        for (const lvl of defaults) {
          const docRef = await db.collection('jobLevels').add({
            ...lvl,
            status: 'ACTIVE',
            createdAt: new Date().toISOString()
          });
          list.push({ id: docRef.id, ...lvl, status: 'ACTIVE' });
        }
      }
      return list.sort((a, b) => (a.rank || 0) - (b.rank || 0));
    } catch (err) {
      console.error('Error fetching job levels:', err);
      return [];
    }
  },

  async createJobLevel(data) {
    try {
      const payload = {
        rank: Number(data.rank) || 1,
        name: data.name.trim(),
        code: data.code.trim().toUpperCase(),
        description: data.description || '',
        companyId: data.companyId || this.DEFAULT_COMPANY_ID,
        status: 'ACTIVE',
        createdAt: new Date().toISOString()
      };
      const docRef = await db.collection('jobLevels').add(payload);
      return { id: docRef.id, ...payload };
    } catch (err) {
      console.error('Error creating job level:', err);
      throw err;
    }
  },

  async getDesignations(companyId = this.DEFAULT_COMPANY_ID) {
    try {
      const snap = await db.collection('designations')
        .where('companyId', '==', companyId)
        .get();
      return snap.docs.map(d => ({ id: d.id, ...d.data() })).sort((a, b) => (a.name || '').localeCompare(b.name || ''));
    } catch (err) {
      console.error('Error fetching designations:', err);
      return [];
    }
  },

  async createDesignation(data) {
    try {
      const companyId = data.companyId || this.DEFAULT_COMPANY_ID;
      const codeCheck = await db.collection('designations')
        .where('companyId', '==', companyId)
        .where('code', '==', data.code.toUpperCase())
        .get();
      if (!codeCheck.empty) {
        throw new Error(`Designation code "${data.code}" already exists.`);
      }

      const payload = {
        name: data.name.trim(),
        code: data.code.trim().toUpperCase(),
        description: data.description || '',
        levelId: data.levelId || '',
        levelName: data.levelName || '',
        departmentId: data.departmentId || '',
        departmentName: data.departmentName || '',
        status: data.status || 'ACTIVE',
        companyId,
        createdAt: new Date().toISOString(),
        updatedAt: new Date().toISOString()
      };
      const docRef = await db.collection('designations').add(payload);
      if (typeof auditService !== 'undefined') {
        await auditService.log('DESIGNATION_CREATED', 'ORGANIZATION', 'designations', docRef.id, payload);
      }
      return { id: docRef.id, ...payload };
    } catch (err) {
      console.error('Error creating designation:', err);
      throw err;
    }
  },

  async updateDesignation(id, data) {
    try {
      const payload = {
        ...data,
        updatedAt: new Date().toISOString()
      };
      await db.collection('designations').doc(id).update(payload);
      if (typeof auditService !== 'undefined') {
        await auditService.log('DESIGNATION_UPDATED', 'ORGANIZATION', 'designations', id, data);
      }
      return true;
    } catch (err) {
      console.error('Error updating designation:', err);
      throw err;
    }
  },

  // 5. SHIFT MASTER & OVERNIGHT SHIFTS
  async getShifts(companyId = this.DEFAULT_COMPANY_ID) {
    try {
      const snap = await db.collection('shifts')
        .where('companyId', '==', companyId)
        .get();
      
      const list = snap.docs.map(d => ({ id: d.id, ...d.data() }));
      return list;
    } catch (err) {
      console.error('Error fetching shifts:', err);
      return [];
    }
  },

  async createShift(data) {
    try {
      const companyId = data.companyId || this.DEFAULT_COMPANY_ID;
      const isOvernight = data.isOvernight || (data.endTime < data.startTime);

      let workingHours = Number(data.workingHours);
      if (!workingHours) {
        // Calculate diff in hours
        const [sh, sm] = data.startTime.split(':').map(Number);
        const [eh, em] = data.endTime.split(':').map(Number);
        let startMins = sh * 60 + sm;
        let endMins = eh * 60 + em;
        if (endMins < startMins) endMins += 24 * 60; // Next day
        const netMins = endMins - startMins - (Number(data.breakDuration) || 60);
        workingHours = Number((netMins / 60).toFixed(1));
      }

      const payload = {
        name: data.name.trim(),
        code: data.code.trim().toUpperCase(),
        startTime: data.startTime,
        endTime: data.endTime,
        breakDuration: Number(data.breakDuration) || 60,
        gracePeriod: Number(data.gracePeriod) || 15,
        workingHours,
        isOvernight,
        status: data.status || 'ACTIVE',
        companyId,
        createdAt: new Date().toISOString(),
        updatedAt: new Date().toISOString()
      };

      const docRef = await db.collection('shifts').add(payload);
      if (typeof auditService !== 'undefined') {
        await auditService.log('SHIFT_CREATED', 'ORGANIZATION', 'shifts', docRef.id, payload);
      }
      return { id: docRef.id, ...payload };
    } catch (err) {
      console.error('Error creating shift:', err);
      throw err;
    }
  },

  async updateShift(id, data) {
    try {
      const isOvernight = data.isOvernight || (data.endTime && data.startTime && data.endTime < data.startTime);
      const payload = {
        ...data,
        isOvernight,
        updatedAt: new Date().toISOString()
      };
      await db.collection('shifts').doc(id).update(payload);
      if (typeof auditService !== 'undefined') {
        await auditService.log('SHIFT_UPDATED', 'ORGANIZATION', 'shifts', id, data);
      }
      return true;
    } catch (err) {
      console.error('Error updating shift:', err);
      throw err;
    }
  },

  // 6. HOLIDAY CALENDAR & MANAGEMENT
  async getHolidays(companyId = this.DEFAULT_COMPANY_ID, year = new Date().getFullYear()) {
    try {
      if (typeof attendanceSettingsService !== 'undefined') {
        const hList = await attendanceSettingsService.getHolidays(companyId);
        if (hList && hList.length > 0) return hList;
      }
      const snap = await db.collection('holidays')
        .where('companyId', '==', companyId)
        .get();
      
      const list = snap.docs.map(d => ({ id: d.id, ...d.data() }));
      return list.sort((a, b) => a.date.localeCompare(b.date));
    } catch (err) {
      console.error('Error fetching holidays:', err);
      return [];
    }
  },

  async createHoliday(data) {
    try {
      const companyId = data.companyId || this.DEFAULT_COMPANY_ID;
      const payload = {
        name: data.name.trim(),
        date: data.date,
        type: data.type || 'PUBLIC',
        branchIds: data.branchIds && data.branchIds.length > 0 ? data.branchIds : ['ALL'],
        description: data.description || '',
        status: 'ACTIVE',
        companyId,
        createdAt: new Date().toISOString()
      };
      const docRef = await db.collection('holidays').add(payload);
      if (typeof auditService !== 'undefined') {
        await auditService.log('HOLIDAY_CREATED', 'ORGANIZATION', 'holidays', docRef.id, payload);
      }
      return { id: docRef.id, ...payload };
    } catch (err) {
      console.error('Error creating holiday:', err);
      throw err;
    }
  },

  async deleteHoliday(id) {
    try {
      await db.collection('holidays').doc(id).delete();
      if (typeof auditService !== 'undefined') {
        await auditService.log('HOLIDAY_DELETED', 'ORGANIZATION', 'holidays', id, {});
      }
      return true;
    } catch (err) {
      console.error('Error deleting holiday:', err);
      throw err;
    }
  },

  // 7. LEAVE TYPES MASTER
  async getLeaveTypes(companyId = this.DEFAULT_COMPANY_ID) {
    try {
      const snap = await db.collection('leaveTypes')
        .where('companyId', '==', companyId)
        .get();
      
      let list = snap.docs.map(d => ({ id: d.id, ...d.data() }));
      if (list.length === 0) {
        const defaults = AppSettings.leave.types.map(t => ({ name: t.name, code: t.code, paid: t.paid, annualAllocation: t.paid ? Math.max(0, ...AppSettings.leave.tiers.map(x => x.daysPerYear)) : 0, carryForwardAllowed: t.carryForwardAllowed, maximumCarryForward: t.maxCarryForward, requiresDocument: false, requiresApproval: true, status: 'ACTIVE', companyId }));
        for (const lt of defaults) {
          const docRef = await db.collection('leaveTypes').add({
            ...lt,
            createdAt: new Date().toISOString()
          });
          list.push({ id: docRef.id, ...lt });
        }
      }
      return list;
    } catch (err) {
      console.error('Error fetching leave types:', err);
      return [];
    }
  },

  async createLeaveType(data) {
    try {
      const payload = {
        name: data.name.trim(),
        code: data.code.trim().toUpperCase(),
        paid: data.paid !== false,
        annualAllocation: Number(data.annualAllocation) || 0,
        carryForwardAllowed: !!data.carryForwardAllowed,
        maximumCarryForward: Number(data.maximumCarryForward) || 0,
        requiresDocument: !!data.requiresDocument,
        requiresApproval: data.requiresApproval !== false,
        description: data.description || '',
        status: 'ACTIVE',
        companyId: data.companyId || this.DEFAULT_COMPANY_ID,
        createdAt: new Date().toISOString()
      };
      const docRef = await db.collection('leaveTypes').add(payload);
      return { id: docRef.id, ...payload };
    } catch (err) {
      console.error('Error creating leave type:', err);
      throw err;
    }
  },

  // 8. HR POLICIES & ACKNOWLEDGEMENT
  async getPolicies(companyId = this.DEFAULT_COMPANY_ID) {
    try {
      const snap = await db.collection('policies')
        .where('companyId', '==', companyId)
        .get();
      
      let list = snap.docs.map(d => ({ id: d.id, ...d.data() }));
      return list;
    } catch (err) {
      console.error('Error fetching policies:', err);
      return [];
    }
  },

  async createPolicy(data, file = null) {
    try {
      const companyId = data.companyId || this.DEFAULT_COMPANY_ID;
      let documentUrl = '';
      let documentName = '';

      if (file) {
        const uploadRecord = await hostingerStorageService.uploadFile(file, {
          category: 'COMPANY_POLICY',
          companyId
        });
        documentUrl = uploadRecord.fileUrl;
        documentName = file.name;
      }

      const payload = {
        title: data.title.trim(),
        category: data.category || 'GENERAL',
        description: data.description || '',
        version: data.version || 'v1.0',
        effectiveDate: data.effectiveDate || new Date().toISOString().split('T')[0],
        documentUrl,
        documentName,
        status: data.status || 'PUBLISHED',
        createdBy: AuthGuard.userProfile?.displayName || 'HR Administration',
        companyId,
        createdAt: new Date().toISOString(),
        updatedAt: new Date().toISOString()
      };

      const docRef = await db.collection('policies').add(payload);
      if (typeof auditService !== 'undefined') {
        await auditService.log('POLICY_CREATED', 'ORGANIZATION', 'policies', docRef.id, payload);
      }
      return { id: docRef.id, ...payload };
    } catch (err) {
      console.error('Error creating policy:', err);
      throw err;
    }
  },

  // 9. WORK LOCATIONS & EMPLOYMENT TYPES
  async getWorkLocations(companyId = this.DEFAULT_COMPANY_ID) {
    try {
      const snap = await db.collection('workLocations')
        .where('companyId', '==', companyId)
        .get();
      let list = snap.docs.map(d => ({ id: d.id, ...d.data() }));
      return list;
    } catch (err) {
      console.error('Error fetching work locations:', err);
      return [];
    }
  },

  async createWorkLocation(data) {
    try {
      const payload = {
        name: data.name.trim(),
        type: data.type || 'OFFICE',
        address: data.address || '',
        timezone: data.timezone || 'Asia/Kolkata',
        status: 'ACTIVE',
        companyId: data.companyId || this.DEFAULT_COMPANY_ID,
        createdAt: new Date().toISOString()
      };
      const docRef = await db.collection('workLocations').add(payload);
      return { id: docRef.id, ...payload };
    } catch (err) {
      console.error('Error creating work location:', err);
      throw err;
    }
  },

  // 10. RECORD ORGANIZATION CHANGE HISTORY (Effective Dates)
  async recordOrgChange(employeeId, employeeName, changeType, fromVal, toVal, effectiveDate = null) {
    try {
      const payload = {
        employeeId,
        employeeName,
        changeType,
        fromValue: fromVal,
        toValue: toVal,
        effectiveDate: effectiveDate || new Date().toISOString().split('T')[0],
        changedBy: AuthGuard.userProfile?.displayName || 'System Admin',
        companyId: AuthGuard.userProfile?.companyId || this.DEFAULT_COMPANY_ID,
        createdAt: new Date().toISOString()
      };
      await db.collection('organizationHistory').add(payload);
    } catch (e) {
      console.warn('Could not record org change history:', e);
    }
  }
};

window.organizationService = organizationService;
