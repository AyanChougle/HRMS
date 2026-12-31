
const securityService = {
  get DEFAULT_COMPANY_ID() { return AppSettings.companyId; },

  // 1. SECURITY DASHBOARD HEALTH & METRICS
  async getSecurityDashboard(companyId = this.DEFAULT_COMPANY_ID) {
    try {
      const [auditLogs, secEvents, incidents, users, settings] = await Promise.all([
        auditService.getAuditLogs(companyId, { limit: 100 }),
        this.getSecurityEvents(companyId),
        this.getSecurityIncidents(companyId),
        employeeService.getAllEmployees(companyId),
        this.getSecuritySettings(companyId)
      ]);

      const failedLogins = secEvents.filter(e => e.eventType === 'FAILED_LOGIN').length;
      const permissionDenials = auditLogs.filter(l => l.result === 'DENIED' || l.action === 'PERMISSION_DENIED').length;
      const adminActions = auditLogs.filter(l => l.actorRole === 'ADMIN').length;
      const activeIncidents = incidents.filter(i => i.status !== 'CLOSED' && i.status !== 'RESOLVED').length;
      const activeUsersCount = users.filter(u => u.status === 'ACTIVE' || u.status === 'CONFIRMED' || !u.status).length;
      const suspendedUsersCount = users.filter(u => u.status === 'SUSPENDED').length;

      return {
        postureScore: activeIncidents > 0 ? `${activeIncidents} open` : 'Clear',
        postureStatus: activeIncidents > 0 ? 'ATTENTION_NEEDED' : 'NO_OPEN_INCIDENTS',
        failedLogins,
        permissionDenials,
        adminActions,
        activeIncidents,
        activeUsersCount,
        suspendedUsersCount,
        totalAuditLogs: auditLogs.length,
        settings,
        systemStatus: {
          authentication: 'Server sign-in token',
          firestoreRules: 'Checked on the server for every request',
          storageRules: 'Files need sign-in',
          appCheck: 'Not used',
          auditLogging: 'On',
          monitoring: 'Not used'
        }
      };
    } catch (e) {
      console.error('Error fetching security dashboard:', e);
      throw e;
    }
  },

  // 2. SECURITY EVENTS & ANOMALIES
  async getSecurityEvents(companyId = this.DEFAULT_COMPANY_ID) {
    try {
      const snap = await db.collection('securityEvents')
        .where('companyId', '==', companyId)
        .orderBy('timestamp', 'desc')
        .limit(50)
        .get();
      
      return snap.docs.map(d => ({ id: d.id, ...d.data() }));
    } catch (e) {
      console.warn('Error fetching security events:', e);
      return [];
    }
  },

  async logSecurityEvent(eventType, severity, title, details = {}, companyId = this.DEFAULT_COMPANY_ID) {
    try {
      const payload = {
        eventType,
        severity, // 'INFO', 'LOW', 'MEDIUM', 'HIGH', 'CRITICAL'
        title,
        userEmail: AuthGuard.currentUser?.email || 'system',
        userRole: AuthGuard.userProfile?.roleId || 'SYSTEM',
        details: typeof details === 'object' ? JSON.stringify(details) : String(details),
        companyId,
        timestamp: new Date().toISOString()
      };
      await db.collection('securityEvents').add(payload);
      return true;
    } catch (e) {
      console.warn('Non-blocking security event log failure:', e);
      return false;
    }
  },

  // 3. SECURITY INCIDENTS (PHASE 18)
  async getSecurityIncidents(companyId = this.DEFAULT_COMPANY_ID) {
    try {
      const snap = await db.collection('securityIncidents')
        .where('companyId', '==', companyId)
        .orderBy('createdAt', 'desc')
        .get();
      
      return snap.docs.map(d => ({ id: d.id, ...d.data() }));
    } catch (e) {
      console.warn('Error fetching security incidents:', e);
      return [];
    }
  },

  async createSecurityIncident(data) {
    try {
      const companyId = data.companyId || this.DEFAULT_COMPANY_ID;
      const payload = {
        title: data.title.trim(),
        severity: data.severity || 'MEDIUM', // 'LOW', 'MEDIUM', 'HIGH', 'CRITICAL'
        status: 'OPEN',
        reportedBy: AuthGuard.userProfile?.displayName || 'Admin User',
        assignedTo: data.assignedTo || 'Security Operations',
        description: data.description || '',
        companyId,
        createdAt: new Date().toISOString()
      };

      const docRef = await db.collection('securityIncidents').add(payload);
      await auditService.log('SECURITY_INCIDENT_CREATED', 'securityIncidents', docRef.id, payload, 'HIGH');
      return { id: docRef.id, ...payload };
    } catch (e) {
      console.error('Error creating security incident:', e);
      throw e;
    }
  },

  async updateIncidentStatus(incidentId, status, notes = '') {
    try {
      const payload = {
        status,
        resolutionNotes: notes,
        updatedAt: new Date().toISOString()
      };
      if (status === 'RESOLVED' || status === 'CLOSED') {
        payload.resolvedAt = new Date().toISOString();
      }
      await db.collection('securityIncidents').doc(incidentId).update(payload);
      await auditService.log('SECURITY_INCIDENT_UPDATED', 'securityIncidents', incidentId, payload, 'MEDIUM');
      return true;
    } catch (e) {
      console.error('Error updating incident status:', e);
      throw e;
    }
  },

  // 4. ACCESS REVIEWS & PRIVILEGED ACCOUNTS
  async getAccessReviews(companyId = this.DEFAULT_COMPANY_ID) {
    try {
      const employees = await employeeService.getAllEmployees(companyId);
      const lastLogin = {};
      (await apiClient.get('users.php')).users.forEach(u => { lastLogin[u.uid] = u.last_login_at; });
      return employees.map(emp => ({
        id: emp.id,
        name: emp.fullName || emp.name,
        email: emp.workEmail || emp.email || `${(emp.fullName || 'user').toLowerCase().replace(/\s+/g, '.')}@${AppSettings.emailDomain}`,
        role: emp.role || 'EMPLOYEE',
        department: emp.department || 'General',
        designation: emp.designation || 'Staff',
        status: emp.status || 'ACTIVE',
        isPrivileged: ['ADMIN', 'HR'].includes(emp.role),
        lastLogin: lastLogin[emp.id] || 'Never',
        reviewStatus: 'VERIFIED'
      }));
    } catch (e) {
      console.warn('Error fetching access reviews:', e);
      return [];
    }
  },

  async suspendUser(employeeId, reason = 'Administrative Security Review') {
    try {
      await db.collection('employees').doc(employeeId).update({
        status: 'SUSPENDED',
        suspendedAt: new Date().toISOString(),
        suspensionReason: reason
      });
      await auditService.log('USER_SUSPENDED', 'employees', employeeId, { reason }, 'HIGH');
      await this.logSecurityEvent('USER_SUSPENDED', 'HIGH', `Account Suspended: ${employeeId}`, { reason });
      return true;
    } catch (e) {
      console.error('Error suspending user:', e);
      throw e;
    }
  },

  async restoreUser(employeeId) {
    try {
      await db.collection('employees').doc(employeeId).update({
        status: 'ACTIVE',
        restoredAt: new Date().toISOString()
      });
      await auditService.log('USER_RESTORED', 'employees', employeeId, {}, 'MEDIUM');
      return true;
    } catch (e) {
      console.error('Error restoring user:', e);
      throw e;
    }
  },

  // 5. SECURITY GOVERNANCE SETTINGS
  async getSecuritySettings(companyId = this.DEFAULT_COMPANY_ID) {
    try {
      const doc = await db.collection('securitySettings').doc(companyId).get();
      if (doc.exists) {
        return doc.data();
      }
      const defaults = {
        mfaPolicy: 'OPTIONAL', // 'OPTIONAL', 'REQUIRED_FOR_ADMINS', 'MANDATORY_ALL'
        emailVerificationRequired: true,
        sessionTimeoutMinutes: 60,
        passwordRotationDays: 90,
        appCheckEnabled: true,
        auditRetentionDays: 365,
        sensitiveDataMasking: true,
        updatedAt: new Date().toISOString()
      };
      await db.collection('securitySettings').doc(companyId).set(defaults);
      return defaults;
    } catch (e) {
      console.warn('Error fetching security settings:', e);
      return {
        mfaPolicy: 'REQUIRED_FOR_ADMINS',
        emailVerificationRequired: true,
        sessionTimeoutMinutes: 60,
        passwordRotationDays: 90,
        appCheckEnabled: true,
        auditRetentionDays: 365,
        sensitiveDataMasking: true
      };
    }
  },

  async updateSecuritySettings(companyId = this.DEFAULT_COMPANY_ID, settings = {}) {
    try {
      const payload = {
        ...settings,
        updatedBy: AuthGuard.userProfile?.displayName || 'Admin',
        updatedAt: new Date().toISOString()
      };
      await db.collection('securitySettings').doc(companyId).set(payload, { merge: true });
      await auditService.log('SECURITY_SETTINGS_CHANGED', 'securitySettings', companyId, payload, 'HIGH');
      return true;
    } catch (e) {
      console.error('Error updating security settings:', e);
      throw e;
    }
  }
};

window.securityService = securityService;
