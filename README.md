# Diallo HRMS — Enterprise Cloud Suite

Diallo HRMS is an enterprise-grade Human Resource Management System built with **Vanilla HTML5, CSS3, JavaScript (ES6+)**, powered 100% by a **Hostinger MySQL & PHP REST Backend** (Zero External Firebase Dependencies).

---

## 🚀 Architecture

```
                    DIALLO HRMS (Pure Vanilla JS Frontend)
                                     │
                 ┌───────────────────┼───────────────────┐
                 ▼                   ▼                   ▼
       Hostinger Auth & Session  Hostinger MySQL DB   Hostinger File Storage
        • Session Tokens          • Multi-tenant       • Employee Dossiers
        • Canonical 7 Roles       • REST CRUD APIs     • Uploads & Documents
        • Route Access Control    • Audit Trail        • Token Protected
```

---

## 🔒 Security & Authentication
- **Hostinger MySQL Authentication**: Session tokens, Email & Password sign-in, cryptographic password recovery (`forgot-password.html`), and secure logout.
- **Route Protection**: `AuthGuard.init()` ensures unauthenticated visitors cannot access application pages and enforces canonical role boundaries.
- **Canonical 7-Role Architecture**: `ADMIN`, `HR`, `OPS`, `COMPLIANCE`, `MANAGER`, `TL`, and `EMPLOYEE`.
- **Database Security**: Prepared statements, parameterized queries, tenant company isolation, and granular access control.
- **Audit Logging**: Immutable action history in `audit_logs` table for all critical HR, attendance, payroll, and user operations.

---

## 📁 Project Structure

```
D:\AYAN\HRMS/
├── index.html                  # Protected main application shell
├── login.html                  # SaaS authentication portal
├── forgot-password.html        # Password reset page
├── reset-password.html         # Secure token password update
├── README.md                   # System documentation
├── hostinger_backend/          # Authoritative PHP REST API & MySQL endpoints
│   ├── auth.php                # Authentication, sessions, password reset
│   ├── attendance.php          # Timecard, punch in/out, breaks, rhythm
│   ├── leaves.php              # Paid leaves, tracking, tenure calculations
│   ├── employees.php           # Employee directory & profile management
│   ├── users.php               # User credentials & canonical role access
│   ├── upload.php              # Secure document uploads
│   └── db.php                  # PDO database connection & helpers
├── css/                        # CSS variables, bundle.css, responsive styles
└── js/
    ├── auth/
    │   └── auth-guard.js       # Canonical 7-role access & session validator
    ├── core/
    │   └── db.js               # Client store & query interface
    ├── services/
    │   ├── apiClient.js        # Hostinger REST client & token management
    │   ├── authService.js      # Hostinger MySQL auth integration
    │   ├── employeeService.js  # Employee CRUD operations
    │   ├── attendanceService.js# Attendance, rhythm & punch logs
    │   ├── leaveService.js     # Leave applications & PL tracker
    │   └── ...
    └── views/                  # UI view controllers
```

---

## ⚡ Deployment & Hosting
Deploy the frontend files to Hostinger web root (`public_html/`) and the backend endpoints to `public_html/hostinger_backend/`.
Ensure the MySQL database credentials are configured in `hostinger_backend/db.php`.
