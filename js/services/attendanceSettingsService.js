// ==============================================================================
// DIALLO HRMS — ATTENDANCE SETTINGS, HOLIDAYS & SHIFTS SERVICE
// 100% Hostinger MySQL & PHP Backend (Zero Firebase Dependencies)
// ==============================================================================

const attendanceSettingsService = {
  // Rules come from the settings table. Admin and HR change them on the Attendance Settings tab.
  async getSettings() {
    return AppSettings.attendance;
  },

  async updateSettings(newSettings) {
    return AppSettings.save('attendance', newSettings);
  },

  // 1. HOLIDAYS CRUD (100% Hostinger MySQL)
  async getHolidays() {
    const res = await apiClient.get('attendance.php', { action: 'holidays' });
    return res.holidays.map(h => ({ id: h.id, name: h.name, date: h.date, type: h.type || 'NATIONAL', status: h.status || 'ACTIVE' }));
  },

  async createHoliday(holidayData) {
    try {
      if (typeof apiClient !== 'undefined') {
        const res = await apiClient.post('attendance.php?action=create_holiday', {
          name: holidayData.name,
          date: holidayData.date,
          type: holidayData.type || 'NATIONAL'
        });
        if (res && res.success) {
          if (typeof auditService !== 'undefined') {
            await auditService.log('HOLIDAY_CREATED', 'ATTENDANCE', 'holidays', holidayData.date, holidayData);
          }
          return { success: true, ...holidayData };
        }
        throw new Error(res?.error || 'Failed to save holiday');
      }
      return holidayData;
    } catch (e) {
      console.error('[attendanceSettingsService] Error creating holiday:', e);
      throw e;
    }
  },

  // 2. SHIFTS CRUD (100% Hostinger MySQL)
  async getShifts(companyId = AppSettings.companyId) {
    try {
      if (typeof apiClient !== 'undefined') {
        const res = await apiClient.get('attendance.php', { action: 'shifts' });
        if (res && res.success && Array.isArray(res.shifts)) {
          return res.shifts.map(s => ({
            id: s.id,
            name: s.name,
            startTime: s.start_time,
            endTime: s.end_time,
            breakMinutes: Number(s.break_minutes) || 0,
            graceMinutes: Number(s.grace_minutes) || 0,
            status: s.status || 'ACTIVE'
          }));
        }
      }
      return [];
    } catch (e) {
      console.warn('[attendanceSettingsService] Could not fetch shifts from MySQL:', e);
      return [];
    }
  },

  async createShift(shiftData) {
    try {
      if (typeof apiClient !== 'undefined') {
        const res = await apiClient.post('attendance.php?action=create_shift', {
          name: shiftData.name,
          startTime: shiftData.startTime || AppSettings.attendance.startTime,
          endTime: shiftData.endTime || AppSettings.attendance.endTime,
          breakMinutes: Number(shiftData.breakMinutes ?? AppSettings.attendance.breakMinutes),
          graceMinutes: Number(shiftData.graceMinutes ?? AppSettings.attendance.graceMinutes)
        });
        if (res && res.success) {
          return { success: true, ...shiftData };
        }
        throw new Error(res?.error || 'Failed to create shift');
      }
      return shiftData;
    } catch (e) {
      console.error('[attendanceSettingsService] Error creating shift:', e);
      throw e;
    }
  }
};

window.attendanceSettingsService = attendanceSettingsService;
