// ==============================================================================
// DIALLO HRMS — CENTRAL NOTIFICATION SERVICE
// Pure MySQL & Notice Board Broadcast Integration (100% Hostinger Real-Time)
// ==============================================================================

const notificationService = {
  activeListenerUnsubscribe: null,
  _pollInterval: null,

  // Notification Category Schemes
  NOTIFICATION_CATEGORIES: [
    { code: 'ALL', name: 'All Alerts' },
    { code: 'ANNOUNCEMENTS', name: 'Notice Board & Broadcasts' },
    { code: 'ATTENDANCE', name: 'Attendance & Punches' },
    { code: 'LEAVE', name: 'Leave & Time-Off' },
    { code: 'REQUESTS', name: 'HR Helpdesk Requests' },
    { code: 'SYSTEM', name: 'System Alerts' }
  ],

  // Storage key helpers per logged in identity
  _getReadNoticeKey() {
    const empId = AuthGuard.userProfile?.employeeId || AuthGuard.userProfile?.id || AuthGuard.currentUser?.uid || 'guest';
    return 'diallo_read_announcements_' + empId;
  },

  _getSystemNotifKey() {
    const empId = AuthGuard.userProfile?.employeeId || AuthGuard.userProfile?.id || AuthGuard.currentUser?.uid || 'guest';
    return 'diallo_system_notifs_' + empId;
  },

  getReadAnnouncementIds() {
    try {
      const raw = localStorage.getItem(this._getReadNoticeKey());
      return new Set(raw ? JSON.parse(raw) : []);
    } catch (_) {
      return new Set();
    }
  },

  markAnnouncementAsRead(id) {
    try {
      const readSet = this.getReadAnnouncementIds();
      readSet.add(String(id));
      localStorage.setItem(this._getReadNoticeKey(), JSON.stringify(Array.from(readSet)));
      this.refreshBadgeCount();
      return true;
    } catch (e) {
      console.warn('[notificationService] Error marking announcement read:', e);
      return false;
    }
  },

  // 1. GET NOTIFICATIONS (Merges Notice Board Announcements + System Activity Alerts)
  async getNotifications(employeeId = null, category = 'ALL', limitCount = 40) {
    try {
      const readAnnouncements = this.getReadAnnouncementIds();
      let list = [];

      // A. Pull Real-Time Announcements from Hostinger MySQL
      try {
        if (typeof announcementService !== 'undefined') {
          const announcements = await announcementService.getAnnouncements({}, 60);
          announcements.forEach(a => {
            const isRead = readAnnouncements.has(String(a.id));
            list.push({
              id: 'ann_' + a.id,
              announcementId: a.id,
              companyId: 'comp_diallo_india',
              type: 'ANNOUNCEMENT',
              title: a.title,
              message: a.message || a.content || '',
              priority: a.priority || 'NORMAL',
              relatedModule: 'announcements',
              relatedId: a.id,
              createdBy: a.createdBy || 'HR Broadcast',
              read: isRead,
              readAt: isRead ? new Date().toISOString() : null,
              createdAt: a.createdAt || new Date().toISOString(),
              isAnnouncement: true
            });
          });
        }
      } catch (err) {
        console.warn('[notificationService] Announcements bridging warning:', err);
      }

      // B. Load In-App Activity Notifications from Local Storage
      try {
        const sysRaw = localStorage.getItem(this._getSystemNotifKey());
        const sysList = sysRaw ? JSON.parse(sysRaw) : [];
        sysList.forEach(s => list.push(s));
      } catch (_) {}

      // Newest first
      list.sort((a, b) => {
        const tA = new Date(a.createdAt || 0).getTime();
        const tB = new Date(b.createdAt || 0).getTime();
        return tB - tA;
      });

      if (category && category !== 'ALL') {
        list = list.filter(n => (n.relatedModule || '').toUpperCase() === category.toUpperCase());
      }

      return list.slice(0, limitCount);
    } catch (e) {
      console.warn('Error fetching notifications:', e);
      return [];
    }
  },

  // 2. REFRESH REAL-TIME BADGE COUNT
  async refreshBadgeCount() {
    try {
      const readAnnouncements = this.getReadAnnouncementIds();
      let unreadAnnCount = 0;
      if (typeof announcementService !== 'undefined') {
        const announcements = await announcementService.getAnnouncements({}, 60).catch(() => []);
        unreadAnnCount = announcements.filter(a => !readAnnouncements.has(String(a.id))).length;
      }

      let unreadSysCount = 0;
      try {
        const sysRaw = localStorage.getItem(this._getSystemNotifKey());
        const sysList = sysRaw ? JSON.parse(sysRaw) : [];
        unreadSysCount = sysList.filter(s => !s.read).length;
      } catch (_) {}

      const totalUnread = unreadAnnCount + unreadSysCount;
      this.updateNavBadge(totalUnread);
      return totalUnread;
    } catch (err) {
      console.warn('[notificationService] Badge computation warning:', err);
      return 0;
    }
  },

  // 3. REAL-TIME UNREAD LISTENER FOR GLOBAL NAVBAR BADGE
  initRealtimeBadgeListener() {
    if (this._pollInterval) {
      clearInterval(this._pollInterval);
      this._pollInterval = null;
    }

    // Immediate check
    this.refreshBadgeCount();

    // Regular interval poll every 20 seconds so notices light up live
    this._pollInterval = setInterval(() => {
      this.refreshBadgeCount();
    }, 20000);
  },

  updateNavBadge(count) {
    const badge = document.getElementById('top-nav-notification-badge');
    const bellBtn = badge?.closest('.header-icon-btn');
    if (badge) {
      const num = parseInt(count, 10) || 0;
      if (num > 0) {
        badge.textContent = num > 99 ? '99+' : String(num);
        badge.style.display = 'inline-flex';
        badge.style.alignItems = 'center';
        badge.style.justifyContent = 'center';
        badge.style.background = '#ef4444';
        badge.style.color = '#ffffff';
        badge.style.fontWeight = '700';
        badge.style.borderRadius = '10px';
        badge.style.padding = '2px 5px';
        badge.style.border = '1.5px solid #ffffff';
        badge.style.boxShadow = '0 0 8px rgba(239, 68, 68, 0.7)';
        badge.style.minWidth = '18px';
        badge.style.height = '18px';
        if (bellBtn) {
          bellBtn.classList.add('has-unread-notifications');
          bellBtn.setAttribute('title', `${num} unread notification${num > 1 ? 's' : ''} (Notice Board & Alerts)`);
        }
      } else {
        badge.textContent = '0';
        badge.style.display = 'none';
        if (bellBtn) {
          bellBtn.classList.remove('has-unread-notifications');
          bellBtn.setAttribute('title', 'Notifications (Notice Board & Comms)');
        }
      }
    }
  },

  // 4. CREATE CENTRAL IN-APP NOTIFICATION
  async createNotification(data) {
    try {
      const companyId = data.companyId || AuthGuard.userProfile?.companyId || 'comp_diallo_india';
      const employeeId = data.employeeId || AuthGuard.userProfile?.employeeId || AuthGuard.currentUser?.uid || 'all';

      const payload = {
        id: 'notif_' + Date.now() + '_' + Math.random().toString(36).substr(2, 5),
        companyId,
        employeeId,
        recipientUserId: data.recipientUserId || null,
        type: data.type || 'SYSTEM_ALERT',
        title: data.title || 'System Notification',
        message: data.message || '',
        priority: data.priority || 'NORMAL',
        relatedModule: data.relatedModule || 'general',
        relatedId: data.relatedId || null,
        read: false,
        readAt: null,
        createdAt: new Date().toISOString()
      };

      const key = this._getSystemNotifKey();
      const list = JSON.parse(localStorage.getItem(key) || '[]');
      list.unshift(payload);
      localStorage.setItem(key, JSON.stringify(list.slice(0, 100)));

      this.refreshBadgeCount();
      return payload;
    } catch (e) {
      console.warn('Notification creation error:', e);
      return null;
    }
  },

  // 5. MARK SINGLE NOTIFICATION AS READ
  async markAsRead(notificationId) {
    try {
      if (typeof notificationId === 'string' && notificationId.startsWith('ann_')) {
        const annId = notificationId.replace('ann_', '');
        return this.markAnnouncementAsRead(annId);
      }

      const key = this._getSystemNotifKey();
      const list = JSON.parse(localStorage.getItem(key) || '[]');
      const item = list.find(n => n.id === notificationId);
      if (item) {
        item.read = true;
        item.readAt = new Date().toISOString();
        localStorage.setItem(key, JSON.stringify(list));
      }
      this.refreshBadgeCount();
      return true;
    } catch (e) {
      console.warn('Error marking notification as read:', e);
      return false;
    }
  },

  // 6. CLEAR / MARK ALL AS READ
  async deleteAllNotifications(employeeId = null) {
    try {
      // Mark all announcements as read
      if (typeof announcementService !== 'undefined') {
        const announcements = await announcementService.getAnnouncements({}, 100).catch(() => []);
        const readSet = new Set(announcements.map(a => String(a.id)));
        localStorage.setItem(this._getReadNoticeKey(), JSON.stringify(Array.from(readSet)));
      }

      // Mark all system notifications as read
      const key = this._getSystemNotifKey();
      const list = JSON.parse(localStorage.getItem(key) || '[]');
      list.forEach(n => { n.read = true; n.readAt = new Date().toISOString(); });
      localStorage.setItem(key, JSON.stringify(list));

      this.updateNavBadge(0);
      return true;
    } catch (e) {
      console.warn('Error clearing notifications:', e);
      return false;
    }
  },

  async markAllAsRead(employeeId = null) {
    return this.deleteAllNotifications(employeeId);
  },

  // 7. USER NOTIFICATION PREFERENCES
  async getPreferences(userId = null) {
    try {
      const uid = userId || AuthGuard.currentUser?.uid || 'user';
      const raw = localStorage.getItem('diallo_notif_prefs_' + uid);
      if (raw) return JSON.parse(raw);
      return {
        leave: { inApp: true, push: true, email: true },
        attendance: { inApp: true, push: true, email: false },
        expenses: { inApp: true, push: true, email: true },
        requests: { inApp: true, push: true, email: true },
        announcements: { inApp: true, push: true, email: true }
      };
    } catch (_) {
      return {};
    }
  },

  async updatePreferences(prefs) {
    try {
      const uid = AuthGuard.currentUser?.uid || 'user';
      localStorage.setItem('diallo_notif_prefs_' + uid, JSON.stringify(prefs));
      return true;
    } catch (e) {
      throw e;
    }
  },

  async registerDeviceToken(token, platform = 'Web') {
    return true;
  },

  async deleteNotification(notificationId) {
    return this.markAsRead(notificationId);
  },

  // 8. NOTIFICATION DEEP LINK NAVIGATION
  async handleNotificationClick(relatedModule, relatedId, notificationId) {
    if (notificationId) {
      await this.markAsRead(notificationId);
    }
    if (!relatedModule) return;
    const mod = relatedModule.toLowerCase();

    if (mod === 'leave') Router.navigate('leave');
    else if (mod === 'attendance') Router.navigate('attendance');
    else if (mod === 'expenses') Router.navigate('expenses');
    else if (mod === 'assets') Router.navigate('assets');
    else if (mod === 'requests') Router.navigate('requests');
    else if (mod === 'announcements' || mod === 'communication') {
      Router.navigate('communication');
      if (relatedId && window.CommsView && typeof window.CommsView.openDetailModal === 'function') {
        setTimeout(() => window.CommsView.openDetailModal(relatedId), 250);
      }
    } else {
      Router.navigate('dashboard');
    }
  }
};

window.notificationService = notificationService;
