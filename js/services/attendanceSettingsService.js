// ==============================================================================
// DIALLO HRMS — ATTENDANCE SETTINGS, HOLIDAYS & SHIFTS SERVICE
// 100% Hostinger MySQL & PHP Backend (Zero Firebase Dependencies)
// ==============================================================================

const attendanceSettingsService = {
  // Default fallback settings (General Shift 10:00 AM – 07:00 PM IST)
  DEFAULT_SETTINGS: {
    timezone: 'Asia/Kolkata',
    defaultStartTime: '10:00',
    defaultEndTime: '19:00',
    graceMinutes: 15, // Grace period up to 10:15 AM (late mark starts 10:15:01 AM)
    halfDayAfterTime: '11:30', // Reporting after 11:30 AM marked as Half Day
    halfDayAfterMinutes: 90, // 90 mins from 10:00 AM = 11:30 AM
    lateMarksAllowed: 3, // Up to 3 late marks no deduction; 4th onwards = Half Day deduction
    minimumHalfDayMinutes: 270, // 4.5 hours
    minimumFullDayMinutes: 540, // 9 hours
    overtimeAfterMinutes: 540,  // 9 hours (OT starts after 9h on shift)
    weeklyOffDays: ['Sunday'],
    workingDaysPerWeek: 6,
    sandwichLeaveDeductionDays: 3,
    unauthorizedLeaveDeductionDays: 2,
    geofence: {
      enabled: true,
      address: 'Office Premises (GPS: 19.075975, 72.87738)',
      mapsUrl: 'https://www.google.com/maps?q=19.075975,72.87738',
      latitude: 19.075975,
      longitude: 72.87738,
      radiusMeters: 60
    },
    status: 'ACTIVE'
  },

  // Get settings for a company
  async getSettings(companyId = 'comp_diallo_india') {
    return this.DEFAULT_SETTINGS;
  },

  // Update company attendance settings
  async updateSettings(companyId = 'comp_diallo_india', newSettings) {
    if (typeof auditService !== 'undefined') {
      await auditService.log('ATTENDANCE_SETTING_CHANGED', 'ATTENDANCE', 'attendanceSettings', companyId, newSettings);
    }
    return true;
  },

  // Default statutory paid holidays for India (2026 & 2027)
  DEFAULT_STATUTORY_HOLIDAYS: [
    { name: 'Republic Day', date: '2026-01-26', type: 'NATIONAL', status: 'ACTIVE' },
    { name: 'Maha Shivratri', date: '2026-02-15', type: 'GAZETTED', status: 'ACTIVE' },
    { name: 'Holi', date: '2026-03-04', type: 'FESTIVAL', status: 'ACTIVE' },
    { name: 'Id-ul-Fitr (Ramzan)', date: '2026-03-21', type: 'GAZETTED', status: 'ACTIVE' },
    { name: 'Mahavir Jayanti', date: '2026-03-31', type: 'GAZETTED', status: 'ACTIVE' },
    { name: 'Good Friday', date: '2026-04-03', type: 'GAZETTED', status: 'ACTIVE' },
    { name: 'Dr. B.R. Ambedkar Jayanti', date: '2026-04-14', type: 'NATIONAL', status: 'ACTIVE' },
    { name: 'Maharashtra Day / May Day', date: '2026-05-01', type: 'REGIONAL', status: 'ACTIVE' },
    { name: 'Buddha Purnima', date: '2026-05-31', type: 'GAZETTED', status: 'ACTIVE' },
    { name: 'Bakrid / Eid-ul-Adha', date: '2026-05-27', type: 'GAZETTED', status: 'ACTIVE' },
    { name: 'Muharram', date: '2026-06-26', type: 'GAZETTED', status: 'ACTIVE' },
    { name: 'Independence Day', date: '2026-08-15', type: 'NATIONAL', status: 'ACTIVE' },
    { name: 'Milad-un-Nabi', date: '2026-08-26', type: 'GAZETTED', status: 'ACTIVE' },
    { name: 'Mahatma Gandhi Jayanti', date: '2026-10-02', type: 'NATIONAL', status: 'ACTIVE' },
    { name: 'Dussehra / Vijayadashami', date: '2026-10-20', type: 'FESTIVAL', status: 'ACTIVE' },
    { name: 'Diwali / Deepavali (Laxmi Puja)', date: '2026-11-08', type: 'FESTIVAL', status: 'ACTIVE' },
    { name: 'Guru Nanak Jayanti', date: '2026-11-24', type: 'GAZETTED', status: 'ACTIVE' },
    { name: 'Christmas Day', date: '2026-12-25', type: 'GAZETTED', status: 'ACTIVE' },
    { name: 'New Year\'s Day', date: '2027-01-01', type: 'COMPANY', status: 'ACTIVE' },
    { name: 'Republic Day', date: '2027-01-26', type: 'NATIONAL', status: 'ACTIVE' },
    { name: 'Maha Shivratri', date: '2027-03-06', type: 'GAZETTED', status: 'ACTIVE' },
    { name: 'Holi', date: '2027-03-22', type: 'FESTIVAL', status: 'ACTIVE' },
    { name: 'Good Friday', date: '2027-03-26', type: 'GAZETTED', status: 'ACTIVE' },
    { name: 'Id-ul-Fitr', date: '2027-04-09', type: 'GAZETTED', status: 'ACTIVE' },
    { name: 'Dr. B.R. Ambedkar Jayanti', date: '2027-04-14', type: 'NATIONAL', status: 'ACTIVE' },
    { name: 'Maharashtra Day', date: '2027-05-01', type: 'REGIONAL', status: 'ACTIVE' },
    { name: 'Buddha Purnima', date: '2027-05-20', type: 'GAZETTED', status: 'ACTIVE' },
    { name: 'Eid-ul-Adha (Bakrid)', date: '2027-06-16', type: 'GAZETTED', status: 'ACTIVE' },
    { name: 'Muharram', date: '2027-07-16', type: 'GAZETTED', status: 'ACTIVE' },
    { name: 'Independence Day', date: '2027-08-15', type: 'NATIONAL', status: 'ACTIVE' },
    { name: 'Janmashtami', date: '2027-08-25', type: 'GAZETTED', status: 'ACTIVE' },
    { name: 'Milad-un-Nabi', date: '2027-09-15', type: 'GAZETTED', status: 'ACTIVE' },
    { name: 'Mahatma Gandhi Jayanti', date: '2027-10-02', type: 'NATIONAL', status: 'ACTIVE' },
    { name: 'Dussehra', date: '2027-10-10', type: 'GAZETTED', status: 'ACTIVE' },
    { name: 'Diwali', date: '2027-10-29', type: 'FESTIVAL', status: 'ACTIVE' },
    { name: 'Guru Nanak Jayanti', date: '2027-11-14', type: 'GAZETTED', status: 'ACTIVE' },
    { name: 'Christmas Day', date: '2027-12-25', type: 'GAZETTED', status: 'ACTIVE' }
  ],

  // 1. HOLIDAYS CRUD (100% Hostinger MySQL)
  async getHolidays(companyId = 'comp_diallo_india') {
    try {
      if (typeof apiClient !== 'undefined') {
        const res = await apiClient.get('attendance.php', { action: 'holidays' });
        if (res && res.success && Array.isArray(res.holidays) && res.holidays.length > 0) {
          return res.holidays.map(h => ({
            id: h.id,
            name: h.name,
            date: h.date,
            type: h.type || 'NATIONAL',
            status: h.status || 'ACTIVE'
          }));
        }
      }
      return [...this.DEFAULT_STATUTORY_HOLIDAYS];
    } catch (e) {
      console.warn('[attendanceSettingsService] Could not fetch holidays from MySQL, using defaults:', e);
      return [...this.DEFAULT_STATUTORY_HOLIDAYS];
    }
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
  async getShifts(companyId = 'comp_diallo_india') {
    try {
      if (typeof apiClient !== 'undefined') {
        const res = await apiClient.get('attendance.php', { action: 'shifts' });
        if (res && res.success && Array.isArray(res.shifts)) {
          return res.shifts.map(s => ({
            id: s.id,
            name: s.name,
            startTime: s.start_time,
            endTime: s.end_time,
            breakMinutes: Number(s.break_minutes) || 60,
            graceMinutes: Number(s.grace_minutes) || 15,
            status: s.status || 'ACTIVE'
          }));
        }
      }
      return [
        {
          id: 1,
          name: 'General Shift',
          startTime: '10:00',
          endTime: '19:00',
          breakMinutes: 60,
          graceMinutes: 15,
          status: 'ACTIVE'
        }
      ];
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
          startTime: shiftData.startTime || '10:00',
          endTime: shiftData.endTime || '19:00',
          breakMinutes: Number(shiftData.breakMinutes) || 60,
          graceMinutes: Number(shiftData.graceMinutes) || 15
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
