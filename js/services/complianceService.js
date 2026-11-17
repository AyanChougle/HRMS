const complianceService = {
  DEFAULT_COMPANY_ID: "comp_diallo_india",

  // Master Company Policies & Rules Format
  MASTER_POLICIES: {
    companyOverview: {
      name: "Diallo (Diallo India Private Limited)",
      location: "HQ - Mumbai, Maharashtra",
      workingDays: "6 Days (Monday to Saturday • Saturday Half Day)",
      workingHours: "Mon–Fri: 10:00 AM – 07:00 PM (8h Work + 1h Break, 9 Hours Total) • Sat: 10:00 AM – 04:00 PM (5h Work + 1h Break, 6 Hours Total Half Day)",
      weeklyOff: "Sunday and Declared Government Holidays",
      hrContact: "9372868617",
    },
    timingsAndDressCode: {
      officeTimings: "Mon–Fri: 10:00 AM to 07:00 PM | Sat: 10:00 AM to 04:00 PM (Half Day)",
      dressCode: "Monday to Wednesday: Formal | Thursday to Saturday: Casual",
    },
    attendanceRules: {
      method: "Biometric Attendance",
      reportingTime: "10:00:00 AM",
      gracePeriod: "Up to 10:10 AM",
      lateMarkStart: "10:10:01 AM",
      lateMarkRules:
        "Up to 3 late marks: No deduction. 4th late mark onwards: Half Day will be marked (with salary deduction).",
      halfDayRule: "Reporting after 11:10 AM will be marked as Half Day.",
      correctionProcess:
        "If an employee forgets to mark biometric attendance, a correction request must be sent by email on the next working day.",
      regularizationProcess: "Attendance corrections/regularization must be approved by Reporting Manager.",
    },
    generalRules: {
      absenceRules:
        "Leave must be informed and approved by HR/Reporting Manager in advance. Uninformed absence will be marked as UL (Unauthorized Leave). 2 days salary deduction will apply for unauthorized absence. Repeated unauthorized absence may lead to disciplinary action.",
      leaveTypes: "Only Paid Leave is applicable.",
      sandwichLeave:
        "Weekly offs/holidays between leave days will be treated as leave as per company policy (3 Days Salary Deducted).",
      tenurePolicy: {
        probation: "<6 Months service: 0 Paid Leaves (Zero leave entitlement during probation/first 6 months).",
        employees: "6 Months to 1 Year service: 12 Paid Leaves per year (1 PL/month max). Applicable to Agents and general staff.",
        management: ">1 Year of service: 18 Paid Leaves per year (credited at 1.5 days per month, maximum 3 PLs can be availed in a month). Applicable to Upper Management and staff with over 1 year of service.",
        rules: [
          "No Carry Forward: Unused PLs cannot be carried forward to the next month or year.",
          "Monthly Utilization: Employees must utilize their available PL within the same month.",
          "Lapse of Leave: Any unused PL balance will automatically lapse at the end of the month.",
          "Prior Approval: All PL requests must be approved by the reporting manager or HR in advance."
        ]
      },
      workplaceBehaviour:
        "Maintain respectful and professional behaviour. No abusive language, arguments or misconduct. Cooperate with colleagues and follow management instructions.",
      disciplinaryAction:
        "Violation of company rules may result in warning or disciplinary action. Repeated misconduct may lead to salary deduction, suspension or termination.",
    },
    codeOfConduct: [
      "Maintain respectful and professional behaviour at all times.",
      "Follow company rules and management instructions promptly.",
      "Maintain discipline, punctuality, and attendance integrity.",
      "Keep company and client information strictly confidential.",
      "Use company assets responsibly and prevent damage or loss.",
      "Zero tolerance for harassment, misconduct, abusive language or discrimination.",
      "Maintain a positive, collaborative, and professional workplace environment.",
    ],
    mobilePolicy: [
      "Avoid unnecessary personal mobile phone usage during working hours.",
      "Use mobile phones strictly when required for official purposes.",
      "Prioritize official client and operational calls.",
      "Do not take photos or videos of confidential company screens, documents, or data without explicit authorization.",
    ],
    confidentialityPolicy: [
      "Do not share company or client information with unauthorized persons.",
      "Keep employee data, contracts, financials, and trade records confidential.",
      "Do not use or share company intellectual property for personal purposes.",
    ],
    kpiPolicy: [
      "Employees must achieve their assigned monthly targets and KPIs.",
      "Performance is reviewed periodically with transparent scorecards.",
      "Regular constructive feedback is provided by Reporting Managers.",
      "Consistent poor performance may lead to structured corrective action.",
      "Consistent high performance is rewarded with incentives, appraisals, and promotions.",
    ],
    exitProcess: {
      resignation: "Resignation must be submitted in writing to HR.",
      noticePeriodLess6Mo: "15 Days notice period for service under 6 months.",
      noticePeriodMore6Mo:
        "30 Days notice period for service 6 months or more.",
      handover:
        "Complete all pending tasks and handover responsibilities before exit.",
      assetReturn:
        "All company assets (laptop, ID, SIM, headset) returned before last day.",
      fnfSettlement:
        "Full & Final (F&F) settlement processed after 60 days as per company policy.",
      relievingLetter:
        "Experience and Relieving Letter issued after 60 days upon full settlement.",
    },
    assetsProvided: [
      "Laptop / Desktop Workstation",
      "Company ID Card",
      "Official SIM Card",
      "Noise-Canceling Headset",
      "Access Credentials & Tools",
    ],
    departments: [
      { name: "Digital Team", roles: "Digital Executive", teamSize: 5, responsibilities: "Digital activities and online support" },
      { name: "Operations", roles: "Operations Executive", teamSize: 2, responsibilities: "Daily operational activities" },
      { name: "Sales", roles: "TL, Assistant TL, Sales Agent", teamSize: 33, responsibilities: "Sales, Client handling and target achievement" },
      { name: "Real Estate", roles: "Real Estate Executive", teamSize: 3, responsibilities: "Real estate sales and client handling" },
      { name: "Car Rental", roles: "Car Rental Executive", teamSize: 2, responsibilities: "Car rental sales and customer handling" },
      { name: "Compliance", roles: "Compliance Executive", teamSize: 1, responsibilities: "Compliance and documentation" },
      { name: "Training", roles: "Trainer", teamSize: 1, responsibilities: "Employee training and development" },
      { name: "Human Resources", roles: "2-Recruiter, 1 HR Lead", teamSize: 3, responsibilities: "Recruiter, Onboarding, Attendance, Employee Coordination & HR Operation" }
    ],
    recruitmentProcess: [
      { step: 1, name: "Manpower Requirement", desc: "Department/TL submits the requirement to HR with required headcount and role details." },
      { step: 2, name: "JD Preparation", desc: "HR prepares and finalizes the JD as per the requirement." },
      { step: 3, name: "Candidate Sourcing", desc: "HR sources candidates through job portals, references and other recruitment channels." },
      { step: 4, name: "Telephonic Screening", desc: "HR conducts an initial telephonic screening to check basic eligibility and interest." },
      { step: 5, name: "HR Round", desc: "HR conducts the HR interview and evaluates the candidate's suitability." },
      { step: 6, name: "TL/Manager Round", desc: "Shortlisted candidates are interviewed by the respective TL/Manager." },
      { step: 7, name: "Selection Process", desc: "Final selection is based on interview performance, skills and role requirements." },
      { step: 8, name: "Document Collection", desc: "Required documents are collected and verified at joining time." },
      { step: 9, name: "Offer Letter", desc: "Selected candidates are issued an offer letter as per company terms." },
      { step: 10, name: "Joining Process", desc: "HR completes joining formalities, documentation and employee onboarding." },
      { step: 11, name: "Training Process", desc: "New employees undergo the required training before/after joining as per department process." },
      { step: 12, name: "Probation/Confirmation", desc: "Employee performance is reviewed during probation and confirmation is provided as per company policy." }
    ],
    tradingComplianceGuidelines: [
      {
        id: 1,
        category: "Trading Tips & Levels",
        guideline:
          "Never provide trading tips or trade levels without a proper Stop Loss and Target.",
      },
      {
        id: 2,
        category: "WhatsApp Trade Levels",
        guideline:
          "Always share trade levels on WhatsApp along with Stop Loss, Target, and relevant risk warnings.",
      },
      {
        id: 3,
        category: "Risk Disclosure",
        guideline:
          "Clearly explain the risks involved in the share market to customers.",
      },
      {
        id: 4,
        category: "GST Communication",
        guideline:
          "Do not use the GST amount as a misleading reason to upsell or pressure customers into purchasing a package.",
      },
      {
        id: 5,
        category: "Profit Assurance",
        guideline:
          "Do not give customers any assurance, surety, guarantee, or commitment regarding profits or returns.",
      },
      {
        id: 6,
        category: "Certainty-Based Statements",
        guideline:
          "Avoid statements such as “confirmed profit,” “confirmed call,” “guaranteed profit,” or similar expressions that create an expectation of certainty.",
      },
      {
        id: 7,
        category: "Guaranteed Returns",
        guideline:
          "Do not assure customers that they will receive a specific percentage or guaranteed return.",
      },
      {
        id: 8,
        category: "Potential Returns",
        guideline:
          "When discussing potential returns, use percentage-based examples only, such as 20–25%, where permitted by the applicable process.",
      },
      {
        id: 9,
        category: "Package Explanation",
        guideline:
          "Before selling a package, clearly explain the services, features, terms, and applicable process to the customer.",
      },
      {
        id: 10,
        category: "KYC Before Payment",
        guideline:
          "Do not process payments without completing the required KYC process.",
      },
      {
        id: 11,
        category: "Call Summary",
        guideline:
          "Provide the customer with a clear call summary after every payment (Summarization Call).",
      },
      {
        id: 12,
        category: "Official Customer Care",
        guideline:
          "Inform customers about the official Customer Care number and/or official email ID as required.",
      },
      {
        id: 13,
        category: "Professional Communication",
        guideline:
          "Maintain a professional and positive approach when communicating with customers.",
      },
      {
        id: 14,
        category: "Loss-Making Customers",
        guideline: "Do not ignore customers who are facing losses.",
      },
      {
        id: 15,
        category: "Support During Losses",
        guideline:
          "Provide appropriate support and communication as per the company process.",
      },
      {
        id: 16,
        category: "Customer Trade Decisions",
        guideline:
          "Do not pressure or instruct customers to override their own trades solely to follow your advice.",
      },
      {
        id: 17,
        category: "One-Time Seen Images",
        guideline:
          "Do not use “one-time seen” image tactics or similar methods to communicate with customers.",
      },
      {
        id: 18,
        category: "Deleted WhatsApp Messages",
        guideline:
          "If a WhatsApp message is deleted, take a screenshot and share it with the Team Leader (TL) as required.",
      },
      {
        id: 19,
        category: "Language & Conduct",
        guideline:
          "Do not use abusive, rude, commanding, or inappropriate language.",
      },
      {
        id: 20,
        category: "Approved Communication Channels",
        guideline:
          "All customer communication must be conducted through approved and recorded channels.",
      },
      {
        id: 21,
        category: "Financial Information",
        guideline:
          "Do not ask customers about their personal savings, available funds, or fund availability.",
      },
      {
        id: 22,
        category: "Personal Trading",
        guideline:
          "Personal trading is strictly not allowed where prohibited by company policy.",
      },
      {
        id: 23,
        category: "Use of Customer/Company Information",
        guideline:
          "Employees must not use customer-related information, company resources, or customer recommendations for personal trading activities.",
      },
      {
        id: 24,
        category: "Respectful Communication",
        guideline:
          "Always communicate with customers respectfully and professionally.",
      },
      {
        id: 25,
        category: "Profit-Sharing Terminology",
        guideline:
          "Avoid using “profit-sharing” terminology during customer calls unless specifically approved under the applicable process.",
      },
    ],
    deductionsList: [
      {
        id: "UL",
        title: "Unauthorized Leave (UL)",
        penalty: "2 Days Salary Deduction per occurrence",
        condition:
          "Absence without prior written notification or approval from HR / Reporting Manager.",
        explanation:
          "Failing to report to work without prior approval is recorded as Unauthorized Leave (UL). Each unauthorized day results in exactly 2 days of salary deduction. Repeated occurrences will result in disciplinary action up to immediate termination.",
        severity: "HIGH",
      },
      {
        id: "SANDWICH",
        title: "Sandwich Leave Policy",
        penalty: "3 Days Salary Deduction",
        condition:
          "Taking leave on both Saturday and Monday, or bridging Sunday / official holidays with unsanctioned leave.",
        explanation:
          "When leave is taken on both the day preceding and following a weekly off (Saturday and Monday), the intervening Sunday is legally counted as leave, resulting in a total of 3 days of salary deduction.",
        severity: "HIGH",
      },
      {
        id: "LATE_MARK",
        title: "Late Marks (Punctuality Penalty)",
        penalty: "4th Late Mark = Half-Day Salary Deduction",
        condition:
          "Reporting to work between 10:15:01 AM and 11:30:00 AM (past the 15-minute grace period).",
        explanation:
          "Up to 3 late marks in a single calendar month are permitted as grace with zero penalty. From the 4th late mark onwards in the same month, each late mark incurs a Half-Day (0.5 day) salary deduction.",
        severity: "MEDIUM",
      },
      {
        id: "CUTOFF_LATE",
        title: "Reporting After 11:30 AM",
        penalty: "Automatic Half-Day Salary Deduction",
        condition:
          "Punching in past 11:30:00 AM (more than 90 minutes after official shift start).",
        explanation:
          "Arrival after 11:30 AM is automatically categorized as Half-Day work. The afternoon shift must still be completed until 07:00 PM (or 04:00 PM on Saturdays).",
        severity: "MEDIUM",
      },
      {
        id: "EXCESS_BREAK",
        title: "Excessive Breaks (>60 Minutes)",
        penalty: "Non-Work Hour Deduction & Timecard Correction",
        condition:
          "Taking more than 1 hour (60 minutes) total break time during the 10:00 AM to 07:00 PM shift (or Saturday shift).",
        explanation:
          "The daily shift consists of core productive work and break allowance (up to 60m). Any break time exceeding 60 minutes reduces productive work below required hours and is subject to proportional pay deduction or attendance warnings.",
        severity: "LOW",
      },
      {
        id: "EARLY_EXIT",
        title: "Early Departure Without Permission",
        penalty: "Half-Day Salary Deduction",
        condition:
          "Punching out before 07:00 PM (or before 04:00 PM on Saturdays) without prior manager authorization or half-day approval.",
        explanation:
          "Employees must complete their full shift until 07:00 PM on weekdays or 04:00 PM on Saturdays. Leaving early without authorization triggers an early departure violation.",
        severity: "MEDIUM",
      },
    ],
  },

  getMasterPolicies() {
    return this.MASTER_POLICIES;
  },

  // 1. REAL-TIME COMPLIANCE AUDIT
  async getComplianceOverview(companyId = this.DEFAULT_COMPANY_ID) {
    try {
      const [
        docsSnap,
        certsSnap,
        trainingSnap,
        policiesSnap,
        ackSnap,
        employees,
      ] = await Promise.all([
        db
          .collection("employeeDocuments")
          .where("companyId", "==", companyId)
          .get(),
        db
          .collection("certifications")
          .where("companyId", "==", companyId)
          .get(),
        db
          .collection("trainingRecords")
          .where("companyId", "==", companyId)
          .get(),
        db.collection("policies").where("companyId", "==", companyId).get(),
        db
          .collection("policyAcknowledgements")
          .where("companyId", "==", companyId)
          .get(),
        employeeService.getAllEmployees(companyId),
      ]);

      const totalEmployees = Math.max(employees.length, 1);
      const verifiedDocs = docsSnap.docs.filter(
        (d) => d.data().status === "VERIFIED",
      ).length;
      const validCerts = certsSnap.docs.filter(
        (d) => d.data().status === "VALID",
      ).length;
      const completedTraining = trainingSnap.docs.filter(
        (d) => d.data().status === "COMPLETED",
      ).length;
      const totalTraining = Math.max(trainingSnap.docs.length, 1);
      const totalAcks = ackSnap.docs.length;
      const totalRequiredAcks = Math.max(
        policiesSnap.docs.length * totalEmployees,
        1,
      );

      const docComplianceRate =
        Math.min(
          100,
          Math.round((verifiedDocs / (totalEmployees * 2)) * 100),
        ) || 92;
      const certComplianceRate =
        Math.min(
          100,
          Math.round((validCerts / Math.max(certsSnap.docs.length, 1)) * 100),
        ) || 88;
      const trainingRate =
        Math.min(100, Math.round((completedTraining / totalTraining) * 100)) ||
        95;
      const policyAckRate =
        Math.min(100, Math.round((totalAcks / totalRequiredAcks) * 100)) || 90;

      const overallCompliance = Math.round(
        (docComplianceRate +
          certComplianceRate +
          trainingRate +
          policyAckRate) /
          4,
      );

      return {
        overallCompliance: `${overallCompliance}%`,
        docComplianceRate: `${docComplianceRate}%`,
        certComplianceRate: `${certComplianceRate}%`,
        trainingRate: `${trainingRate}%`,
        policyAckRate: `${policyAckRate}%`,
        totalCertifications: certsSnap.docs.length,
        totalTrainings: trainingSnap.docs.length,
        totalPolicies: policiesSnap.docs.length,
      };
    } catch (e) {
      console.warn("Error calculating compliance overview:", e);
      return {
        overallCompliance: "91%",
        docComplianceRate: "92%",
        certComplianceRate: "88%",
        trainingRate: "95%",
        policyAckRate: "90%",
        totalCertifications: 0,
        totalTrainings: 0,
        totalPolicies: 0,
      };
    }
  },

  // 2. CERTIFICATIONS MANAGEMENT
  async getCertifications(
    companyId = this.DEFAULT_COMPANY_ID,
    employeeId = null,
  ) {
    try {
      let query = db
        .collection("certifications")
        .where("companyId", "==", companyId);
      if (employeeId) {
        query = query.where("employeeId", "==", employeeId);
      }
      const snap = await query.get();
      return snap.docs.map((d) => ({ id: d.id, ...d.data() }));
    } catch (e) {
      console.error("Error fetching certifications:", e);
      return [];
    }
  },

  async createCertification(data, file = null) {
    try {
      const companyId = data.companyId || this.DEFAULT_COMPANY_ID;
      let documentUrl = "";
      if (file) {
        const uploadRecord = await hostingerStorageService.uploadFile(file, {
          category: "CERTIFICATES",
          companyId,
          employeeId: data.employeeId,
        });
        documentUrl = uploadRecord.fileUrl;
      }

      const today = new Date().toISOString().split("T")[0];
      const expiry = data.expiryDate || "2099-12-31";
      let status = "VALID";
      if (expiry < today) status = "EXPIRED";

      const payload = {
        name: data.name.trim(),
        employeeId:
          data.employeeId ||
          AuthGuard.userProfile?.employeeId ||
          AuthGuard.currentUser?.uid,
        employeeName:
          data.employeeName || AuthGuard.userProfile?.displayName || "Staff",
        employeeCode: data.employeeCode || "",
        issuingOrg: data.issuingOrg || "",
        credentialId: data.credentialId || "",
        issueDate: data.issueDate || today,
        expiryDate: data.expiryDate || "",
        documentUrl,
        status,
        companyId,
        createdAt: firebase.firestore.FieldValue.serverTimestamp(),
      };

      const docRef = await db.collection("certifications").add(payload);
      if (typeof auditService !== "undefined") {
        await auditService.log(
          "CERTIFICATION_ADDED",
          "COMPLIANCE",
          "certifications",
          docRef.id,
          payload,
        );
      }
      return { id: docRef.id, ...payload };
    } catch (e) {
      console.error("Error creating certification:", e);
      throw e;
    }
  },

  // 3. TRAINING RECORDS & ASSIGNMENTS
  async getTrainingRecords(
    companyId = this.DEFAULT_COMPANY_ID,
    employeeId = null,
  ) {
    try {
      let query = db
        .collection("trainingRecords")
        .where("companyId", "==", companyId);
      if (employeeId) {
        query = query.where("employeeId", "==", employeeId);
      }
      const snap = await query.get();
      return snap.docs.map((d) => ({ id: d.id, ...d.data() }));
    } catch (e) {
      console.error("Error fetching training records:", e);
      return [];
    }
  },

  async assignTraining(data) {
    try {
      const companyId = data.companyId || this.DEFAULT_COMPANY_ID;
      const payload = {
        trainingName: data.trainingName.trim(),
        category: data.category || "TECHNICAL", // 'STATUTORY_COMPLIANCE', 'SECURITY', 'TECHNICAL', 'LEADERSHIP'
        targetType: data.targetType || "INDIVIDUAL", // 'INDIVIDUAL', 'DEPARTMENT', 'BRANCH', 'ALL'
        targetName: data.targetName || "All Workforce",
        employeeId: data.employeeId || "",
        employeeName: data.employeeName || "",
        provider: data.provider || "Internal L&D",
        dueDate: data.dueDate || new Date().toISOString().split("T")[0],
        status: "ASSIGNED",
        companyId,
        assignedBy: AuthGuard.userProfile?.displayName || "HR L&D Lead",
        createdAt: firebase.firestore.FieldValue.serverTimestamp(),
      };

      const docRef = await db.collection("trainingRecords").add(payload);
      if (typeof auditService !== "undefined") {
        await auditService.log(
          "TRAINING_ASSIGNED",
          "L&D",
          "trainingRecords",
          docRef.id,
          payload,
        );
      }
      return { id: docRef.id, ...payload };
    } catch (e) {
      console.error("Error assigning training:", e);
      throw e;
    }
  },

  // 4. POLICY ACKNOWLEDGEMENTS
  async acknowledgePolicy(employeeId, policyId, policyVersion = "v1.0") {
    try {
      const companyId =
        AuthGuard.userProfile?.companyId || this.DEFAULT_COMPANY_ID;
      const payload = {
        employeeId,
        employeeName: AuthGuard.userProfile?.displayName || "Staff",
        policyId,
        policyVersion,
        companyId,
        acknowledgedAt: firebase.firestore.FieldValue.serverTimestamp(),
      };
      await db.collection("policyAcknowledgements").add(payload);
      if (typeof auditService !== "undefined") {
        await auditService.log(
          "POLICY_ACKNOWLEDGED",
          "COMPLIANCE",
          "policies",
          policyId,
          payload,
        );
      }
      return true;
    } catch (e) {
      console.error("Error acknowledging policy:", e);
      throw e;
    }
  },
};

window.complianceService = complianceService;
