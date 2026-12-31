// Company, shift, leave and policy settings. They live in the database (settings table) and are read once after sign-in.
const AppSettings = {
  data: {},
  departments: [],

  async load() {
    const res = await apiClient.get('settings.php');
    if (!res || !res.success) throw new Error(res?.error || 'The company settings could not be loaded.');
    this.data = res.settings;
    this.departments = res.departments || [];
    window.StatutoryEngine?.updateConfig?.(this.lists.payroll?.statutory);
  },

  async save(section, values) {
    const res = await apiClient.post('settings.php', { section, values });
    if (!res || !res.success) throw new Error(res?.error || 'The settings were not saved.');
    this.data[section] = res.values;
    return res.values;
  },

  get company() { return this.data.company || {}; },
  get attendance() { return this.data.attendance || {}; },
  get leave() { return this.data.leave || { tiers: [], types: [] }; },
  get lists() { return this.data.lists || {}; },
  get policies() { return this.fill(this.data.policies || {}); },

  get companyId() { return this.company.id || ''; },
  get companyName() { return this.company.name || ''; },
  get shortName() { return this.company.shortName || ''; },
  get office() { return this.company.officeName || ''; },
  get officeFull() { return [this.office, this.company.state].filter(Boolean).join(', '); },
  get helpline() { return this.company.helpline || ''; },
  get emailDomain() { return this.company.emailDomain || 'company.com'; },
  get registration() {
    const c = this.company;
    return [['CIN', c.registrationNumber], ['PAN', c.pan], ['GSTIN', c.taxGstNumber]].filter(x => x[1]).map(x => `<strong>${x[0]}:</strong> ${x[1]}`).join(' | ');
  },
  get address() {
    const c = this.company;
    return [c.address || this.office, c.city, c.state, c.postalCode].filter((v, i, a) => v && a.indexOf(v) === i).join(', ');
  },

  // '19:00' -> 1140
  minutes(t) { const [h, m] = String(t || '0:0').split(':').map(Number); return h * 60 + (m || 0); },
  // '19:00' or 1140 -> '07:00 PM'
  clock(t, seconds = '') {
    const n = typeof t === 'number' ? t : this.minutes(t), h = Math.floor(n / 60) % 24;
    return `${String(h % 12 || 12).padStart(2, '0')}:${String(n % 60).padStart(2, '0')}${seconds} ${h < 12 ? 'AM' : 'PM'}`;
  },

  // Everything the screens show about the shift, worked out from the settings
  get shift() {
    const a = this.attendance, start = this.minutes(a.startTime), end = this.minutes(a.endTime);
    const satStart = this.minutes(a.saturdayStartTime), satEnd = this.minutes(a.saturdayEndTime), grace = Number(a.graceMinutes) || 0;
    const satOff = (a.weeklyOffDays || []).includes('Saturday');
    const s = {
      startMinutes: start, endMinutes: end, graceEndMinutes: start + grace, grossMinutes: end - start,
      start: this.clock(start), end: this.clock(end), satStart: this.clock(satStart), satEnd: this.clock(satEnd),
      opensAt: this.clock(a.opensAt), graceEnd: this.clock(start + grace), lateFrom: this.clock(start + grace, ':01'),
      halfDayAfter: this.clock(a.halfDayAfterTime), halfDayAfterMinutes: this.minutes(a.halfDayAfterTime) - start,
      graceMinutes: grace, breakMinutes: Number(a.breakMinutes) || 0, shiftHours: this.hours(end - start),
      workHours: this.hours(a.fullDayWorkMinutes), satWorkHours: this.hours(a.saturdayWorkMinutes)
    };
    s.range = `${s.start} – ${s.end}`;
    s.satRange = `${s.satStart} – ${s.satEnd}`;
    s.line = `Mon–Fri ${s.range}${satOff ? '' : ` • Sat ${s.satRange} (Half Day)`}`;
    s.targetToday = new Date().getDay() === 6 ? `${s.satWorkHours}h` : `${s.workHours}h`;
    return s;
  },
  hours(min) { return Math.round((Number(min) || 0) / 6) / 10; },

  // Put the current values into texts like "Reporting after {halfDayAfter}"
  fill(v, map) {
    map = map || { ...this.shift, company: this.companyName, office: this.officeFull, helpline: this.helpline };
    if (Array.isArray(v)) return v.map(x => this.fill(x, map));
    if (v && typeof v === 'object') return Object.fromEntries(Object.entries(v).map(([k, x]) => [k, this.fill(x, map)]));
    return typeof v === 'string' ? v.replace(/\{(\w+)\}/g, (all, k) => map[k] ?? all) : v;
  },

  departmentOptions(selected = '') {
    const list = selected && !this.departments.includes(selected) ? [selected, ...this.departments] : this.departments;
    return list.map(d => `<option value="${d}" ${d === selected ? 'selected' : ''}>${d}</option>`).join('');
  },
  designationOptions() { return (this.lists.designations || []).map(d => `<option value="${d}"></option>`).join(''); },

  get leaveLine() { return this.leave.tiers.map((t, n, all) => `${all[n + 1] ? `${t.afterMonths}–${all[n + 1].afterMonths} months` : `${t.afterMonths}+ months`}: ${t.daysPerYear} PL${t.maxPerMonth ? ` (max ${t.maxPerMonth}/mo)` : ''}`).join(' • '); },

  // The paid leave rule for someone with this many completed months of service
  leaveTier(months) { return [...this.leave.tiers].reverse().find(t => months >= t.afterMonths) || { afterMonths: 0, daysPerYear: 0, maxPerMonth: 0, creditPerMonth: 0 }; }
};

window.AppSettings = AppSettings;
