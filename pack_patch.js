const fs = require('fs');
const path = require('path');
const { execSync } = require('child_process');

const tempDir = path.join(__dirname, 'temp_patch');
if (fs.existsSync(tempDir)) fs.rmSync(tempDir, { recursive: true, force: true });

fs.mkdirSync(path.join(tempDir, 'css'), { recursive: true });
fs.mkdirSync(path.join(tempDir, 'hostinger_backend'), { recursive: true });
fs.mkdirSync(path.join(tempDir, 'js', 'auth'), { recursive: true });
fs.mkdirSync(path.join(tempDir, 'js', 'core'), { recursive: true });
fs.mkdirSync(path.join(tempDir, 'js', 'services'), { recursive: true });
fs.mkdirSync(path.join(tempDir, 'js', 'views'), { recursive: true });

const filesToCopy = [
  ['index.html', 'index.html'],
  ['login.html', 'login.html'],
  ['update.php', 'update.php'],
  ['forgot-password.html', 'forgot-password.html'],
  ['reset-password.html', 'reset-password.html'],
  ['timecard.html', 'timecard.html'],
  ['css/bundle.css', 'css/bundle.css'],
  ['css/components.css', 'css/components.css'],
  ['js/app.js', 'js/app.js'],
  ['js/charts.js', 'js/charts.js'],
  ['js/forms.js', 'js/forms.js'],
  ['js/router.js', 'js/router.js'],
  ['js/toast.js', 'js/toast.js'],
  ['js/modal.js', 'js/modal.js'],
  ['js/navigationConfig.js', 'js/navigationConfig.js'],
  ['js/csvImport.js', 'js/csvImport.js'],
  ['js/auth/permissionService.js', 'js/auth/permissionService.js'],
  ['js/auth/auth-guard.js', 'js/auth/auth-guard.js'],
  ['js/core/db.js', 'js/core/db.js'],
  ['js/services/authService.js', 'js/services/authService.js'],
  ['js/services/apiClient.js', 'js/services/apiClient.js'],
  ['js/services/attendancePresenceIntegration.js', 'js/services/attendancePresenceIntegration.js'],
  ['js/services/attendanceService.js', 'js/services/attendanceService.js'],
  ['js/services/attendanceSettingsService.js', 'js/services/attendanceSettingsService.js'],
  ['js/services/announcementService.js', 'js/services/announcementService.js'],
  ['js/services/notificationService.js', 'js/services/notificationService.js'],
  ['js/services/complianceService.js', 'js/services/complianceService.js'],
  ['js/services/departmentService.js', 'js/services/departmentService.js'],
  ['js/services/employeeService.js', 'js/services/employeeService.js'],
  ['js/services/leaveService.js', 'js/services/leaveService.js'],
  ['js/services/organizationService.js', 'js/services/organizationService.js'],
  ['js/services/reportService.js', 'js/services/reportService.js'],
  ['js/services/roleAccessService.js', 'js/services/roleAccessService.js'],
  ['js/services/workflowService.js', 'js/services/workflowService.js'],
  ['js/views/admin-dashboard-view.js', 'js/views/admin-dashboard-view.js'],
  ['js/views/create-employee-view.js', 'js/views/create-employee-view.js'],
  ['js/views/people-view.js', 'js/views/people-view.js'],
  ['js/views/attendance-view.js', 'js/views/attendance-view.js'],
  ['js/views/compliance-view.js', 'js/views/compliance-view.js'],
  ['js/views/comms-view.js', 'js/views/comms-view.js'],
  ['js/views/reports-view.js', 'js/views/reports-view.js'],
  ['js/views/dashboard-view.js', 'js/views/dashboard-view.js'],
  ['js/views/employee-dashboard-view.js', 'js/views/employee-dashboard-view.js'],
  ['js/views/ess-view.js', 'js/views/ess-view.js'],
  ['js/views/leave-view.js', 'js/views/leave-view.js'],
  ['js/views/manager-dashboard-view.js', 'js/views/manager-dashboard-view.js'],
  ['js/views/role-permissions-view.js', 'js/views/role-permissions-view.js'],
  ['js/views/trainer-dashboard-view.js', 'js/views/trainer-dashboard-view.js'],
  ['js/views/users-view.js', 'js/views/users-view.js'],
  ['hostinger_backend/announcements.php', 'hostinger_backend/announcements.php'],
  ['hostinger_backend/attendance.php', 'hostinger_backend/attendance.php'],
  ['hostinger_backend/auth.php', 'hostinger_backend/auth.php'],
  ['hostinger_backend/dashboard.php', 'hostinger_backend/dashboard.php'],
  ['hostinger_backend/db.php', 'hostinger_backend/db.php'],
  ['hostinger_backend/departments.php', 'hostinger_backend/departments.php'],
  ['hostinger_backend/employees.php', 'hostinger_backend/employees.php'],
  ['hostinger_backend/export.php', 'hostinger_backend/export.php'],
  ['hostinger_backend/leaves.php', 'hostinger_backend/leaves.php'],
  ['hostinger_backend/migrate_from_firebase.php', 'hostinger_backend/migrate_from_firebase.php'],
  ['hostinger_backend/sync_roles.php', 'hostinger_backend/sync_roles.php'],
  ['hostinger_backend/sync_user.php', 'hostinger_backend/sync_user.php'],
  ['hostinger_backend/teams.php', 'hostinger_backend/teams.php'],
  ['hostinger_backend/users.php', 'hostinger_backend/users.php']
];

filesToCopy.forEach(([src, dest]) => {
  const fullSrc = path.join(__dirname, src);
  const fullDest = path.join(tempDir, dest);
  if (!fs.existsSync(fullSrc)) {
    console.warn('WARNING: Source file does not exist:', fullSrc);
    return;
  }
  fs.mkdirSync(path.dirname(fullDest), { recursive: true });
  fs.copyFileSync(fullSrc, fullDest);
});

const zipPath = path.join(__dirname, 'diallo_hrms_patch.zip');
if (fs.existsSync(zipPath)) fs.unlinkSync(zipPath);

execSync(`tar -a -c -f "${zipPath}" -C "${tempDir}" .`);
fs.rmSync(tempDir, { recursive: true, force: true });

console.log('Successfully created patch archive:', zipPath, 'Size:', fs.statSync(zipPath).size, 'bytes');
