# Diallo HRMS

Plain HTML, CSS and JavaScript in the browser. PHP 8 and MySQL on Hostinger.

## Put a new version online

1. **Back up the database first** (hPanel > Databases > Backups, or phpMyAdmin > Export).
2. Check that `.env` sits next to `index.html` on the server. Copy `.env.example` if it is missing. Without it nobody can sign in.
3. Upload everything except `.git`, `.agents`, `docs` and `desktop-agent`.
4. Open the site. The first request upgrades the database by itself, once. If the upgrade fails, no records change and the reason is in the PHP error log.
5. Delete these old files from the server: `update.php`, and in `hostinger_backend`: `sync_user.php`, `sync_roles.php`, `migrate_from_firebase.php`, `import.php`, `dashboard.php`.

Company details, shift times, leave rules, policy texts and lists live in the `settings` table. `hostinger_backend/schema.php` holds the starting values; after the first run, change them in the app (Attendance > Attendance Settings, Administration > Company) or in the table.

A brand-new, empty installation uses `hostinger_backend/schema_full.sql`. The top of that file shows how to add the first admin.

## How it works

| Part | Where |
|---|---|
| Sign-in, page access | `js/services/authService.js`, `js/auth/`, `js/services/roleAccessService.js` |
| Screens | `js/views/` |
| Calls to the server | `js/services/`, `js/core/db.js` |
| People, teams, offices | `employees.php`, `users.php`, `teams.php`, `offices.php` |
| Attendance and corrections | `attendance.php`, rules in `attendance_rules.php` |
| Leave | `leaves.php` |
| Expenses, assets, reviews, recruitment and other modules | `store.php` (who may do what is at the top of the file) |
| Files | `upload.php`, `file.php` |
| Exports | `export.php` |
| Database upgrades | `upgrade.php` |

- The employee code is the employee's ID everywhere. `users.id` is a running number.
- The server decides who may see or change a record. The screens only hide what a role cannot use.
- Roles: ADMIN, HR, OPS, COMPLIANCE, MANAGER, TL, EMPLOYEE.
- Paid leave by joining date: under 6 months 0, up to a year 12, after that 18. No joining date means 0.
- After editing a file in `css/`, run `node bundle_css.js`. After editing a script, raise its `?v=` number in `index.html`.

## If an admin is locked out

In phpMyAdmin, open the `users` table and type a temporary password into `password_hash` for that person. It is encrypted at the next sign-in.
