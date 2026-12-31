/**
 * Data access for the modules that do not have their own service endpoint.
 * It keeps the old collection().doc() style, but every read and write goes to the
 * server (hostinger_backend/store.php). Nothing is kept only in this browser.
 */
var db;
var FieldValue;

(function () {
  const STORE = 'store.php';
  const CACHE_MS = 4000;
  const cache = new Map();

  // --- Small helpers ---------------------------------------------------------
  const camel = (row) => {
    const out = {};
    Object.keys(row || {}).forEach(k => { out[k.replace(/_([a-z0-9])/g, (_, c) => c.toUpperCase())] = row[k]; });
    return out;
  };
  const company = (d) => ({ companyId: AppSettings.companyId, ...d });
  const newId = () => `doc_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 10)}`;
  const canEditSettings = () => ['ADMIN', 'HR'].includes(window.AuthGuard && AuthGuard.resolveCanonicalRole(AuthGuard._actualRoleId || AuthGuard.userProfile?.roleId));

  // Settings that HR manages. Services fill these with defaults the first time they are read.
  const SETTINGS = ['companies', 'companySettings', 'designations', 'grades', 'jobLevels', 'costCenters', 'workLocations', 'leaveTypes', 'policies',
    'expenseCategories', 'assetCategories', 'competencies', 'performanceCycles', 'trainingPrograms', 'trainers', 'workflowDefinitions', 'letterTemplates'];

  // Collections that live in real tables with their own endpoint
  const person = (e) => company({ ...camel(e), id: e.id, name: e.full_name, workEmail: e.work_email || e.email, userId: e.id });
  const TABLES = {
    employees: {
      list: async () => (await apiClient.get('employees.php')).employees.map(person),
      save: (id, d) => apiClient.post('employees.php', { ...d, id })
    },
    users: {
      list: async () => (await apiClient.get('users.php')).users.map(u => company({ ...camel(u), id: u.uid })),
      save: (id, d) => apiClient.post('users.php?action=update', { ...d, uid: id })
    },
    departments: {
      list: async () => (await apiClient.get('departments.php')).departments.map(d => company({ ...camel(d), id: String(d.id), headEmployeeName: d.head_name || '' })),
      save: async (id, d, old) => {
        const m = { ...(old || {}), ...d };
        return (await apiClient.post('departments.php', { id: old ? id : '', name: m.name, code: m.code, head_name: m.headEmployeeName || m.headName || '', description: m.description || '', status: m.status || 'ACTIVE' })).id;
      },
      remove: (id) => apiClient.delete('departments.php', { id })
    },
    branches: {
      list: async () => (await apiClient.get('offices.php')).offices.map(b => company({ ...camel(b), id: String(b.id), country: 'India', isHeadquarters: !!Number(b.is_hq) })),
      save: async (id, d, old) => {
        const m = { ...(old || {}), ...d };
        if (m.status === 'INACTIVE') return apiClient.post('offices.php?action=delete', { id });
        return (await apiClient.post('offices.php', { id: old ? id : 0, name: m.name, address: m.address, city: m.city, state: m.state, is_hq: m.isHeadquarters ? 1 : 0, latitude: m.latitude, longitude: m.longitude })).id;
      },
      remove: (id) => apiClient.post('offices.php?action=delete', { id })
    },
    holidays: {
      list: async () => (await apiClient.get('attendance.php', { action: 'holidays' })).holidays.map(h => company({ ...camel(h), id: String(h.id), branchIds: ['ALL'] })),
      save: async (id, d, old) => (await apiClient.post('attendance.php?action=save_holiday', { ...(old || {}), ...d, id: old ? id : 0 })).id,
      remove: (id) => apiClient.post('attendance.php?action=delete_holiday', { id })
    },
    shifts: {
      list: async () => (await apiClient.get('attendance.php', { action: 'shifts' })).shifts.map(s => company({
        ...camel(s), id: String(s.id), code: s.code || String(s.name || '').slice(0, 4).toUpperCase(), startTime: String(s.start_time || '').slice(0, 5), endTime: String(s.end_time || '').slice(0, 5),
        breakDuration: Number(s.break_minutes) || 0, gracePeriod: Number(s.grace_minutes) || 0, isOvernight: s.end_time < s.start_time
      })),
      save: async (id, d, old) => {
        const m = { ...(old || {}), ...d };
        if (m.status === 'INACTIVE') return apiClient.post('attendance.php?action=delete_shift', { id });
        return (await apiClient.post('attendance.php?action=save_shift', { id: old ? id : 0, name: m.name, startTime: m.startTime, endTime: m.endTime, breakMinutes: m.breakDuration ?? m.breakMinutes, graceMinutes: m.gracePeriod ?? m.graceMinutes })).id;
      },
      remove: (id) => apiClient.post('attendance.php?action=delete_shift', { id })
    },
    attendanceRecords: {
      list: async (filters) => {
        const pick = (f) => filters.find(x => x.field === f && x.op === '==')?.val;
        const q = { limit: 5000 };
        if (pick('date')) q.date = pick('date');
        if (pick('employeeId')) q.employee_id = pick('employeeId');
        return (await apiClient.get('attendance.php', q)).records.map(r => company({ ...camel(r), id: r.record_key || String(r.id), punchIn: r.check_in, punchOut: r.check_out, isTrainee: true }));
      },
      save: (id, d) => apiClient.post('attendance.php?action=update_record', { id, check_in: d.checkIn === '-' ? '' : d.checkIn, check_out: d.checkOut === '-' ? '' : d.checkOut, status: d.status }),
      noCache: true
    },
    leaveApplications: {
      list: async () => (await apiClient.get('leaves.php')).leaves.map(l => company({ ...camel(l), id: String(l.id), numberOfDays: Number(l.days_count) }))
    }
  };

  // --- Reading ---------------------------------------------------------------
  async function load(col, filters = []) {
    const hit = cache.get(col);
    if (hit && Date.now() - hit.at < CACHE_MS) return hit.rows;
    const t = TABLES[col];
    const rows = t ? t.list(filters) : apiClient.get(STORE, { c: col }).then(r => r.docs.map(d => ({ ...d.data, id: d.id })));
    if (!(t && t.noCache)) {
      cache.set(col, { at: Date.now(), rows });
      rows.catch(() => cache.delete(col));
    }
    return rows;
  }

  async function readOne(col, id) {
    if (TABLES[col] || cache.has(col)) {
      const row = (await load(col)).find(r => String(r.id) === String(id));
      if (row || TABLES[col]) return row || null;
    }
    const r = await apiClient.get(STORE, { c: col, id });
    return r.doc ? { ...r.doc.data, id: r.doc.id } : null;
  }

  // --- Writing ---------------------------------------------------------------
  const isOp = (v) => v && typeof v === 'object' && v.__op;
  async function resolveOps(col, id, data) {
    if (!Object.values(data).some(isOp)) return data;
    const old = (await readOne(col, id)) || {};
    const out = {};
    Object.keys(data).forEach(k => {
      const v = data[k];
      if (!isOp(v)) { out[k] = v; return; }
      const list = Array.isArray(old[k]) ? old[k] : [];
      const same = (a) => v.items.some(b => JSON.stringify(a) === JSON.stringify(b));
      if (v.__op === 'inc') out[k] = (Number(old[k]) || 0) + v.n;
      if (v.__op === 'union') out[k] = [...list.filter(a => !same(a)), ...v.items];
      if (v.__op === 'remove') out[k] = list.filter(a => !same(a));
    });
    return out;
  }

  async function write(col, id, data, merge) {
    const clean = JSON.parse(JSON.stringify(await resolveOps(col, id, data)));
    delete clean.id;
    try {
      const t = TABLES[col];
      if (t) {
        if (!t.save) throw new Error('This record cannot be changed here.');
        const old = ['employees', 'users', 'attendanceRecords'].includes(col) ? null : await readOne(col, id);
        return (await t.save(id, clean, old)) || id;
      }
      // Staff read the built-in defaults. Only HR and admins save them for everyone.
      if (SETTINGS.includes(col) && !canEditSettings()) return id;
      await apiClient.post(STORE, { op: 'set', c: col, id, data: clean, merge: !!merge });
      return id;
    } finally { cache.delete(col); }
  }

  async function erase(col, id) {
    try {
      if (TABLES[col]) {
        if (!TABLES[col].remove) throw new Error('This record cannot be deleted here.');
        return await TABLES[col].remove(id);
      }
      return await apiClient.post(STORE, { op: 'delete', c: col, id });
    } finally { cache.delete(col); }
  }

  // --- Query style -----------------------------------------------------------
  const TESTS = {
    '==': (a, b) => a == b, '!=': (a, b) => a != b, '>': (a, b) => a > b, '>=': (a, b) => a >= b, '<': (a, b) => a < b, '<=': (a, b) => a <= b,
    'array-contains': (a, b) => Array.isArray(a) && a.includes(b), 'in': (a, b) => Array.isArray(b) && b.includes(a)
  };
  const order = (a, b) => (typeof a === 'number' && typeof b === 'number') ? a - b : String(a ?? '').localeCompare(String(b ?? ''));

  function docRef(col, docId) {
    const id = String(docId || newId());
    return {
      id,
      async get() { const d = await readOne(col, id); return { id, exists: !!d, data: () => (d ? { ...d } : undefined), ref: this }; },
      set: (data, opts = {}) => write(col, id, data, !!opts.merge),
      update: (data) => write(col, id, data, true),
      delete: () => erase(col, id)
    };
  }

  function query(col, q = { filters: [], sort: null, dir: 'asc', max: 0 }) {
    return {
      where: (field, op, val) => query(col, { ...q, filters: [...q.filters, { field, op, val }] }),
      orderBy: (field, dir = 'asc') => query(col, { ...q, sort: field, dir }),
      limit: (n) => query(col, { ...q, max: n }),
      startAfter() { return this; },
      doc: (id) => docRef(col, id),
      async add(data) { const id = newId(); return docRef(col, await write(col, id, data, false) || id); },
      async get() {
        let rows = (await load(col, q.filters)).filter(r => q.filters.every(f => (TESTS[f.op] || (() => true))(r[f.field], f.val)));
        if (q.sort) rows = [...rows].sort((a, b) => (q.dir === 'desc' ? -1 : 1) * order(a[q.sort], b[q.sort]));
        if (q.max > 0) rows = rows.slice(0, q.max);
        const docs = rows.map(r => ({ id: r.id, exists: true, data: () => ({ ...r }), ref: docRef(col, r.id) }));
        return { empty: !docs.length, size: docs.length, docs, forEach: (cb) => docs.forEach(cb), map: (cb) => docs.map(cb) };
      },
      onSnapshot(cb) {
        const run = () => this.get().then(cb).catch(() => {});
        run();
        const timer = setInterval(run, 30000);
        return () => clearInterval(timer);
      }
    };
  }

  window.db = db = {
    collection: (name) => query(name),
    doc: (path) => docRef(...path.split('/')),
    batch() {
      const ops = [];
      return {
        set(ref, data, opts) { ops.push(() => ref.set(data, opts)); return this; },
        update(ref, data) { ops.push(() => ref.update(data)); return this; },
        delete(ref) { ops.push(() => ref.delete()); return this; },
        async commit() { for (const op of ops) await op(); }
      };
    },
    async runTransaction(fn) {
      const ops = [];
      const out = await fn({
        get: (ref) => ref.get(),
        set: (ref, data, opts) => { ops.push(() => ref.set(data, opts)); },
        update: (ref, data) => { ops.push(() => ref.update(data)); },
        delete: (ref) => { ops.push(() => ref.delete()); }
      });
      for (const op of ops) await op();
      return out;
    }
  };
  window.FieldValue = FieldValue = {
    serverTimestamp: () => new Date().toISOString(),
    delete: () => null,
    increment: (n) => ({ __op: 'inc', n }),
    arrayUnion: (...items) => ({ __op: 'union', items }),
    arrayRemove: (...items) => ({ __op: 'remove', items })
  };

  /**
   * Older versions kept expenses, assets, reviews and so on only in this browser.
   * Send them to the server once, then keep the old copy under another name.
   */
  window.moveOldBrowserData = async function () {
    const flag = 'hrms_moved_' + (AuthGuard.currentUser?.uid || '');
    if (localStorage.getItem(flag)) return 0;
    let moved = 0;
    let failed = false;
    for (const key of Object.keys(localStorage).filter(k => k.startsWith('hrms_col_'))) {
      const col = key.slice(9);
      try {
        const docs = JSON.parse(localStorage.getItem(key) || '{}');
        const ops = TABLES[col] ? [] : Object.keys(docs).map(id => ({ c: col, id, data: docs[id] }));
        let skipped = 0;
        for (let i = 0; i < ops.length; i += 100) {
          const r = await apiClient.post(STORE, { import: 1, ops: ops.slice(i, i + 100) });
          moved += r.saved;
          skipped += r.skipped;
        }
        // Records that belong to someone else stay, so that person or HR can move them
        if (!skipped) {
          localStorage.setItem('hrms_old_' + col, localStorage.getItem(key));
          localStorage.removeItem(key);
        }
      } catch (e) { failed = true; console.warn('Old data was not moved yet:', col, e.message); }
    }
    if (!failed) localStorage.setItem(flag, '1');
    cache.clear();
    if (moved && window.Toast) Toast.info(`${moved} records saved earlier in this browser are now on the server.`);
    return moved;
  };
})();
