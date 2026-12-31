-- Diallo HRMS: full database for a NEW, empty installation.
-- An existing database does not need this file. It upgrades itself on the first visit.
--
-- After importing, add the first admin (change the three values). The password is encrypted at the first sign-in:
--   INSERT INTO employees (id, user_id, employee_code, first_name, last_name, full_name, email, work_email, role_id, department, date_of_joining)
--     VALUES ('D00001', 'D00001', 'D00001', 'First', 'Last', 'First Last', 'you@company.com', 'you@company.com', 'ADMIN', 'Operations', CURDATE());
--   INSERT INTO users (uid, employee_code, email, display_name, role_id, department, password_hash, must_change_password)
--     VALUES ('D00001', 'D00001', 'you@company.com', 'First Last', 'ADMIN', 'Operations', 'A-temporary-password', 1);

SET NAMES utf8mb4;
SET FOREIGN_KEY_CHECKS = 0;

CREATE TABLE IF NOT EXISTS `announcements` (
  `id` int(11) NOT NULL AUTO_INCREMENT,
  `company_id` varchar(100) DEFAULT NULL,
  `title` varchar(255) NOT NULL,
  `content` text NOT NULL,
  `type` varchar(50) DEFAULT 'GENERAL',
  `priority` varchar(50) DEFAULT 'NORMAL',
  `target_audience` varchar(100) DEFAULT 'ALL',
  `target_department` varchar(100) DEFAULT NULL,
  `author_name` varchar(150) DEFAULT NULL,
  `author_id` varchar(100) DEFAULT NULL,
  `expires_at` date DEFAULT NULL,
  `created_at` timestamp NULL DEFAULT current_timestamp(),
  `updated_at` timestamp NULL DEFAULT current_timestamp() ON UPDATE current_timestamp(),
  PRIMARY KEY (`id`)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS `app_documents` (
  `collection` varchar(64) NOT NULL,
  `doc_id` varchar(190) NOT NULL,
  `owner_id` varchar(128) DEFAULT NULL,
  `data` longtext NOT NULL,
  `created_by` varchar(128) DEFAULT NULL,
  `created_at` datetime NOT NULL,
  `updated_at` datetime NOT NULL,
  PRIMARY KEY (`collection`,`doc_id`),
  KEY `collection` (`collection`,`owner_id`)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS `assets` (
  `id` int(11) NOT NULL AUTO_INCREMENT,
  `asset_tag` varchar(50) NOT NULL,
  `name` varchar(150) NOT NULL,
  `category` varchar(80) NOT NULL,
  `model` varchar(120) DEFAULT NULL,
  `serial_number` varchar(100) DEFAULT NULL,
  `purchase_date` date DEFAULT NULL,
  `status` enum('AVAILABLE','ASSIGNED','MAINTENANCE','RETIRED') NOT NULL DEFAULT 'AVAILABLE',
  `assigned_employee_id` varchar(128) DEFAULT NULL,
  `assigned_employee_name` varchar(150) DEFAULT NULL,
  `assigned_date` date DEFAULT NULL,
  `notes` text DEFAULT NULL,
  `created_at` timestamp NULL DEFAULT current_timestamp(),
  `updated_at` timestamp NULL DEFAULT current_timestamp() ON UPDATE current_timestamp(),
  PRIMARY KEY (`id`),
  UNIQUE KEY `asset_tag` (`asset_tag`),
  KEY `idx_asset_status` (`status`)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS `attendance_records` (
  `id` int(11) NOT NULL AUTO_INCREMENT,
  `record_key` varchar(150) DEFAULT NULL,
  `employee_id` varchar(128) NOT NULL,
  `employee_code` varchar(50) NOT NULL,
  `employee_name` varchar(150) NOT NULL,
  `company_id` varchar(80) DEFAULT NULL,
  `branch_name` varchar(150) DEFAULT NULL,
  `department` varchar(100) DEFAULT NULL,
  `manager_id` varchar(128) DEFAULT NULL,
  `manager` varchar(150) DEFAULT NULL,
  `date` date NOT NULL,
  `check_in` varchar(20) DEFAULT NULL,
  `check_out` varchar(20) DEFAULT NULL,
  `check_in_iso` datetime DEFAULT NULL,
  `check_out_iso` datetime DEFAULT NULL,
  `status` varchar(30) NOT NULL DEFAULT 'PRESENT',
  `late_minutes` int(11) DEFAULT 0,
  `gross_minutes` int(11) DEFAULT 0,
  `gross_hours_formatted` varchar(30) DEFAULT '0h 00m',
  `total_break_seconds` int(11) DEFAULT 0,
  `total_break_minutes` int(11) DEFAULT 0,
  `break_formatted` varchar(30) DEFAULT '0h 00m',
  `is_on_break` tinyint(1) DEFAULT 0,
  `last_break_start_iso` datetime DEFAULT NULL,
  `last_break_end_iso` datetime DEFAULT NULL,
  `location` text DEFAULT NULL,
  `latitude` decimal(10,8) DEFAULT NULL,
  `longitude` decimal(11,8) DEFAULT NULL,
  `distance_meters` decimal(10,2) DEFAULT NULL,
  `device` varchar(255) DEFAULT NULL,
  `created_at` timestamp NULL DEFAULT current_timestamp(),
  `updated_at` timestamp NULL DEFAULT current_timestamp() ON UPDATE current_timestamp(),
  `work_mode` varchar(30) DEFAULT 'OFFICE',
  PRIMARY KEY (`id`),
  UNIQUE KEY `record_key` (`record_key`),
  KEY `idx_att_emp_date` (`employee_id`,`date`),
  KEY `idx_att_date` (`date`),
  KEY `idx_att_status` (`status`)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS `attendance_regularizations` (
  `id` int(11) NOT NULL AUTO_INCREMENT,
  `company_id` varchar(100) DEFAULT NULL,
  `employee_id` varchar(100) NOT NULL,
  `employee_code` varchar(50) DEFAULT NULL,
  `employee_name` varchar(150) DEFAULT NULL,
  `date` date NOT NULL,
  `check_in` varchar(20) DEFAULT NULL,
  `check_out` varchar(20) DEFAULT NULL,
  `reason` text DEFAULT NULL,
  `type` varchar(50) DEFAULT 'MISSED_PUNCH',
  `status` varchar(20) DEFAULT 'PENDING',
  `reviewed_by` varchar(150) DEFAULT NULL,
  `reviewed_by_id` varchar(100) DEFAULT NULL,
  `reviewed_at` datetime DEFAULT NULL,
  `rejection_reason` text DEFAULT NULL,
  `created_at` datetime DEFAULT current_timestamp(),
  `updated_at` datetime DEFAULT current_timestamp() ON UPDATE current_timestamp(),
  PRIMARY KEY (`id`),
  KEY `idx_reg_emp` (`employee_id`),
  KEY `idx_reg_date` (`date`),
  KEY `idx_reg_status` (`status`)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS `audit_logs` (
  `id` int(11) NOT NULL AUTO_INCREMENT,
  `operation_id` varchar(100) DEFAULT NULL,
  `actor_user_id` varchar(128) DEFAULT NULL,
  `actor_email` varchar(120) DEFAULT NULL,
  `actor_name` varchar(150) DEFAULT NULL,
  `actor_role` varchar(50) DEFAULT NULL,
  `action` varchar(100) NOT NULL,
  `resource_type` varchar(80) NOT NULL,
  `resource_id` varchar(128) DEFAULT NULL,
  `severity` enum('INFO','LOW','MEDIUM','HIGH','CRITICAL') DEFAULT 'INFO',
  `result` enum('SUCCESS','FAILED','DENIED') DEFAULT 'SUCCESS',
  `metadata_json` longtext DEFAULT NULL,
  `user_agent` text DEFAULT NULL,
  `ip_address` varchar(45) DEFAULT NULL,
  `created_at` timestamp NULL DEFAULT current_timestamp(),
  PRIMARY KEY (`id`),
  KEY `idx_audit_action` (`action`),
  KEY `idx_audit_actor` (`actor_user_id`)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS `auth_tokens` (
  `id` int(11) NOT NULL AUTO_INCREMENT,
  `token` varchar(128) NOT NULL,
  `user_id` int(11) NOT NULL,
  `user_uid` varchar(128) DEFAULT NULL,
  `user_email` varchar(120) NOT NULL,
  `role_id` varchar(50) NOT NULL,
  `ip_address` varchar(45) DEFAULT NULL,
  `user_agent` text DEFAULT NULL,
  `expires_at` datetime NOT NULL,
  `created_at` timestamp NULL DEFAULT current_timestamp(),
  PRIMARY KEY (`id`),
  UNIQUE KEY `token` (`token`),
  KEY `idx_token_lookup` (`token`),
  KEY `idx_token_user` (`user_id`),
  KEY `idx_token_expires` (`expires_at`)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS `branches` (
  `id` int(11) NOT NULL AUTO_INCREMENT,
  `name` varchar(150) NOT NULL,
  `code` varchar(50) DEFAULT NULL,
  `address` text NOT NULL,
  `city` varchar(80) DEFAULT 'Navi Mumbai',
  `state` varchar(80) DEFAULT 'Maharashtra',
  `is_hq` tinyint(1) DEFAULT 0,
  `latitude` decimal(10,8) DEFAULT 19.07597500,
  `longitude` decimal(11,8) DEFAULT 72.87738000,
  `status` enum('ACTIVE','INACTIVE') DEFAULT 'ACTIVE',
  `created_at` timestamp NULL DEFAULT current_timestamp(),
  PRIMARY KEY (`id`),
  UNIQUE KEY `code` (`code`)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS `breaks` (
  `id` int(11) NOT NULL AUTO_INCREMENT,
  `attendance_record_id` int(11) DEFAULT NULL,
  `employee_id` varchar(128) NOT NULL,
  `date` date NOT NULL,
  `start_time_iso` datetime NOT NULL,
  `end_time_iso` datetime DEFAULT NULL,
  `duration_seconds` int(11) DEFAULT 0,
  `created_at` timestamp NULL DEFAULT current_timestamp(),
  PRIMARY KEY (`id`),
  KEY `idx_break_emp_date` (`employee_id`,`date`)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS `candidates` (
  `id` int(11) NOT NULL AUTO_INCREMENT,
  `full_name` varchar(150) NOT NULL,
  `email` varchar(120) NOT NULL,
  `phone` varchar(30) DEFAULT NULL,
  `applied_role` varchar(100) NOT NULL,
  `department` varchar(100) DEFAULT NULL,
  `experience_years` decimal(3,1) DEFAULT 0.0,
  `current_stage` enum('APPLIED','SCREENING','INTERVIEW','OFFER','HIRED','REJECTED') DEFAULT 'APPLIED',
  `resume_url` text DEFAULT NULL,
  `rating` int(11) DEFAULT 0,
  `notes` text DEFAULT NULL,
  `applied_at` timestamp NULL DEFAULT current_timestamp(),
  `updated_at` timestamp NULL DEFAULT current_timestamp() ON UPDATE current_timestamp(),
  PRIMARY KEY (`id`)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS `departments` (
  `id` int(11) NOT NULL AUTO_INCREMENT,
  `name` varchar(100) NOT NULL,
  `code` varchar(30) DEFAULT NULL,
  `head_employee_id` varchar(128) DEFAULT NULL,
  `head_name` varchar(150) DEFAULT NULL,
  `description` text DEFAULT NULL,
  `status` enum('ACTIVE','INACTIVE') DEFAULT 'ACTIVE',
  `created_at` timestamp NULL DEFAULT current_timestamp(),
  PRIMARY KEY (`id`),
  UNIQUE KEY `name` (`name`)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS `documents` (
  `id` int(11) NOT NULL AUTO_INCREMENT,
  `company_id` varchar(100) NOT NULL DEFAULT 'comp_diallo_india',
  `employee_id` varchar(128) NOT NULL,
  `employee_code` varchar(50) DEFAULT NULL,
  `title` varchar(200) NOT NULL,
  `category` varchar(80) NOT NULL DEFAULT 'GENERAL',
  `file_name` varchar(255) NOT NULL,
  `file_path` text NOT NULL,
  `file_url` text DEFAULT NULL,
  `file_size` int(11) DEFAULT 0,
  `file_type` varchar(100) DEFAULT NULL,
  `uploaded_by` varchar(128) DEFAULT NULL,
  `status` varchar(30) NOT NULL DEFAULT 'ACTIVE',
  `created_at` timestamp NULL DEFAULT current_timestamp(),
  `updated_at` timestamp NULL DEFAULT current_timestamp() ON UPDATE current_timestamp(),
  PRIMARY KEY (`id`),
  KEY `idx_doc_emp` (`employee_id`),
  KEY `idx_doc_cat` (`category`),
  KEY `idx_doc_status` (`status`)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS `employee_old_ids` (
  `old_id` varchar(128) NOT NULL,
  `employee_id` varchar(128) NOT NULL,
  PRIMARY KEY (`old_id`),
  KEY `employee_id` (`employee_id`)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS `employees` (
  `id` varchar(128) NOT NULL,
  `user_id` varchar(128) DEFAULT NULL,
  `employee_code` varchar(50) NOT NULL,
  `first_name` varchar(80) NOT NULL,
  `middle_name` varchar(80) DEFAULT NULL,
  `last_name` varchar(80) NOT NULL,
  `full_name` varchar(160) NOT NULL,
  `email` varchar(120) DEFAULT NULL,
  `work_email` varchar(120) DEFAULT NULL,
  `personal_email` varchar(120) DEFAULT NULL,
  `phone` varchar(30) DEFAULT NULL,
  `profile_photo_url` text DEFAULT NULL,
  `company_id` varchar(80) DEFAULT NULL,
  `company_name` varchar(150) DEFAULT NULL,
  `branch_id` varchar(80) DEFAULT NULL,
  `branch_name` varchar(150) DEFAULT NULL,
  `location` varchar(150) DEFAULT NULL,
  `department_id` varchar(80) DEFAULT NULL,
  `department` varchar(100) NOT NULL DEFAULT '',
  `team_id` int(11) DEFAULT NULL,
  `team_name` varchar(120) DEFAULT NULL,
  `designation_id` varchar(80) DEFAULT NULL,
  `designation` varchar(100) NOT NULL DEFAULT '',
  `grade_id` varchar(30) DEFAULT 'G2',
  `role_id` varchar(50) DEFAULT 'EMPLOYEE',
  `manager_id` varchar(128) DEFAULT NULL,
  `manager` varchar(150) DEFAULT NULL,
  `team_lead_id` varchar(128) DEFAULT NULL,
  `team_lead` varchar(150) DEFAULT NULL,
  `mentor` varchar(150) DEFAULT NULL,
  `date_of_joining` date DEFAULT NULL,
  `date_of_birth` date DEFAULT NULL,
  `gender` enum('MALE','FEMALE','OTHER','PREFER_NOT_TO_SAY') DEFAULT 'PREFER_NOT_TO_SAY',
  `marital_status` enum('SINGLE','MARRIED','DIVORCED','WIDOWED') DEFAULT 'SINGLE',
  `blood_group` varchar(10) DEFAULT NULL,
  `emergency_contact_name` varchar(120) DEFAULT NULL,
  `emergency_contact_phone` varchar(30) DEFAULT NULL,
  `emergency_contact_relation` varchar(50) DEFAULT NULL,
  `pan` varchar(30) DEFAULT NULL,
  `aadhar` varchar(30) DEFAULT NULL,
  `uan` varchar(30) DEFAULT NULL,
  `pf_number` varchar(50) DEFAULT NULL,
  `esi_number` varchar(50) DEFAULT NULL,
  `bank_name` varchar(100) DEFAULT NULL,
  `bank_account_number` varchar(50) DEFAULT NULL,
  `bank_ifsc` varchar(30) DEFAULT NULL,
  `bank_branch` varchar(100) DEFAULT NULL,
  `current_address` text DEFAULT NULL,
  `permanent_address` text DEFAULT NULL,
  `employment_status` varchar(30) NOT NULL DEFAULT 'ACTIVE',
  `status` varchar(50) DEFAULT 'ACTIVE',
  `created_at` timestamp NULL DEFAULT current_timestamp(),
  `updated_at` timestamp NULL DEFAULT current_timestamp() ON UPDATE current_timestamp(),
  `initial_password` varchar(255) DEFAULT NULL,
  `extra_json` longtext DEFAULT NULL,
  PRIMARY KEY (`id`),
  UNIQUE KEY `employee_code` (`employee_code`),
  KEY `idx_emp_code` (`employee_code`),
  KEY `idx_emp_dept` (`department`),
  KEY `idx_emp_manager` (`manager_id`),
  KEY `idx_emp_status` (`employment_status`)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS `expenses` (
  `id` int(11) NOT NULL AUTO_INCREMENT,
  `employee_id` varchar(128) NOT NULL,
  `employee_name` varchar(150) NOT NULL,
  `category` varchar(80) NOT NULL,
  `amount` decimal(10,2) NOT NULL,
  `currency` varchar(10) DEFAULT 'INR',
  `expense_date` date NOT NULL,
  `merchant` varchar(150) DEFAULT NULL,
  `description` text NOT NULL,
  `receipt_url` text DEFAULT NULL,
  `status` enum('DRAFT','SUBMITTED','APPROVED','REJECTED','PAID') NOT NULL DEFAULT 'SUBMITTED',
  `approved_by_name` varchar(150) DEFAULT NULL,
  `rejection_reason` text DEFAULT NULL,
  `settled_at` datetime DEFAULT NULL,
  `created_at` timestamp NULL DEFAULT current_timestamp(),
  `updated_at` timestamp NULL DEFAULT current_timestamp() ON UPDATE current_timestamp(),
  PRIMARY KEY (`id`),
  KEY `idx_exp_emp` (`employee_id`),
  KEY `idx_exp_status` (`status`)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS `holidays` (
  `id` int(11) NOT NULL AUTO_INCREMENT,
  `company_id` varchar(100) DEFAULT NULL,
  `branch_id` varchar(100) DEFAULT 'All',
  `name` varchar(255) NOT NULL,
  `date` date NOT NULL,
  `type` varchar(50) DEFAULT 'NATIONAL',
  `status` varchar(50) DEFAULT 'ACTIVE',
  `created_at` timestamp NULL DEFAULT current_timestamp(),
  `updated_at` timestamp NULL DEFAULT current_timestamp() ON UPDATE current_timestamp(),
  PRIMARY KEY (`id`),
  UNIQUE KEY `uq_holiday` (`date`,`name`(150))
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS `leave_applications` (
  `id` int(11) NOT NULL AUTO_INCREMENT,
  `employee_id` varchar(128) NOT NULL,
  `employee_code` varchar(50) DEFAULT NULL,
  `employee_name` varchar(150) NOT NULL,
  `department` varchar(100) DEFAULT NULL,
  `leave_type` varchar(50) NOT NULL,
  `start_date` date NOT NULL,
  `end_date` date NOT NULL,
  `days_count` decimal(4,1) NOT NULL DEFAULT 1.0,
  `is_half_day` tinyint(1) DEFAULT 0,
  `half_day_type` varchar(20) DEFAULT NULL,
  `reason` text NOT NULL,
  `status` enum('PENDING','APPROVED','REJECTED','CANCELLED') NOT NULL DEFAULT 'PENDING',
  `approved_by_id` varchar(128) DEFAULT NULL,
  `approved_by_name` varchar(150) DEFAULT NULL,
  `rejection_reason` text DEFAULT NULL,
  `reviewed_at` datetime DEFAULT NULL,
  `created_at` timestamp NULL DEFAULT current_timestamp(),
  `updated_at` timestamp NULL DEFAULT current_timestamp() ON UPDATE current_timestamp(),
  `company_id` varchar(100) DEFAULT NULL,
  `balance_id` int(11) DEFAULT NULL,
  PRIMARY KEY (`id`),
  KEY `idx_leave_emp` (`employee_id`),
  KEY `idx_leave_status` (`status`)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS `leave_balances` (
  `id` int(11) NOT NULL AUTO_INCREMENT,
  `employee_id` varchar(128) NOT NULL,
  `leave_type` varchar(50) NOT NULL,
  `year` int(11) NOT NULL,
  `total_credited` decimal(5,1) NOT NULL DEFAULT 12.0,
  `used` decimal(5,1) NOT NULL DEFAULT 0.0,
  `available` decimal(5,1) NOT NULL DEFAULT 12.0,
  `updated_at` timestamp NULL DEFAULT current_timestamp() ON UPDATE current_timestamp(),
  `source` varchar(10) NOT NULL DEFAULT 'MANUAL',
  PRIMARY KEY (`id`),
  UNIQUE KEY `uk_emp_leave_year` (`employee_id`,`leave_type`,`year`)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS `login_attempts` (
  `id` int(11) NOT NULL AUTO_INCREMENT,
  `login_key` varchar(190) NOT NULL,
  `ip_address` varchar(45) NOT NULL,
  `created_at` datetime NOT NULL,
  PRIMARY KEY (`id`),
  KEY `login_key` (`login_key`,`created_at`),
  KEY `ip_address` (`ip_address`,`created_at`)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS `password_resets` (
  `id` int(11) NOT NULL AUTO_INCREMENT,
  `email` varchar(120) NOT NULL,
  `token` varchar(128) NOT NULL,
  `expires_at` datetime NOT NULL,
  `used` tinyint(1) NOT NULL DEFAULT 0,
  `created_at` timestamp NULL DEFAULT current_timestamp(),
  PRIMARY KEY (`id`),
  UNIQUE KEY `token` (`token`),
  KEY `idx_pwd_reset_token` (`token`),
  KEY `idx_pwd_reset_email` (`email`)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS `punch_logs` (
  `id` int(11) NOT NULL AUTO_INCREMENT,
  `employee_id` varchar(128) NOT NULL,
  `punch_type` varchar(50) NOT NULL,
  `time` varchar(30) NOT NULL,
  `date` date NOT NULL,
  `status` varchar(50) DEFAULT 'Logged',
  `location` text DEFAULT NULL,
  `latitude` decimal(10,8) DEFAULT NULL,
  `longitude` decimal(11,8) DEFAULT NULL,
  `distance_meters` decimal(10,2) DEFAULT NULL,
  `device` varchar(100) DEFAULT 'ESS Web Terminal',
  `break_duration` int(11) DEFAULT 0,
  `timestamp` timestamp NULL DEFAULT current_timestamp(),
  PRIMARY KEY (`id`),
  KEY `idx_punch_emp` (`employee_id`),
  KEY `idx_punch_date` (`date`)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS `roles` (
  `id` varchar(50) NOT NULL,
  `name` varchar(80) NOT NULL,
  `description` text DEFAULT NULL,
  `permissions` longtext CHARACTER SET utf8mb4 COLLATE utf8mb4_bin DEFAULT NULL CHECK (json_valid(`permissions`)),
  `status` enum('ACTIVE','INACTIVE') NOT NULL DEFAULT 'ACTIVE',
  `created_at` timestamp NULL DEFAULT current_timestamp(),
  `updated_at` timestamp NULL DEFAULT current_timestamp() ON UPDATE current_timestamp(),
  PRIMARY KEY (`id`)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS `settings` (
  `section` varchar(50) NOT NULL,
  `data` longtext NOT NULL,
  `updated_by` varchar(128) DEFAULT NULL,
  `updated_at` timestamp NULL DEFAULT current_timestamp() ON UPDATE current_timestamp(),
  PRIMARY KEY (`section`)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS `shifts` (
  `id` int(11) NOT NULL AUTO_INCREMENT,
  `company_id` varchar(100) DEFAULT NULL,
  `name` varchar(255) NOT NULL,
  `start_time` varchar(20) DEFAULT '10:00',
  `end_time` varchar(20) DEFAULT '19:00',
  `break_minutes` int(11) DEFAULT 60,
  `grace_minutes` int(11) DEFAULT 15,
  `status` varchar(50) DEFAULT 'ACTIVE',
  `created_at` timestamp NULL DEFAULT current_timestamp(),
  `updated_at` timestamp NULL DEFAULT current_timestamp() ON UPDATE current_timestamp(),
  PRIMARY KEY (`id`)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS `system_config` (
  `config_key` varchar(100) NOT NULL,
  `config_value` longtext NOT NULL,
  `updated_at` timestamp NULL DEFAULT current_timestamp() ON UPDATE current_timestamp(),
  PRIMARY KEY (`config_key`)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS `teams` (
  `id` int(11) NOT NULL AUTO_INCREMENT,
  `department_id` int(11) DEFAULT NULL,
  `department_name` varchar(100) DEFAULT 'Sales',
  `name` varchar(120) NOT NULL,
  `code` varchar(50) NOT NULL,
  `lead_employee_id` varchar(128) DEFAULT NULL,
  `lead_name` varchar(150) DEFAULT NULL,
  `description` text DEFAULT NULL,
  `status` enum('ACTIVE','INACTIVE') NOT NULL DEFAULT 'ACTIVE',
  `created_at` timestamp NULL DEFAULT current_timestamp(),
  `updated_at` timestamp NULL DEFAULT current_timestamp() ON UPDATE current_timestamp(),
  `branch_id` int(11) DEFAULT NULL,
  PRIMARY KEY (`id`),
  UNIQUE KEY `code` (`code`),
  KEY `idx_team_dept` (`department_name`),
  KEY `idx_team_lead` (`lead_employee_id`)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS `training_progress` (
  `id` int(11) NOT NULL AUTO_INCREMENT,
  `employee_id` varchar(128) NOT NULL,
  `employee_name` varchar(150) NOT NULL,
  `mentor_name` varchar(150) DEFAULT NULL,
  `current_day` int(11) DEFAULT 1,
  `day1_status` enum('NOT_STARTED','IN_PROGRESS','COMPLETED') DEFAULT 'IN_PROGRESS',
  `day2_status` enum('NOT_STARTED','IN_PROGRESS','COMPLETED') DEFAULT 'NOT_STARTED',
  `day3_status` enum('NOT_STARTED','IN_PROGRESS','COMPLETED') DEFAULT 'NOT_STARTED',
  `day4_status` enum('NOT_STARTED','IN_PROGRESS','COMPLETED') DEFAULT 'NOT_STARTED',
  `day5_status` enum('NOT_STARTED','IN_PROGRESS','COMPLETED') DEFAULT 'NOT_STARTED',
  `day6_status` enum('NOT_STARTED','IN_PROGRESS','COMPLETED') DEFAULT 'NOT_STARTED',
  `day7_status` enum('NOT_STARTED','IN_PROGRESS','COMPLETED') DEFAULT 'NOT_STARTED',
  `certified_at` datetime DEFAULT NULL,
  `certificate_url` text DEFAULT NULL,
  `status` enum('IN_TRAINING','CERTIFIED','DROPPED') DEFAULT 'IN_TRAINING',
  `updated_at` timestamp NULL DEFAULT current_timestamp() ON UPDATE current_timestamp(),
  PRIMARY KEY (`id`),
  UNIQUE KEY `employee_id` (`employee_id`)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS `users` (
  `id` int(11) NOT NULL AUTO_INCREMENT,
  `uid` varchar(128) NOT NULL,
  `employee_code` varchar(50) DEFAULT NULL,
  `email` varchar(120) NOT NULL,
  `password_hash` varchar(255) DEFAULT NULL,
  `initial_password` varchar(255) DEFAULT NULL,
  `display_name` varchar(150) NOT NULL,
  `first_name` varchar(80) DEFAULT NULL,
  `last_name` varchar(80) DEFAULT NULL,
  `phone` varchar(30) DEFAULT NULL,
  `role_id` varchar(50) NOT NULL DEFAULT 'EMPLOYEE',
  `company_id` varchar(80) DEFAULT NULL,
  `company_name` varchar(150) DEFAULT NULL,
  `branch_id` varchar(80) DEFAULT NULL,
  `branch_name` varchar(150) DEFAULT NULL,
  `department` varchar(100) DEFAULT NULL,
  `designation` varchar(100) DEFAULT NULL,
  `status` varchar(20) NOT NULL DEFAULT 'ACTIVE',
  `failed_attempts` int(11) NOT NULL DEFAULT 0,
  `locked_until` datetime DEFAULT NULL,
  `last_login_at` datetime DEFAULT NULL,
  `created_at` timestamp NULL DEFAULT current_timestamp(),
  `updated_at` timestamp NULL DEFAULT current_timestamp() ON UPDATE current_timestamp(),
  `must_change_password` tinyint(1) NOT NULL DEFAULT 0,
  PRIMARY KEY (`id`),
  UNIQUE KEY `uid` (`uid`),
  UNIQUE KEY `email` (`email`),
  KEY `idx_users_email` (`email`),
  KEY `idx_users_role` (`role_id`),
  KEY `idx_users_status` (`status`)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

SET FOREIGN_KEY_CHECKS = 1;


-- Roles and departments
INSERT IGNORE INTO roles (id, name, description, permissions, status) VALUES
('ADMIN', 'System Administrator', 'Full system configuration, organization structure, audit records, and all administrative governance.', '["*"]', 'ACTIVE'),
('COMPLIANCE', 'Compliance Workspace', 'Statutory compliance, legal records, audit documentation, policy reviews, and labor governance.', '["compliance.*", "documents.view", "audit.view", "reports.view", "people.view", "ess.view"]', 'ACTIVE'),
('EMPLOYEE', 'Employee Self-Service (ESS)', 'Self-service web timecard, live clock, punch logs, leave applications, documents, and personal profile.', '["ess.view", "attendance.punch", "attendance.view", "leave.create", "leave.view", "documents.view"]', 'ACTIVE'),
('HR', 'Human Resources', 'Employee lifecycle management, company directory, attendance administration, leave approvals, documents and HR reporting.', '["people.*", "attendance.*", "leave.*", "payroll.*", "reports.view", "communication.*", "documents.*"]', 'ACTIVE'),
('MANAGER', 'Manager Portal', 'Reporting team oversight, attendance approvals, leave reviews, and team performance visibility.', '["team.*", "attendance.view", "leave.view", "leave.approve", "performance.view", "reports.view", "ess.view"]', 'ACTIVE'),
('OPS', 'Operations Portal', 'Operational workflows, shift management, assigned employee rosters, and workflow monitoring.', '["people.view", "attendance.*", "leave.view", "workflows.*", "reports.view", "team.view", "ess.view"]', 'ACTIVE'),
('TL', 'Team Leader Portal', 'Assigned team attendance tracking, timecards, daily roster execution, and team employee visibility.', '["team.view", "attendance.view", "leave.view", "performance.view", "ess.view"]', 'ACTIVE');

INSERT IGNORE INTO departments (name, code, status) VALUES
('Digital Team', 'DIGITAL', 'ACTIVE'),
('Operations', 'OPS', 'ACTIVE'),
('Sales', 'SALES', 'ACTIVE'),
('Real Estate', 'REAL_ESTATE', 'ACTIVE'),
('Car Rental', 'CAR_RENTAL', 'ACTIVE'),
('Compliance', 'COMPLIANCE', 'ACTIVE'),
('Training', 'TRAINING', 'ACTIVE'),
('Human Resources', 'HR', 'ACTIVE');

-- Holidays
INSERT IGNORE INTO `holidays` (`name`, `date`, `type`, `status`) VALUES
('Republic Day', '2026-01-26', 'NATIONAL', 'ACTIVE'),
('Maha Shivratri', '2026-02-15', 'GAZETTED', 'ACTIVE'),
('Holi', '2026-03-04', 'FESTIVAL', 'ACTIVE'),
('Id-ul-Fitr (Ramzan)', '2026-03-21', 'GAZETTED', 'ACTIVE'),
('Mahavir Jayanti', '2026-03-31', 'GAZETTED', 'ACTIVE'),
('Good Friday', '2026-04-03', 'GAZETTED', 'ACTIVE'),
('Dr. B.R. Ambedkar Jayanti', '2026-04-14', 'NATIONAL', 'ACTIVE'),
('Maharashtra Day / May Day', '2026-05-01', 'REGIONAL', 'ACTIVE'),
('Bakrid / Eid-ul-Adha', '2026-05-27', 'GAZETTED', 'ACTIVE'),
('Buddha Purnima', '2026-05-31', 'GAZETTED', 'ACTIVE'),
('Muharram', '2026-06-26', 'GAZETTED', 'ACTIVE'),
('Independence Day', '2026-08-15', 'NATIONAL', 'ACTIVE'),
('Milad-un-Nabi', '2026-08-26', 'GAZETTED', 'ACTIVE'),
('Mahatma Gandhi Jayanti', '2026-10-02', 'NATIONAL', 'ACTIVE'),
('Dussehra / Vijayadashami', '2026-10-20', 'FESTIVAL', 'ACTIVE'),
('Diwali / Deepavali (Laxmi Puja)', '2026-11-08', 'FESTIVAL', 'ACTIVE'),
('Guru Nanak Jayanti', '2026-11-24', 'GAZETTED', 'ACTIVE'),
('Christmas Day', '2026-12-25', 'GAZETTED', 'ACTIVE'),
('New Year\'s Day', '2027-01-01', 'COMPANY', 'ACTIVE'),
('Republic Day', '2027-01-26', 'NATIONAL', 'ACTIVE'),
('Maha Shivratri', '2027-03-06', 'GAZETTED', 'ACTIVE'),
('Holi', '2027-03-22', 'FESTIVAL', 'ACTIVE'),
('Good Friday', '2027-03-26', 'GAZETTED', 'ACTIVE'),
('Id-ul-Fitr', '2027-04-09', 'GAZETTED', 'ACTIVE'),
('Dr. B.R. Ambedkar Jayanti', '2027-04-14', 'NATIONAL', 'ACTIVE'),
('Maharashtra Day', '2027-05-01', 'REGIONAL', 'ACTIVE'),
('Buddha Purnima', '2027-05-20', 'GAZETTED', 'ACTIVE'),
('Eid-ul-Adha (Bakrid)', '2027-06-16', 'GAZETTED', 'ACTIVE'),
('Muharram', '2027-07-16', 'GAZETTED', 'ACTIVE'),
('Independence Day', '2027-08-15', 'NATIONAL', 'ACTIVE'),
('Janmashtami', '2027-08-25', 'GAZETTED', 'ACTIVE'),
('Milad-un-Nabi', '2027-09-15', 'GAZETTED', 'ACTIVE'),
('Mahatma Gandhi Jayanti', '2027-10-02', 'NATIONAL', 'ACTIVE'),
('Dussehra', '2027-10-10', 'GAZETTED', 'ACTIVE'),
('Diwali', '2027-10-29', 'FESTIVAL', 'ACTIVE'),
('Guru Nanak Jayanti', '2027-11-14', 'GAZETTED', 'ACTIVE'),
('Christmas Day', '2027-12-25', 'GAZETTED', 'ACTIVE');

-- Company, shift, leave, policy and list settings (change them later on the settings screens)
INSERT IGNORE INTO `settings` (`section`, `data`) VALUES
('company', '{\"id\":\"comp_diallo_india\",\"name\":\"Diallo India Private Limited\",\"legalName\":\"Diallo India Private Limited\",\"shortName\":\"Diallo\",\"code\":\"DIALLO\",\"appUrl\":\"https://hrmstfw.com\",\"emailDomain\":\"tradeforwealth.co.in\",\"email\":\"\",\"phone\":\"\",\"helpline\":\"9372868617\",\"officeName\":\"Ghansoli - Navi Mumbai\",\"address\":\"\",\"city\":\"Navi Mumbai\",\"state\":\"Maharashtra\",\"country\":\"India\",\"postalCode\":\"\",\"registrationNumber\":\"\",\"taxGstNumber\":\"\",\"pan\":\"\",\"industry\":\"\",\"website\":\"\",\"currency\":\"INR\",\"timezone\":\"Asia/Kolkata\",\"dateFormat\":\"DD/MM/YYYY\",\"timeFormat\":\"12-hour\",\"weekStartDay\":\"Monday\",\"financialYearStart\":\"01/04\",\"status\":\"ACTIVE\"}'),
('attendance', '{\"shiftName\":\"General Shift\",\"startTime\":\"10:00\",\"endTime\":\"19:00\",\"saturdayStartTime\":\"10:00\",\"saturdayEndTime\":\"16:00\",\"opensAt\":\"09:30\",\"graceMinutes\":15,\"halfDayAfterTime\":\"11:30\",\"lateMarksAllowed\":3,\"breakMinutes\":60,\"fullDayWorkMinutes\":480,\"saturdayWorkMinutes\":300,\"halfDayWorkMinutes\":240,\"saturdayHalfDayWorkMinutes\":180,\"autoCloseTime\":\"21:00\",\"saturdayAutoCloseTime\":\"17:00\",\"weeklyOffDays\":[\"Sunday\"],\"sandwichLeaveDeductionDays\":3,\"unauthorizedLeaveDeductionDays\":2,\"officeLatitude\":19.075975,\"officeLongitude\":72.87738,\"officeRadiusMeters\":500}'),
('leave', '{\"tiers\":[{\"afterMonths\":0,\"daysPerYear\":0,\"maxPerMonth\":0,\"creditPerMonth\":0},{\"afterMonths\":6,\"daysPerYear\":12,\"maxPerMonth\":1,\"creditPerMonth\":1},{\"afterMonths\":12,\"daysPerYear\":18,\"maxPerMonth\":3,\"creditPerMonth\":1.5}],\"types\":[{\"code\":\"PL\",\"name\":\"Paid Leave (PL)\",\"paid\":true,\"allowHalfDay\":true,\"carryForwardAllowed\":false,\"maxCarryForward\":0,\"encashmentAllowed\":true,\"description\":\"Paid leave by length of service. No carry forward. Prior approval required.\"},{\"code\":\"LWP\",\"name\":\"Unpaid Leave (Loss of Pay)\",\"paid\":false,\"allowHalfDay\":true,\"carryForwardAllowed\":false,\"maxCarryForward\":0,\"encashmentAllowed\":false,\"description\":\"Unpaid leave / leave without pay\"}]}'),
('policies', '{\"companyOverview\":{\"name\":\"{company}\",\"location\":\"{office}\",\"workingDays\":\"6 Days (Monday to Saturday • Saturday Half Day)\",\"workingHours\":\"Mon–Fri: {start} – {end} (8h Work + 1h Break, 9 Hours Total) • Sat: {satStart} – {satEnd} (5h Work + 1h Break, 6 Hours Total Half Day)\",\"weeklyOff\":\"Sunday and Declared Government Holidays\",\"hrContact\":\"{helpline}\"},\"timingsAndDressCode\":{\"officeTimings\":\"Mon–Fri: {start} to {end} | Sat: {satStart} to {satEnd} (Half Day)\",\"dressCode\":\"Monday to Wednesday: Formal | Thursday to Saturday: Casual\"},\"attendanceRules\":{\"method\":\"Biometric Attendance\",\"reportingTime\":\"{start}\",\"gracePeriod\":\"Up to {graceEnd}\",\"lateMarkStart\":\"{lateFrom}\",\"lateMarkRules\":\"Up to 3 late marks: No deduction. 4th late mark onwards: Half Day will be marked (with salary deduction).\",\"halfDayRule\":\"Reporting after {halfDayAfter} will be marked as Half Day.\",\"correctionProcess\":\"If an employee forgets to mark biometric attendance, a correction request must be sent by email on the next working day.\",\"regularizationProcess\":\"Attendance corrections/regularization must be approved by Reporting Manager.\"},\"generalRules\":{\"absenceRules\":\"Leave must be informed and approved by HR/Reporting Manager in advance. Uninformed absence will be marked as UL (Unauthorized Leave). 2 days salary deduction will apply for unauthorized absence. Repeated unauthorized absence may lead to disciplinary action.\",\"leaveTypes\":\"Only Paid Leave is applicable.\",\"sandwichLeave\":\"Weekly offs/holidays between leave days will be treated as leave as per company policy (3 Days Salary Deducted).\",\"tenurePolicy\":{\"probation\":\"<6 Months service: 0 Paid Leaves (Zero leave entitlement during probation/first 6 months).\",\"employees\":\"6 Months to 1 Year service: 12 Paid Leaves per year (1 PL/month max). Applicable to Agents and general staff.\",\"management\":\">1 Year of service: 18 Paid Leaves per year (credited at 1.5 days per month, maximum 3 PLs can be availed in a month). Applicable to Upper Management and staff with over 1 year of service.\",\"rules\":[\"No Carry Forward: Unused PLs cannot be carried forward to the next month or year.\",\"Monthly Utilization: Employees must utilize their available PL within the same month.\",\"Lapse of Leave: Any unused PL balance will automatically lapse at the end of the month.\",\"Prior Approval: All PL requests must be approved by the reporting manager or HR in advance.\"]},\"workplaceBehaviour\":\"Maintain respectful and professional behaviour. No abusive language, arguments or misconduct. Cooperate with colleagues and follow management instructions.\",\"disciplinaryAction\":\"Violation of company rules may result in warning or disciplinary action. Repeated misconduct may lead to salary deduction, suspension or termination.\"},\"codeOfConduct\":[\"Maintain respectful and professional behaviour at all times.\",\"Follow company rules and management instructions promptly.\",\"Maintain discipline, punctuality, and attendance integrity.\",\"Keep company and client information strictly confidential.\",\"Use company assets responsibly and prevent damage or loss.\",\"Zero tolerance for harassment, misconduct, abusive language or discrimination.\",\"Maintain a positive, collaborative, and professional workplace environment.\"],\"mobilePolicy\":[\"Avoid unnecessary personal mobile phone usage during working hours.\",\"Use mobile phones strictly when required for official purposes.\",\"Prioritize official client and operational calls.\",\"Do not take photos or videos of confidential company screens, documents, or data without explicit authorization.\"],\"confidentialityPolicy\":[\"Do not share company or client information with unauthorized persons.\",\"Keep employee data, contracts, financials, and trade records confidential.\",\"Do not use or share company intellectual property for personal purposes.\"],\"kpiPolicy\":[\"Employees must achieve their assigned monthly targets and KPIs.\",\"Performance is reviewed periodically with transparent scorecards.\",\"Regular constructive feedback is provided by Reporting Managers.\",\"Consistent poor performance may lead to structured corrective action.\",\"Consistent high performance is rewarded with incentives, appraisals, and promotions.\"],\"exitProcess\":{\"resignation\":\"Resignation must be submitted in writing to HR.\",\"noticePeriodLess6Mo\":\"15 Days notice period for service under 6 months.\",\"noticePeriodMore6Mo\":\"30 Days notice period for service 6 months or more.\",\"handover\":\"Complete all pending tasks and handover responsibilities before exit.\",\"assetReturn\":\"All company assets (laptop, ID, SIM, headset) returned before last day.\",\"fnfSettlement\":\"Full & Final (F&F) settlement processed after 60 days as per company policy.\",\"relievingLetter\":\"Experience and Relieving Letter issued after 60 days upon full settlement.\"},\"assetsProvided\":[\"Laptop / Desktop Workstation\",\"Company ID Card\",\"Official SIM Card\",\"Noise-Canceling Headset\",\"Access Credentials & Tools\"],\"departments\":[{\"name\":\"Digital Team\",\"roles\":\"Digital Executive\",\"teamSize\":5,\"responsibilities\":\"Digital activities and online support\"},{\"name\":\"Operations\",\"roles\":\"Operations Executive\",\"teamSize\":2,\"responsibilities\":\"Daily operational activities\"},{\"name\":\"Sales\",\"roles\":\"TL, Assistant TL, Sales Agent\",\"teamSize\":33,\"responsibilities\":\"Sales, Client handling and target achievement\"},{\"name\":\"Real Estate\",\"roles\":\"Real Estate Executive\",\"teamSize\":3,\"responsibilities\":\"Real estate sales and client handling\"},{\"name\":\"Car Rental\",\"roles\":\"Car Rental Executive\",\"teamSize\":2,\"responsibilities\":\"Car rental sales and customer handling\"},{\"name\":\"Compliance\",\"roles\":\"Compliance Executive\",\"teamSize\":1,\"responsibilities\":\"Compliance and documentation\"},{\"name\":\"Training\",\"roles\":\"Trainer\",\"teamSize\":1,\"responsibilities\":\"Employee training and development\"},{\"name\":\"Human Resources\",\"roles\":\"2-Recruiter, 1 HR Lead\",\"teamSize\":3,\"responsibilities\":\"Recruiter, Onboarding, Attendance, Employee Coordination & HR Operation\"}],\"recruitmentProcess\":[{\"step\":1,\"name\":\"Manpower Requirement\",\"desc\":\"Department/TL submits the requirement to HR with required headcount and role details.\"},{\"step\":2,\"name\":\"JD Preparation\",\"desc\":\"HR prepares and finalizes the JD as per the requirement.\"},{\"step\":3,\"name\":\"Candidate Sourcing\",\"desc\":\"HR sources candidates through job portals, references and other recruitment channels.\"},{\"step\":4,\"name\":\"Telephonic Screening\",\"desc\":\"HR conducts an initial telephonic screening to check basic eligibility and interest.\"},{\"step\":5,\"name\":\"HR Round\",\"desc\":\"HR conducts the HR interview and evaluates the candidate\'s suitability.\"},{\"step\":6,\"name\":\"TL/Manager Round\",\"desc\":\"Shortlisted candidates are interviewed by the respective TL/Manager.\"},{\"step\":7,\"name\":\"Selection Process\",\"desc\":\"Final selection is based on interview performance, skills and role requirements.\"},{\"step\":8,\"name\":\"Document Collection\",\"desc\":\"Required documents are collected and verified at joining time.\"},{\"step\":9,\"name\":\"Offer Letter\",\"desc\":\"Selected candidates are issued an offer letter as per company terms.\"},{\"step\":10,\"name\":\"Joining Process\",\"desc\":\"HR completes joining formalities, documentation and employee onboarding.\"},{\"step\":11,\"name\":\"Training Process\",\"desc\":\"New employees undergo the required training before/after joining as per department process.\"},{\"step\":12,\"name\":\"Probation/Confirmation\",\"desc\":\"Employee performance is reviewed during probation and confirmation is provided as per company policy.\"}],\"tradingComplianceGuidelines\":[{\"id\":1,\"category\":\"Trading Tips & Levels\",\"guideline\":\"Never provide trading tips or trade levels without a proper Stop Loss and Target.\"},{\"id\":2,\"category\":\"WhatsApp Trade Levels\",\"guideline\":\"Always share trade levels on WhatsApp along with Stop Loss, Target, and relevant risk warnings.\"},{\"id\":3,\"category\":\"Risk Disclosure\",\"guideline\":\"Clearly explain the risks involved in the share market to customers.\"},{\"id\":4,\"category\":\"GST Communication\",\"guideline\":\"Do not use the GST amount as a misleading reason to upsell or pressure customers into purchasing a package.\"},{\"id\":5,\"category\":\"Profit Assurance\",\"guideline\":\"Do not give customers any assurance, surety, guarantee, or commitment regarding profits or returns.\"},{\"id\":6,\"category\":\"Certainty-Based Statements\",\"guideline\":\"Avoid statements such as “confirmed profit,” “confirmed call,” “guaranteed profit,” or similar expressions that create an expectation of certainty.\"},{\"id\":7,\"category\":\"Guaranteed Returns\",\"guideline\":\"Do not assure customers that they will receive a specific percentage or guaranteed return.\"},{\"id\":8,\"category\":\"Potential Returns\",\"guideline\":\"When discussing potential returns, use percentage-based examples only, such as 20–25%, where permitted by the applicable process.\"},{\"id\":9,\"category\":\"Package Explanation\",\"guideline\":\"Before selling a package, clearly explain the services, features, terms, and applicable process to the customer.\"},{\"id\":10,\"category\":\"KYC Before Payment\",\"guideline\":\"Do not process payments without completing the required KYC process.\"},{\"id\":11,\"category\":\"Call Summary\",\"guideline\":\"Provide the customer with a clear call summary after every payment (Summarization Call).\"},{\"id\":12,\"category\":\"Official Customer Care\",\"guideline\":\"Inform customers about the official Customer Care number and/or official email ID as required.\"},{\"id\":13,\"category\":\"Professional Communication\",\"guideline\":\"Maintain a professional and positive approach when communicating with customers.\"},{\"id\":14,\"category\":\"Loss-Making Customers\",\"guideline\":\"Do not ignore customers who are facing losses.\"},{\"id\":15,\"category\":\"Support During Losses\",\"guideline\":\"Provide appropriate support and communication as per the company process.\"},{\"id\":16,\"category\":\"Customer Trade Decisions\",\"guideline\":\"Do not pressure or instruct customers to override their own trades solely to follow your advice.\"},{\"id\":17,\"category\":\"One-Time Seen Images\",\"guideline\":\"Do not use “one-time seen” image tactics or similar methods to communicate with customers.\"},{\"id\":18,\"category\":\"Deleted WhatsApp Messages\",\"guideline\":\"If a WhatsApp message is deleted, take a screenshot and share it with the Team Leader (TL) as required.\"},{\"id\":19,\"category\":\"Language & Conduct\",\"guideline\":\"Do not use abusive, rude, commanding, or inappropriate language.\"},{\"id\":20,\"category\":\"Approved Communication Channels\",\"guideline\":\"All customer communication must be conducted through approved and recorded channels.\"},{\"id\":21,\"category\":\"Financial Information\",\"guideline\":\"Do not ask customers about their personal savings, available funds, or fund availability.\"},{\"id\":22,\"category\":\"Personal Trading\",\"guideline\":\"Personal trading is strictly not allowed where prohibited by company policy.\"},{\"id\":23,\"category\":\"Use of Customer/Company Information\",\"guideline\":\"Employees must not use customer-related information, company resources, or customer recommendations for personal trading activities.\"},{\"id\":24,\"category\":\"Respectful Communication\",\"guideline\":\"Always communicate with customers respectfully and professionally.\"},{\"id\":25,\"category\":\"Profit-Sharing Terminology\",\"guideline\":\"Avoid using “profit-sharing” terminology during customer calls unless specifically approved under the applicable process.\"}],\"deductionsList\":[{\"id\":\"UL\",\"title\":\"Unauthorized Leave (UL)\",\"penalty\":\"2 Days Salary Deduction per occurrence\",\"condition\":\"Absence without prior written notification or approval from HR / Reporting Manager.\",\"explanation\":\"Failing to report to work without prior approval is recorded as Unauthorized Leave (UL). Each unauthorized day results in exactly 2 days of salary deduction. Repeated occurrences will result in disciplinary action up to immediate termination.\",\"severity\":\"HIGH\"},{\"id\":\"SANDWICH\",\"title\":\"Sandwich Leave Policy\",\"penalty\":\"3 Days Salary Deduction\",\"condition\":\"Taking leave on both Saturday and Monday, or bridging Sunday / official holidays with unsanctioned leave.\",\"explanation\":\"When leave is taken on both the day preceding and following a weekly off (Saturday and Monday), the intervening Sunday is legally counted as leave, resulting in a total of 3 days of salary deduction.\",\"severity\":\"HIGH\"},{\"id\":\"LATE_MARK\",\"title\":\"Late Marks (Punctuality Penalty)\",\"penalty\":\"4th Late Mark = Half-Day Salary Deduction\",\"condition\":\"Reporting to work between {lateFrom} and {halfDayAfter} (past the {graceMinutes}-minute grace period).\",\"explanation\":\"Up to 3 late marks in a single calendar month are permitted as grace with zero penalty. From the 4th late mark onwards in the same month, each late mark incurs a Half-Day (0.5 day) salary deduction.\",\"severity\":\"MEDIUM\"},{\"id\":\"CUTOFF_LATE\",\"title\":\"Reporting After {halfDayAfter}\",\"penalty\":\"Automatic Half-Day Salary Deduction\",\"condition\":\"Punching in past {halfDayAfter} (more than {halfDayAfterMinutes} minutes after official shift start).\",\"explanation\":\"Arrival after {halfDayAfter} is automatically categorized as Half-Day work. The afternoon shift must still be completed until {end} (or {satEnd} on Saturdays).\",\"severity\":\"MEDIUM\"},{\"id\":\"EXCESS_BREAK\",\"title\":\"Excessive Breaks (>60 Minutes)\",\"penalty\":\"Non-Work Hour Deduction & Timecard Correction\",\"condition\":\"Taking more than 1 hour (60 minutes) total break time during the {start} to {end} shift (or Saturday shift).\",\"explanation\":\"The daily shift consists of core productive work and break allowance (up to 60m). Any break time exceeding 60 minutes reduces productive work below required hours and is subject to proportional pay deduction or attendance warnings.\",\"severity\":\"LOW\"},{\"id\":\"EARLY_EXIT\",\"title\":\"Early Departure Without Permission\",\"penalty\":\"Half-Day Salary Deduction\",\"condition\":\"Punching out before {end} (or before {satEnd} on Saturdays) without prior manager authorization or half-day approval.\",\"explanation\":\"Employees must complete their full shift until {end} on weekdays or {satEnd} on Saturdays. Leaving early without authorization triggers an early departure violation.\",\"severity\":\"MEDIUM\"}]}'),
('lists', '{\"expenseCategories\":[{\"id\":\"cat_travel\",\"code\":\"TRAVEL\",\"name\":\"Travel & Flights\",\"maxAmount\":50000,\"requiresReceipt\":true},{\"id\":\"cat_fuel\",\"code\":\"FUEL\",\"name\":\"Fuel & Conveyance\",\"maxAmount\":10000,\"requiresReceipt\":true},{\"id\":\"cat_food\",\"code\":\"FOOD\",\"name\":\"Meals & Food\",\"maxAmount\":3000,\"requiresReceipt\":true},{\"id\":\"cat_hotel\",\"code\":\"ACCOMMODATION\",\"name\":\"Hotel & Accommodation\",\"maxAmount\":35000,\"requiresReceipt\":true},{\"id\":\"cat_supplies\",\"code\":\"OFFICE_SUPPLIES\",\"name\":\"Office Supplies & Hardware\",\"maxAmount\":15000,\"requiresReceipt\":true},{\"id\":\"cat_internet\",\"code\":\"INTERNET\",\"name\":\"Internet & Mobile Bills\",\"maxAmount\":4000,\"requiresReceipt\":true},{\"id\":\"cat_client\",\"code\":\"CLIENT_MEETING\",\"name\":\"Client Entertainment\",\"maxAmount\":12000,\"requiresReceipt\":true},{\"id\":\"cat_training\",\"code\":\"TRAINING\",\"name\":\"Certifications & Courses\",\"maxAmount\":25000,\"requiresReceipt\":true},{\"id\":\"cat_medical\",\"code\":\"MEDICAL\",\"name\":\"Medical Emergency\",\"maxAmount\":20000,\"requiresReceipt\":true},{\"id\":\"cat_misc\",\"code\":\"MISCELLANEOUS\",\"name\":\"Miscellaneous\",\"maxAmount\":5000,\"requiresReceipt\":false}],\"assetCategories\":[{\"id\":\"cat_lap\",\"code\":\"LAPTOP\",\"name\":\"Laptops & Workstations\",\"prefix\":\"DL-LAP\"},{\"id\":\"cat_mon\",\"code\":\"MONITOR\",\"name\":\"Monitors & Displays\",\"prefix\":\"DL-MON\"},{\"id\":\"cat_mob\",\"code\":\"MOBILE\",\"name\":\"Smartphones & Tablets\",\"prefix\":\"DL-MOB\"},{\"id\":\"cat_acc\",\"code\":\"ACCESS_CARD\",\"name\":\"Access Cards & Keys\",\"prefix\":\"DL-ACC\"},{\"id\":\"cat_veh\",\"code\":\"VEHICLE\",\"name\":\"Company Vehicles\",\"prefix\":\"DL-VEH\"},{\"id\":\"cat_fur\",\"code\":\"FURNITURE\",\"name\":\"Office Furniture & Chairs\",\"prefix\":\"DL-FUR\"},{\"id\":\"cat_net\",\"code\":\"NETWORKING\",\"name\":\"Networking & Servers\",\"prefix\":\"DL-NET\"},{\"id\":\"cat_lic\",\"code\":\"SOFTWARE_LICENSE\",\"name\":\"Software Licenses & SaaS\",\"prefix\":\"DL-LIC\"},{\"id\":\"cat_oth\",\"code\":\"OTHER\",\"name\":\"Other Equipment\",\"prefix\":\"DL-OTH\"}],\"competencies\":[{\"name\":\"Technical Excellence\",\"category\":\"FUNCTIONAL\",\"description\":\"Domain competence, code/architectural quality, and engineering best practices\"},{\"name\":\"Communication & Collaboration\",\"category\":\"BEHAVIORAL\",\"description\":\"Clear articulation, active listening, and constructive cross-functional teamwork\"},{\"name\":\"Problem Solving & Innovation\",\"category\":\"FUNCTIONAL\",\"description\":\"Analytical troubleshooting, creative problem resolution, and process automation\"},{\"name\":\"Ownership & Accountability\",\"category\":\"BEHAVIORAL\",\"description\":\"End-to-end task delivery, reliability, and meeting critical deadlines\"},{\"name\":\"Customer Focus & Empathy\",\"category\":\"BUSINESS\",\"description\":\"Understanding user needs and delivering high-value business outcomes\"}],\"trainingModules\":[{\"day\":1,\"title\":\"Introduction, Trade Types, Market, What is Cryptocurrency\",\"topics\":[\"Welcome & Company Induction\",\"Financial Markets & Trade Types Overview\",\"Market Terminology & Key Indicators\",\"Introduction to Cryptocurrency & Blockchain Essentials\",\"Day 1 Knowledge Check & Q&A\"],\"duration\":\"{shiftHours} Hours ({start} - {end})\",\"learningObjectives\":\"Understand market basics, trading types, and core cryptocurrency fundamentals.\"},{\"day\":2,\"title\":\"Product Training, Company Overview\",\"topics\":[\"Company Organization Structure & Value Proposition\",\"Platform Features, Tools & Trading Interfaces\",\"Client Solutions & Service Architecture\",\"Competitive Advantage & Industry Positioning\",\"Day 2 Product Walkthrough & Assessment\"],\"duration\":\"{shiftHours} Hours ({start} - {end})\",\"learningObjectives\":\"Master company solutions, product suites, and operational workflows.\"},{\"day\":3,\"title\":\"Calculation and Rebuttals\",\"topics\":[\"Trade Calculations, Leverage, Margin & Spread Math\",\"Fee Structures, Profit/Loss Formulas & Risk Ratios\",\"Customer Objection Scenarios & Practical Rebuttals\",\"Overcoming Skepticism with Data & Facts\",\"Calculation Speed Drills & Rebuttal Roleplay\"],\"duration\":\"{shiftHours} Hours ({start} - {end})\",\"learningObjectives\":\"Accurately perform trade calculations and confidently address common client objections.\"},{\"day\":4,\"title\":\"Rebuttals and Mock Call Practice\",\"topics\":[\"Advanced Rebuttals for High-Resistance Scenarios\",\"Call Flow, Pitching & Active Listening Standards\",\"Live Mock Call Practice Session Part 1\",\"Trainer Critique & Peer Feedback Matrix\",\"Call Recording Analysis & Corrections\"],\"duration\":\"{shiftHours} Hours ({start} - {end})\",\"learningObjectives\":\"Perfect call flow articulation and handle live customer resistance effectively.\"},{\"day\":5,\"title\":\"Mock Call Practice\",\"topics\":[\"Intensive Simulation Drills (Inbound & Outbound Scenarios)\",\"Edge Case Handling & Escalation Framework\",\"Tone, Pitch, Professional Etiquette & Rapport Building\",\"Trainer Scorecard Evaluations (1-on-1)\",\"Certification Readiness Review\"],\"duration\":\"{shiftHours} Hours ({start} - {end})\",\"learningObjectives\":\"Demonstrate end-to-end call competency under live simulated conditions.\"},{\"day\":6,\"title\":\"Certification\",\"topics\":[\"Comprehensive Theory Examination (Market, Crypto & Product)\",\"Calculation Test (Margin, Leverage & PnL)\",\"Final Benchmark Mock Call Evaluation with Lead Trainer\",\"Quality Compliance Review & Scorecard Issuance\",\"Official Training Certificate Awarding\"],\"duration\":\"{shiftHours} Hours ({start} - {end})\",\"learningObjectives\":\"Pass statutory training assessment and receive certified trainee credential.\"},{\"day\":7,\"title\":\"Handover to Floor\",\"topics\":[\"Floor Orientation & Team Introduction\",\"Workstation Setup (Laptop, Headset, ID, CRM Credentials)\",\"Introduction to Assigned Reporting Manager / Team Lead\",\"Live Floor Shadowing & Buddy System Kickoff\",\"Official Onboarding Handover Sign-off\"],\"duration\":\"{shiftHours} Hours ({start} - {end})\",\"learningObjectives\":\"Seamlessly transition from training environment to production operational floor.\"}],\"jobLevels\":[{\"rank\":1,\"name\":\"Executive / Junior\",\"code\":\"L1\",\"description\":\"Entry-level individual contributor\"},{\"rank\":2,\"name\":\"Associate / Mid-Level\",\"code\":\"L2\",\"description\":\"Mid-level specialist\"},{\"rank\":3,\"name\":\"Senior / Lead\",\"code\":\"L3\",\"description\":\"Senior expert and team mentor\"},{\"rank\":4,\"name\":\"Principal / Manager\",\"code\":\"L4\",\"description\":\"Domain leader or people manager\"},{\"rank\":5,\"name\":\"Director / Head\",\"code\":\"L5\",\"description\":\"Department leader and strategist\"},{\"rank\":6,\"name\":\"Executive / C-Level\",\"code\":\"L6\",\"description\":\"Company officer and board level\"}],\"designations\":[\"Executive\",\"Senior Executive\",\"Relationship Manager\",\"Senior Relationship Manager\",\"Sales Executive\",\"Operations Executive\",\"Digital Marketing Executive\",\"Compliance Officer\",\"Trainer\",\"Graduate Trainee\",\"Team Leader\",\"HR Manager\",\"Operations Manager\",\"Process Owner\"],\"payroll\":{\"currency\":\"INR\",\"currencySymbol\":\"₹\",\"payFrequency\":\"MONTHLY\",\"workingDaysMethod\":\"FIXED_DAYS\",\"standardWorkingDays\":26,\"overtimeEnabled\":true,\"overtimeRateMultiplier\":1.5,\"unpaidLeaveDeductionEnabled\":true,\"autoApproveThreshold\":0,\"lockRequired\":true,\"status\":\"ACTIVE\",\"statutory\":{\"pfEnabled\":true,\"pfEmployeeRate\":12,\"pfEmployerRate\":3.67,\"epsEmployerRate\":8.33,\"pfAdminRate\":0.5,\"edliRate\":0.5,\"pfWageCeiling\":15000,\"pfCeilingRestricted\":true,\"includeEmployerPfInCtc\":true,\"esicEnabled\":true,\"esicWageCeiling\":21000,\"esicEmployeeRate\":0.75,\"esicEmployerRate\":3.25,\"ptEnabled\":true,\"lwfEnabled\":true,\"lwfMonthlyAmount\":20,\"gratuityEnabled\":true,\"gratuityRate\":4.81}}}');

INSERT IGNORE INTO `system_config` (`config_key`, `config_value`) VALUES ('db_version', '2');
