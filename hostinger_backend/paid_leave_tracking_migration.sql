-- ==============================================================================
-- DIALLO HRMS — PAID LEAVE (PL) TRACKING SCHEMA & HISTORICAL MIGRATION
-- Database: MySQL 8.0+ (InnoDB)
-- Scoped strictly to: Paid Leave Records, Balances, and Atomic Synchronization
-- ==============================================================================

SET FOREIGN_KEY_CHECKS = 0;
SET NAMES utf8mb4;
SET time_zone = '+05:30';

-- ------------------------------------------------------------------------------
-- 1. LEAVE BALANCES LEDGER TABLE
-- Enforces:
--   - Exactly one balance record per employee, leave type, and calendar year
--   - Non-negative available balance constraint (available >= 0)
-- ------------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS `leave_balances` (
    `id` INT AUTO_INCREMENT PRIMARY KEY,
    `employee_id` VARCHAR(128) NOT NULL,
    `leave_type` VARCHAR(50) NOT NULL DEFAULT 'Paid Leave (PL)',
    `year` INT NOT NULL,
    `total_credited` DECIMAL(5, 1) NOT NULL DEFAULT 18.0,
    `used` DECIMAL(5, 1) NOT NULL DEFAULT 0.0,
    `available` DECIMAL(5, 1) NOT NULL DEFAULT 18.0,
    `created_at` TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    `updated_at` TIMESTAMP DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
    UNIQUE KEY `uk_emp_leave_year` (`employee_id`, `leave_type`, `year`),
    INDEX `idx_leave_balances_emp` (`employee_id`),
    INDEX `idx_leave_balances_year` (`year`),
    CONSTRAINT `chk_available_non_negative` CHECK (`available` >= 0)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- ------------------------------------------------------------------------------
-- 2. LEAVE APPLICATIONS / RECORDS TABLE
-- Stores individual leave events (one record per leave taken)
-- ------------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS `leave_applications` (
    `id` INT AUTO_INCREMENT PRIMARY KEY,
    `company_id` VARCHAR(100) DEFAULT 'comp_diallo_india',
    `employee_id` VARCHAR(128) NOT NULL,
    `employee_code` VARCHAR(50) DEFAULT NULL,
    `employee_name` VARCHAR(150) NOT NULL,
    `department` VARCHAR(100) DEFAULT 'Operations',
    `leave_type` VARCHAR(50) NOT NULL DEFAULT 'Paid Leave (PL)',
    `start_date` DATE NOT NULL,
    `end_date` DATE NOT NULL,
    `days_count` DECIMAL(4, 1) NOT NULL DEFAULT 1.0,
    `is_half_day` TINYINT(1) DEFAULT 0,
    `half_day_type` VARCHAR(20) DEFAULT NULL,
    `reason` TEXT DEFAULT NULL,
    `status` ENUM('PENDING', 'APPROVED', 'REJECTED', 'CANCELLED') NOT NULL DEFAULT 'APPROVED',
    `approved_by_id` VARCHAR(128) DEFAULT NULL,
    `approved_by_name` VARCHAR(150) DEFAULT NULL,
    `rejection_reason` TEXT DEFAULT NULL,
    `reviewed_at` DATETIME DEFAULT NULL,
    `created_at` TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    `updated_at` TIMESTAMP DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
    UNIQUE KEY `uk_emp_leave_date` (`employee_code`, `start_date`, `leave_type`),
    INDEX `idx_leave_emp` (`employee_id`),
    INDEX `idx_leave_code` (`employee_code`),
    INDEX `idx_leave_dates` (`start_date`, `end_date`),
    INDEX `idx_leave_status` (`status`)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- ------------------------------------------------------------------------------
-- 3. SEED THE 12 ELIGIBLE EMPLOYEES & INITIALIZE BALANCES (YEAR 2026)
-- Entitlements derived from official tenure policy & joining dates:
--   - Standard Tenure (>= 1 Year): 18.0 Days annual entitlement
--   - Prorated Tenure (Saif Shaikh, Ritik Shukla, Chaitanya Patil): 9.0, 7.5, 4.5 Days
-- ------------------------------------------------------------------------------
INSERT INTO `leave_balances` (`employee_id`, `leave_type`, `year`, `total_credited`, `used`, `available`)
VALUES
  -- 1. Rushikesh Ravindra Budar (D02122) - Entitlement: 18.0, Used: 12.0, Balance: 6.0
  (COALESCE((SELECT `id` FROM `employees` WHERE `employee_code` = 'D02122' LIMIT 1), 'D02122'), 'Paid Leave (PL)', 2026, 18.0, 12.0, 6.0),
  ('D02122', 'Paid Leave (PL)', 2026, 18.0, 12.0, 6.0),

  -- 2. Arshad Abdul Majothi (D02119) - Entitlement: 18.0, Used: 7.0, Balance: 11.0
  (COALESCE((SELECT `id` FROM `employees` WHERE `employee_code` = 'D02119' LIMIT 1), 'D02119'), 'Paid Leave (PL)', 2026, 18.0, 7.0, 11.0),
  ('D02119', 'Paid Leave (PL)', 2026, 18.0, 7.0, 11.0),

  -- 3. Omkar Tapshale (D03592) - Entitlement: 18.0, Used: 10.0, Balance: 8.0
  (COALESCE((SELECT `id` FROM `employees` WHERE `employee_code` = 'D03592' LIMIT 1), 'D03592'), 'Paid Leave (PL)', 2026, 18.0, 10.0, 8.0),
  ('D03592', 'Paid Leave (PL)', 2026, 18.0, 10.0, 8.0),

  -- 4. Ankita Gothi (D04677) - Entitlement: 18.0, Used: 7.0, Balance: 11.0
  (COALESCE((SELECT `id` FROM `employees` WHERE `employee_code` = 'D04677' LIMIT 1), 'D04677'), 'Paid Leave (PL)', 2026, 18.0, 7.0, 11.0),
  ('D04677', 'Paid Leave (PL)', 2026, 18.0, 7.0, 11.0),

  -- 5. Shailu Munda (D02026) - Entitlement: 18.0, Used: 8.0, Balance: 10.0
  (COALESCE((SELECT `id` FROM `employees` WHERE `employee_code` = 'D02026' LIMIT 1), 'D02026'), 'Paid Leave (PL)', 2026, 18.0, 8.0, 10.0),
  ('D02026', 'Paid Leave (PL)', 2026, 18.0, 8.0, 10.0),

  -- 6. Ashwini Khedekar (D04785) - Entitlement: 18.0, Used: 8.0, Balance: 10.0
  (COALESCE((SELECT `id` FROM `employees` WHERE `employee_code` = 'D04785' LIMIT 1), 'D04785'), 'Paid Leave (PL)', 2026, 18.0, 8.0, 10.0),
  ('D04785', 'Paid Leave (PL)', 2026, 18.0, 8.0, 10.0),

  -- 7. Adil Khan (D00914) - Entitlement: 18.0, Used: 12.0, Balance: 6.0
  (COALESCE((SELECT `id` FROM `employees` WHERE `employee_code` = 'D00914' LIMIT 1), 'D00914'), 'Paid Leave (PL)', 2026, 18.0, 12.0, 6.0),
  ('D00914', 'Paid Leave (PL)', 2026, 18.0, 12.0, 6.0),

  -- 8. Viren Gupta (D04421) - Entitlement: 18.0, Used: 12.0, Balance: 6.0
  (COALESCE((SELECT `id` FROM `employees` WHERE `employee_code` = 'D04421' LIMIT 1), 'D04421'), 'Paid Leave (PL)', 2026, 18.0, 12.0, 6.0),
  ('D04421', 'Paid Leave (PL)', 2026, 18.0, 12.0, 6.0),

  -- 9. Mayur Kaskar (D02765) - Entitlement: 18.0, Used: 9.0, Balance: 9.0
  (COALESCE((SELECT `id` FROM `employees` WHERE `employee_code` = 'D02765' LIMIT 1), 'D02765'), 'Paid Leave (PL)', 2026, 18.0, 9.0, 9.0),
  ('D02765', 'Paid Leave (PL)', 2026, 18.0, 9.0, 9.0),

  -- 10. Saif Shaikh (D00028) - Entitlement: 9.0, Used: 4.0, Balance: 5.0
  (COALESCE((SELECT `id` FROM `employees` WHERE `employee_code` = 'D00028' LIMIT 1), 'D00028'), 'Paid Leave (PL)', 2026, 9.0, 4.0, 5.0),
  ('D00028', 'Paid Leave (PL)', 2026, 9.0, 4.0, 5.0),

  -- 11. Ritik Shukla (D06812) - Entitlement: 7.5, Used: 6.0, Balance: 1.5
  (COALESCE((SELECT `id` FROM `employees` WHERE `employee_code` = 'D06812' LIMIT 1), 'D06812'), 'Paid Leave (PL)', 2026, 7.5, 6.0, 1.5),
  ('D06812', 'Paid Leave (PL)', 2026, 7.5, 6.0, 1.5),

  -- 12. Chaitanya Dharmnath Patil (D06979) - Entitlement: 4.5, Used: 1.0, Balance: 3.5
  (COALESCE((SELECT `id` FROM `employees` WHERE `employee_code` = 'D06979' LIMIT 1), 'D06979'), 'Paid Leave (PL)', 2026, 4.5, 1.0, 3.5),
  ('D06979', 'Paid Leave (PL)', 2026, 4.5, 1.0, 3.5)
ON DUPLICATE KEY UPDATE
  `total_credited` = VALUES(`total_credited`),
  `used` = VALUES(`used`),
  `available` = VALUES(`available`),
  `updated_at` = CURRENT_TIMESTAMP;

-- ------------------------------------------------------------------------------
-- 4. INSERT HISTORICAL APPROVED PAID LEAVES (MARCH TO PRESENT)
-- Exactly one record per leave taken with start_date, end_date, and days_count
-- ------------------------------------------------------------------------------
INSERT IGNORE INTO `leave_applications` (
  `employee_id`, `employee_code`, `employee_name`, `department`, `leave_type`,
  `start_date`, `end_date`, `days_count`, `is_half_day`, `reason`, `status`, `approved_by_name`, `reviewed_at`
)
VALUES
  -- 1. Rushikesh Ravindra Budar (D02122) - 12 PLs
  (COALESCE((SELECT `id` FROM `employees` WHERE `employee_code` = 'D02122' LIMIT 1), 'D02122'), 'D02122', 'Rushikesh Ravindra Budar', 'Operations', 'Paid Leave (PL)', '2026-05-13', '2026-05-13', 1.0, 0, 'Official 2026 PL Record (PL 1)', 'APPROVED', 'HR Management', NOW()),
  (COALESCE((SELECT `id` FROM `employees` WHERE `employee_code` = 'D02122' LIMIT 1), 'D02122'), 'D02122', 'Rushikesh Ravindra Budar', 'Operations', 'Paid Leave (PL)', '2026-06-08', '2026-06-08', 1.0, 0, 'Official 2026 PL Record (PL 2)', 'APPROVED', 'HR Management', NOW()),
  (COALESCE((SELECT `id` FROM `employees` WHERE `employee_code` = 'D02122' LIMIT 1), 'D02122'), 'D02122', 'Rushikesh Ravindra Budar', 'Operations', 'Paid Leave (PL)', '2026-06-17', '2026-06-17', 1.0, 0, 'Official 2026 PL Record (PL 3)', 'APPROVED', 'HR Management', NOW()),
  (COALESCE((SELECT `id` FROM `employees` WHERE `employee_code` = 'D02122' LIMIT 1), 'D02122'), 'D02122', 'Rushikesh Ravindra Budar', 'Operations', 'Paid Leave (PL)', '2026-06-18', '2026-06-18', 1.0, 0, 'Official 2026 PL Record (PL 4)', 'APPROVED', 'HR Management', NOW()),
  (COALESCE((SELECT `id` FROM `employees` WHERE `employee_code` = 'D02122' LIMIT 1), 'D02122'), 'D02122', 'Rushikesh Ravindra Budar', 'Operations', 'Paid Leave (PL)', '2026-07-15', '2026-07-15', 1.0, 0, 'Official 2026 PL Record (PL 5)', 'APPROVED', 'HR Management', NOW()),
  (COALESCE((SELECT `id` FROM `employees` WHERE `employee_code` = 'D02122' LIMIT 1), 'D02122'), 'D02122', 'Rushikesh Ravindra Budar', 'Operations', 'Paid Leave (PL)', '2026-07-29', '2026-07-29', 1.0, 0, 'Official 2026 PL Record (PL 6)', 'APPROVED', 'HR Management', NOW()),
  (COALESCE((SELECT `id` FROM `employees` WHERE `employee_code` = 'D02122' LIMIT 1), 'D02122'), 'D02122', 'Rushikesh Ravindra Budar', 'Operations', 'Paid Leave (PL)', '2026-08-06', '2026-08-06', 1.0, 0, 'Official 2026 PL Record (PL 7)', 'APPROVED', 'HR Management', NOW()),
  (COALESCE((SELECT `id` FROM `employees` WHERE `employee_code` = 'D02122' LIMIT 1), 'D02122'), 'D02122', 'Rushikesh Ravindra Budar', 'Operations', 'Paid Leave (PL)', '2026-08-08', '2026-08-08', 1.0, 0, 'Official 2026 PL Record (PL 8)', 'APPROVED', 'HR Management', NOW()),
  (COALESCE((SELECT `id` FROM `employees` WHERE `employee_code` = 'D02122' LIMIT 1), 'D02122'), 'D02122', 'Rushikesh Ravindra Budar', 'Operations', 'Paid Leave (PL)', '2026-08-10', '2026-08-10', 1.0, 0, 'Official 2026 PL Record (PL 9)', 'APPROVED', 'HR Management', NOW()),
  (COALESCE((SELECT `id` FROM `employees` WHERE `employee_code` = 'D02122' LIMIT 1), 'D02122'), 'D02122', 'Rushikesh Ravindra Budar', 'Operations', 'Paid Leave (PL)', '2026-09-15', '2026-09-15', 1.0, 0, 'Official 2026 PL Record (PL 10)', 'APPROVED', 'HR Management', NOW()),
  (COALESCE((SELECT `id` FROM `employees` WHERE `employee_code` = 'D02122' LIMIT 1), 'D02122'), 'D02122', 'Rushikesh Ravindra Budar', 'Operations', 'Paid Leave (PL)', '2026-09-16', '2026-09-16', 1.0, 0, 'Official 2026 PL Record (PL 11)', 'APPROVED', 'HR Management', NOW()),
  (COALESCE((SELECT `id` FROM `employees` WHERE `employee_code` = 'D02122' LIMIT 1), 'D02122'), 'D02122', 'Rushikesh Ravindra Budar', 'Operations', 'Paid Leave (PL)', '2026-09-17', '2026-09-17', 1.0, 0, 'Official 2026 PL Record (PL 12)', 'APPROVED', 'HR Management', NOW()),

  -- 2. Arshad Abdul Majothi (D02119) - 7 PLs
  (COALESCE((SELECT `id` FROM `employees` WHERE `employee_code` = 'D02119' LIMIT 1), 'D02119'), 'D02119', 'Arshad Abdul Majothi', 'Operations', 'Paid Leave (PL)', '2026-05-04', '2026-05-04', 1.0, 0, 'Official 2026 PL Record (PL 1)', 'APPROVED', 'HR Management', NOW()),
  (COALESCE((SELECT `id` FROM `employees` WHERE `employee_code` = 'D02119' LIMIT 1), 'D02119'), 'D02119', 'Arshad Abdul Majothi', 'Operations', 'Paid Leave (PL)', '2026-06-01', '2026-06-01', 1.0, 0, 'Official 2026 PL Record (PL 2)', 'APPROVED', 'HR Management', NOW()),
  (COALESCE((SELECT `id` FROM `employees` WHERE `employee_code` = 'D02119' LIMIT 1), 'D02119'), 'D02119', 'Arshad Abdul Majothi', 'Operations', 'Paid Leave (PL)', '2026-06-02', '2026-06-02', 1.0, 0, 'Official 2026 PL Record (PL 3)', 'APPROVED', 'HR Management', NOW()),
  (COALESCE((SELECT `id` FROM `employees` WHERE `employee_code` = 'D02119' LIMIT 1), 'D02119'), 'D02119', 'Arshad Abdul Majothi', 'Operations', 'Paid Leave (PL)', '2026-06-03', '2026-06-03', 1.0, 0, 'Official 2026 PL Record (PL 4)', 'APPROVED', 'HR Management', NOW()),
  (COALESCE((SELECT `id` FROM `employees` WHERE `employee_code` = 'D02119' LIMIT 1), 'D02119'), 'D02119', 'Arshad Abdul Majothi', 'Operations', 'Paid Leave (PL)', '2026-07-25', '2026-07-25', 1.0, 0, 'Official 2026 PL Record (PL 5)', 'APPROVED', 'HR Management', NOW()),
  (COALESCE((SELECT `id` FROM `employees` WHERE `employee_code` = 'D02119' LIMIT 1), 'D02119'), 'D02119', 'Arshad Abdul Majothi', 'Operations', 'Paid Leave (PL)', '2026-08-19', '2026-08-19', 1.0, 0, 'Official 2026 PL Record (PL 6)', 'APPROVED', 'HR Management', NOW()),
  (COALESCE((SELECT `id` FROM `employees` WHERE `employee_code` = 'D02119' LIMIT 1), 'D02119'), 'D02119', 'Arshad Abdul Majothi', 'Operations', 'Paid Leave (PL)', '2026-09-02', '2026-09-02', 1.0, 0, 'Official 2026 PL Record (PL 7)', 'APPROVED', 'HR Management', NOW()),

  -- 3. Omkar Tapshale (D03592) - 10 PLs
  (COALESCE((SELECT `id` FROM `employees` WHERE `employee_code` = 'D03592' LIMIT 1), 'D03592'), 'D03592', 'Omkar Tapshale', 'Operations', 'Paid Leave (PL)', '2026-05-02', '2026-05-02', 1.0, 0, 'Official 2026 PL Record (PL 1)', 'APPROVED', 'HR Management', NOW()),
  (COALESCE((SELECT `id` FROM `employees` WHERE `employee_code` = 'D03592' LIMIT 1), 'D03592'), 'D03592', 'Omkar Tapshale', 'Operations', 'Paid Leave (PL)', '2026-05-04', '2026-05-04', 1.0, 0, 'Official 2026 PL Record (PL 2)', 'APPROVED', 'HR Management', NOW()),
  (COALESCE((SELECT `id` FROM `employees` WHERE `employee_code` = 'D03592' LIMIT 1), 'D03592'), 'D03592', 'Omkar Tapshale', 'Operations', 'Paid Leave (PL)', '2026-05-05', '2026-05-05', 1.0, 0, 'Official 2026 PL Record (PL 3)', 'APPROVED', 'HR Management', NOW()),
  (COALESCE((SELECT `id` FROM `employees` WHERE `employee_code` = 'D03592' LIMIT 1), 'D03592'), 'D03592', 'Omkar Tapshale', 'Operations', 'Paid Leave (PL)', '2026-06-19', '2026-06-19', 1.0, 0, 'Official 2026 PL Record (PL 4)', 'APPROVED', 'HR Management', NOW()),
  (COALESCE((SELECT `id` FROM `employees` WHERE `employee_code` = 'D03592' LIMIT 1), 'D03592'), 'D03592', 'Omkar Tapshale', 'Operations', 'Paid Leave (PL)', '2026-07-02', '2026-07-02', 1.0, 0, 'Official 2026 PL Record (PL 5)', 'APPROVED', 'HR Management', NOW()),
  (COALESCE((SELECT `id` FROM `employees` WHERE `employee_code` = 'D03592' LIMIT 1), 'D03592'), 'D03592', 'Omkar Tapshale', 'Operations', 'Paid Leave (PL)', '2026-07-03', '2026-07-03', 1.0, 0, 'Official 2026 PL Record (PL 6)', 'APPROVED', 'HR Management', NOW()),
  (COALESCE((SELECT `id` FROM `employees` WHERE `employee_code` = 'D03592' LIMIT 1), 'D03592'), 'D03592', 'Omkar Tapshale', 'Operations', 'Paid Leave (PL)', '2026-07-04', '2026-07-04', 1.0, 0, 'Official 2026 PL Record (PL 7)', 'APPROVED', 'HR Management', NOW()),
  (COALESCE((SELECT `id` FROM `employees` WHERE `employee_code` = 'D03592' LIMIT 1), 'D03592'), 'D03592', 'Omkar Tapshale', 'Operations', 'Paid Leave (PL)', '2026-08-08', '2026-08-08', 1.0, 0, 'Official 2026 PL Record (PL 8)', 'APPROVED', 'HR Management', NOW()),
  (COALESCE((SELECT `id` FROM `employees` WHERE `employee_code` = 'D03592' LIMIT 1), 'D03592'), 'D03592', 'Omkar Tapshale', 'Operations', 'Paid Leave (PL)', '2026-08-13', '2026-08-13', 1.0, 0, 'Official 2026 PL Record (PL 9)', 'APPROVED', 'HR Management', NOW()),
  (COALESCE((SELECT `id` FROM `employees` WHERE `employee_code` = 'D03592' LIMIT 1), 'D03592'), 'D03592', 'Omkar Tapshale', 'Operations', 'Paid Leave (PL)', '2026-08-29', '2026-08-29', 1.0, 0, 'Official 2026 PL Record (PL 10)', 'APPROVED', 'HR Management', NOW()),

  -- 4. Ankita Gothi (D04677) - 7 PLs
  (COALESCE((SELECT `id` FROM `employees` WHERE `employee_code` = 'D04677' LIMIT 1), 'D04677'), 'D04677', 'Ankita Gothi', 'Digital Marketing Executive', 'Paid Leave (PL)', '2026-05-09', '2026-05-09', 1.0, 0, 'Official 2026 PL Record (PL 1)', 'APPROVED', 'Omkar Tapshale (MANAGER)', NOW()),
  (COALESCE((SELECT `id` FROM `employees` WHERE `employee_code` = 'D04677' LIMIT 1), 'D04677'), 'D04677', 'Ankita Gothi', 'Digital Marketing Executive', 'Paid Leave (PL)', '2026-05-11', '2026-05-11', 1.0, 0, 'Official 2026 PL Record (PL 2)', 'APPROVED', 'Omkar Tapshale (MANAGER)', NOW()),
  (COALESCE((SELECT `id` FROM `employees` WHERE `employee_code` = 'D04677' LIMIT 1), 'D04677'), 'D04677', 'Ankita Gothi', 'Digital Marketing Executive', 'Paid Leave (PL)', '2026-05-12', '2026-05-12', 1.0, 0, 'Official 2026 PL Record (PL 3)', 'APPROVED', 'Omkar Tapshale (MANAGER)', NOW()),
  (COALESCE((SELECT `id` FROM `employees` WHERE `employee_code` = 'D04677' LIMIT 1), 'D04677'), 'D04677', 'Ankita Gothi', 'Digital Marketing Executive', 'Paid Leave (PL)', '2026-08-08', '2026-08-08', 1.0, 0, 'Official 2026 PL Record (PL 4)', 'APPROVED', 'Omkar Tapshale (MANAGER)', NOW()),
  (COALESCE((SELECT `id` FROM `employees` WHERE `employee_code` = 'D04677' LIMIT 1), 'D04677'), 'D04677', 'Ankita Gothi', 'Digital Marketing Executive', 'Paid Leave (PL)', '2026-09-19', '2026-09-19', 1.0, 0, 'Official 2026 PL Record (PL 5)', 'APPROVED', 'Omkar Tapshale (MANAGER)', NOW()),
  (COALESCE((SELECT `id` FROM `employees` WHERE `employee_code` = 'D04677' LIMIT 1), 'D04677'), 'D04677', 'Ankita Gothi', 'Digital Marketing Executive', 'Paid Leave (PL)', '2026-09-25', '2026-09-25', 1.0, 0, 'Official 2026 PL Record (PL 6)', 'APPROVED', 'Omkar Tapshale (MANAGER)', NOW()),
  (COALESCE((SELECT `id` FROM `employees` WHERE `employee_code` = 'D04677' LIMIT 1), 'D04677'), 'D04677', 'Ankita Gothi', 'Digital Marketing Executive', 'Paid Leave (PL)', '2026-09-26', '2026-09-26', 1.0, 0, 'Official 2026 PL Record (PL 7)', 'APPROVED', 'Omkar Tapshale (MANAGER)', NOW()),

  -- 5. Shailu Munda (D02026) - 8 PLs
  (COALESCE((SELECT `id` FROM `employees` WHERE `employee_code` = 'D02026' LIMIT 1), 'D02026'), 'D02026', 'Shailu Munda', 'Operations', 'Paid Leave (PL)', '2026-05-06', '2026-05-06', 1.0, 0, 'Official 2026 PL Record (PL 1)', 'APPROVED', 'HR Management', NOW()),
  (COALESCE((SELECT `id` FROM `employees` WHERE `employee_code` = 'D02026' LIMIT 1), 'D02026'), 'D02026', 'Shailu Munda', 'Operations', 'Paid Leave (PL)', '2026-06-19', '2026-06-19', 1.0, 0, 'Official 2026 PL Record (PL 2)', 'APPROVED', 'HR Management', NOW()),
  (COALESCE((SELECT `id` FROM `employees` WHERE `employee_code` = 'D02026' LIMIT 1), 'D02026'), 'D02026', 'Shailu Munda', 'Operations', 'Paid Leave (PL)', '2026-07-21', '2026-07-21', 1.0, 0, 'Official 2026 PL Record (PL 3)', 'APPROVED', 'HR Management', NOW()),
  (COALESCE((SELECT `id` FROM `employees` WHERE `employee_code` = 'D02026' LIMIT 1), 'D02026'), 'D02026', 'Shailu Munda', 'Operations', 'Paid Leave (PL)', '2026-08-10', '2026-08-10', 1.0, 0, 'Official 2026 PL Record (PL 4)', 'APPROVED', 'HR Management', NOW()),
  (COALESCE((SELECT `id` FROM `employees` WHERE `employee_code` = 'D02026' LIMIT 1), 'D02026'), 'D02026', 'Shailu Munda', 'Operations', 'Paid Leave (PL)', '2026-08-25', '2026-08-25', 1.0, 0, 'Official 2026 PL Record (PL 5)', 'APPROVED', 'HR Management', NOW()),
  (COALESCE((SELECT `id` FROM `employees` WHERE `employee_code` = 'D02026' LIMIT 1), 'D02026'), 'D02026', 'Shailu Munda', 'Operations', 'Paid Leave (PL)', '2026-09-10', '2026-09-10', 1.0, 0, 'Official 2026 PL Record (PL 6)', 'APPROVED', 'HR Management', NOW()),
  (COALESCE((SELECT `id` FROM `employees` WHERE `employee_code` = 'D02026' LIMIT 1), 'D02026'), 'D02026', 'Shailu Munda', 'Operations', 'Paid Leave (PL)', '2026-09-25', '2026-09-25', 1.0, 0, 'Official 2026 PL Record (PL 7)', 'APPROVED', 'HR Management', NOW()),
  (COALESCE((SELECT `id` FROM `employees` WHERE `employee_code` = 'D02026' LIMIT 1), 'D02026'), 'D02026', 'Shailu Munda', 'Operations', 'Paid Leave (PL)', '2026-09-26', '2026-09-26', 1.0, 0, 'Official 2026 PL Record (PL 8)', 'APPROVED', 'HR Management', NOW()),

  -- 6. Ashwini Khedekar (D04785) - 8 PLs
  (COALESCE((SELECT `id` FROM `employees` WHERE `employee_code` = 'D04785' LIMIT 1), 'D04785'), 'D04785', 'Ashwini Khedekar', 'Operations', 'Paid Leave (PL)', '2026-05-04', '2026-05-04', 1.0, 0, 'Official 2026 PL Record (PL 1)', 'APPROVED', 'HR Management', NOW()),
  (COALESCE((SELECT `id` FROM `employees` WHERE `employee_code` = 'D04785' LIMIT 1), 'D04785'), 'D04785', 'Ashwini Khedekar', 'Operations', 'Paid Leave (PL)', '2026-06-15', '2026-06-15', 1.0, 0, 'Official 2026 PL Record (PL 2)', 'APPROVED', 'HR Management', NOW()),
  (COALESCE((SELECT `id` FROM `employees` WHERE `employee_code` = 'D04785' LIMIT 1), 'D04785'), 'D04785', 'Ashwini Khedekar', 'Operations', 'Paid Leave (PL)', '2026-07-08', '2026-07-08', 1.0, 0, 'Official 2026 PL Record (PL 3)', 'APPROVED', 'HR Management', NOW()),
  (COALESCE((SELECT `id` FROM `employees` WHERE `employee_code` = 'D04785' LIMIT 1), 'D04785'), 'D04785', 'Ashwini Khedekar', 'Operations', 'Paid Leave (PL)', '2026-08-12', '2026-08-12', 1.0, 0, 'Official 2026 PL Record (PL 4)', 'APPROVED', 'HR Management', NOW()),
  (COALESCE((SELECT `id` FROM `employees` WHERE `employee_code` = 'D04785' LIMIT 1), 'D04785'), 'D04785', 'Ashwini Khedekar', 'Operations', 'Paid Leave (PL)', '2026-09-15', '2026-09-15', 1.0, 0, 'Official 2026 PL Record (PL 5)', 'APPROVED', 'HR Management', NOW()),
  (COALESCE((SELECT `id` FROM `employees` WHERE `employee_code` = 'D04785' LIMIT 1), 'D04785'), 'D04785', 'Ashwini Khedekar', 'Operations', 'Paid Leave (PL)', '2026-09-21', '2026-09-21', 1.0, 0, 'Official 2026 PL Record (PL 6)', 'APPROVED', 'HR Management', NOW()),
  (COALESCE((SELECT `id` FROM `employees` WHERE `employee_code` = 'D04785' LIMIT 1), 'D04785'), 'D04785', 'Ashwini Khedekar', 'Operations', 'Paid Leave (PL)', '2026-09-28', '2026-09-28', 1.0, 0, 'Official 2026 PL Record (PL 7)', 'APPROVED', 'HR Management', NOW()),
  (COALESCE((SELECT `id` FROM `employees` WHERE `employee_code` = 'D04785' LIMIT 1), 'D04785'), 'D04785', 'Ashwini Khedekar', 'Operations', 'Paid Leave (PL)', '2026-10-14', '2026-10-14', 1.0, 0, 'Official 2026 PL Record (PL 8)', 'APPROVED', 'HR Management', NOW()),

  -- 7. Adil Khan (D00914) - 12 PLs
  (COALESCE((SELECT `id` FROM `employees` WHERE `employee_code` = 'D00914' LIMIT 1), 'D00914'), 'D00914', 'Adil Khan', 'Operations', 'Paid Leave (PL)', '2026-05-14', '2026-05-14', 1.0, 0, 'Official 2026 PL Record (PL 1)', 'APPROVED', 'HR Management', NOW()),
  (COALESCE((SELECT `id` FROM `employees` WHERE `employee_code` = 'D00914' LIMIT 1), 'D00914'), 'D00914', 'Adil Khan', 'Operations', 'Paid Leave (PL)', '2026-06-01', '2026-06-01', 1.0, 0, 'Official 2026 PL Record (PL 2)', 'APPROVED', 'HR Management', NOW()),
  (COALESCE((SELECT `id` FROM `employees` WHERE `employee_code` = 'D00914' LIMIT 1), 'D00914'), 'D00914', 'Adil Khan', 'Operations', 'Paid Leave (PL)', '2026-06-02', '2026-06-02', 1.0, 0, 'Official 2026 PL Record (PL 3)', 'APPROVED', 'HR Management', NOW()),
  (COALESCE((SELECT `id` FROM `employees` WHERE `employee_code` = 'D00914' LIMIT 1), 'D00914'), 'D00914', 'Adil Khan', 'Operations', 'Paid Leave (PL)', '2026-06-03', '2026-06-03', 1.0, 0, 'Official 2026 PL Record (PL 4)', 'APPROVED', 'HR Management', NOW()),
  (COALESCE((SELECT `id` FROM `employees` WHERE `employee_code` = 'D00914' LIMIT 1), 'D00914'), 'D00914', 'Adil Khan', 'Operations', 'Paid Leave (PL)', '2026-07-02', '2026-07-02', 1.0, 0, 'Official 2026 PL Record (PL 5)', 'APPROVED', 'HR Management', NOW()),
  (COALESCE((SELECT `id` FROM `employees` WHERE `employee_code` = 'D00914' LIMIT 1), 'D00914'), 'D00914', 'Adil Khan', 'Operations', 'Paid Leave (PL)', '2026-07-23', '2026-07-23', 1.0, 0, 'Official 2026 PL Record (PL 6)', 'APPROVED', 'HR Management', NOW()),
  (COALESCE((SELECT `id` FROM `employees` WHERE `employee_code` = 'D00914' LIMIT 1), 'D00914'), 'D00914', 'Adil Khan', 'Operations', 'Paid Leave (PL)', '2026-08-05', '2026-08-05', 1.0, 0, 'Official 2026 PL Record (PL 7)', 'APPROVED', 'HR Management', NOW()),
  (COALESCE((SELECT `id` FROM `employees` WHERE `employee_code` = 'D00914' LIMIT 1), 'D00914'), 'D00914', 'Adil Khan', 'Operations', 'Paid Leave (PL)', '2026-08-21', '2026-08-21', 1.0, 0, 'Official 2026 PL Record (PL 8)', 'APPROVED', 'HR Management', NOW()),
  (COALESCE((SELECT `id` FROM `employees` WHERE `employee_code` = 'D00914' LIMIT 1), 'D00914'), 'D00914', 'Adil Khan', 'Operations', 'Paid Leave (PL)', '2026-09-05', '2026-09-05', 1.0, 0, 'Official 2026 PL Record (PL 9)', 'APPROVED', 'HR Management', NOW()),
  (COALESCE((SELECT `id` FROM `employees` WHERE `employee_code` = 'D00914' LIMIT 1), 'D00914'), 'D00914', 'Adil Khan', 'Operations', 'Paid Leave (PL)', '2026-09-11', '2026-09-11', 1.0, 0, 'Official 2026 PL Record (PL 10)', 'APPROVED', 'HR Management', NOW()),
  (COALESCE((SELECT `id` FROM `employees` WHERE `employee_code` = 'D00914' LIMIT 1), 'D00914'), 'D00914', 'Adil Khan', 'Operations', 'Paid Leave (PL)', '2026-09-22', '2026-09-22', 1.0, 0, 'Official 2026 PL Record (PL 11)', 'APPROVED', 'HR Management', NOW()),
  (COALESCE((SELECT `id` FROM `employees` WHERE `employee_code` = 'D00914' LIMIT 1), 'D00914'), 'D00914', 'Adil Khan', 'Operations', 'Paid Leave (PL)', '2026-09-29', '2026-09-29', 1.0, 0, 'Official 2026 PL Record (PL 12)', 'APPROVED', 'HR Management', NOW()),

  -- 8. Viren Gupta (D04421) - 12 PLs
  (COALESCE((SELECT `id` FROM `employees` WHERE `employee_code` = 'D04421' LIMIT 1), 'D04421'), 'D04421', 'Viren Gupta', 'Operations', 'Paid Leave (PL)', '2026-05-19', '2026-05-19', 1.0, 0, 'Official 2026 PL Record (PL 1)', 'APPROVED', 'HR Management', NOW()),
  (COALESCE((SELECT `id` FROM `employees` WHERE `employee_code` = 'D04421' LIMIT 1), 'D04421'), 'D04421', 'Viren Gupta', 'Operations', 'Paid Leave (PL)', '2026-06-01', '2026-06-01', 1.0, 0, 'Official 2026 PL Record (PL 2)', 'APPROVED', 'HR Management', NOW()),
  (COALESCE((SELECT `id` FROM `employees` WHERE `employee_code` = 'D04421' LIMIT 1), 'D04421'), 'D04421', 'Viren Gupta', 'Operations', 'Paid Leave (PL)', '2026-06-02', '2026-06-02', 1.0, 0, 'Official 2026 PL Record (PL 3)', 'APPROVED', 'HR Management', NOW()),
  (COALESCE((SELECT `id` FROM `employees` WHERE `employee_code` = 'D04421' LIMIT 1), 'D04421'), 'D04421', 'Viren Gupta', 'Operations', 'Paid Leave (PL)', '2026-06-03', '2026-06-03', 1.0, 0, 'Official 2026 PL Record (PL 4)', 'APPROVED', 'HR Management', NOW()),
  (COALESCE((SELECT `id` FROM `employees` WHERE `employee_code` = 'D04421' LIMIT 1), 'D04421'), 'D04421', 'Viren Gupta', 'Operations', 'Paid Leave (PL)', '2026-07-20', '2026-07-20', 1.0, 0, 'Official 2026 PL Record (PL 5)', 'APPROVED', 'HR Management', NOW()),
  (COALESCE((SELECT `id` FROM `employees` WHERE `employee_code` = 'D04421' LIMIT 1), 'D04421'), 'D04421', 'Viren Gupta', 'Operations', 'Paid Leave (PL)', '2026-07-21', '2026-07-21', 1.0, 0, 'Official 2026 PL Record (PL 6)', 'APPROVED', 'HR Management', NOW()),
  (COALESCE((SELECT `id` FROM `employees` WHERE `employee_code` = 'D04421' LIMIT 1), 'D04421'), 'D04421', 'Viren Gupta', 'Operations', 'Paid Leave (PL)', '2026-07-22', '2026-07-22', 1.0, 0, 'Official 2026 PL Record (PL 7)', 'APPROVED', 'HR Management', NOW()),
  (COALESCE((SELECT `id` FROM `employees` WHERE `employee_code` = 'D04421' LIMIT 1), 'D04421'), 'D04421', 'Viren Gupta', 'Operations', 'Paid Leave (PL)', '2026-08-01', '2026-08-01', 1.0, 0, 'Official 2026 PL Record (PL 8)', 'APPROVED', 'HR Management', NOW()),
  (COALESCE((SELECT `id` FROM `employees` WHERE `employee_code` = 'D04421' LIMIT 1), 'D04421'), 'D04421', 'Viren Gupta', 'Operations', 'Paid Leave (PL)', '2026-08-03', '2026-08-03', 1.0, 0, 'Official 2026 PL Record (PL 9)', 'APPROVED', 'HR Management', NOW()),
  (COALESCE((SELECT `id` FROM `employees` WHERE `employee_code` = 'D04421' LIMIT 1), 'D04421'), 'D04421', 'Viren Gupta', 'Operations', 'Paid Leave (PL)', '2026-08-31', '2026-08-31', 1.0, 0, 'Official 2026 PL Record (PL 10)', 'APPROVED', 'HR Management', NOW()),
  (COALESCE((SELECT `id` FROM `employees` WHERE `employee_code` = 'D04421' LIMIT 1), 'D04421'), 'D04421', 'Viren Gupta', 'Operations', 'Paid Leave (PL)', '2026-09-09', '2026-09-09', 1.0, 0, 'Official 2026 PL Record (PL 11)', 'APPROVED', 'HR Management', NOW()),
  (COALESCE((SELECT `id` FROM `employees` WHERE `employee_code` = 'D04421' LIMIT 1), 'D04421'), 'D04421', 'Viren Gupta', 'Operations', 'Paid Leave (PL)', '2026-09-16', '2026-09-16', 1.0, 0, 'Official 2026 PL Record (PL 12)', 'APPROVED', 'HR Management', NOW()),

  -- 9. Mayur Kaskar (D02765) - 9 PLs
  (COALESCE((SELECT `id` FROM `employees` WHERE `employee_code` = 'D02765' LIMIT 1), 'D02765'), 'D02765', 'Mayur Kaskar', 'Operations', 'Paid Leave (PL)', '2026-05-09', '2026-05-09', 1.0, 0, 'Official 2026 PL Record (PL 1)', 'APPROVED', 'HR Management', NOW()),
  (COALESCE((SELECT `id` FROM `employees` WHERE `employee_code` = 'D02765' LIMIT 1), 'D02765'), 'D02765', 'Mayur Kaskar', 'Operations', 'Paid Leave (PL)', '2026-07-20', '2026-07-20', 1.0, 0, 'Official 2026 PL Record (PL 2)', 'APPROVED', 'HR Management', NOW()),
  (COALESCE((SELECT `id` FROM `employees` WHERE `employee_code` = 'D02765' LIMIT 1), 'D02765'), 'D02765', 'Mayur Kaskar', 'Operations', 'Paid Leave (PL)', '2026-08-05', '2026-08-05', 1.0, 0, 'Official 2026 PL Record (PL 3)', 'APPROVED', 'HR Management', NOW()),
  (COALESCE((SELECT `id` FROM `employees` WHERE `employee_code` = 'D02765' LIMIT 1), 'D02765'), 'D02765', 'Mayur Kaskar', 'Operations', 'Paid Leave (PL)', '2026-08-06', '2026-08-06', 1.0, 0, 'Official 2026 PL Record (PL 4)', 'APPROVED', 'HR Management', NOW()),
  (COALESCE((SELECT `id` FROM `employees` WHERE `employee_code` = 'D02765' LIMIT 1), 'D02765'), 'D02765', 'Mayur Kaskar', 'Operations', 'Paid Leave (PL)', '2026-08-07', '2026-08-07', 1.0, 0, 'Official 2026 PL Record (PL 5)', 'APPROVED', 'HR Management', NOW()),
  (COALESCE((SELECT `id` FROM `employees` WHERE `employee_code` = 'D02765' LIMIT 1), 'D02765'), 'D02765', 'Mayur Kaskar', 'Operations', 'Paid Leave (PL)', '2026-09-21', '2026-09-21', 1.0, 0, 'Official 2026 PL Record (PL 6)', 'APPROVED', 'HR Management', NOW()),
  (COALESCE((SELECT `id` FROM `employees` WHERE `employee_code` = 'D02765' LIMIT 1), 'D02765'), 'D02765', 'Mayur Kaskar', 'Operations', 'Paid Leave (PL)', '2026-09-22', '2026-09-22', 1.0, 0, 'Official 2026 PL Record (PL 7)', 'APPROVED', 'HR Management', NOW()),
  (COALESCE((SELECT `id` FROM `employees` WHERE `employee_code` = 'D02765' LIMIT 1), 'D02765'), 'D02765', 'Mayur Kaskar', 'Operations', 'Paid Leave (PL)', '2026-09-23', '2026-09-23', 1.0, 0, 'Official 2026 PL Record (PL 8)', 'APPROVED', 'HR Management', NOW()),
  (COALESCE((SELECT `id` FROM `employees` WHERE `employee_code` = 'D02765' LIMIT 1), 'D02765'), 'D02765', 'Mayur Kaskar', 'Operations', 'Paid Leave (PL)', '2026-10-17', '2026-10-17', 1.0, 0, 'Official 2026 PL Record (PL 9)', 'APPROVED', 'HR Management', NOW()),

  -- 10. Saif Shaikh (D00028) - 4 PLs
  (COALESCE((SELECT `id` FROM `employees` WHERE `employee_code` = 'D00028' LIMIT 1), 'D00028'), 'D00028', 'Saif Shaikh', 'Operations', 'Paid Leave (PL)', '2026-08-19', '2026-08-19', 1.0, 0, 'Official 2026 PL Record (PL 1)', 'APPROVED', 'HR Management', NOW()),
  (COALESCE((SELECT `id` FROM `employees` WHERE `employee_code` = 'D00028' LIMIT 1), 'D00028'), 'D00028', 'Saif Shaikh', 'Operations', 'Paid Leave (PL)', '2026-09-10', '2026-09-10', 1.0, 0, 'Official 2026 PL Record (PL 2)', 'APPROVED', 'HR Management', NOW()),
  (COALESCE((SELECT `id` FROM `employees` WHERE `employee_code` = 'D00028' LIMIT 1), 'D00028'), 'D00028', 'Saif Shaikh', 'Operations', 'Paid Leave (PL)', '2026-09-24', '2026-09-24', 1.0, 0, 'Official 2026 PL Record (PL 3)', 'APPROVED', 'HR Management', NOW()),
  (COALESCE((SELECT `id` FROM `employees` WHERE `employee_code` = 'D00028' LIMIT 1), 'D00028'), 'D00028', 'Saif Shaikh', 'Operations', 'Paid Leave (PL)', '2026-09-30', '2026-09-30', 1.0, 0, 'Official 2026 PL Record (PL 4)', 'APPROVED', 'HR Management', NOW()),

  -- 11. Ritik Shukla (D06812) - 6 PLs
  (COALESCE((SELECT `id` FROM `employees` WHERE `employee_code` = 'D06812' LIMIT 1), 'D06812'), 'D06812', 'Rithik Shukla', 'Operations', 'Paid Leave (PL)', '2026-08-04', '2026-08-04', 1.0, 0, 'Official 2026 PL Record (PL 1)', 'APPROVED', 'HR Management', NOW()),
  (COALESCE((SELECT `id` FROM `employees` WHERE `employee_code` = 'D06812' LIMIT 1), 'D06812'), 'D06812', 'Rithik Shukla', 'Operations', 'Paid Leave (PL)', '2026-08-05', '2026-08-05', 1.0, 0, 'Official 2026 PL Record (PL 2)', 'APPROVED', 'HR Management', NOW()),
  (COALESCE((SELECT `id` FROM `employees` WHERE `employee_code` = 'D06812' LIMIT 1), 'D06812'), 'D06812', 'Rithik Shukla', 'Operations', 'Paid Leave (PL)', '2026-08-06', '2026-08-06', 1.0, 0, 'Official 2026 PL Record (PL 3)', 'APPROVED', 'HR Management', NOW()),
  (COALESCE((SELECT `id` FROM `employees` WHERE `employee_code` = 'D06812' LIMIT 1), 'D06812'), 'D06812', 'Rithik Shukla', 'Operations', 'Paid Leave (PL)', '2026-09-10', '2026-09-10', 1.0, 0, 'Official 2026 PL Record (PL 4)', 'APPROVED', 'HR Management', NOW()),
  (COALESCE((SELECT `id` FROM `employees` WHERE `employee_code` = 'D06812' LIMIT 1), 'D06812'), 'D06812', 'Rithik Shukla', 'Operations', 'Paid Leave (PL)', '2026-09-11', '2026-09-11', 1.0, 0, 'Official 2026 PL Record (PL 5)', 'APPROVED', 'HR Management', NOW()),
  (COALESCE((SELECT `id` FROM `employees` WHERE `employee_code` = 'D06812' LIMIT 1), 'D06812'), 'D06812', 'Rithik Shukla', 'Operations', 'Paid Leave (PL)', '2026-10-12', '2026-10-12', 1.0, 0, 'Official 2026 PL Record (PL 6)', 'APPROVED', 'HR Management', NOW()),

  -- 12. Chaitanya Dharmnath Patil (D06979) - 1 PL
  (COALESCE((SELECT `id` FROM `employees` WHERE `employee_code` = 'D06979' LIMIT 1), 'D06979'), 'D06979', 'Chaitanya Dharmnath Patil', 'Operations', 'Paid Leave (PL)', '2026-10-03', '2026-10-03', 1.0, 0, 'Official 2026 PL Record (PL 1)', 'APPROVED', 'HR Management', NOW());

SET FOREIGN_KEY_CHECKS = 1;
