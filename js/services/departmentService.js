
const departmentService = {
  // --- Departments ---
  async getDepartments(companyId = null) {
    try {
      // 1. Fetch dynamically from Hostinger MySQL API if available
      if (typeof apiClient !== 'undefined') {
        try {
          const resp = await apiClient.get('departments.php');
          if (resp && resp.success && Array.isArray(resp.departments) && resp.departments.length > 0) {
            return resp.departments.map(d => ({
              id: d.id,
              name: d.name,
              code: d.code,
              headName: d.head_name || '',
              description: d.description || '',
              status: d.status || 'ACTIVE',
              members: d.members || 0
            })).sort((a, b) => (a.name || '').localeCompare(b.name || ''));
          }
        } catch (apiErr) {
          console.warn('[DepartmentService] MySQL fetch notice:', apiErr.message);
        }
      }
      return [];
    } catch (err) {
      console.error('Error getting departments:', err);
      return [];
    }
  },

  async createDepartment(d) {
    const res = await apiClient.post('departments.php', { name: d.name, code: d.code, head_name: d.headName || '', description: d.description || '' });
    return { ...d, id: res.id };
  },

  async updateDepartment(id, d) {
    const old = (await this.getDepartments()).find(x => String(x.id) === String(id)) || {};
    const m = { ...old, ...d };
    await apiClient.post('departments.php', { id, name: m.name, code: m.code, head_name: d.head_name ?? m.headName ?? '', description: m.description || '', status: m.status || 'ACTIVE' });
    return true;
  },

  async deactivateDepartment(id) {
    return this.updateDepartment(id, { status: 'INACTIVE' });
  },

  async deleteDepartment(id) {
    await apiClient.delete('departments.php', { id });
    return true;
  },

  // --- Designations ---
  async getDesignations(companyId = null) {
    try {
      let query = db.collection('designations');
      if (companyId) {
        query = query.where('companyId', '==', companyId);
      }
      const snapshot = await query.orderBy('title', 'asc').get();
      return snapshot.docs.map(doc => ({ id: doc.id, ...doc.data() }));
    } catch (err) {
      console.error('Error getting designations:', err);
      return [];
    }
  },

  async createDesignation(data) {
    try {
      const newRef = db.collection('designations').doc();
      const payload = {
        ...data,
        status: data.status || 'ACTIVE',
        createdAt: new Date().toISOString(),
        updatedAt: new Date().toISOString()
      };
      await newRef.set(payload);
      await auditService.log('DESIGNATION_CREATED', 'ORGANIZATION', 'designations', newRef.id, payload);
      return { id: newRef.id, ...payload };
    } catch (err) {
      console.error('Error creating designation:', err);
      throw err;
    }
  },

  // --- Grades & Bands ---
  async getGrades(companyId = null) {
    try {
      let query = db.collection('grades');
      if (companyId) {
        query = query.where('companyId', '==', companyId);
      }
      const snapshot = await query.orderBy('code', 'asc').get();
      return snapshot.docs.map(doc => ({ id: doc.id, ...doc.data() }));
    } catch (err) {
      console.error('Error getting grades:', err);
      return [];
    }
  },

  async createGrade(data) {
    try {
      const newRef = db.collection('grades').doc();
      const payload = {
        ...data,
        status: data.status || 'ACTIVE',
        createdAt: new Date().toISOString(),
        updatedAt: new Date().toISOString()
      };
      await newRef.set(payload);
      await auditService.log('GRADE_CREATED', 'ORGANIZATION', 'grades', newRef.id, payload);
      return { id: newRef.id, ...payload };
    } catch (err) {
      console.error('Error creating grade:', err);
      throw err;
    }
  },

  // --- Cost Centers ---
  async getCostCenters(companyId = null) {
    try {
      let query = db.collection('costCenters');
      if (companyId) {
        query = query.where('companyId', '==', companyId);
      }
      const snapshot = await query.orderBy('name', 'asc').get();
      return snapshot.docs.map(doc => ({ id: doc.id, ...doc.data() }));
    } catch (err) {
      console.error('Error getting cost centers:', err);
      return [];
    }
  }
};

window.departmentService = departmentService;
