
const leavePolicyService = {
  // Leave types and the days earned by time worked come from the settings table
  async getLeaveTypes() {
    const top = AppSettings.leave.tiers.reduce((a, t) => (t.daysPerYear >= a.daysPerYear ? t : a), { daysPerYear: 0, maxPerMonth: 0 });
    return AppSettings.leave.types.map(t => ({ id: `type_${t.code}`, ...t, annualQuota: t.paid ? top.daysPerYear : 0, monthlyQuota: t.paid ? top.maxPerMonth : 0 }));
  },

  // Create custom leave type
  async createLeaveType(data) {
    try {
      const payload = {
        code: data.code.toUpperCase(),
        name: data.name,
        annualQuota: Number(data.annualQuota) || 12,
        paid: data.paid !== false,
        carryForwardAllowed: !!data.carryForwardAllowed,
        maxCarryForward: Number(data.maxCarryForward) || 0,
        allowHalfDay: !!data.allowHalfDay,
        encashmentAllowed: !!data.encashmentAllowed,
        description: data.description || '',
        companyId: data.companyId || AuthGuard.userProfile?.companyId || AppSettings.companyId,
        status: 'ACTIVE',
        createdAt: new Date().toISOString(),
        updatedAt: new Date().toISOString()
      };

      const docRef = await db.collection('leaveTypes').add(payload);
      await auditService.log('LEAVE_TYPE_CREATED', 'LEAVE', 'leaveTypes', docRef.id, payload);
      return { id: docRef.id, ...payload };
    } catch (e) {
      console.error('Error creating leave type:', e);
      throw e;
    }
  }
};

window.leavePolicyService = leavePolicyService;
