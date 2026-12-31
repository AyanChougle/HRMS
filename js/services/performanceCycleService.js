
const performanceCycleService = {
  // Built-in Default Annual Cycle
  DEFAULT_CYCLE: {
    name: `${new Date().getFullYear()} Annual Performance Review`,
    type: 'ANNUAL',
    startDate: `${new Date().getFullYear()}-01-01`,
    endDate: `${new Date().getFullYear()}-12-31`,
    goalStartDate: `${new Date().getFullYear()}-01-01`,
    goalEndDate: `${new Date().getFullYear()}-03-31`,
    selfReviewStart: `${new Date().getFullYear()}-09-01`,
    selfReviewEnd: `${new Date().getFullYear()}-09-15`,
    managerReviewStart: `${new Date().getFullYear()}-09-16`,
    managerReviewEnd: `${new Date().getFullYear()}-09-30`,
    status: 'ACTIVE' // ACTIVE, SELF_REVIEW, MANAGER_REVIEW, HR_REVIEW, COMPLETED, ARCHIVED
  },

  async getCycles(companyId = AppSettings.companyId) {
    try {
      let snapshot;
      try {
        snapshot = await db.collection('performanceCycles')
          .where('companyId', '==', companyId)
          .orderBy('createdAt', 'desc')
          .get();
      } catch (idxErr) {
        snapshot = await db.collection('performanceCycles')
          .where('companyId', '==', companyId)
          .get();
      }

      if (!snapshot.empty) {
        return snapshot.docs.map(doc => ({ id: doc.id, ...doc.data() }));
      }

      // Initialize default cycle if empty
      const payload = {
        ...this.DEFAULT_CYCLE,
        companyId,
        createdAt: new Date().toISOString(),
        updatedAt: new Date().toISOString(),
        createdBy: 'HR Administration'
      };

      const docRef = await db.collection('performanceCycles').add(payload);
      return [{ id: docRef.id, ...payload }];
    } catch (e) {
      console.warn('Error fetching performance cycles, using fallback:', e);
      return [{ id: `cycle_${new Date().getFullYear()}_annual`, ...this.DEFAULT_CYCLE }];
    }
  },

  async getActiveCycle(companyId = AppSettings.companyId) {
    const cycles = await this.getCycles(companyId);
    return cycles.find(c => c.status === 'ACTIVE' || c.status === 'SELF_REVIEW' || c.status === 'MANAGER_REVIEW') || cycles[0];
  },

  async createCycle(cycleData) {
    try {
      const payload = {
        name: cycleData.name,
        type: cycleData.type || 'ANNUAL',
        startDate: cycleData.startDate,
        endDate: cycleData.endDate,
        goalStartDate: cycleData.goalStartDate || cycleData.startDate,
        goalEndDate: cycleData.goalEndDate || cycleData.endDate,
        selfReviewStart: cycleData.selfReviewStart,
        selfReviewEnd: cycleData.selfReviewEnd,
        managerReviewStart: cycleData.managerReviewStart,
        managerReviewEnd: cycleData.managerReviewEnd,
        companyId: cycleData.companyId || AuthGuard.userProfile?.companyId || AppSettings.companyId,
        status: 'ACTIVE',
        createdAt: new Date().toISOString(),
        updatedAt: new Date().toISOString(),
        createdBy: AuthGuard.userProfile?.displayName || 'HR Admin'
      };

      const docRef = await db.collection('performanceCycles').add(payload);
      await auditService.log('PERFORMANCE_CYCLE_CREATED', 'PERFORMANCE', 'performanceCycles', docRef.id, payload);
      return { id: docRef.id, ...payload };
    } catch (e) {
      console.error('Error creating performance cycle:', e);
      throw e;
    }
  },

  async updateCycleStatus(cycleId, newStatus) {
    try {
      await db.collection('performanceCycles').doc(cycleId).update({
        status: newStatus,
        updatedAt: new Date().toISOString()
      });
      await auditService.log('PERFORMANCE_CYCLE_STATUS_CHANGED', 'PERFORMANCE', 'performanceCycles', cycleId, { newStatus });
      return true;
    } catch (e) {
      console.error('Error updating cycle status:', e);
      throw e;
    }
  }
};

window.performanceCycleService = performanceCycleService;
