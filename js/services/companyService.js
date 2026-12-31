/**
 * DIALLO HRMS — COMPANY & BRANCH SERVICE
 * Manages organization entities and branches on Hostinger MySQL
 */

const companyService = {
  get DEFAULT_COMPANIES() { return [AppSettings.company]; },

  // Get all registered companies
  async getCompanies() {
    const saved = (await db.collection('companies').get()).docs.map(d => d.data());
    const main = this.DEFAULT_COMPANIES[0];
    return [main, ...saved.filter(c => c.id !== main.id)];
  },

  // Get specific company
  async getCompany(companyId) {
    const all = await this.getCompanies();
    return all.find(c => c.id === companyId) || all[0];
  },

  // Create new legal entity
  async createCompany(companyData) {
    const ref = await db.collection('companies').add({ ...companyData, status: companyData.status || 'ACTIVE' });
    return { ...companyData, id: ref.id };
  },

  // Update legal entity
  async updateCompany(companyId, updateData) {
    if (companyId === AppSettings.companyId) await AppSettings.save('company', updateData);
    else await db.collection('companies').doc(companyId).set(updateData, { merge: true });
    return true;
  },

  async deleteCompany(companyId) {
    if (companyId === this.DEFAULT_COMPANIES[0].id) throw new Error('The main company cannot be deleted.');
    await db.collection('companies').doc(companyId).delete();
    return true;
  },

  // Branches
  async getBranches() {
    return (await db.collection('branches').get()).docs.map(d => d.data());
  },

  async createBranch(branchData) {
    const ref = await db.collection('branches').add(branchData);
    return { ...branchData, id: ref.id };
  }
};

window.companyService = companyService;
