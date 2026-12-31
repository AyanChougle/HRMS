
const trainingService = {
  // Official 7-Day Training Modules Framework
  get SEVEN_DAY_MODULES() { return AppSettings.fill(AppSettings.lists.trainingModules || []); },

  // 1. TRAINEES MANAGEMENT
  async getTrainees(filters = {}) {
    try {
      const companyId = filters.companyId || AuthGuard.userProfile?.companyId || AppSettings.companyId;
      let query = db.collection('trainees').where('companyId', '==', companyId);

      if (filters.status && filters.status !== 'ALL') {
        query = query.where('status', '==', filters.status);
      }
      if (filters.trainerId) {
        query = query.where('trainerId', '==', filters.trainerId);
      }
      if (filters.department && filters.department !== 'ALL') {
        query = query.where('department', '==', filters.department);
      }

      const snapshot = await query.get();
      return snapshot.docs.map(doc => ({ id: doc.id, ...doc.data() }));
    } catch (e) {
      console.warn('Error fetching trainees:', e);
      return [];
    }
  },

  async getTrainee(traineeId) {
    try {
      const doc = await db.collection('trainees').doc(traineeId).get();
      return doc.exists ? { id: doc.id, ...doc.data() } : null;
    } catch (e) {
      return null;
    }
  },

  async createTrainee(data) {
    try {
      const companyId = data.companyId || AuthGuard.userProfile?.companyId || AppSettings.companyId;
      const currentDay = Number(data.currentDay) || 1;
      const totalDays = 7;
      const progress = Math.round((currentDay / totalDays) * 100);

      const payload = {
        companyId,
        fullName: data.fullName.trim(),
        email: data.email.trim().toLowerCase(),
        traineeCode: data.traineeCode || `TRN-${Date.now().toString().slice(-4)}`,
        department: data.department || '',
        track: data.track || '7-Day Core Training Modules',
        trainerId: data.trainerId || null,
        trainerName: data.trainerName || (typeof AuthGuard !== 'undefined' && AuthGuard?.userProfile?.displayName) || 'Corporate Trainer',
        batchName: data.batchName || `Batch ${new Date().getFullYear()}-Q${Math.floor(new Date().getMonth() / 3) + 1}`,
        currentDay: currentDay,
        totalDays: totalDays,
        currentModuleTitle: this.SEVEN_DAY_MODULES[currentDay - 1]?.title || 'Day 1 Training',
        startDate: data.startDate || new Date().toISOString().slice(0, 10),
        targetEndDate: data.targetEndDate || new Date(Date.now() + 7 * 86400000).toISOString().slice(0, 10),
        progress: progress,
        completedModules: currentDay > 1 ? currentDay - 1 : 0,
        totalModules: totalDays,
        status: data.status || 'IN_TRAINING', // IN_TRAINING, CERTIFIED, HANDED_OVER
        rating: Number(data.rating) || 0,
        createdAt: new Date().toISOString(),
        updatedAt: new Date().toISOString(),
        createdBy: AuthGuard.userProfile?.displayName || 'HR Administrator'
      };

      const docRef = await db.collection('trainees').add(payload);
      if (typeof auditService !== 'undefined') {
        await auditService.log('TRAINEE_ENROLLED', 'L&D', 'trainees', docRef.id, payload);
      }
      return { id: docRef.id, ...payload };
    } catch (e) {
      console.error('Error creating trainee:', e);
      throw e;
    }
  },

  async updateTrainee(traineeId, updates) {
    try {
      await db.collection('trainees').doc(traineeId).set({
        ...updates,
        updatedAt: new Date().toISOString()
      }, { merge: true });
      return true;
    } catch (e) {
      throw e;
    }
  },

  async deleteTrainee(traineeId) {
    try {
      await db.collection('trainees').doc(traineeId).delete();
      return true;
    } catch (e) {
      throw e;
    }
  },

  // 2. TRAINERS & MENTORS DIRECTORY
  async getTrainers(filters = {}) {
    try {
      const companyId = filters.companyId || AuthGuard.userProfile?.companyId || AppSettings.companyId;
      let query = db.collection('trainers').where('companyId', '==', companyId);

      const snapshot = await query.get();
      return snapshot.docs.map(doc => ({ id: doc.id, ...doc.data() }));
    } catch (e) {
      console.warn('Error fetching trainers:', e);
      return [];
    }
  },

  async createTrainer(data) {
    try {
      const companyId = data.companyId || AuthGuard.userProfile?.companyId || AppSettings.companyId;
      const payload = {
        companyId,
        fullName: data.fullName.trim(),
        email: data.email.trim().toLowerCase(),
        phone: data.phone || '+91 98000 00000',
        trainerType: data.trainerType || 'INTERNAL', // INTERNAL, EXTERNAL
        designation: data.designation || 'Senior Technical Mentor',
        specialization: data.specialization || 'Full Stack Architecture & Cloud',
        batchesConducted: Number(data.batchesConducted) || 0,
        activeTrainees: Number(data.activeTrainees) || 0,
        rating: Number(data.rating) || 5.0,
        bio: data.bio || 'Experienced technical instructor and organizational coach.',
        createdAt: new Date().toISOString(),
        updatedAt: new Date().toISOString()
      };

      const docRef = await db.collection('trainers').add(payload);
      return { id: docRef.id, ...payload };
    } catch (e) {
      console.error('Error creating trainer:', e);
      throw e;
    }
  },

  async deleteTrainer(trainerId) {
    try {
      await db.collection('trainers').doc(trainerId).delete();
      return true;
    } catch (e) {
      throw e;
    }
  },

  // 3. TRAINING PROGRAMS & BATCHES
  async getPrograms(filters = {}) {
    try {
      const companyId = filters.companyId || AuthGuard.userProfile?.companyId || AppSettings.companyId;
      let query = db.collection('trainingPrograms').where('companyId', '==', companyId);

      const snapshot = await query.get();
      return snapshot.docs.map(doc => ({ id: doc.id, ...doc.data() }));
    } catch (e) {
      console.warn('Error fetching training programs:', e);
      return [];
    }
  },

  async createProgram(data) {
    try {
      const companyId = data.companyId || AuthGuard.userProfile?.companyId || AppSettings.companyId;
      const payload = {
        companyId,
        title: data.title.trim(),
        category: data.category || 'Technical Engineering',
        duration: data.duration || '8 Weeks',
        mode: data.mode || 'CLASSROOM', // HYBRID, CLASSROOM, VIRTUAL
        trainerName: data.trainerName || 'Assigned Lead',
        trainerId: data.trainerId || null,
        enrolledCount: Number(data.enrolledCount) || 0,
        status: data.status || 'ACTIVE', // ACTIVE, UPCOMING, COMPLETED
        modules: Array.isArray(data.modules) ? data.modules : (data.modules ? data.modules.split('\n').map(m => m.trim()).filter(Boolean) : ['Foundational Overview', 'Deep Dive Core', 'Practical Project', 'Assessment & Certification']),
        description: data.description || 'Comprehensive organizational upskilling and mentorship program.',
        createdAt: new Date().toISOString(),
        updatedAt: new Date().toISOString()
      };

      const docRef = await db.collection('trainingPrograms').add(payload);
      return { id: docRef.id, ...payload };
    } catch (e) {
      console.error('Error creating program:', e);
      throw e;
    }
  },

  async deleteProgram(programId) {
    try {
      await db.collection('trainingPrograms').doc(programId).delete();
      return true;
    } catch (e) {
      throw e;
    }
  },

  // 4. RECORD EVALUATION & CERTIFY
  async evaluateTrainee(traineeId, evaluationData) {
    try {
      const updates = {
        progress: Number(evaluationData.progress) || 0,
        rating: Number(evaluationData.rating) || 5,
        status: evaluationData.status || 'CERTIFIED',
        evaluationNotes: evaluationData.notes || '',
        evaluatedBy: AuthGuard.userProfile?.displayName || 'Lead Trainer',
        evaluatedAt: new Date().toISOString()
      };

      if (updates.status === 'CERTIFIED') {
        updates.certifiedDate = new Date().toISOString().slice(0, 10);
      }

      await this.updateTrainee(traineeId, updates);
      if (typeof Toast !== 'undefined') {
        Toast.success('Trainee evaluation recorded successfully!');
      }
      return true;
    } catch (e) {
      throw e;
    }
  },

  // 5. PROGRESSION ACTIONS
  async advanceTraineeDay(traineeId, currentDay) {
    try {
      const nextDay = Math.min(Number(currentDay) + 1, 7);
      const nextModule = this.SEVEN_DAY_MODULES[nextDay - 1];
      const progress = Math.round((nextDay / 7) * 100);

      const updates = {
        currentDay: nextDay,
        completedModules: nextDay - 1,
        progress: progress,
        currentModuleTitle: nextModule?.title || `Day ${nextDay} Training`,
        status: nextDay === 6 ? 'CERTIFIED' : (nextDay === 7 ? 'HANDED_OVER' : 'IN_TRAINING'),
        lastAdvancedAt: new Date().toISOString(),
        lastAdvancedBy: AuthGuard.userProfile?.displayName || 'Lead Trainer'
      };

      if (nextDay === 6) {
        updates.certifiedDate = new Date().toISOString().slice(0, 10);
      }
      if (nextDay === 7) {
        updates.handoverDate = new Date().toISOString().slice(0, 10);
      }

      await this.updateTrainee(traineeId, updates);
      if (typeof Toast !== 'undefined') {
        Toast.success(`Trainee advanced to Day ${nextDay}: ${nextModule?.title || ''}`);
      }
      return updates;
    } catch (e) {
      console.error('Error advancing trainee day:', e);
      throw e;
    }
  },

  async certifyTrainee(traineeId, rating = 5, notes = 'Completed Day 6 certification evaluation successfully.') {
    const res = await this.evaluateTrainee(traineeId, {
      progress: 100,
      rating: Number(rating) || 5,
      status: 'CERTIFIED',
      notes: notes
    });

    try {
      // 1. Fetch Trainee Doc to get the actual Employee ID (often they are the same)
      const traineeDoc = await db.collection('trainees').doc(traineeId).get();
      if (!traineeDoc.exists) return res;
      
      const traineeData = traineeDoc.data();
      const employeeId = traineeData.employeeId || traineeId; // Fallback to traineeId if it matches

      // 2. Update Employees Collection
      await db.collection('employees').doc(employeeId).set({
        roleId: 'EMPLOYEE',
        trainingStatus: 'COMPLETED',
        certificationStatus: 'PASSED',
        employmentStatus: 'ACTIVE',
        updatedAt: new Date().toISOString()
      }, { merge: true });

      // 4. Log Audit
      if (window.auditService) {
        await auditService.log('CERTIFICATION_PASSED', 'TRAINING', 'employees', employeeId, { rating, notes });
      }

      console.log(`Successfully transitioned Trainee ${employeeId} to Employee.`);
    } catch (err) {
      console.warn('Error transitioning trainee to employee:', err);
    }
    
    return res;
  },

  
  async failTrainee(traineeId, reason) {
    try {
      const traineeDoc = await db.collection('trainees').doc(traineeId).get();
      if (!traineeDoc.exists) throw new Error("Trainee not found.");
      
      const traineeData = traineeDoc.data();
      const employeeId = traineeData.employeeId || traineeId;

      // 1. Update Trainee Record
      await this.updateTrainee(traineeId, {
        progress: 0,
        status: 'FAILED',
        certificationStatus: 'FAILED',
        trainingStatus: 'FAILED',
        terminationReason: reason,
        terminatedAt: new Date().toISOString(),
        terminatedBy: AuthGuard.userProfile?.displayName || 'Lead Trainer'
      });

      // 2. Update Employee Record (Trigger HR Workflow)
      await db.collection('employees').doc(employeeId).set({
        employmentStatus: 'TERMINATED',
        trainingStatus: 'FAILED',
        certificationStatus: 'FAILED',
        isActive: false,
        terminationReason: reason,
        terminatedAt: new Date().toISOString(),
        updatedAt: new Date().toISOString()
      }, { merge: true });

      // 4. Create HR Workflow Request / Notification
      if (window.auditService) {
        await auditService.log('CERTIFICATION_FAILED', 'TRAINING', 'employees', employeeId, { reason });
      }

      console.log(`Successfully marked Trainee ${employeeId} as FAILED and triggered termination.`);
      return true;
    } catch (e) {
      console.error('Error failing trainee:', e);
      throw e;
    }
  },

  async handoverToFloor(traineeId, department = '', teamLeadName = 'Reporting Manager') {
    try {
      const updates = {
        currentDay: 7,
        completedModules: 7,
        progress: 100,
        status: 'HANDED_OVER',
        handoverDepartment: department,
        assignedTeamLead: teamLeadName,
        handoverDate: new Date().toISOString().slice(0, 10),
        handedOverBy: AuthGuard.userProfile?.displayName || 'Lead Trainer'
      };
      await this.updateTrainee(traineeId, updates);
      if (typeof Toast !== 'undefined') {
        Toast.success(`Trainee officially handed over to ${department} floor!`);
      }
      return updates;
    } catch (e) {
      console.error('Error completing floor handover:', e);
      throw e;
    }
  }
};

window.trainingService = trainingService;
