<?php
// Starting values for the settings table: company, shift, leave, policies and lists.
// They are copied into the database once. After that the app reads the database, so change them on the
// settings screens (or in the settings table), not here.
//
// Words in {curly brackets} inside the policy texts are filled in by the app from the shift and company settings.

function schema_settings() {
    return [
        'company' => [
            'id' => 'comp_diallo_india',
            'name' => 'Diallo India Private Limited',
            'legalName' => 'Diallo India Private Limited',
            'shortName' => 'Diallo',
            'code' => 'DIALLO',
            'appUrl' => 'https://hrmstfw.com',
            'emailDomain' => 'tradeforwealth.co.in',
            'email' => '',
            'phone' => '',
            'helpline' => '9372868617',
            'officeName' => 'Ghansoli - Navi Mumbai',
            'address' => '',
            'city' => 'Navi Mumbai',
            'state' => 'Maharashtra',
            'country' => 'India',
            'postalCode' => '',
            'registrationNumber' => '',
            'taxGstNumber' => '',
            'pan' => '',
            'industry' => '',
            'website' => '',
            'currency' => 'INR',
            'timezone' => 'Asia/Kolkata',
            'dateFormat' => 'DD/MM/YYYY',
            'timeFormat' => '12-hour',
            'weekStartDay' => 'Monday',
            'financialYearStart' => '01/04',
            'status' => 'ACTIVE'
        ],

        // Times are 24-hour HH:MM
        'attendance' => [
            'shiftName' => 'General Shift',
            'startTime' => '10:00',
            'endTime' => '19:00',
            'saturdayStartTime' => '10:00',
            'saturdayEndTime' => '16:00',
            'opensAt' => '09:30',
            'graceMinutes' => 15,
            'halfDayAfterTime' => '11:30',
            'lateMarksAllowed' => 3,
            'breakMinutes' => 60,
            'fullDayWorkMinutes' => 480,
            'saturdayWorkMinutes' => 300,
            'halfDayWorkMinutes' => 240,
            'saturdayHalfDayWorkMinutes' => 180,
            'autoCloseTime' => '21:00',
            'saturdayAutoCloseTime' => '17:00',
            'weeklyOffDays' => ['Sunday'],
            'sandwichLeaveDeductionDays' => 3,
            'unauthorizedLeaveDeductionDays' => 2,
            'officeLatitude' => 19.075975,
            'officeLongitude' => 72.87738,
            'officeRadiusMeters' => 500
        ],

        // The last tier whose months have been completed applies
        'leave' => [
            'tiers' => [
                ['afterMonths' => 0, 'daysPerYear' => 0, 'maxPerMonth' => 0, 'creditPerMonth' => 0],
                ['afterMonths' => 6, 'daysPerYear' => 12, 'maxPerMonth' => 1, 'creditPerMonth' => 1],
                ['afterMonths' => 12, 'daysPerYear' => 18, 'maxPerMonth' => 3, 'creditPerMonth' => 1.5]
            ],
            'types' => [
                ['code' => 'PL', 'name' => 'Paid Leave (PL)', 'paid' => true, 'allowHalfDay' => true, 'carryForwardAllowed' => false, 'maxCarryForward' => 0, 'encashmentAllowed' => true, 'description' => 'Paid leave by length of service. No carry forward. Prior approval required.'],
                ['code' => 'LWP', 'name' => 'Unpaid Leave (Loss of Pay)', 'paid' => false, 'allowHalfDay' => true, 'carryForwardAllowed' => false, 'maxCarryForward' => 0, 'encashmentAllowed' => false, 'description' => 'Unpaid leave / leave without pay']
            ]
        ],

        'policies' => [
            'companyOverview' => [
                'name' => '{company}',
                'location' => '{office}',
                'workingDays' => '6 Days (Monday to Saturday • Saturday Half Day)',
                'workingHours' => 'Mon–Fri: {start} – {end} (8h Work + 1h Break, 9 Hours Total) • Sat: {satStart} – {satEnd} (5h Work + 1h Break, 6 Hours Total Half Day)',
                'weeklyOff' => 'Sunday and Declared Government Holidays',
                'hrContact' => '{helpline}'
            ],
            'timingsAndDressCode' => ['officeTimings' => 'Mon–Fri: {start} to {end} | Sat: {satStart} to {satEnd} (Half Day)', 'dressCode' => 'Monday to Wednesday: Formal | Thursday to Saturday: Casual'],
            'attendanceRules' => [
                'method' => 'Biometric Attendance',
                'reportingTime' => '{start}',
                'gracePeriod' => 'Up to {graceEnd}',
                'lateMarkStart' => '{lateFrom}',
                'lateMarkRules' => 'Up to 3 late marks: No deduction. 4th late mark onwards: Half Day will be marked (with salary deduction).',
                'halfDayRule' => 'Reporting after {halfDayAfter} will be marked as Half Day.',
                'correctionProcess' => 'If an employee forgets to mark biometric attendance, a correction request must be sent by email on the next working day.',
                'regularizationProcess' => 'Attendance corrections/regularization must be approved by Reporting Manager.'
            ],
            'generalRules' => [
                'absenceRules' => 'Leave must be informed and approved by HR/Reporting Manager in advance. Uninformed absence will be marked as UL (Unauthorized Leave). 2 days salary deduction will apply for unauthorized absence. Repeated unauthorized absence may lead to disciplinary action.',
                'leaveTypes' => 'Only Paid Leave is applicable.',
                'sandwichLeave' => 'Weekly offs/holidays between leave days will be treated as leave as per company policy (3 Days Salary Deducted).',
                'tenurePolicy' => [
                    'probation' => '<6 Months service: 0 Paid Leaves (Zero leave entitlement during probation/first 6 months).',
                    'employees' => '6 Months to 1 Year service: 12 Paid Leaves per year (1 PL/month max). Applicable to Agents and general staff.',
                    'management' => '>1 Year of service: 18 Paid Leaves per year (credited at 1.5 days per month, maximum 3 PLs can be availed in a month). Applicable to Upper Management and staff with over 1 year of service.',
                    'rules' => [
                        'No Carry Forward: Unused PLs cannot be carried forward to the next month or year.',
                        'Monthly Utilization: Employees must utilize their available PL within the same month.',
                        'Lapse of Leave: Any unused PL balance will automatically lapse at the end of the month.',
                        'Prior Approval: All PL requests must be approved by the reporting manager or HR in advance.'
                    ]
                ],
                'workplaceBehaviour' => 'Maintain respectful and professional behaviour. No abusive language, arguments or misconduct. Cooperate with colleagues and follow management instructions.',
                'disciplinaryAction' => 'Violation of company rules may result in warning or disciplinary action. Repeated misconduct may lead to salary deduction, suspension or termination.'
            ],
            'codeOfConduct' => [
                'Maintain respectful and professional behaviour at all times.',
                'Follow company rules and management instructions promptly.',
                'Maintain discipline, punctuality, and attendance integrity.',
                'Keep company and client information strictly confidential.',
                'Use company assets responsibly and prevent damage or loss.',
                'Zero tolerance for harassment, misconduct, abusive language or discrimination.',
                'Maintain a positive, collaborative, and professional workplace environment.'
            ],
            'mobilePolicy' => [
                'Avoid unnecessary personal mobile phone usage during working hours.',
                'Use mobile phones strictly when required for official purposes.',
                'Prioritize official client and operational calls.',
                'Do not take photos or videos of confidential company screens, documents, or data without explicit authorization.'
            ],
            'confidentialityPolicy' => [
                'Do not share company or client information with unauthorized persons.',
                'Keep employee data, contracts, financials, and trade records confidential.',
                'Do not use or share company intellectual property for personal purposes.'
            ],
            'kpiPolicy' => [
                'Employees must achieve their assigned monthly targets and KPIs.',
                'Performance is reviewed periodically with transparent scorecards.',
                'Regular constructive feedback is provided by Reporting Managers.',
                'Consistent poor performance may lead to structured corrective action.',
                'Consistent high performance is rewarded with incentives, appraisals, and promotions.'
            ],
            'exitProcess' => [
                'resignation' => 'Resignation must be submitted in writing to HR.',
                'noticePeriodLess6Mo' => '15 Days notice period for service under 6 months.',
                'noticePeriodMore6Mo' => '30 Days notice period for service 6 months or more.',
                'handover' => 'Complete all pending tasks and handover responsibilities before exit.',
                'assetReturn' => 'All company assets (laptop, ID, SIM, headset) returned before last day.',
                'fnfSettlement' => 'Full & Final (F&F) settlement processed after 60 days as per company policy.',
                'relievingLetter' => 'Experience and Relieving Letter issued after 60 days upon full settlement.'
            ],
            'assetsProvided' => ['Laptop / Desktop Workstation', 'Company ID Card', 'Official SIM Card', 'Noise-Canceling Headset', 'Access Credentials & Tools'],
            'departments' => [
                ['name' => 'Digital Team', 'roles' => 'Digital Executive', 'teamSize' => 5, 'responsibilities' => 'Digital activities and online support'],
                ['name' => 'Operations', 'roles' => 'Operations Executive', 'teamSize' => 2, 'responsibilities' => 'Daily operational activities'],
                ['name' => 'Sales', 'roles' => 'TL, Assistant TL, Sales Agent', 'teamSize' => 33, 'responsibilities' => 'Sales, Client handling and target achievement'],
                ['name' => 'Real Estate', 'roles' => 'Real Estate Executive', 'teamSize' => 3, 'responsibilities' => 'Real estate sales and client handling'],
                ['name' => 'Car Rental', 'roles' => 'Car Rental Executive', 'teamSize' => 2, 'responsibilities' => 'Car rental sales and customer handling'],
                ['name' => 'Compliance', 'roles' => 'Compliance Executive', 'teamSize' => 1, 'responsibilities' => 'Compliance and documentation'],
                ['name' => 'Training', 'roles' => 'Trainer', 'teamSize' => 1, 'responsibilities' => 'Employee training and development'],
                ['name' => 'Human Resources', 'roles' => '2-Recruiter, 1 HR Lead', 'teamSize' => 3, 'responsibilities' => 'Recruiter, Onboarding, Attendance, Employee Coordination & HR Operation']
            ],
            'recruitmentProcess' => [
                ['step' => 1, 'name' => 'Manpower Requirement', 'desc' => 'Department/TL submits the requirement to HR with required headcount and role details.'],
                ['step' => 2, 'name' => 'JD Preparation', 'desc' => 'HR prepares and finalizes the JD as per the requirement.'],
                ['step' => 3, 'name' => 'Candidate Sourcing', 'desc' => 'HR sources candidates through job portals, references and other recruitment channels.'],
                ['step' => 4, 'name' => 'Telephonic Screening', 'desc' => 'HR conducts an initial telephonic screening to check basic eligibility and interest.'],
                ['step' => 5, 'name' => 'HR Round', 'desc' => 'HR conducts the HR interview and evaluates the candidate\'s suitability.'],
                ['step' => 6, 'name' => 'TL/Manager Round', 'desc' => 'Shortlisted candidates are interviewed by the respective TL/Manager.'],
                ['step' => 7, 'name' => 'Selection Process', 'desc' => 'Final selection is based on interview performance, skills and role requirements.'],
                ['step' => 8, 'name' => 'Document Collection', 'desc' => 'Required documents are collected and verified at joining time.'],
                ['step' => 9, 'name' => 'Offer Letter', 'desc' => 'Selected candidates are issued an offer letter as per company terms.'],
                ['step' => 10, 'name' => 'Joining Process', 'desc' => 'HR completes joining formalities, documentation and employee onboarding.'],
                ['step' => 11, 'name' => 'Training Process', 'desc' => 'New employees undergo the required training before/after joining as per department process.'],
                ['step' => 12, 'name' => 'Probation/Confirmation', 'desc' => 'Employee performance is reviewed during probation and confirmation is provided as per company policy.']
            ],
            'tradingComplianceGuidelines' => [
                ['id' => 1, 'category' => 'Trading Tips & Levels', 'guideline' => 'Never provide trading tips or trade levels without a proper Stop Loss and Target.'],
                ['id' => 2, 'category' => 'WhatsApp Trade Levels', 'guideline' => 'Always share trade levels on WhatsApp along with Stop Loss, Target, and relevant risk warnings.'],
                ['id' => 3, 'category' => 'Risk Disclosure', 'guideline' => 'Clearly explain the risks involved in the share market to customers.'],
                ['id' => 4, 'category' => 'GST Communication', 'guideline' => 'Do not use the GST amount as a misleading reason to upsell or pressure customers into purchasing a package.'],
                ['id' => 5, 'category' => 'Profit Assurance', 'guideline' => 'Do not give customers any assurance, surety, guarantee, or commitment regarding profits or returns.'],
                [
                    'id' => 6,
                    'category' => 'Certainty-Based Statements',
                    'guideline' => 'Avoid statements such as “confirmed profit,” “confirmed call,” “guaranteed profit,” or similar expressions that create an expectation of certainty.'
                ],
                ['id' => 7, 'category' => 'Guaranteed Returns', 'guideline' => 'Do not assure customers that they will receive a specific percentage or guaranteed return.'],
                ['id' => 8, 'category' => 'Potential Returns', 'guideline' => 'When discussing potential returns, use percentage-based examples only, such as 20–25%, where permitted by the applicable process.'],
                ['id' => 9, 'category' => 'Package Explanation', 'guideline' => 'Before selling a package, clearly explain the services, features, terms, and applicable process to the customer.'],
                ['id' => 10, 'category' => 'KYC Before Payment', 'guideline' => 'Do not process payments without completing the required KYC process.'],
                ['id' => 11, 'category' => 'Call Summary', 'guideline' => 'Provide the customer with a clear call summary after every payment (Summarization Call).'],
                ['id' => 12, 'category' => 'Official Customer Care', 'guideline' => 'Inform customers about the official Customer Care number and/or official email ID as required.'],
                ['id' => 13, 'category' => 'Professional Communication', 'guideline' => 'Maintain a professional and positive approach when communicating with customers.'],
                ['id' => 14, 'category' => 'Loss-Making Customers', 'guideline' => 'Do not ignore customers who are facing losses.'],
                ['id' => 15, 'category' => 'Support During Losses', 'guideline' => 'Provide appropriate support and communication as per the company process.'],
                ['id' => 16, 'category' => 'Customer Trade Decisions', 'guideline' => 'Do not pressure or instruct customers to override their own trades solely to follow your advice.'],
                ['id' => 17, 'category' => 'One-Time Seen Images', 'guideline' => 'Do not use “one-time seen” image tactics or similar methods to communicate with customers.'],
                ['id' => 18, 'category' => 'Deleted WhatsApp Messages', 'guideline' => 'If a WhatsApp message is deleted, take a screenshot and share it with the Team Leader (TL) as required.'],
                ['id' => 19, 'category' => 'Language & Conduct', 'guideline' => 'Do not use abusive, rude, commanding, or inappropriate language.'],
                ['id' => 20, 'category' => 'Approved Communication Channels', 'guideline' => 'All customer communication must be conducted through approved and recorded channels.'],
                ['id' => 21, 'category' => 'Financial Information', 'guideline' => 'Do not ask customers about their personal savings, available funds, or fund availability.'],
                ['id' => 22, 'category' => 'Personal Trading', 'guideline' => 'Personal trading is strictly not allowed where prohibited by company policy.'],
                [
                    'id' => 23,
                    'category' => 'Use of Customer/Company Information',
                    'guideline' => 'Employees must not use customer-related information, company resources, or customer recommendations for personal trading activities.'
                ],
                ['id' => 24, 'category' => 'Respectful Communication', 'guideline' => 'Always communicate with customers respectfully and professionally.'],
                [
                    'id' => 25,
                    'category' => 'Profit-Sharing Terminology',
                    'guideline' => 'Avoid using “profit-sharing” terminology during customer calls unless specifically approved under the applicable process.'
                ]
            ],
            'deductionsList' => [
                [
                    'id' => 'UL',
                    'title' => 'Unauthorized Leave (UL)',
                    'penalty' => '2 Days Salary Deduction per occurrence',
                    'condition' => 'Absence without prior written notification or approval from HR / Reporting Manager.',
                    'explanation' => 'Failing to report to work without prior approval is recorded as Unauthorized Leave (UL). Each unauthorized day results in exactly 2 days of salary deduction. Repeated occurrences will result in disciplinary action up to immediate termination.',
                    'severity' => 'HIGH'
                ],
                [
                    'id' => 'SANDWICH',
                    'title' => 'Sandwich Leave Policy',
                    'penalty' => '3 Days Salary Deduction',
                    'condition' => 'Taking leave on both Saturday and Monday, or bridging Sunday / official holidays with unsanctioned leave.',
                    'explanation' => 'When leave is taken on both the day preceding and following a weekly off (Saturday and Monday), the intervening Sunday is legally counted as leave, resulting in a total of 3 days of salary deduction.',
                    'severity' => 'HIGH'
                ],
                [
                    'id' => 'LATE_MARK',
                    'title' => 'Late Marks (Punctuality Penalty)',
                    'penalty' => '4th Late Mark = Half-Day Salary Deduction',
                    'condition' => 'Reporting to work between {lateFrom} and {halfDayAfter} (past the {graceMinutes}-minute grace period).',
                    'explanation' => 'Up to 3 late marks in a single calendar month are permitted as grace with zero penalty. From the 4th late mark onwards in the same month, each late mark incurs a Half-Day (0.5 day) salary deduction.',
                    'severity' => 'MEDIUM'
                ],
                [
                    'id' => 'CUTOFF_LATE',
                    'title' => 'Reporting After {halfDayAfter}',
                    'penalty' => 'Automatic Half-Day Salary Deduction',
                    'condition' => 'Punching in past {halfDayAfter} (more than {halfDayAfterMinutes} minutes after official shift start).',
                    'explanation' => 'Arrival after {halfDayAfter} is automatically categorized as Half-Day work. The afternoon shift must still be completed until {end} (or {satEnd} on Saturdays).',
                    'severity' => 'MEDIUM'
                ],
                [
                    'id' => 'EXCESS_BREAK',
                    'title' => 'Excessive Breaks (>60 Minutes)',
                    'penalty' => 'Non-Work Hour Deduction & Timecard Correction',
                    'condition' => 'Taking more than 1 hour (60 minutes) total break time during the {start} to {end} shift (or Saturday shift).',
                    'explanation' => 'The daily shift consists of core productive work and break allowance (up to 60m). Any break time exceeding 60 minutes reduces productive work below required hours and is subject to proportional pay deduction or attendance warnings.',
                    'severity' => 'LOW'
                ],
                [
                    'id' => 'EARLY_EXIT',
                    'title' => 'Early Departure Without Permission',
                    'penalty' => 'Half-Day Salary Deduction',
                    'condition' => 'Punching out before {end} (or before {satEnd} on Saturdays) without prior manager authorization or half-day approval.',
                    'explanation' => 'Employees must complete their full shift until {end} on weekdays or {satEnd} on Saturdays. Leaving early without authorization triggers an early departure violation.',
                    'severity' => 'MEDIUM'
                ]
            ]
        ],

        'lists' => [
            'expenseCategories' => [
                ['id' => 'cat_travel', 'code' => 'TRAVEL', 'name' => 'Travel & Flights', 'maxAmount' => 50000, 'requiresReceipt' => true],
                ['id' => 'cat_fuel', 'code' => 'FUEL', 'name' => 'Fuel & Conveyance', 'maxAmount' => 10000, 'requiresReceipt' => true],
                ['id' => 'cat_food', 'code' => 'FOOD', 'name' => 'Meals & Food', 'maxAmount' => 3000, 'requiresReceipt' => true],
                ['id' => 'cat_hotel', 'code' => 'ACCOMMODATION', 'name' => 'Hotel & Accommodation', 'maxAmount' => 35000, 'requiresReceipt' => true],
                ['id' => 'cat_supplies', 'code' => 'OFFICE_SUPPLIES', 'name' => 'Office Supplies & Hardware', 'maxAmount' => 15000, 'requiresReceipt' => true],
                ['id' => 'cat_internet', 'code' => 'INTERNET', 'name' => 'Internet & Mobile Bills', 'maxAmount' => 4000, 'requiresReceipt' => true],
                ['id' => 'cat_client', 'code' => 'CLIENT_MEETING', 'name' => 'Client Entertainment', 'maxAmount' => 12000, 'requiresReceipt' => true],
                ['id' => 'cat_training', 'code' => 'TRAINING', 'name' => 'Certifications & Courses', 'maxAmount' => 25000, 'requiresReceipt' => true],
                ['id' => 'cat_medical', 'code' => 'MEDICAL', 'name' => 'Medical Emergency', 'maxAmount' => 20000, 'requiresReceipt' => true],
                ['id' => 'cat_misc', 'code' => 'MISCELLANEOUS', 'name' => 'Miscellaneous', 'maxAmount' => 5000, 'requiresReceipt' => false]
            ],
            'assetCategories' => [
                ['id' => 'cat_lap', 'code' => 'LAPTOP', 'name' => 'Laptops & Workstations', 'prefix' => 'DL-LAP'],
                ['id' => 'cat_mon', 'code' => 'MONITOR', 'name' => 'Monitors & Displays', 'prefix' => 'DL-MON'],
                ['id' => 'cat_mob', 'code' => 'MOBILE', 'name' => 'Smartphones & Tablets', 'prefix' => 'DL-MOB'],
                ['id' => 'cat_acc', 'code' => 'ACCESS_CARD', 'name' => 'Access Cards & Keys', 'prefix' => 'DL-ACC'],
                ['id' => 'cat_veh', 'code' => 'VEHICLE', 'name' => 'Company Vehicles', 'prefix' => 'DL-VEH'],
                ['id' => 'cat_fur', 'code' => 'FURNITURE', 'name' => 'Office Furniture & Chairs', 'prefix' => 'DL-FUR'],
                ['id' => 'cat_net', 'code' => 'NETWORKING', 'name' => 'Networking & Servers', 'prefix' => 'DL-NET'],
                ['id' => 'cat_lic', 'code' => 'SOFTWARE_LICENSE', 'name' => 'Software Licenses & SaaS', 'prefix' => 'DL-LIC'],
                ['id' => 'cat_oth', 'code' => 'OTHER', 'name' => 'Other Equipment', 'prefix' => 'DL-OTH']
            ],
            'competencies' => [
                ['name' => 'Technical Excellence', 'category' => 'FUNCTIONAL', 'description' => 'Domain competence, code/architectural quality, and engineering best practices'],
                ['name' => 'Communication & Collaboration', 'category' => 'BEHAVIORAL', 'description' => 'Clear articulation, active listening, and constructive cross-functional teamwork'],
                ['name' => 'Problem Solving & Innovation', 'category' => 'FUNCTIONAL', 'description' => 'Analytical troubleshooting, creative problem resolution, and process automation'],
                ['name' => 'Ownership & Accountability', 'category' => 'BEHAVIORAL', 'description' => 'End-to-end task delivery, reliability, and meeting critical deadlines'],
                ['name' => 'Customer Focus & Empathy', 'category' => 'BUSINESS', 'description' => 'Understanding user needs and delivering high-value business outcomes']
            ],
            'trainingModules' => [
                [
                    'day' => 1,
                    'title' => 'Introduction, Trade Types, Market, What is Cryptocurrency',
                    'topics' => [
                        'Welcome & Company Induction',
                        'Financial Markets & Trade Types Overview',
                        'Market Terminology & Key Indicators',
                        'Introduction to Cryptocurrency & Blockchain Essentials',
                        'Day 1 Knowledge Check & Q&A'
                    ],
                    'duration' => '{shiftHours} Hours ({start} - {end})',
                    'learningObjectives' => 'Understand market basics, trading types, and core cryptocurrency fundamentals.'
                ],
                [
                    'day' => 2,
                    'title' => 'Product Training, Company Overview',
                    'topics' => [
                        'Company Organization Structure & Value Proposition',
                        'Platform Features, Tools & Trading Interfaces',
                        'Client Solutions & Service Architecture',
                        'Competitive Advantage & Industry Positioning',
                        'Day 2 Product Walkthrough & Assessment'
                    ],
                    'duration' => '{shiftHours} Hours ({start} - {end})',
                    'learningObjectives' => 'Master company solutions, product suites, and operational workflows.'
                ],
                [
                    'day' => 3,
                    'title' => 'Calculation and Rebuttals',
                    'topics' => [
                        'Trade Calculations, Leverage, Margin & Spread Math',
                        'Fee Structures, Profit/Loss Formulas & Risk Ratios',
                        'Customer Objection Scenarios & Practical Rebuttals',
                        'Overcoming Skepticism with Data & Facts',
                        'Calculation Speed Drills & Rebuttal Roleplay'
                    ],
                    'duration' => '{shiftHours} Hours ({start} - {end})',
                    'learningObjectives' => 'Accurately perform trade calculations and confidently address common client objections.'
                ],
                [
                    'day' => 4,
                    'title' => 'Rebuttals and Mock Call Practice',
                    'topics' => [
                        'Advanced Rebuttals for High-Resistance Scenarios',
                        'Call Flow, Pitching & Active Listening Standards',
                        'Live Mock Call Practice Session Part 1',
                        'Trainer Critique & Peer Feedback Matrix',
                        'Call Recording Analysis & Corrections'
                    ],
                    'duration' => '{shiftHours} Hours ({start} - {end})',
                    'learningObjectives' => 'Perfect call flow articulation and handle live customer resistance effectively.'
                ],
                [
                    'day' => 5,
                    'title' => 'Mock Call Practice',
                    'topics' => [
                        'Intensive Simulation Drills (Inbound & Outbound Scenarios)',
                        'Edge Case Handling & Escalation Framework',
                        'Tone, Pitch, Professional Etiquette & Rapport Building',
                        'Trainer Scorecard Evaluations (1-on-1)',
                        'Certification Readiness Review'
                    ],
                    'duration' => '{shiftHours} Hours ({start} - {end})',
                    'learningObjectives' => 'Demonstrate end-to-end call competency under live simulated conditions.'
                ],
                [
                    'day' => 6,
                    'title' => 'Certification',
                    'topics' => [
                        'Comprehensive Theory Examination (Market, Crypto & Product)',
                        'Calculation Test (Margin, Leverage & PnL)',
                        'Final Benchmark Mock Call Evaluation with Lead Trainer',
                        'Quality Compliance Review & Scorecard Issuance',
                        'Official Training Certificate Awarding'
                    ],
                    'duration' => '{shiftHours} Hours ({start} - {end})',
                    'learningObjectives' => 'Pass statutory training assessment and receive certified trainee credential.'
                ],
                [
                    'day' => 7,
                    'title' => 'Handover to Floor',
                    'topics' => [
                        'Floor Orientation & Team Introduction',
                        'Workstation Setup (Laptop, Headset, ID, CRM Credentials)',
                        'Introduction to Assigned Reporting Manager / Team Lead',
                        'Live Floor Shadowing & Buddy System Kickoff',
                        'Official Onboarding Handover Sign-off'
                    ],
                    'duration' => '{shiftHours} Hours ({start} - {end})',
                    'learningObjectives' => 'Seamlessly transition from training environment to production operational floor.'
                ]
            ],
            'jobLevels' => [
                ['rank' => 1, 'name' => 'Executive / Junior', 'code' => 'L1', 'description' => 'Entry-level individual contributor'],
                ['rank' => 2, 'name' => 'Associate / Mid-Level', 'code' => 'L2', 'description' => 'Mid-level specialist'],
                ['rank' => 3, 'name' => 'Senior / Lead', 'code' => 'L3', 'description' => 'Senior expert and team mentor'],
                ['rank' => 4, 'name' => 'Principal / Manager', 'code' => 'L4', 'description' => 'Domain leader or people manager'],
                ['rank' => 5, 'name' => 'Director / Head', 'code' => 'L5', 'description' => 'Department leader and strategist'],
                ['rank' => 6, 'name' => 'Executive / C-Level', 'code' => 'L6', 'description' => 'Company officer and board level']
            ],
            'designations' => [
                'Executive',
                'Senior Executive',
                'Relationship Manager',
                'Senior Relationship Manager',
                'Sales Executive',
                'Operations Executive',
                'Digital Marketing Executive',
                'Compliance Officer',
                'Trainer',
                'Graduate Trainee',
                'Team Leader',
                'HR Manager',
                'Operations Manager',
                'Process Owner'
            ],
            'payroll' => [
                'currency' => 'INR',
                'currencySymbol' => '₹',
                'payFrequency' => 'MONTHLY',
                'workingDaysMethod' => 'FIXED_DAYS',
                'standardWorkingDays' => 26,
                'overtimeEnabled' => true,
                'overtimeRateMultiplier' => 1.5,
                'unpaidLeaveDeductionEnabled' => true,
                'autoApproveThreshold' => 0,
                'lockRequired' => true,
                'status' => 'ACTIVE',
                'statutory' => [
                    'pfEnabled' => true,
                    'pfEmployeeRate' => 12,
                    'pfEmployerRate' => 3.67,
                    'epsEmployerRate' => 8.33,
                    'pfAdminRate' => 0.5,
                    'edliRate' => 0.5,
                    'pfWageCeiling' => 15000,
                    'pfCeilingRestricted' => true,
                    'includeEmployerPfInCtc' => true,
                    'esicEnabled' => true,
                    'esicWageCeiling' => 21000,
                    'esicEmployeeRate' => 0.75,
                    'esicEmployerRate' => 3.25,
                    'ptEnabled' => true,
                    'lwfEnabled' => true,
                    'lwfMonthlyAmount' => 20,
                    'gratuityEnabled' => true,
                    'gratuityRate' => 4.81
                ]
            ]
        ]
    ];
}

/** Put any missing section into the settings table. Saved values are never overwritten. */
function seed_settings($pdo) {
    $q = $pdo->prepare("INSERT IGNORE INTO settings (section, data) VALUES (?, ?)");
    foreach (schema_settings() as $section => $data) $q->execute([$section, json_encode($data, JSON_UNESCAPED_UNICODE | JSON_UNESCAPED_SLASHES)]);
}

/** One section of the settings, read from the database once per request. */
function setting($pdo, $section, $key = null) {
    static $all = null;
    if ($all === null || $section === null) {
        $all = schema_settings();
        foreach ($pdo->query("SELECT section, data FROM settings")->fetchAll(PDO::FETCH_KEY_PAIR) as $s => $json) {
            $saved = json_decode($json, true);
            if (is_array($saved)) $all[$s] = array_replace($all[$s] ?? [], $saved);
        }
        if ($section === null) return $all;
    }
    return $key === null ? $all[$section] : ($all[$section][$key] ?? null);
}
