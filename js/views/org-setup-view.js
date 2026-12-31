/**
 * Teams & Offices: offices, teams, and who sits where and reports to whom.
 */
const OrgSetupView = {
  tab: 'people',
  offices: [], teams: [], people: [], departments: [],
  picked: new Set(),
  filter: { text: '', show: 'all' },

  role() { return AuthGuard.resolveCanonicalRole(AuthGuard._previewRoleId || AuthGuard.userProfile?.roleId); },
  isHr() { return ['ADMIN', 'HR'].includes(this.role()); },

  async load() {
    employeeService.invalidateCache();
    const [o, t, p, d] = await Promise.all([apiClient.get('offices.php'), apiClient.get('teams.php'), employeeService.getEmployees(), departmentService.getDepartments()]);
    this.offices = o.offices;
    this.teams = t.teams;
    this.people = p.filter(e => !['INACTIVE', 'RESIGNED', 'TERMINATED'].includes(e.employmentStatus));
    this.departments = d;
    this.picked = new Set([...this.picked].filter(id => this.people.some(e => e.id === id)));
  },

  async render() {
    if (!['ADMIN', 'HR', 'OPS'].includes(this.role())) return '<div class="card p-6 text-center">Only HR, Ops and admins can open this page.</div>';
    await this.load();
    const tabs = [['people', `People (${this.people.length})`], ['teams', `Teams (${this.teams.length})`], ['offices', `Offices (${this.offices.length})`]];
    return `
      <div class="page-header animate-fade-in">
        <div class="page-title-row">
          <div>
            <h1 class="page-title">Teams & Offices</h1>
            <p class="page-subtitle">Add offices, then teams, then place people.</p>
          </div>
          <div class="page-actions">
            ${this.role() === 'ADMIN' && !AuthGuard._previewRoleId ? '<button class="btn btn-secondary btn-sm" onclick="OrgSetupView.openClear()">Clear team & office setup</button>' : ''}
            ${this.isHr() ? '<button class="btn btn-secondary btn-sm" onclick="OrgSetupView.openOffice()">Add office</button>' : ''}
            <button class="btn btn-primary btn-sm" onclick="OrgSetupView.openTeam()">Add team</button>
          </div>
        </div>
      </div>
      <div class="tabs-nav" style="margin-bottom:16px;">
        ${tabs.map(([k, l]) => `<button class="tab-btn ${this.tab === k ? 'active' : ''}" onclick="OrgSetupView.open('${k}')">${l}</button>`).join('')}
      </div>
      <div id="org-setup-body">${this.body()}</div>`;
  },

  open(tab) { this.tab = tab; return Router.mountView('org-setup'); },
  redraw() { const el = document.getElementById('org-setup-body'); if (el) el.innerHTML = this.body(); },
  body() { return this.tab === 'teams' ? this.teamsHtml() : this.tab === 'offices' ? this.officesHtml() : this.peopleHtml(); },

  empty(text, button = '') { return `<div class="card p-6 text-center"><p class="text-secondary" style="margin-bottom:12px;">${text}</p>${button}</div>`; },
  options(list, value, label, first) {
    return `<option value="">${first}</option>` + list.map(x => `<option value="${x.id}" ${String(x.id) === String(value ?? '') ? 'selected' : ''}>${label(x)}</option>`).join('');
  },

  // --- Offices -----------------------------------------------------------------
  officesHtml() {
    if (!this.offices.length) return this.empty('No offices yet.', this.isHr() ? '<button class="btn btn-primary btn-sm" onclick="OrgSetupView.openOffice()">Add office</button>' : '');
    return `<div class="card"><div class="table-responsive" style="overflow-x:auto;"><table class="data-table"><thead><tr><th>Office</th><th>Address</th><th>People</th><th></th></tr></thead><tbody>
      ${this.offices.map(o => `<tr>
        <td><strong>${o.name}</strong> ${Number(o.is_hq) ? '<span class="badge badge-primary">Head office</span>' : ''}</td>
        <td>${[o.address, o.city, o.state].filter(Boolean).join(', ') || '—'}</td>
        <td>${o.member_count}</td>
        <td style="text-align:right;white-space:nowrap;">${this.isHr() ? `<button class="btn btn-soft btn-sm" onclick="OrgSetupView.openOffice(${o.id})">Edit</button> <button class="btn btn-ghost btn-sm" onclick="OrgSetupView.remove('offices', ${o.id})">Delete</button>` : ''}</td>
      </tr>`).join('')}</tbody></table></div></div>`;
  },

  openOffice(id = 0) {
    const o = this.offices.find(x => Number(x.id) === id) || {};
    ModalManager.openModal({
      id: 'office-modal', title: id ? 'Edit office' : 'Add office',
      contentHtml: `
        <div class="form-group"><label class="form-label required" for="of-name">Office name</label><input id="of-name" class="form-control" value="${o.name || ''}" /></div>
        <div class="form-group"><label class="form-label" for="of-address">Address</label><input id="of-address" class="form-control" value="${o.address || ''}" /></div>
        <div class="form-row">
          <div class="col-6 form-group"><label class="form-label" for="of-city">City</label><input id="of-city" class="form-control" value="${o.city || ''}" /></div>
          <div class="col-6 form-group"><label class="form-label" for="of-state">State</label><input id="of-state" class="form-control" value="${o.state || ''}" /></div>
        </div>
        <label style="display:flex;gap:8px;align-items:center;"><input type="checkbox" id="of-hq" ${Number(o.is_hq) ? 'checked' : ''} /> This is the head office</label>`,
      footerHtml: `<button class="btn btn-secondary btn-sm" data-modal-close>Cancel</button><button class="btn btn-primary btn-sm" onclick="OrgSetupView.saveOffice(${id})">Save office</button>`
    });
  },

  saveOffice(id) {
    const v = (k) => document.getElementById('of-' + k).value.trim();
    const old = this.offices.find(x => Number(x.id) === id) || {};
    return this.run(() => apiClient.post('offices.php', { id, name: v('name'), address: v('address'), city: v('city'), state: v('state'), is_hq: document.getElementById('of-hq').checked ? 1 : 0, latitude: old.latitude, longitude: old.longitude }), 'offices');
  },

  // --- Teams -------------------------------------------------------------------
  teamsHtml() {
    if (!this.teams.length) return this.empty('No teams yet.', '<button class="btn btn-primary btn-sm" onclick="OrgSetupView.openTeam()">Add team</button>');
    return `<div class="card"><div class="table-responsive" style="overflow-x:auto;"><table class="data-table"><thead><tr><th>Team</th><th>Team lead</th><th>Department</th><th>Office</th><th>People</th><th></th></tr></thead><tbody>
      ${this.teams.map(t => `<tr>
        <td><strong>${t.name}</strong></td>
        <td>${t.lead_name || '<span class="text-muted">No lead</span>'}</td>
        <td>${t.department_name || '—'}</td>
        <td>${t.branch_name || '—'}</td>
        <td><button class="btn btn-ghost btn-sm" onclick="OrgSetupView.showTeam(${t.id})">${t.member_count}</button></td>
        <td style="text-align:right;white-space:nowrap;"><button class="btn btn-soft btn-sm" onclick="OrgSetupView.openTeam(${t.id})">Edit</button> <button class="btn btn-ghost btn-sm" onclick="OrgSetupView.remove('teams', ${t.id})">Delete</button></td>
      </tr>`).join('')}</tbody></table></div></div>`;
  },

  showTeam(id) { this.filter = { text: '', show: 'team:' + id }; this.open('people'); },

  openTeam(id = 0) {
    const t = this.teams.find(x => Number(x.id) === id) || {};
    ModalManager.openModal({
      id: 'team-modal', title: id ? 'Edit team' : 'Add team',
      contentHtml: `
        <div class="form-group"><label class="form-label required" for="tm-name">Team name</label><input id="tm-name" class="form-control" value="${t.name || ''}" /></div>
        <div class="form-group"><label class="form-label" for="tm-lead">Team lead</label><select id="tm-lead" class="form-control">${this.options(this.people, t.lead_employee_id, p => `${p.fullName} (${p.employeeCode})`, 'No lead yet')}</select>
          <div class="form-hint">If the lead has the Employee role, it becomes TL.</div></div>
        <div class="form-row">
          <div class="col-6 form-group"><label class="form-label" for="tm-dept">Department</label><select id="tm-dept" class="form-control"><option value="">None</option>${this.departments.map(d => `<option ${d.name === t.department_name ? 'selected' : ''}>${d.name}</option>`).join('')}</select></div>
          <div class="col-6 form-group"><label class="form-label" for="tm-office">Office</label><select id="tm-office" class="form-control">${this.options(this.offices, t.branch_id, o => o.name, 'None')}</select></div>
        </div>`,
      footerHtml: `<button class="btn btn-secondary btn-sm" data-modal-close>Cancel</button><button class="btn btn-primary btn-sm" onclick="OrgSetupView.saveTeam(${id})">Save team</button>`
    });
  },

  saveTeam(id) {
    const v = (k) => document.getElementById('tm-' + k).value.trim();
    return this.run(() => apiClient.post('teams.php', { id, name: v('name'), lead_employee_id: v('lead'), department_name: v('dept'), branch_id: v('office') || 0 }), 'teams');
  },

  // --- People --------------------------------------------------------------------
  shown() {
    const q = this.filter.text.toLowerCase();
    const s = this.filter.show;
    return this.people.filter(p => (!q || `${p.fullName} ${p.employeeCode} ${p.department}`.toLowerCase().includes(q))
      && (s === 'all' || (s === 'noteam' && !p.teamId) || (s === 'nooffice' && !p.branchId) || (s === 'nomanager' && !p.managerId) || s === 'team:' + p.teamId));
  },

  peopleHtml() {
    const show = [['all', 'Everyone'], ['noteam', 'No team'], ['nooffice', 'No office'], ['nomanager', 'No manager'], ...this.teams.map(t => ['team:' + t.id, 'Team: ' + t.name])];
    const sel = (id, list, label, first) => `<select id="${id}" class="form-control" style="min-width:150px;flex:1;" aria-label="${first}"><option value="__same">${first}</option><option value="">Remove</option>${list.map(x => `<option value="${x.id}">${label(x)}</option>`).join('')}</select>`;
    return `
      <div class="card" style="padding:16px;margin-bottom:16px;">
        <div class="flex flex-wrap gap-2" style="align-items:center;">
          <strong id="org-count" style="min-width:90px;">${this.picked.size} selected</strong>
          ${sel('as-team', this.teams, t => t.name, 'Team: no change')}
          ${sel('as-office', this.offices, o => o.name, 'Office: no change')}
          ${sel('as-manager', this.people, p => `${p.fullName} (${p.employeeCode})`, 'Manager: no change')}
          <button class="btn btn-primary btn-sm" onclick="OrgSetupView.assign()">Apply to selected</button>
        </div>
      </div>
      <div class="card">
        <div class="flex flex-wrap gap-2" style="padding:12px 16px;">
          <input class="form-control" style="max-width:260px;" placeholder="Search name, code or department" value="${this.filter.text}" oninput="OrgSetupView.filter.text = this.value; OrgSetupView.rows()" />
          <select class="form-control" style="max-width:220px;" aria-label="Show" onchange="OrgSetupView.filter.show = this.value; OrgSetupView.rows()">${show.map(([k, l]) => `<option value="${k}" ${k === this.filter.show ? 'selected' : ''}>${l}</option>`).join('')}</select>
        </div>
        <div class="table-responsive" style="overflow-x:auto;"><table class="data-table"><thead><tr>
          <th style="width:36px;"><input type="checkbox" aria-label="Select everyone shown" onchange="OrgSetupView.pickAll(this.checked)" /></th><th>Person</th><th>Department</th><th>Team</th><th>Team lead</th><th>Manager</th><th>Office</th></tr></thead>
          <tbody id="org-rows">${this.rowsHtml()}</tbody></table></div>
      </div>`;
  },

  rowsHtml() {
    const dash = '<span class="text-muted">—</span>';
    return this.shown().map(p => `<tr>
      <td><input type="checkbox" aria-label="Select ${p.fullName}" ${this.picked.has(p.id) ? 'checked' : ''} onchange="OrgSetupView.pick('${p.id}', this.checked)" /></td>
      <td><strong>${p.fullName}</strong><div class="text-muted" style="font-size:0.75rem;">${p.employeeCode} · ${AuthGuard.getRoleLabel(p.roleId)}</div></td>
      <td>${p.department || dash}</td><td>${p.teamName || dash}</td><td>${p.teamLead || dash}</td><td>${p.manager || dash}</td><td>${p.branchName || dash}</td></tr>`).join('')
      || '<tr><td colspan="7" style="text-align:center;padding:24px;">Nobody matches.</td></tr>';
  },
  rows() { document.getElementById('org-rows').innerHTML = this.rowsHtml(); },
  count() { document.getElementById('org-count').textContent = `${this.picked.size} selected`; },
  pick(id, on) { if (on) this.picked.add(id); else this.picked.delete(id); this.count(); },
  pickAll(on) { this.shown().forEach(p => (on ? this.picked.add(p.id) : this.picked.delete(p.id))); this.rows(); this.count(); },

  assign() {
    const body = { employee_ids: [...this.picked] };
    if (!body.employee_ids.length) return Toast.warning('Select people first.');
    [['as-team', 'team_id'], ['as-office', 'branch_id'], ['as-manager', 'manager_id']].forEach(([el, key]) => {
      const v = document.getElementById(el).value;
      if (v !== '__same') body[key] = v;
    });
    if (Object.keys(body).length === 1) return Toast.warning('Choose a team, office or manager.');
    return this.run(async () => { const r = await apiClient.post('teams.php?action=assign', body); this.picked.clear(); return r; }, 'people');
  },

  // --- Shared ----------------------------------------------------------------------
  remove(kind, id) {
    const x = this[kind].find(i => Number(i.id) === id);
    ModalManager.confirm({
      title: `Delete ${x.name}?`, message: `${x.member_count} people will no longer be linked to it. The people stay.`, confirmText: 'Delete', confirmClass: 'btn-danger',
      onConfirm: () => this.run(() => apiClient.post(`${kind}.php?action=delete`, { id }), kind)
    });
  },

  openClear() {
    ModalManager.openModal({
      id: 'clear-setup-modal', title: 'Clear team & office setup',
      contentHtml: `
        <p>This removes every team and office, and every manager, team lead and mentor link.</p>
        <p style="margin:8px 0 16px;">All ${this.people.length} people, their logins, attendance and leave stay. It cannot be undone.</p>
        <div class="form-group"><label class="form-label" for="clear-word">Type CLEAR to confirm</label><input id="clear-word" class="form-control" autocomplete="off" /></div>`,
      footerHtml: `<button class="btn btn-secondary btn-sm" data-modal-close>Cancel</button><button class="btn btn-danger btn-sm" onclick="OrgSetupView.clear()">Clear setup</button>`
    });
  },
  clear() {
    const confirm = document.getElementById('clear-word').value.trim();
    if (confirm !== 'CLEAR') return Toast.warning('Type CLEAR in capital letters.');
    return this.run(() => apiClient.post('teams.php?action=clear_setup', { confirm }), 'offices');
  },

  async run(job, tab) {
    try {
      const r = await job();
      ModalManager.closeModal();
      Toast.success(r.message || 'Saved.');
      await this.open(tab);
    } catch (e) { Toast.error(e.message); }
  }
};

window.OrgSetupView = OrgSetupView;
