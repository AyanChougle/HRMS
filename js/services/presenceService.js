
const presenceService = {
  heartbeatTimer: null,
  staleAfterMs: 90000,

  employeeId() {
    return AuthGuard.userProfile?.employeeId || AuthGuard.currentUser?.uid;
  },
  companyId() {
    return AuthGuard.userProfile?.companyId || AppSettings.companyId;
  },

  async heartbeat(status = document.visibilityState === 'visible' ? 'ACTIVE' : 'HIDDEN') {
    const employeeId = this.employeeId();
    const companyId = this.companyId();
    if (!employeeId || !companyId || !window.db) return;

    try {
      const ref = db.collection('employeePresence').doc(employeeId);
      await ref.set({
        employeeId, companyId,
        employeeName: AuthGuard.userProfile?.displayName || AuthGuard.userProfile?.name || AuthGuard.currentUser?.displayName || 'Employee',
        browserStatus: status,
        browserLastHeartbeatAt: new Date().toISOString(),
        browserClientTimestamp: new Date().toISOString(),
        source: 'WEB',
        updatedAt: new Date().toISOString()
      }, { merge: true });
    } catch (e) {
      console.warn('Presence heartbeat warning:', e);
    }
  },

  start() {
    this.stop();
    this.heartbeat();
    this.heartbeatTimer = setInterval(() => this.heartbeat(), 30000);
    window.addEventListener('focus', () => this.heartbeat('ACTIVE'));
    window.addEventListener('blur', () => this.heartbeat('HIDDEN'));
    document.addEventListener('visibilitychange', () =>
      this.heartbeat(document.visibilityState === 'visible' ? 'ACTIVE' : 'HIDDEN')
    );
    window.addEventListener('beforeunload', () => {
      // Best-effort only. Closing a browser cannot be reliably observed server-side.
      this.heartbeat('DISCONNECTING');
    });
  },

  stop() {
    if (this.heartbeatTimer) clearInterval(this.heartbeatTimer);
    this.heartbeatTimer = null;
  }
};

window.presenceService = presenceService;
