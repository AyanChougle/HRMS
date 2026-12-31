
const hostingerStorageService = {
  // Production Hostinger Storage Configuration
  CONFIG: {
    MAX_FILE_SIZES: {
      PROFILE_PHOTO: 2 * 1024 * 1024,      // 2 MB
      IDENTITY_DOC: 10 * 1024 * 1024,     // 10 MB
      CONTRACT_LETTER: 15 * 1024 * 1024,  // 15 MB
      EXPENSE_RECEIPT: 5 * 1024 * 1024,   // 5 MB
      HR_REQUEST_DOC: 10 * 1024 * 1024,   // 10 MB
      COMPANY_POLICY: 25 * 1024 * 1024,   // 25 MB
      GENERAL: 10 * 1024 * 1024           // 10 MB default
    },
    ALLOWED_MIME_TYPES: [
      'application/pdf',
      'image/jpeg',
      'image/png',
      'image/webp',
      'application/msword',
      'application/vnd.openxmlformats-officedocument.wordprocessingml.document',
      'application/vnd.ms-excel',
      'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet'
    ],
    ALLOWED_EXTENSIONS: ['pdf', 'jpg', 'jpeg', 'png', 'webp', 'doc', 'docx', 'xls', 'xlsx']
  },

  get DEFAULT_COMPANY_ID() { return AppSettings.companyId; },

  /**
   * 1. VALIDATE FILE (Size, Extension, MIME)
   */
  validateFile(file, category = 'GENERAL') {
    if (!file) throw new Error('No file provided for upload.');

    const ext = file.name.split('.').pop()?.toLowerCase() || '';
    if (!this.CONFIG.ALLOWED_EXTENSIONS.includes(ext)) {
      throw new Error(`File extension .${ext} is not permitted. Allowed formats: ${this.CONFIG.ALLOWED_EXTENSIONS.join(', ')}`);
    }

    if (file.type && !this.CONFIG.ALLOWED_MIME_TYPES.includes(file.type)) {
      throw new Error(`MIME type ${file.type} is not permitted.`);
    }

    const maxSize = this.CONFIG.MAX_FILE_SIZES[category] || this.CONFIG.MAX_FILE_SIZES.GENERAL;
    if (file.size > maxSize) {
      const maxMb = (maxSize / (1024 * 1024)).toFixed(1);
      throw new Error(`File size (${(file.size / (1024 * 1024)).toFixed(2)} MB) exceeds maximum allowed limit of ${maxMb} MB for ${category}.`);
    }

    return true;
  },

  /**
   * 4. UPLOAD FILE TO HOSTINGER STORAGE
   * Sends multipart form data with Hostinger session token to Hostinger API
   * and saves document metadata.
   */
  async uploadFile(file, options = {}) {
    const category = options.category || 'GENERAL';
    this.validateFile(file, category);
    const profile = AuthGuard.userProfile || {};
    const employeeId = options.employeeId || profile.employeeId || '';

    const form = new FormData();
    form.append('file', file);
    form.append('category', category);
    form.append('employeeId', employeeId);
    form.append('title', options.title || file.name);
    // The server picks the stored name. A failed upload throws, so nothing is recorded for it.
    const saved = await apiClient.post('upload.php', form);

    const record = {
      companyId: profile.companyId || this.DEFAULT_COMPANY_ID, employeeId, documentType: category, originalName: file.name,
      fileUrl: saved.url, mimeType: file.type || 'application/octet-stream', fileSize: file.size,
      uploadedBy: profile.displayName || '', uploadedByUserId: profile.employeeId || '', status: 'ACTIVE', createdAt: new Date().toISOString()
    };
    if (['COMPANY_DOCUMENTS', 'COMPANY_POLICY', 'PROFILE_PHOTO', 'EXPENSE_RECEIPT', 'HR_REQUEST_DOC'].includes(category)) return { id: saved.id || '', ...record };
    const ref = await db.collection('employeeDocuments').add(record);
    return { id: ref.id, ...record };
  },

  /**
   * 6. DELETE DOCUMENT FROM HOSTINGER STORAGE
   */
  async deleteDocument(documentId, companyId = this.DEFAULT_COMPANY_ID) {
    try {
      const doc = await db.collection('employeeDocuments').doc(documentId).get();
      if (!doc.exists) return false;

      const data = doc.data();

      // Update Document metadata to ARCHIVED / DELETED
      await db.collection('employeeDocuments').doc(documentId).update({
        status: 'ARCHIVED',
        deletedAt: new Date().toISOString(),
        deletedBy: AuthGuard.userProfile?.displayName || 'Admin'
      });

      // Audit Event
      if (typeof auditService !== 'undefined') {
        await auditService.log(
          'FILE_DELETE',
          'HOSTINGER_STORAGE',
          documentId,
          { storagePath: data.storagePath, originalName: data.originalName },
          'MEDIUM',
          'SUCCESS'
        );
      }

      return true;
    } catch (err) {
      console.error('Error deleting document:', err);
      throw err;
    }
  }
};

window.hostingerStorageService = hostingerStorageService;
