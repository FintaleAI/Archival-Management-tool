const PDFDocument = require('pdfkit');

/**
 * generateUserGuidePdf
 * Generates a comprehensive user guide PDF for the Fintale Archive Vault system.
 */
function generateUserGuidePdf() {
  return new Promise((resolve, reject) => {
    try {
      const doc = new PDFDocument({
        margin: 50,
        size: 'A4',
        bufferPages: true,
        info: {
          Title: 'Fintale Archive Vault - User Guide',
          Author: 'Fintale',
          Subject: 'Complete User Guide for Archival Management Tool',
          CreationDate: new Date()
        }
      });

      const buffers = [];
      doc.on('data', chunk => buffers.push(chunk));
      doc.on('end', () => resolve(Buffer.concat(buffers)));
      doc.on('error', reject);

      // ── Constants ────────────────────────────────────────────────────────────
      const PRIMARY   = '#1e3a5f';
      const ACCENT    = '#2563eb';
      const LIGHT_BG  = '#f0f4f8';
      const BORDER    = '#c8d6e5';
      const TEXT      = '#1a1a2e';
      const MUTED     = '#5a6a7a';
      const WHITE     = '#ffffff';
      const GREEN     = '#15803d';
      const ORANGE    = '#c2410c';
      const PURPLE    = '#7c3aed';

      const W = doc.page.width;
      const M = 50;
      const CW = W - M * 2; // content width

      // ── Helpers ──────────────────────────────────────────────────────────────
      const x = () => doc.x;
      const y = () => doc.y;

      function coverBanner() {
        doc.rect(0, 0, W, 200).fill(PRIMARY);
        // Archive-box icon (geometric, no emoji needed)
        const ix = M + 6, iy = 78;
        doc.roundedRect(ix, iy, 36, 36, 4).fill(ACCENT);          // box body
        doc.rect(ix + 4, iy + 4, 28, 6).fill(WHITE).fillOpacity(0.9); // lid stripe
        doc.rect(ix + 11, iy + 16, 14, 2).fill(WHITE).fillOpacity(0.7); // handle top
        doc.rect(ix + 11, iy + 22, 14, 2).fill(WHITE).fillOpacity(0.7); // handle bot
        doc.fillOpacity(1);
        // Title
        doc.fontSize(28).fillColor(WHITE).font('Helvetica-Bold')
           .text('Fintale Archive Vault', M + 52, 60);
        doc.fontSize(13).fillColor('#93c5fd').font('Helvetica')
           .text('Complete User Guide', M + 52, 96);
        doc.fontSize(10).fillColor('#93c5fd')
           .text('Archival Management Tool  -  All Roles Edition', M + 52, 116);
        doc.fillColor(TEXT);
      }

      function sectionHeader(title, color = PRIMARY) {
        doc.moveDown(1);
        const sy = doc.y;
        doc.rect(M, sy, CW, 32).fill(color);
        doc.fontSize(13).fillColor(WHITE).font('Helvetica-Bold')
           .text(title, M + 12, sy + 9, { width: CW - 24 });
        // Explicitly move past the rectangle — doc.y after text() lands inside the rect
        doc.y = sy + 32 + 8;
        doc.font('Helvetica').fillColor(TEXT);
      }

      function subHeader(title) {
        doc.moveDown(0.8);
        doc.fontSize(11).fillColor(ACCENT).font('Helvetica-Bold')
           .text(title, M, doc.y);
        doc.moveDown(0.2);
        doc.moveTo(M, doc.y).lineTo(M + CW, doc.y).strokeColor(BORDER).lineWidth(0.5).stroke();
        doc.moveDown(0.3);
        doc.font('Helvetica').fillColor(TEXT).fontSize(10);
      }

      function body(text) {
        doc.fontSize(10).fillColor(TEXT).font('Helvetica')
           .text(text, M, doc.y, { width: CW, align: 'justify', lineGap: 3 });
        doc.moveDown(0.4);
      }

      function bullet(items, indent = 12) {
        items.forEach(item => {
          doc.fontSize(10).fillColor(TEXT).font('Helvetica')
             .text(`•  ${item}`, M + indent, doc.y, { width: CW - indent, lineGap: 2 });
        });
        doc.moveDown(0.3);
      }

      function numberedList(items, indent = 12) {
        items.forEach((item, i) => {
          doc.fontSize(10).fillColor(TEXT).font('Helvetica')
             .text(`${i + 1}.  ${item}`, M + indent, doc.y, { width: CW - indent, lineGap: 2 });
        });
        doc.moveDown(0.3);
      }

      function infoBox(text, color = LIGHT_BG, borderColor = ACCENT) {
        doc.moveDown(0.4);
        const sy = doc.y;
        // measure height
        const textH = doc.heightOfString(text, { width: CW - 24 });
        const boxH = textH + 16;
        doc.rect(M, sy, CW, boxH).fill(color).stroke(borderColor);
        doc.moveTo(M, sy).lineTo(M, sy + boxH).lineWidth(3).strokeColor(borderColor).stroke();
        doc.fillColor(TEXT).fontSize(9.5).font('Helvetica')
           .text(text, M + 14, sy + 8, { width: CW - 24, lineGap: 2 });
        doc.y = sy + boxH + 6;
        doc.moveDown(0.3);
      }

      function roleBadge(role, color) {
        const sy = doc.y;
        doc.rect(M, sy, CW, 22).fill(color).fillOpacity(0.15);
        doc.rect(M, sy, 4, 22).fill(color);
        doc.fontSize(9.5).fillColor(color).font('Helvetica-Bold')
           .text(role, M + 10, sy + 6, { width: CW - 20 });
        doc.fillOpacity(1);
        doc.y = sy + 26;
      }

      function tableRow(cols, widths, isHeader = false) {
        const sy = doc.y;
        const rowH = 20;
        let cx = M;
        doc.rect(M, sy, CW, rowH).fill(isHeader ? PRIMARY : (doc._rowEven ? LIGHT_BG : WHITE));
        doc._rowEven = !doc._rowEven;
        cols.forEach((col, i) => {
          doc.fontSize(9).fillColor(isHeader ? WHITE : TEXT)
             .font(isHeader ? 'Helvetica-Bold' : 'Helvetica')
             .text(col, cx + 4, sy + 5, { width: widths[i] - 8, ellipsis: true });
          cx += widths[i];
        });
        doc.moveTo(M, sy + rowH).lineTo(M + CW, sy + rowH)
           .lineWidth(0.3).strokeColor(BORDER).stroke();
        doc.y = sy + rowH;
      }

      function pageFooter() {
        const pages = doc.bufferedPageRange();
        for (let i = pages.start; i < pages.start + pages.count; i++) {
          doc.switchToPage(i);
          doc.rect(0, doc.page.height - 35, W, 35).fill(PRIMARY);
          doc.fontSize(8).fillColor(WHITE).font('Helvetica')
             .text(
               `Fintale Archive Vault  —  User Guide  —  Page ${i + 1} of ${pages.count}`,
               M, doc.page.height - 22,
               { width: CW, align: 'center' }
             );
        }
      }

      // ═══════════════════════════════════════════════════════════════════════
      // PAGE 1 — COVER
      // ═══════════════════════════════════════════════════════════════════════
      coverBanner();

      doc.y = 220;
      doc.fontSize(10).fillColor(MUTED).font('Helvetica')
         .text(`Generated: ${new Date().toLocaleString('en-IN', { dateStyle: 'long', timeStyle: 'short' })}`, M, doc.y);

      doc.moveDown(1.2);
      doc.fontSize(11).fillColor(TEXT).font('Helvetica-Bold').text('About This Guide', M);
      doc.moveDown(0.3);
      body(
        'This guide covers every feature of the Fintale Archive Vault — an internal archival management ' +
        'system designed for finance-first, department-wise record archival. Whether you are a Super Admin ' +
        'configuring the system, a Controller importing master records, an Archival User processing vouchers, ' +
        'or an HOD reviewing records, this guide walks you through every screen and action available to your role.'
      );

      doc.moveDown(0.5);
      doc.fontSize(11).fillColor(TEXT).font('Helvetica-Bold').text('Table of Contents', M);
      doc.moveDown(0.3);

      const toc = [
        ['1.', 'User Roles & Permissions', '2'],
        ['2.', 'Logging In', '2'],
        ['3.', 'Dashboard Overview', '3'],
        ['4.', 'Master Import', '3'],
        ['5.', 'Search & Archive  (incl. cross-dept & dynamic filters)', '4'],
        ['6.', 'Archive Log', '5'],
        ['7.', 'Archived Records', '5'],
        ['8.', 'Reports', '6'],
        ['9.', 'Audit Log', '6'],
        ['10.', 'User Management', '7'],
        ['11.', 'Department Management', '7'],
        ['12.', 'Archive Configuration  (incl. custom field keys)', '8'],
        ['13.', 'Tips & Best Practices', '9'],
        ['14.', 'Troubleshooting & FAQ', '9'],
      ];

      toc.forEach(([num, label, pg]) => {
        const sy = doc.y;
        doc.fontSize(10).fillColor(TEXT).font('Helvetica')
           .text(`${num}  ${label}`, M + 8, sy, { continued: false });
        doc.fontSize(10).fillColor(MUTED)
           .text(`pg. ${pg}`, M, sy, { width: CW, align: 'right' });
        doc.moveTo(M + 40, sy + 13)
           .lineTo(M + CW - 30, sy + 13)
           .lineWidth(0.3).strokeColor(BORDER).stroke();
        doc.moveDown(0.5);
      });

      // ═══════════════════════════════════════════════════════════════════════
      // PAGE 2
      // ═══════════════════════════════════════════════════════════════════════
      doc.addPage();

      // ── Section 1: User Roles ─────────────────────────────────────────────
      sectionHeader('1.  User Roles & Permissions');

      body(
        'Fintale Archive Vault uses four roles, each with a specific set of permissions. ' +
        'The system automatically shows only the features relevant to the logged-in user\'s role.'
      );

      doc._rowEven = true;
      tableRow(['Role', 'Label', 'Access Level'], [130, 130, CW - 260], true);
      tableRow(['super_admin', 'Super Admin', 'Full access — all features, config, users, departments, delete'], [130, 130, CW - 260]);
      tableRow(['controller_admin', 'Controller', 'Master import, search/archive, departments (add/edit), archive config, reports, audit log'], [130, 130, CW - 260]);
      tableRow(['archival_user', 'Archival User', 'Search & archive records across any department, view archive log'], [130, 130, CW - 260]);
      tableRow(['hod_viewer', 'HOD / Viewer', 'Search records (view only), download attachments, archive log, archived records — own dept'], [130, 130, CW - 260]);
      doc.moveDown(0.6);

      subHeader('Detailed Permissions by Feature');
      doc._rowEven = true;
      tableRow(['Feature', 'Super Admin', 'Controller', 'Archival User', 'HOD Viewer'], [CW*0.28, CW*0.18, CW*0.18, CW*0.18, CW*0.18], true);
      tableRow(['Master Import', 'Yes', 'Yes', 'No', 'No'], [CW*0.28, CW*0.18, CW*0.18, CW*0.18, CW*0.18]);
      tableRow(['Search Records', 'Yes (all depts)', 'Yes (all depts)', 'Yes (all depts)', 'Yes (own dept)'], [CW*0.28, CW*0.18, CW*0.18, CW*0.18, CW*0.18]);
      tableRow(['Archive Records', 'Yes', 'Yes', 'Yes', 'No'], [CW*0.28, CW*0.18, CW*0.18, CW*0.18, CW*0.18]);
      tableRow(['Download Attachments', 'Yes', 'Yes', 'Yes', 'Yes'], [CW*0.28, CW*0.18, CW*0.18, CW*0.18, CW*0.18]);
      tableRow(['Upload/Delete Attachments', 'Yes', 'Yes', 'Yes', 'No'], [CW*0.28, CW*0.18, CW*0.18, CW*0.18, CW*0.18]);
      tableRow(['Archive Log / Archived Records', 'Yes', 'Yes', 'Yes', 'Yes (own dept)'], [CW*0.28, CW*0.18, CW*0.18, CW*0.18, CW*0.18]);
      tableRow(['Reports & Audit Log', 'Yes', 'Yes', 'No', 'No'], [CW*0.28, CW*0.18, CW*0.18, CW*0.18, CW*0.18]);
      tableRow(['Department Management', 'Yes (full)', 'Add/Edit only', 'No', 'No'], [CW*0.28, CW*0.18, CW*0.18, CW*0.18, CW*0.18]);
      tableRow(['Archive Configuration', 'Yes (full)', 'Yes (full)', 'No', 'No'], [CW*0.28, CW*0.18, CW*0.18, CW*0.18, CW*0.18]);
      tableRow(['Review Flagged Records', 'Yes', 'Yes', 'No', 'No'], [CW*0.28, CW*0.18, CW*0.18, CW*0.18, CW*0.18]);
      tableRow(['User Management', 'Yes', 'No', 'No', 'No'], [CW*0.28, CW*0.18, CW*0.18, CW*0.18, CW*0.18]);
      tableRow(['Delete Departments/Records', 'Yes', 'No', 'No', 'No'], [CW*0.28, CW*0.18, CW*0.18, CW*0.18, CW*0.18]);
      doc.moveDown(0.6);

      infoBox(
        'DEPARTMENT ACCESS: Super Admins, Controller Admins, and Archival Users can search and archive ' +
        'across any department. HOD Viewers are locked to their own department and have read-only access — ' +
        'they can search and view records but cannot archive, upload documents, or flag records.'
      );

      // ── Section 2: Logging In ─────────────────────────────────────────────
      sectionHeader('2.  Logging In');

      body(
        'Open the Fintale Archive Vault URL in your browser. You will be redirected to the Login page ' +
        'if you are not already authenticated.'
      );

      subHeader('Steps to Log In');
      numberedList([
        'Enter your Username (e.g., admin, john_arch).',
        'Enter your Password.',
        'Click the "Sign In" button.',
        'On success, you will be taken to the Dashboard automatically.',
        'Your session lasts 8 hours. After that, you will be logged out automatically.'
      ]);

      infoBox(
        'SECURITY NOTE: Never share your credentials. The system logs every login action in the Audit Log. ' +
        'After 20 failed login attempts in 15 minutes, the login page will be rate-limited.'
      );

      subHeader('Forgot Password');
      body(
        'Contact your Super Admin to reset your password. There is no self-service password reset. ' +
        'The Super Admin can update your password from the User Management page.'
      );

      // ═══════════════════════════════════════════════════════════════════════
      // PAGE 3
      // ═══════════════════════════════════════════════════════════════════════
      doc.addPage();

      // ── Section 3: Dashboard ──────────────────────────────────────────────
      sectionHeader('3.  Dashboard Overview');

      body(
        'The Dashboard is your home screen. It gives you a real-time overview of the system status ' +
        'and quick access to the most-used actions.'
      );

      subHeader('Dashboard Widgets');
      bullet([
        'Total Records — Total master records uploaded into the system.',
        'Archived Today — Count of records processed for archival in the current day.',
        'Pending Archival — Records uploaded but not yet archived.',
        'Total Users (Super Admin only) — Count of all active system users.',
        'Recent Archive Activity — A table showing the latest 10 archive operations.',
        'Department Progress — Progress bars showing archive completion per department.',
        'Quick Actions — Shortcut buttons to Search & Archive, View Log, Import, and Reports.'
      ]);

      infoBox(
        'ROLE NOTE: HOD Viewers see a simplified dashboard with archive log statistics only. ' +
        'Super Admins see additional cards including total users and system-wide statistics.'
      );

      // ── Section 4: Master Import ──────────────────────────────────────────
      sectionHeader('4.  Master Import', ACCENT);

      body(
        'Master Import is the entry point for all records. A Controller Admin or Super Admin uploads an ' +
        'Excel (.xlsx or .xls) file containing master voucher/vendor records. These records become ' +
        'searchable for archival.'
      );

      subHeader('How to Upload a Master File');
      numberedList([
        'Navigate to "Master Import" in the sidebar.',
        'Click "Choose File" and select your Excel file.',
        'Click "Inspect Headers" to preview the columns in your file.',
        'If columns look correct, click "Upload" to import the records.',
        'The system will show an upload progress bar and confirm the number of records imported.',
        'Each upload creates a "batch" which can be locked or deleted by an admin.'
      ]);

      subHeader('Excel File Requirements');
      bullet([
        'Format: .xlsx or .xls',
        'Row 1 must be the header row (column names).',
        'Supported columns are mapped case-insensitively (e.g., "Voucher No", "VOUCHER NO", "voucher_no" all work).',
        'Mandatory field: at least one identifiable record column (e.g., Voucher No).',
        'Maximum file size: 50 MB.',
        'Blank rows are automatically skipped.'
      ]);

      subHeader('Managing Batches');
      bullet([
        'Each upload creates a Batch with a unique ID, filename, and record count.',
        'Lock a batch to prevent deletion — locked batches cannot be removed.',
        'Delete an unlocked batch to remove all its records from the system.',
        'You can inspect any batch to see the individual records it contains.'
      ]);

      infoBox(
        'BEST PRACTICE: Lock all batches once you\'ve confirmed the data is correct. ' +
        'This prevents accidental deletion and ensures data integrity.'
      );

      // ═══════════════════════════════════════════════════════════════════════
      // PAGE 4
      // ═══════════════════════════════════════════════════════════════════════
      doc.addPage();

      // ── Section 5: Search & Archive ───────────────────────────────────────
      sectionHeader('5.  Search & Archive', GREEN);

      body(
        'This is the core archival workflow. Users search for records from the master database, ' +
        'select them, and submit them for archival with additional details like box number, shelf, ' +
        'and remarks. Archival Users, Controller Admins, and Super Admins can work across any department.'
      );

      subHeader('Step-by-Step Archival Workflow');
      numberedList([
        'Go to "Search & Archive" in the sidebar.',
        'Select a Department from the first dropdown — filter fields will immediately update to show that department\'s configured columns.',
        'Use the department-specific search filters to find the records you want to archive.',
        'Select records using the checkboxes on the left.',
        'Fill in the archive details: Box Number, Shelf, Rack, Room, Remarks.',
        'Click "Archive Selected" to submit the records for archival.',
        'A confirmation dialog will appear showing all configured fields — review and confirm.',
        'On success, the records are moved to the Archive Log.'
      ]);

      subHeader('Cross-Department Archival');
      body(
        'Archival Users are not locked to their home department. When you select a different department ' +
        'from the Department dropdown, the header banner at the top of the page updates to show your ' +
        'active working department. All search results and archival operations apply to that selected ' +
        'department until you change it or leave the page.'
      );
      infoBox(
        'HEADER INDICATOR: The department chip in the top-right header (e.g., "Finance") always reflects ' +
        'your current working department. When you select "Incoming Quality" on the Search & Archive page, ' +
        'the chip changes to "Incoming Quality" immediately, confirming your active context.'
      );

      subHeader('Dynamic Search Filters');
      body(
        'Search filter fields are not fixed — they adapt to the selected department\'s configuration. ' +
        'When you pick a department, the text filter inputs change to match that department\'s configured ' +
        'search columns. For example:'
      );
      bullet([
        'Finance department shows: Voucher Number, GRN Number, Invoice Number, Vendor Name.',
        'Incoming Quality department shows: Inspection Report No., Job No., Vendor Name, PO Number, Customer Name, Project Name.',
        'Any other department shows filters matching its own Search & Log Columns configuration.',
        'If no columns are configured for a department, default filters (Voucher No., GRN No., Invoice No., Vendor Name) are shown.'
      ]);

      subHeader('Search Filters (Always Available)');
      bullet([
        'Department — Select which department\'s records to search (all roles except HOD Viewer).',
        'Document Type — Filter by document type (invoice, GRN, etc.).',
        'Financial Year — Filter records by financial year (e.g., 2024-25).',
        'Date Range — Start date / End date to narrow by transaction date.',
        'Status — Show Pending (unarchived) or All records.',
        'Department-specific text filters — Change dynamically when a department is selected (see above).'
      ]);

      subHeader('Archive Details (Required Fields)');
      doc._rowEven = true;
      tableRow(['Field', 'Description', 'Required'], [140, CW - 200, 60], true);
      tableRow(['Box Number', 'Physical box where the records are stored', 'Yes'], [140, CW - 200, 60]);
      tableRow(['Shelf', 'Shelf identifier within the storage room', 'No'], [140, CW - 200, 60]);
      tableRow(['Rack', 'Rack number on the shelf', 'No'], [140, CW - 200, 60]);
      tableRow(['Room', 'Storage room identifier', 'No'], [140, CW - 200, 60]);
      tableRow(['Remarks', 'Optional notes about the archival', 'No'], [140, CW - 200, 60]);
      doc.moveDown(0.6);

      infoBox(
        'NOTE: Once a record is archived, it becomes read-only in the archive log. ' +
        'Only Super Admins (or users with "archive edit" permission) can update archive location details.'
      );

      subHeader('Flagging for Review');
      body(
        'If you spot an issue with an archived record, you can flag it for review. ' +
        'A Controller Admin or Super Admin can then review and resolve the flag. ' +
        'Flagged records are highlighted in the archive log.'
      );

      // ═══════════════════════════════════════════════════════════════════════
      // PAGE 5
      // ═══════════════════════════════════════════════════════════════════════
      doc.addPage();

      // ── Section 6: Archive Log ────────────────────────────────────────────
      sectionHeader('6.  Archive Log');

      body(
        'The Archive Log is a complete, immutable history of all archival operations. ' +
        'Every time records are archived, an entry is created here. This log cannot be edited — ' +
        'it is a permanent audit trail.'
      );

      subHeader('What You Can See');
      bullet([
        'Date & Time of archival.',
        'Archived By — which user performed the action.',
        'Department — which department the records belong to.',
        'Voucher Number, Vendor Name, and other record details.',
        'Box Number, Shelf, Rack, Room — physical location of the records.',
        'Remarks — any notes recorded at the time of archival.',
        'Review Flag status — whether the entry has been flagged for review.'
      ]);

      subHeader('Filters Available');
      bullet([
        'Date range picker (from / to).',
        'Department filter (Super Admin sees all).',
        'Status filter: All, Flagged, Resolved.',
        'Search by voucher number or vendor name.',
        'Pagination for large datasets.'
      ]);

      subHeader('Actions Available by Role');
      doc._rowEven = true;
      tableRow(['Action', 'Who Can Do It'], [200, CW - 200], true);
      tableRow(['View archive log entries', 'All roles'], [200, CW - 200]);
      tableRow(['Flag an entry for review', 'All roles'], [200, CW - 200]);
      tableRow(['Resolve a review flag', 'Super Admin, Controller'], [200, CW - 200]);
      tableRow(['Update location (box/shelf)', 'Super Admin, authorized Archival Users'], [200, CW - 200]);
      tableRow(['Delete an archive entry', 'Super Admin only'], [200, CW - 200]);
      doc.moveDown(0.6);

      // ── Section 7: Archived Records ───────────────────────────────────────
      sectionHeader('7.  Archived Records');

      body(
        'The Archived Records page provides a browsable, filterable view of all records that have ' +
        'been archived. This is the "finished" view — records here have been fully processed.'
      );

      subHeader('Features');
      bullet([
        'Search by voucher number, vendor name, department, or date range.',
        'View all archive details including physical location.',
        'Download attached documents (scanned copies, invoices, etc.) if any.',
        'Export the list to Excel for reporting.',
        'Pagination for large record sets.'
      ]);

      infoBox(
        'DOCUMENTS: If scanned copies of vouchers were uploaded, a paperclip icon appears next to the record. ' +
        'Click it to view or download all attached files for that voucher.'
      );

      // ═══════════════════════════════════════════════════════════════════════
      // PAGE 6
      // ═══════════════════════════════════════════════════════════════════════
      doc.addPage();

      // ── Section 8: Reports ────────────────────────────────────────────────
      sectionHeader('8.  Reports', PURPLE);

      body(
        'The Reports module gives Super Admins and Controllers insight into archival activity, ' +
        'pending records, employee performance, and monthly trends. All reports can be exported as ' +
        'PDF or Excel.'
      );

      subHeader('Available Reports');

      doc.moveDown(0.3);
      doc.fontSize(10).fillColor(ACCENT).font('Helvetica-Bold').text('Monthly Archive Report', M + 8);
      doc.moveDown(0.1);
      doc.fontSize(9.5).fillColor(TEXT).font('Helvetica')
         .text('Shows month-by-month archival counts, department breakdown, and comparison with previous months. ' +
               'Useful for tracking SLA compliance and archival velocity.', M + 16, doc.y, { width: CW - 16 });
      doc.moveDown(0.5);

      doc.fontSize(10).fillColor(ACCENT).font('Helvetica-Bold').text('Pending Archival Report', M + 8);
      doc.moveDown(0.1);
      doc.fontSize(9.5).fillColor(TEXT).font('Helvetica')
         .text('Lists all master records that have been uploaded but not yet archived. ' +
               'Filter by department to assign workloads to archival staff.', M + 16, doc.y, { width: CW - 16 });
      doc.moveDown(0.5);

      doc.fontSize(10).fillColor(ACCENT).font('Helvetica-Bold').text('Remarks Report', M + 8);
      doc.moveDown(0.1);
      doc.fontSize(9.5).fillColor(TEXT).font('Helvetica')
         .text('Aggregates all remarks entered during archival. Useful for identifying recurring issues ' +
               'or special handling notes across departments.', M + 16, doc.y, { width: CW - 16 });
      doc.moveDown(0.5);

      doc.fontSize(10).fillColor(ACCENT).font('Helvetica-Bold').text('Employee Performance Report', M + 8);
      doc.moveDown(0.1);
      doc.fontSize(9.5).fillColor(TEXT).font('Helvetica')
         .text('Shows per-user archival counts over a selected period. Useful for performance reviews ' +
               'and workload distribution analysis. Exportable as a PDF with charts.', M + 16, doc.y, { width: CW - 16 });
      doc.moveDown(0.5);

      subHeader('Exporting Reports');
      bullet([
        'Click "Export PDF" to download the report as a formatted PDF document.',
        'Click "Export Excel" to download the data as an .xlsx spreadsheet.',
        'Apply filters (date range, department) before exporting to narrow the data.'
      ]);

      // ── Section 9: Audit Log ──────────────────────────────────────────────
      sectionHeader('9.  Audit Log', ORANGE);

      body(
        'The Audit Log is a complete, append-only trail of every significant action performed in the system. ' +
        'It records who did what, when, and from which IP address. This is used for security reviews, ' +
        'compliance audits, and investigation of discrepancies.'
      );

      subHeader('What Is Logged');
      bullet([
        'User logins and logouts (with IP address).',
        'Record archival submissions.',
        'Master file uploads and deletions.',
        'User creation, updates, and role changes.',
        'Department creation and updates.',
        'Archive configuration changes.',
        'Review flag creation and resolution.'
      ]);

      subHeader('Filters & Export');
      bullet([
        'Filter by date range, action type, and user.',
        'Export the full audit log as an Excel file for compliance reporting.',
        'Pagination support for large audit histories.'
      ]);

      infoBox(
        'COMPLIANCE: The Audit Log cannot be cleared or modified by any user role. ' +
        'It is designed to be a tamper-proof trail of all system activity.'
      );

      // ═══════════════════════════════════════════════════════════════════════
      // PAGE 7
      // ═══════════════════════════════════════════════════════════════════════
      doc.addPage();

      // ── Section 10: User Management ───────────────────────────────────────
      sectionHeader('10.  User Management', PRIMARY);

      body(
        'Only Super Admins can access User Management. This section allows you to create new users, ' +
        'update their details, assign roles, and manage access permissions.'
      );

      subHeader('Creating a New User');
      numberedList([
        'Go to "User Management" in the sidebar.',
        'Click the "Add User" button.',
        'Fill in: Full Name, Username, Password, Role, Department.',
        'Click "Create User" to save.',
        'The new user can immediately log in with the provided credentials.'
      ]);

      subHeader('User Fields');
      doc._rowEven = true;
      tableRow(['Field', 'Description'], [160, CW - 160], true);
      tableRow(['Full Name', 'Display name shown throughout the app'], [160, CW - 160]);
      tableRow(['Username', 'Login ID — must be unique, no spaces'], [160, CW - 160]);
      tableRow(['Password', 'Minimum 8 characters; bcrypt-hashed on save'], [160, CW - 160]);
      tableRow(['Role', 'super_admin / controller_admin / archival_user / hod_viewer'], [160, CW - 160]);
      tableRow(['Department', 'Which department the user belongs to'], [160, CW - 160]);
      tableRow(['Archive Edit Permission', 'Allow archival_user to edit archive location fields'], [160, CW - 160]);
      tableRow(['Status', 'Active or Inactive (inactive users cannot log in)'], [160, CW - 160]);
      doc.moveDown(0.6);

      subHeader('Disabling a User');
      body(
        'To temporarily block access without deleting the account, toggle the user\'s status to Inactive. ' +
        'The user will be immediately unable to log in, but all their historical archive records are preserved.'
      );

      // ── Section 11: Department Management ────────────────────────────────
      sectionHeader('11.  Department Management', PRIMARY);

      body(
        'Departments segment the organization into units for archival purposes. ' +
        'Each user belongs to one department, and non-admin roles can only see records from their department.'
      );

      subHeader('Managing Departments');
      numberedList([
        'Go to "Departments" in the sidebar.',
        'Click "Add Department" to create a new one.',
        'Provide a Name and an optional Code (short identifier).',
        'Click Save. The department is immediately available for user assignment and archival.',
        'Edit an existing department\'s name or code using the pencil icon.',
        'Departments with assigned users or records cannot be deleted.'
      ]);

      infoBox(
        'PLANNING TIP: Create all departments before creating users. ' +
        'A well-structured department hierarchy makes reports and filtering much more useful.'
      );

      // ═══════════════════════════════════════════════════════════════════════
      // PAGE 8
      // ═══════════════════════════════════════════════════════════════════════
      doc.addPage();

      // ── Section 12: Archive Configuration ────────────────────────────────
      sectionHeader('12.  Archive Configuration', PRIMARY);

      body(
        'Archive Configuration lets Super Admins fully customize the archival workflow per department. ' +
        'Each department can have its own set of archive form fields, search columns, and predefined remarks, ' +
        'allowing departments with unique record types (e.g., Finance vs. Incoming Quality) to have ' +
        'completely tailored workflows.'
      );

      subHeader('Three Configuration Tabs');
      doc._rowEven = true;
      tableRow(['Tab', 'What It Controls'], [180, CW - 180], true);
      tableRow(['Archive Form Fields', 'Which fields appear on the archival confirmation form when a user archives a record'], [180, CW - 180]);
      tableRow(['Search & Log Columns', 'Which columns appear in Search & Archive results and the Archive Log for this department'], [180, CW - 180]);
      tableRow(['Predefined Remarks', 'Quick-select remark options shown to users during archival'], [180, CW - 180]);
      doc.moveDown(0.6);

      subHeader('Setting Up Archive Form Fields');
      numberedList([
        'Go to "Archive Config" in the sidebar.',
        'Select the Department from the left sidebar.',
        'On the "Archive Form Fields" tab, click "+ Add Field".',
        'Choose a field from the "Field" dropdown — this lists all standard master record columns.',
        'To use a field NOT in the standard list, select "Custom field key..." from the dropdown. ' +
           'A text input will appear — type your custom field key (e.g., customer_name, project_name, batch_no).',
        'Fill in the "Display Label" — this is the human-readable name shown on the form (e.g., "Customer Name").',
        'Choose the field Type: text, number, date, or select.',
        'Check "Required" if the field must be filled before archiving.',
        'Use the up/down arrows to reorder fields.',
        'Click "Save" when done.'
      ]);

      infoBox(
        'CUSTOM FIELD KEYS: When you select "Custom field key..." from the Field dropdown, a text box ' +
        'appears for you to type any key name (e.g., customer_name, project_code, inspection_rating). ' +
        'Use lowercase_with_underscores format. Custom keys allow departments to track information unique ' +
        'to their workflow that does not map to standard finance columns.'
      );

      subHeader('Setting Up Search & Log Columns');
      body(
        'The Search & Log Columns tab controls what columns appear in the Search & Archive results table ' +
        'and the Archive Log for a given department. These columns also drive the dynamic filter inputs ' +
        'shown when a user selects that department on the Search & Archive page.'
      );
      numberedList([
        'Switch to the "Search & Log Columns" tab.',
        'Click "+ Add Column" to add a column.',
        'Pick the Field from the dropdown (or choose "Custom field key..." for non-standard fields).',
        'Set the Column Header — the label shown in the results table (e.g., "Inspection Report No.").',
        'Reorder columns using the up/down arrows — order determines left-to-right column order.',
        'Click "Save" to apply. Changes are reflected in Search & Archive immediately.'
      ]);

      subHeader('Predefined Remarks');
      body(
        'Predefined remarks are quick-select options shown to users when archiving a record. ' +
        'Instead of typing a remark each time, users can click a pre-built phrase. ' +
        'Remarks are global (shared across all departments).'
      );
      bullet([
        'Type a remark in the input box and press "Add" or Enter.',
        'Remarks appear as buttons in the archival confirmation dialog.',
        'Delete any remark by clicking the trash icon next to it.',
        'You can still type a free-form remark even if predefined ones exist.'
      ]);

      infoBox(
        'LIVE EFFECT: Archive Config changes take effect immediately for all users. ' +
        'Existing archived records retain their original field data — only new archival operations ' +
        'use the updated configuration. Search filter inputs on the Search & Archive page update ' +
        'as soon as the Search & Log Columns are saved.'
      );

      // ── Section 13: Tips & Best Practices ────────────────────────────────
      sectionHeader('13.  Tips & Best Practices');

      subHeader('For Archival Users');
      bullet([
        'Always select the correct Department first — filter fields and record context depend on it.',
        'Watch the header chip to confirm which department you are currently working in.',
        'Always double-check the Box Number before archiving — it\'s the primary physical locator.',
        'Use the Remarks field to note anything unusual (e.g., "damaged cover", "duplicate voucher").',
        'If you\'re unsure about a record, flag it for review rather than archiving incorrectly.',
        'Use the department-specific search fields for fastest lookup (e.g., "Inspection Report No." for IQ).',
        'Archive in batches by box — select all records going into the same box at once.',
        'When switching between departments, the page clears all active filters automatically — start fresh.'
      ]);

      subHeader('For Controller Admins');
      bullet([
        'Lock master batches immediately after verifying the upload — prevents accidental deletion.',
        'Run the Pending Archival Report weekly to track backlog.',
        'Use the Employee Performance Report monthly to balance workload.',
        'Export the Monthly Report and share with HODs for progress visibility.'
      ]);

      subHeader('For Super Admins');
      bullet([
        'Set up Departments and Archive Config before onboarding archival users.',
        'Configure both "Archive Form Fields" and "Search & Log Columns" for every department — these drive the dynamic filters users see.',
        'Use "Custom field key..." in Archive Config to add department-specific fields not in the standard list (e.g., customer_name, project_code).',
        'Use lowercase_with_underscores for custom field key names for consistency.',
        'Review the Audit Log weekly for any unexpected activity.',
        'Keep user roles as restrictive as possible — grant archive edit only when needed.',
        'Test the full workflow with a sample Excel file before rolling out to teams.',
        'Regular exports of the Audit Log serve as an additional compliance backup.'
      ]);

      // ═══════════════════════════════════════════════════════════════════════
      // PAGE 9
      // ═══════════════════════════════════════════════════════════════════════
      doc.addPage();

      // ── Section 14: FAQ & Troubleshooting ────────────────────────────────
      sectionHeader('14.  Troubleshooting & FAQ');

      const faqs = [
        {
          q: 'I can\'t log in — it says "Invalid credentials".',
          a: 'Double-check your username and password. Passwords are case-sensitive. If you\'re sure the credentials are correct, your account may be inactive. Contact your Super Admin to check your account status.'
        },
        {
          q: 'My Excel file won\'t upload — what format is required?',
          a: 'The file must be .xlsx or .xls format. Ensure row 1 contains the column headers. Maximum file size is 50 MB. Files with merged cells or complex formatting may cause issues — use a clean, flat table structure.'
        },
        {
          q: 'I want to archive records for a different department — how do I switch?',
          a: 'If your role is Archival User, Controller Admin, or Super Admin, simply select the target department from the Department dropdown at the top of the Search & Archive page. The header chip will update to confirm your active department, and filter fields will change to match that department\'s configuration. HOD Viewers cannot switch departments.'
        },
        {
          q: 'The search filter fields changed after I selected a department — is that normal?',
          a: 'Yes, this is by design. Each department has its own set of configured search columns. When you select a department, the text filter inputs update to match those columns. For example, selecting "Incoming Quality" shows filters like "Inspection Report No." and "Job No." instead of the Finance defaults. If a department has no search columns configured, default filters are shown.'
        },
        {
          q: 'I accidentally archived the wrong records — can I undo it?',
          a: 'Archive entries are immutable. You cannot undo an archival. However, a Super Admin can delete the archive entry. Flag the entry for review immediately so a Super Admin can assess and correct it.'
        },
        {
          q: 'The search returns no results even though I know the records exist.',
          a: 'Check that you are searching in the right department. Make sure the record\'s status is "Pending" (not already archived). Try clearing all filters and searching again with just the voucher number.'
        },
        {
          q: 'The PDF/Excel report export is empty.',
          a: 'Make sure the selected date range covers the period you\'re interested in. If filtering by department, ensure there is data for that department. Try exporting without filters first to confirm data exists.'
        },
        {
          q: 'An HOD Viewer says they can\'t archive a record from the Search page.',
          a: 'HOD Viewers have read-only access to the Search & Archive page. They can search records and view details but the Archive and Flag buttons are intentionally hidden for their role. Only Super Admin, Controller Admin, and Archival User roles can archive records.'
        },
        {
          q: 'How do I change a user\'s password?',
          a: 'A Super Admin can update any user\'s password from User Management → Edit User. Users cannot change their own passwords through the UI — it must be done by a Super Admin.'
        },
        {
          q: 'My session expired — how long does a session last?',
          a: 'Sessions are JWT-based and last 8 hours. After expiry, you will be automatically redirected to the login page. Simply log in again — your data is not affected.'
        },
        {
          q: 'Can two users archive the same record simultaneously?',
          a: 'The system does not prevent this explicitly. However, once a record is archived, it is removed from the search results. Coordinate with your team to avoid duplication, especially on large import batches.'
        }
      ];

      faqs.forEach(({ q, a }, i) => {
        if (doc.y > doc.page.height - 120) doc.addPage();
        doc.moveDown(0.5);
        const qy = doc.y;
        doc.rect(M, qy, CW, 18).fill('#eff6ff');
        doc.fontSize(10).fillColor(ACCENT).font('Helvetica-Bold')
           .text(`Q${i + 1}:  ${q}`, M + 8, qy + 4, { width: CW - 16 });
        doc.y = qy + 22;
        doc.fontSize(9.5).fillColor(TEXT).font('Helvetica')
           .text(`A:  ${a}`, M + 8, doc.y, { width: CW - 16, lineGap: 2 });
        doc.moveDown(0.2);
      });

      // ── Final Page: Contact / Support ─────────────────────────────────────
      doc.addPage();
      doc.rect(0, 0, W, 140).fill(PRIMARY);
      doc.fontSize(22).fillColor(WHITE).font('Helvetica-Bold')
         .text('Need Further Help?', M, 50, { width: CW, align: 'center' });
      doc.fontSize(11).fillColor('#93c5fd').font('Helvetica')
         .text('Contact your Super Admin or visit www.fintale.io for support.', M, 90, { width: CW, align: 'center' });

      doc.y = 170;
      doc.fontSize(11).fillColor(TEXT).font('Helvetica-Bold').text('Quick Reference — Keyboard & UI Tips', M);
      doc.moveDown(0.4);
      bullet([
        'Use Tab to move between form fields quickly.',
        'Press Enter on most forms to submit.',
        'Tables are sortable — click column headers where available.',
        'All dates are shown in your local timezone.',
        'The sidebar shows only the pages accessible to your role.',
        'Toast notifications (top-right) confirm every action — watch for red (error) vs green (success).',
        'Use the browser\'s Print function (Ctrl+P) on any page for a clean printout — the sidebar and header are hidden in print mode.'
      ]);

      doc.moveDown(1.2);
      doc.rect(M, doc.y, CW, 1).fill(BORDER);
      doc.moveDown(0.8);
      doc.fontSize(9).fillColor(MUTED).font('Helvetica').text(
        `Fintale Archive Vault — User Guide — Generated ${new Date().toLocaleDateString('en-IN', { dateStyle: 'long' })}` +
        `\nFor the latest version of this guide, use the "Download Guide" button inside the application.` +
        `\n© ${new Date().getFullYear()} Fintale. All rights reserved.`,
        M, doc.y, { width: CW, align: 'center', lineGap: 3 }
      );

      // ── Finalize ──────────────────────────────────────────────────────────
      doc.flushPages();
      pageFooter();
      doc.end();

    } catch (err) {
      reject(err);
    }
  });
}

/**
 * GET /api/guide/pdf
 * Streams the user guide PDF to the client.
 */
async function downloadGuidePdf(req, res) {
  try {
    const pdfBuffer = await generateUserGuidePdf();
    const filename = `Fintale-Archive-Vault-User-Guide.pdf`;
    res.set({
      'Content-Type': 'application/pdf',
      'Content-Disposition': `attachment; filename="${filename}"`,
      'Content-Length': pdfBuffer.length
    });
    res.send(pdfBuffer);
  } catch (err) {
    console.error('Guide PDF generation error:', err);
    res.status(500).json({ success: false, message: 'Failed to generate user guide PDF.' });
  }
}

module.exports = { downloadGuidePdf };
