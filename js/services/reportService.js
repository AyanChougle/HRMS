/**
 * DIALLO HRMS — REPORT SERVICE
 * Handles CSV export with formula injection protection and printable views
 */

const reportService = {
  // Export table or raw JSON array as CSV
  exportToCsv(filename, rows, headers = null) {
    if (!rows || rows.length === 0) {
      Toast.warning('No data available to export.');
      return;
    }

    let csvContent = '\uFEFF'; // UTF-8 BOM
    
    // Headers
    const columnKeys = headers ? Object.keys(headers) : Object.keys(rows[0]);
    const headerLabels = headers ? Object.values(headers) : columnKeys;
    csvContent += headerLabels.map(h => {
      let str = String(h);
      if (/^[=+\-@\t\r]/.test(str)) str = "'" + str;
      return `"${str.replace(/"/g, '""')}"`;
    }).join(',') + '\r\n';

    // Rows with CSV Formula Injection Protection
    rows.forEach(row => {
      const line = columnKeys.map(key => {
        let val = row[key];
        if (val === null || val === undefined) val = '';
        if (typeof val === 'object') val = JSON.stringify(val);
        let strVal = String(val);
        // Formula injection protection
        if (/^[=+\-@\t\r]/.test(strVal)) {
          strVal = "'" + strVal;
        }
        return `"${strVal.replace(/"/g, '""')}"`;
      }).join(',');
      csvContent += line + '\r\n';
    });

    const blob = new Blob([csvContent], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.setAttribute('href', url);
    link.setAttribute('download', `${filename}_${new Date().toISOString().slice(0, 10)}.csv`);
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
    URL.revokeObjectURL(url);

    Toast.success(`Exported "${filename}.csv" successfully.`);
  },

  // Authoritative Backend Export: Direct XLSX / CSV from Hostinger MySQL
  async downloadBackendExport(type = 'attendance', format = 'xlsx', extraParams = {}) {
    const params = new URLSearchParams({ type, format });
    Object.entries(extraParams || {}).forEach(([k, v]) => { if (v !== undefined && v !== null && v !== '') params.set(k, v); });
    Toast.info(`Preparing the ${format.toUpperCase()} file...`);
    try {
      const { blob, filename } = await apiClient.download(`export.php?${params}`);
      const link = document.createElement('a');
      link.href = URL.createObjectURL(blob);
      link.download = filename || `Diallo_${type}.${format}`;
      document.body.appendChild(link);
      link.click();
      link.remove();
      setTimeout(() => URL.revokeObjectURL(link.href), 10000);
      Toast.success(`Downloaded ${link.download}`);
    } catch (err) {
      Toast.error(err.message);
    }
  },

  printReport(containerId = 'report-printable-area') {
    const el = document.getElementById(containerId) || document.querySelector('.report-studio-content') || document.querySelector('.tab-content');
    if (!el) {
      window.print();
      return;
    }

    // Clone element to clean up non-printable inputs and buttons
    const clone = el.cloneNode(true);
    clone.querySelectorAll('input, button, .page-actions, #studio-table-filter').forEach(node => node.remove());

    const printWin = window.open('', '_blank');
    if (!printWin) {
      window.print();
      return;
    }

    printWin.document.write(`
      <!DOCTYPE html>
      <html>
        <head>
          <title>Diallo HRMS — Operations Intelligence Report</title>
          <style>
            body { font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, Helvetica, Arial, sans-serif; margin: 24px; color: #0f172a; background: #fff; }
            .header-banner { border-bottom: 2px solid #2563eb; padding-bottom: 10px; margin-bottom: 16px; display: flex; justify-content: space-between; align-items: flex-end; }
            .header-title { margin: 0; font-size: 18px; font-weight: 800; color: #1e3a8a; }
            .header-subtitle { font-size: 11px; color: #64748b; margin-top: 3px; font-weight: 600; text-transform: uppercase; letter-spacing: 0.5px; }
            .header-meta { font-size: 10px; text-align: right; color: #64748b; line-height: 1.4; }
            .kpi-grid { display: grid; grid-template-columns: repeat(4, 1fr); gap: 12px; margin-bottom: 16px; }
            .kpi-card { border: 1px solid #cbd5e1; padding: 10px 14px; border-radius: 6px; background: #f8fafc; }
            .kpi-val, .kpi-value { font-size: 16px; font-weight: 800; color: #1e40af; margin-bottom: 2px; }
            .kpi-lbl, .kpi-label { font-size: 10px; font-weight: 700; color: #475569; text-transform: uppercase; }
            .kpi-subtitle { font-size: 9px; color: #94a3b8; }
            .card { border: 1px solid #cbd5e1; border-radius: 6px; margin-bottom: 16px; overflow: hidden; }
            .card-header { padding: 12px 16px; background: #f1f5f9; border-bottom: 1px solid #cbd5e1; }
            .card-title { font-size: 13px; font-weight: 700; color: #1e293b; }
            .card-subtitle { font-size: 10px; color: #64748b; }
            table { width: 100%; border-collapse: collapse; font-size: 11px; margin-top: 0; }
            th, td { border: 1px solid #cbd5e1; padding: 7px 10px; text-align: left; }
            th { background: #f1f5f9; font-weight: 700; color: #1e293b; text-transform: uppercase; font-size: 10px; letter-spacing: 0.4px; }
            tr:nth-child(even) { background: #f8fafc; }
            @media print {
              body { margin: 0; }
              @page { size: landscape; margin: 10mm; }
            }
          </style>
        </head>
        <body>
          <div class="header-banner">
            <div>
              <h1 class="header-title">${AppSettings.companyName.toUpperCase()}</h1>
              <div class="header-subtitle">Enterprise Human Resource Management & Operations Intelligence</div>
            </div>
            <div class="header-meta">
              Official Executive Report<br/>
              Generated on: ${new Date().toLocaleString()}<br/>
              Audit ID: RPT-${Date.now().toString().slice(-6)}
            </div>
          </div>
          ${clone.innerHTML}
          <script>
            window.onload = function() {
              window.print();
            };
          </script>
        </body>
      </html>
    `);
    printWin.document.close();
  }
};

window.reportService = reportService;
