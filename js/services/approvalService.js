/**
 * One list of everything waiting for this person's decision: leave, attendance corrections,
 * expense claims and HR requests. The server decides which records each role may see and approve.
 */
const approvalService = {
  async getPendingApprovals() {
    const role = AuthGuard.resolveCanonicalRole(AuthGuard._previewRoleId || AuthGuard.userProfile?.roleId);
    if (!['ADMIN', 'HR', 'OPS', 'MANAGER', 'TL'].includes(role)) return [];
    const mine = AuthGuard.userProfile?.employeeId;
    const get = (p) => p.catch((e) => { console.warn('Approvals not loaded:', e.message); return []; });
    const [leaves, corrections, expenses, requests] = await Promise.all([
      get(leaveService.getLeaveRequests({ status: 'PENDING' })),
      get(attendanceService.getRegularizations('PENDING')),
      get(expenseService.getExpenses({ status: 'SUBMITTED' })),
      ['ADMIN', 'HR'].includes(role) ? get(db.collection('employeeRequests').where('status', '==', 'SUBMITTED').get().then(s => s.docs.map(d => d.data()))) : []
    ]);
    return [
      ...leaves.map(l => ({ id: `leave-${l.id}`, employeeId: l.employeeId, employee: l.employeeName, type: l.leaveTypeName, detail: `${l.startDate} to ${l.endDate}, ${l.numberOfDays} day(s): ${l.reason || ''}`, createdAt: l.createdAt })),
      ...corrections.map(r => ({ id: `attendance-${r.id}`, employeeId: r.employeeId, employee: r.employeeName, type: 'Attendance correction', detail: `${r.date}, ${r.requestedCheckIn} to ${r.requestedCheckOut}: ${r.reason || ''}`, createdAt: r.createdAt })),
      ...expenses.map(x => ({ id: `expense-${x.id}`, employeeId: x.employeeId, employee: x.employeeName, type: 'Expense claim', detail: `₹${Number(x.amount).toLocaleString('en-IN')}, ${x.categoryName}: ${x.description || ''}`, createdAt: x.createdAt })),
      ...requests.map(r => ({ id: `request-${r.id}`, employeeId: r.employeeId, employee: r.employeeName, type: 'HR request', detail: r.title, createdAt: r.createdAt }))
    ].filter(a => a.employeeId !== mine || role === 'ADMIN').sort((a, b) => String(b.createdAt).localeCompare(String(a.createdAt)));
  },

  async resolveApproval(key, status, reason = '') {
    const kind = key.slice(0, key.indexOf('-'));
    const id = key.slice(kind.length + 1);
    const ok = status === 'APPROVED';
    const why = reason || 'Rejected by the approver';
    if (kind === 'leave') return ok ? leaveService.approveLeave(id) : leaveService.rejectLeave(id, why);
    if (kind === 'attendance') return ok ? attendanceService.approveRegularization(id) : attendanceService.rejectRegularization(id, why);
    if (kind === 'expense') return ok ? expenseService.approveExpense(id) : expenseService.rejectExpense(id, why);
    if (kind === 'request') return ok ? employeeRequestService.approveRequest(id) : employeeRequestService.rejectRequest(id, why);
    throw new Error('Unknown request.');
  },

  // Tell the team lead and manager that something is waiting for them
  async createApprovalRequest(data) {
    const about = data.metadata || {};
    const page = about.leaveId ? 'leave' : about.regularizationId ? 'attendance' : about.expenseId ? 'expenses' : '';
    if (!page) return data; // HR requests are decided by HR, who see them on their dashboard
    const me = AuthGuard.userProfile || {};
    const people = [...new Set([me.teamLeadId, me.managerId].filter(p => p && p !== me.employeeId))];
    for (const employeeId of people) {
      await notificationService.createNotification({
        employeeId, type: 'APPROVAL_ASSIGNED', title: `${data.employee}: ${data.type}`, message: data.detail || 'Waiting for your approval.',
        relatedModule: page
      });
    }
    return data;
  }
};

window.approvalService = approvalService;
