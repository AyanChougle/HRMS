const complianceService = {
  get DEFAULT_COMPANY_ID() { return AppSettings.companyId; },

  // Master Company Policies & Rules Format
  get MASTER_POLICIES() { return AppSettings.policies; },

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

      const verifiedDocs = docsSnap.docs.filter(
        (d) => d.data().status === "VERIFIED",
      ).length;
      const validCerts = certsSnap.docs.filter(
        (d) => d.data().status === "VALID",
      ).length;
      const completedTraining = trainingSnap.docs.filter(
        (d) => d.data().status === "COMPLETED",
      ).length;

      const pct = (part, whole) => (whole > 0 ? Math.min(100, Math.round((part / whole) * 100)) : null);
      const rates = {
        docComplianceRate: pct(verifiedDocs, docsSnap.docs.length),
        certComplianceRate: pct(validCerts, certsSnap.docs.length),
        trainingRate: pct(completedTraining, trainingSnap.docs.length),
        policyAckRate: pct(ackSnap.docs.length, policiesSnap.docs.length * employees.length),
      };
      const known = Object.values(rates).filter((r) => r !== null);
      const show = (r) => (r === null ? "No data" : `${r}%`);

      return {
        overallCompliance: show(known.length ? Math.round(known.reduce((a, b) => a + b, 0) / known.length) : null),
        docComplianceRate: show(rates.docComplianceRate),
        certComplianceRate: show(rates.certComplianceRate),
        trainingRate: show(rates.trainingRate),
        policyAckRate: show(rates.policyAckRate),
        totalCertifications: certsSnap.docs.length,
        totalTrainings: trainingSnap.docs.length,
        totalPolicies: policiesSnap.docs.length,
      };
    } catch (e) {
      console.warn("Error calculating compliance overview:", e);
      return {
        overallCompliance: "No data",
        docComplianceRate: "No data",
        certComplianceRate: "No data",
        trainingRate: "No data",
        policyAckRate: "No data",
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
        createdAt: new Date().toISOString(),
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
        createdAt: new Date().toISOString(),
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
        acknowledgedAt: new Date().toISOString(),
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
