

const settingsService = {
  get DEFAULT_COMPANY_ID() { return AppSettings.companyId; },

  async getCompanySettings(companyId = this.DEFAULT_COMPANY_ID) {
    try {
      const doc = await db.collection('companySettings').doc(companyId).get();
      if (doc.exists) {
        return { id: doc.id, ...doc.data() };
      }

      // Default system settings
      const defaults = {
        companyId,
        ...AppSettings.company,
        currencySymbol: AppSettings.company.currency,
        defaultLanguage: 'English',
        codeSeries: { employeeCodePrefix: 'D', employeeCodeDigits: 5, leavePrefix: 'LV-', invoicePrefix: 'INV-' },

        // Leave Configuration
        leave: {
          leaveYearCycle: 'CALENDAR_YEAR', // 'FINANCIAL_YEAR' or 'CALENDAR_YEAR'
          allowNegativeBalance: false,
          allowHalfDayLeave: true,
          requireDocumentForMedical: true,
          medicalLeaveDocThresholdDays: 2,
          autoEncashmentOnExit: true
        },

        // Payroll Configuration
        payroll: {
          frequency: 'MONTHLY',
          payDay: 30,
          calculateStatutoryPf: true,
          calculateStatutoryEsi: true,
          calculateStatutoryPt: true,
          allowReimbursementClaims: true
        },

        // Document Verification Configuration
        documents: {
          requireGovtId: true,
          requireAddressProof: true,
          requireEducationalDocs: true,
          requirePreviousRelievingLetter: false,
          expiryReminderDays: 30
        },

        updatedAt: new Date().toISOString()
      };

      await db.collection('companySettings').doc(companyId).set(defaults);
      return { id: companyId, ...defaults };
    } catch (err) {
      console.error('Error getting company settings:', err);
      return null;
    }
  },

  async updateCompanySettings(companyId, updateData) {
    try {
      const payload = {
        ...updateData,
        updatedAt: new Date().toISOString()
      };
      await db.collection('companySettings').doc(companyId).set(payload, { merge: true });
      if (typeof auditService !== 'undefined') {
        await auditService.log('SETTINGS_UPDATED', 'SETTINGS', 'companySettings', companyId, updateData);
      }
      return true;
    } catch (err) {
      console.error('Error updating company settings:', err);
      throw err;
    }
  }
};

window.settingsService = settingsService;
