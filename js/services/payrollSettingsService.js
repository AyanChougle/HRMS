
const payrollSettingsService = {
  get DEFAULT_SETTINGS() { return AppSettings.lists.payroll || { statutory: {} }; },

  async getSettings(companyId = AppSettings.companyId) {
    try {
      const doc = await db.collection('payrollSettings').doc(companyId).get();
      if (doc.exists) {
        const data = doc.data();
        const merged = {
          ...this.DEFAULT_SETTINGS,
          ...data,
          statutory: {
            ...this.DEFAULT_SETTINGS.statutory,
            ...(data.statutory || {})
          }
        };
        if (window.StatutoryEngine && merged.statutory) {
          window.StatutoryEngine.updateConfig(merged.statutory);
        }
        return merged;
      }
      return this.DEFAULT_SETTINGS;
    } catch (e) {
      console.warn('Could not fetch payroll settings, using defaults:', e);
      return this.DEFAULT_SETTINGS;
    }
  },

  async getStatutorySettings(companyId = AppSettings.companyId) {
    const settings = await this.getSettings(companyId);
    return settings.statutory || this.DEFAULT_SETTINGS.statutory;
  },

  async updateStatutorySettings(companyId = AppSettings.companyId, statutorySettings) {
    try {
      const payload = {
        statutory: {
          ...this.DEFAULT_SETTINGS.statutory,
          ...statutorySettings
        },
        updatedBy: AuthGuard.userProfile?.displayName || AuthGuard.currentUser?.email || 'Admin',
        updatedAt: new Date().toISOString()
      };
      await db.collection('payrollSettings').doc(companyId).set(payload, { merge: true });
      if (window.StatutoryEngine) {
        window.StatutoryEngine.updateConfig(payload.statutory);
      }
      await auditService.log('STATUTORY_FUNDS_CONFIG_UPDATED', 'PAYROLL', 'payrollSettings', companyId, statutorySettings);
      return true;
    } catch (e) {
      console.error('Error updating statutory funds settings:', e);
      throw e;
    }
  },

  async updateSettings(companyId = AppSettings.companyId, newSettings) {
    try {
      const payload = {
        ...newSettings,
        updatedBy: AuthGuard.userProfile?.displayName || 'Payroll Admin',
        updatedAt: new Date().toISOString()
      };
      await db.collection('payrollSettings').doc(companyId).set(payload, { merge: true });
      if (newSettings.statutory && window.StatutoryEngine) {
        window.StatutoryEngine.updateConfig(newSettings.statutory);
      }
      await auditService.log('PAYROLL_SETTING_CHANGED', 'PAYROLL', 'payrollSettings', companyId, newSettings);
      return true;
    } catch (e) {
      console.error('Error saving payroll settings:', e);
      throw e;
    }
  }
};

window.payrollSettingsService = payrollSettingsService;
