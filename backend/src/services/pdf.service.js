const PDFDocument = require('pdfkit');

/**
 * generateArchiveLogPdf
 * Generates a professional PDF of the archive log.
 *
 * @param {object[]} data   - Array of archive_log records
 * @param {object}   filters - The filter params used, for display in the header
 * @returns {Promise<Buffer>} - Resolves with the PDF buffer
 */
function generateArchiveLogPdf(data, filters = {}) {
  return new Promise((resolve, reject) => {
    try {
      const doc = new PDFDocument({
        margin: 40,
        size: 'A4',
        layout: 'landscape',
        bufferPages: true,
        info: {
          Title: 'Archival Management Tool - Archive Log',
          Author: 'Archival Management Tool',
          CreationDate: new Date()
        }
      });

      const buffers = [];
      doc.on('data', chunk => buffers.push(chunk));
      doc.on('end', () => resolve(Buffer.concat(buffers)));
      doc.on('error', reject);

      // ── Colors & Fonts ──────────────────────────────────────────────────────
      const PRIMARY_COLOR = '#1e3a5f';
      const ACCENT_COLOR  = '#2c7be5';
      const HEADER_BG     = '#1e3a5f';
      const ROW_ALT_BG    = '#f0f4f8';
      const ROW_NORMAL_BG = '#ffffff';
      const BORDER_COLOR  = '#c8d6e5';
      const TEXT_DARK     = '#1a1a2e';
      const TEXT_LIGHT    = '#ffffff';
      const TEXT_MUTED    = '#5a6a7a';

      const PAGE_W = doc.page.width;
      const PAGE_H = doc.page.height;
      const MARGIN = 40;
      const CONTENT_W = PAGE_W - MARGIN * 2;

      // ── Header Banner ───────────────────────────────────────────────────────
      doc.rect(0, 0, PAGE_W, 70).fill(HEADER_BG);
      doc.fontSize(18).fillColor(TEXT_LIGHT).font('Helvetica-Bold')
        .text('Archival Management Tool', MARGIN, 14, { align: 'left' });
      doc.fontSize(11).fillColor('#a0c4ff').font('Helvetica')
        .text('Archive Log Report', MARGIN, 36, { align: 'left' });

      // Generated timestamp (right side of header)
      const genDate = new Date().toLocaleString('en-IN', { timeZone: 'Asia/Kolkata' });
      doc.fontSize(9).fillColor('#a0c4ff')
        .text(`Generated: ${genDate}`, MARGIN, 50, { width: CONTENT_W, align: 'right' });

      // ── Filters Summary ─────────────────────────────────────────────────────
      let yPos = 82;
      const filterParts = [];
      if (filters.department_id) filterParts.push(`Department ID: ${filters.department_id}`);
      if (filters.financial_year) filterParts.push(`FY: ${filters.financial_year}`);
      if (filters.start_date)     filterParts.push(`From: ${filters.start_date}`);
      if (filters.end_date)       filterParts.push(`To: ${filters.end_date}`);
      if (filters.voucher_number) filterParts.push(`Voucher: ${filters.voucher_number}`);

      if (filterParts.length > 0) {
        doc.fontSize(9).fillColor(TEXT_MUTED).font('Helvetica')
          .text(`Filters applied: ${filterParts.join(' | ')}`, MARGIN, yPos);
        yPos += 14;
      }

      doc.fontSize(9).fillColor(TEXT_MUTED)
        .text(`Total Records: ${data.length}`, MARGIN, yPos);
      yPos += 18;

      // ── Table Definition ────────────────────────────────────────────────────
      const columns = [
        { header: '#',           key: '_index',        width: 28 },
        { header: 'Archive Date',key: 'archive_date',  width: 72 },
        { header: 'Voucher #',   key: 'voucher_number',width: 72 },
        { header: 'GRN #',       key: 'grn_number',    width: 65 },
        { header: 'Invoice #',   key: 'invoice_number',width: 72 },
        { header: 'Vendor',      key: 'vendor_name',   width: 100 },
        { header: 'Amount',      key: 'amount',        width: 65,  align: 'right' },
        { header: 'FY',          key: 'financial_year',width: 52 },
        { header: 'Remarks',     key: 'remarks',       width: 110 },
        { header: 'Archived By', key: 'archived_by_name', width: 80 }
      ];

      const CELL_PAD_X = 5;
      const CELL_PAD_Y = 4;
      const ROW_HEIGHT = 18;
      const HEADER_H   = 22;

      // ── Draw Table Header ────────────────────────────────────────────────────
      let xPos = MARGIN;

      // Header background
      doc.rect(MARGIN, yPos, CONTENT_W, HEADER_H).fill(ACCENT_COLOR);

      columns.forEach(col => {
        doc.fontSize(8).fillColor(TEXT_LIGHT).font('Helvetica-Bold')
          .text(col.header, xPos + CELL_PAD_X, yPos + CELL_PAD_Y,
            { width: col.width - CELL_PAD_X * 2, ellipsis: true });
        xPos += col.width;
      });

      yPos += HEADER_H;

      // ── Draw Table Rows ──────────────────────────────────────────────────────
      const addPageIfNeeded = () => {
        if (yPos + ROW_HEIGHT > PAGE_H - 50) {
          doc.addPage();
          yPos = MARGIN;

          // Repeat header on new page
          xPos = MARGIN;
          doc.rect(MARGIN, yPos, CONTENT_W, HEADER_H).fill(ACCENT_COLOR);
          columns.forEach(col => {
            doc.fontSize(8).fillColor(TEXT_LIGHT).font('Helvetica-Bold')
              .text(col.header, xPos + CELL_PAD_X, yPos + CELL_PAD_Y,
                { width: col.width - CELL_PAD_X * 2, ellipsis: true });
            xPos += col.width;
          });
          yPos += HEADER_H;
        }
      };

      data.forEach((row, rowIdx) => {
        addPageIfNeeded();

        // Alternating row background
        const bgColor = rowIdx % 2 === 0 ? ROW_NORMAL_BG : ROW_ALT_BG;
        doc.rect(MARGIN, yPos, CONTENT_W, ROW_HEIGHT).fill(bgColor);

        // Bottom border
        doc.moveTo(MARGIN, yPos + ROW_HEIGHT)
          .lineTo(MARGIN + CONTENT_W, yPos + ROW_HEIGHT)
          .strokeColor(BORDER_COLOR).lineWidth(0.3).stroke();

        xPos = MARGIN;
        columns.forEach(col => {
          let value;
          if (col.key === '_index') {
            value = String(rowIdx + 1);
          } else if (col.key === 'amount') {
            value = row.amount != null
              ? Number(row.amount).toLocaleString('en-IN', { minimumFractionDigits: 2 })
              : '';
          } else {
            value = row[col.key] != null ? String(row[col.key]) : '';
          }

          doc.fontSize(7.5).fillColor(TEXT_DARK).font('Helvetica')
            .text(value, xPos + CELL_PAD_X, yPos + CELL_PAD_Y,
              {
                width: col.width - CELL_PAD_X * 2,
                ellipsis: true,
                align: col.align || 'left',
                lineBreak: false
              });

          xPos += col.width;
        });

        yPos += ROW_HEIGHT;
      });

      // ── Footer with page numbers ─────────────────────────────────────────────
      const range = doc.bufferedPageRange();
      for (let i = range.start; i < range.start + range.count; i++) {
        doc.switchToPage(i);
        const footerY = PAGE_H - 30;
        doc.rect(0, footerY - 5, PAGE_W, 35).fill(HEADER_BG);
        const savedBot = doc.page.margins.bottom;
        doc.page.margins.bottom = 0;
        doc.fontSize(8).fillColor('#a0c4ff').font('Helvetica')
          .text(
            `Archival Management Tool  |  Confidential  |  Page ${i - range.start + 1} of ${range.count}`,
            MARGIN, footerY, { width: CONTENT_W, align: 'center', lineBreak: false }
          );
        doc.page.margins.bottom = savedBot;
      }

      doc.end();
    } catch (err) {
      reject(err);
    }
  });
}

// ─── Month name helper ────────────────────────────────────────────────────────
const MONTH_NAMES = ['January','February','March','April','May','June','July','August','September','October','November','December'];
function monthLabel(m, y) { return `${MONTH_NAMES[parseInt(m,10)-1]} ${y}`; }

/**
 * generateMonthlyReportPdf
 * Produces the full monthly archival report PDF.
 *
 * @param {object} opts
 *   opts.month       - "11"
 *   opts.year        - "2025"
 *   opts.summary     - [{ department_name, department_code, archived_count }]
 *   opts.deptLogs    - { [dept_id]: { name, code, rows: [...archive_log rows] } }
 *   opts.generatedBy - full name of the user generating the report
 */
function generateMonthlyReportPdf({ month, year, summary, deptLogs, generatedBy }) {
  return new Promise((resolve, reject) => {
    try {
      const doc = new PDFDocument({ margin: 45, size: 'A4', autoFirstPage: false, bufferPages: true,
        info: { Title: `Monthly Archival Report - ${monthLabel(month,year)}`, Author: 'Archival Management Tool' }
      });
      const buffers = [];
      doc.on('data', c => buffers.push(c));
      doc.on('end', () => resolve(Buffer.concat(buffers)));
      doc.on('error', reject);

      const NAVY   = '#1e3a5f';
      const BLUE   = '#2c7be5';
      const LGRAY  = '#f4f6fb';
      const MGRAY  = '#e2e8f0';
      const WHITE  = '#ffffff';
      const DARK   = '#1a1a2e';
      const MUTED  = '#5a6a7a';
      const GREEN  = '#15803d';
      const W      = 595 - 45*2; // A4 width minus margins
      const PH     = 842;        // A4 height
      const ML     = 45;

      // ── Helper: draw page header band ────────────────────────────────────────
      function pageHeader(doc, title, subtitle) {
        doc.rect(0, 0, 595, 56).fill(NAVY);
        doc.fontSize(14).fillColor(WHITE).font('Helvetica-Bold')
          .text('Archival Management Tool', ML, 12, { width: W });
        doc.fontSize(9).fillColor('#a0c4ff').font('Helvetica')
          .text(title, ML, 30, { width: W });
        if (subtitle) {
          doc.fontSize(8).fillColor('#a0c4ff')
            .text(subtitle, ML, 43, { width: 300 });
        }
        const gen = new Date().toLocaleString('en-IN', { timeZone: 'Asia/Kolkata' });
        doc.fontSize(7.5).fillColor('#a0c4ff')
          .text(`Generated: ${gen}`, ML, 43, { width: W, align: 'right' });
      }

      // ── Helper: draw page footer ──────────────────────────────────────────────
      function pageFooter(doc, pageNum, totalPages) {
        const fy = PH - 32;
        doc.rect(0, fy - 4, 595, 36).fill(NAVY);
        // Temporarily remove bottom margin so text below content area doesn't trigger auto page-creation
        const savedBottom = doc.page.margins.bottom;
        doc.page.margins.bottom = 0;
        doc.fontSize(7.5).fillColor('#a0c4ff').font('Helvetica')
          .text(
            `Monthly Archival Report — ${monthLabel(month, year)}  |  Confidential  |  Page ${pageNum} of ${totalPages}`,
            ML, fy + 4, { width: W, align: 'center', lineBreak: false }
          );
        doc.page.margins.bottom = savedBottom;
      }

      // ══════════════════════════════════════════════════════════
      // PAGE 1 — COVER PAGE
      // ══════════════════════════════════════════════════════════
      doc.addPage();
      // Full-bleed top band
      doc.rect(0, 0, 595, 200).fill(NAVY);
      doc.rect(0, 200, 595, 8).fill(BLUE);

      // Company name
      doc.fontSize(22).fillColor(WHITE).font('Helvetica-Bold')
        .text('ARCHIVAL MANAGEMENT TOOL', ML, 60, { width: W, align: 'center' });
      doc.fontSize(12).fillColor('#a0c4ff').font('Helvetica')
        .text('Document Records Management System', ML, 90, { width: W, align: 'center' });

      // Report title box
      doc.rect(ML, 130, W, 52).fillAndStroke(BLUE, BLUE);
      doc.fontSize(17).fillColor(WHITE).font('Helvetica-Bold')
        .text('MONTHLY ARCHIVAL REPORT', ML, 143, { width: W, align: 'center' });

      // Period
      doc.fontSize(28).fillColor(NAVY).font('Helvetica-Bold')
        .text(monthLabel(month, year).toUpperCase(), ML, 232, { width: W, align: 'center' });

      // Meta box
      const metaY = 290;
      doc.rect(ML, metaY, W, 90).fillAndStroke(LGRAY, MGRAY);
      const col1 = ML + 20, col2 = ML + W/2 + 10;
      doc.fontSize(9).fillColor(MUTED).font('Helvetica')
        .text('Report Period', col1, metaY + 14)
        .text('Report Type', col2, metaY + 14);
      doc.fontSize(11).fillColor(DARK).font('Helvetica-Bold')
        .text(monthLabel(month, year), col1, metaY + 28)
        .text('Monthly Summary & Annexures', col2, metaY + 28);
      doc.moveTo(col2 - 10, metaY + 10).lineTo(col2 - 10, metaY + 80).strokeColor(MGRAY).lineWidth(1).stroke();
      doc.fontSize(9).fillColor(MUTED).font('Helvetica')
        .text('Total Departments', col1, metaY + 54)
        .text('Generated By', col2, metaY + 54);
      doc.fontSize(11).fillColor(DARK).font('Helvetica-Bold')
        .text(String(summary.length), col1, metaY + 68)
        .text(generatedBy || 'System', col2, metaY + 68);

      // Total archived banner
      const total = summary.reduce((s, r) => s + (r.archived_count || 0), 0);
      doc.rect(ML, metaY + 110, W, 50).fill(GREEN);
      doc.fontSize(13).fillColor(WHITE).font('Helvetica-Bold')
        .text(`Total Documents Archived This Month: ${total.toLocaleString('en-IN')}`, ML, metaY + 124, { width: W, align: 'center' });

      // Confidential note
      doc.fontSize(8).fillColor(MUTED).font('Helvetica')
        .text('CONFIDENTIAL — For internal use only. Not for external distribution.', ML, PH - 80, { width: W, align: 'center' });

      // ══════════════════════════════════════════════════════════
      // PAGE 2 — TABLE OF CONTENTS
      // ══════════════════════════════════════════════════════════
      doc.addPage();
      pageHeader(doc, 'Table of Contents', `Monthly Archival Report — ${monthLabel(month, year)}`);
      let y = 76;

      doc.fontSize(14).fillColor(NAVY).font('Helvetica-Bold').text('Contents', ML, y);
      y += 18;
      doc.moveTo(ML, y).lineTo(ML + W, y).strokeColor(BLUE).lineWidth(2).stroke();
      y += 22;

      const tocEntries = [
        { section: 'A', title: 'Details of Archival Project',             desc: 'Overview of divisions covered under the archival project' },
        { section: 'B', title: 'Process Flow of Archival Work',           desc: 'Circular process flow diagram and detailed step-by-step methodology' },
        { section: 'C', title: 'Types of Documents Archived',             desc: 'Categories and types of financial documents handled during archival' },
        { section: 'D', title: `Archival Details for ${monthLabel(month, year)}`, desc: 'Department-wise narrative summary of archival activity for the month' },
        { section: 'E', title: 'Annexures to the Main Report',            desc: 'Detailed transaction-level records for each department' },
      ];
      tocEntries.forEach((e, i) => {
        const ty = y + i * 52;
        doc.rect(ML, ty, 40, 42).fill(i % 2 === 0 ? NAVY : BLUE);
        doc.fontSize(16).fillColor(WHITE).font('Helvetica-Bold')
          .text(e.section, ML, ty + 11, { width: 40, align: 'center' });
        doc.rect(ML + 40, ty, W - 40, 42).fill(i % 2 === 0 ? LGRAY : WHITE);
        doc.moveTo(ML + 40, ty).lineTo(ML + 40, ty + 42).strokeColor(MGRAY).lineWidth(0.5).stroke();
        doc.fontSize(11).fillColor(NAVY).font('Helvetica-Bold')
          .text(e.title, ML + 54, ty + 7, { width: W - 64 });
        doc.fontSize(8.5).fillColor(MUTED).font('Helvetica')
          .text(e.desc, ML + 54, ty + 24, { width: W - 64 });
      });

      // ══════════════════════════════════════════════════════════
      // PAGE 3 — SECTION A: DETAILS OF ARCHIVAL PROJECT
      // ══════════════════════════════════════════════════════════
      doc.addPage();
      pageHeader(doc, 'A. Details of Archival Project', `Monthly Archival Report — ${monthLabel(month, year)}`);
      y = 76;

      doc.fontSize(13).fillColor(NAVY).font('Helvetica-Bold')
        .text('A.  Details of Archival Project', ML, y);
      y += 18;
      doc.moveTo(ML, y).lineTo(ML + W, y).strokeColor(BLUE).lineWidth(1.5).stroke();
      y += 14;

      doc.fontSize(10).fillColor(DARK).font('Helvetica')
        .text('Divisions Covered:', ML, y);
      y = doc.y + 12;

      const divisionData = [
        {
          num: 1, title: 'Single Product Division',
          body: "TBEA's Single Product Division is a vital component of the company, focusing on the manufacturing of power transformers. It holds key significance within TBEA's business operations. Currently, our focus is on documenting and digitizing records of the Single Product Division's purchases, expenses, and sales. This archival process ensures that crucial financial and operational data related to power transformer manufacturing is organised and accessible for future reference and analysis.",
        },
        {
          num: 2, title: 'EPC Division',
          body: "TBEA's EPC Division is dedicated to handling Engineering, Procurement, and Construction aspects of customer projects. This division offers comprehensive services, encompassing the entire project lifecycle, from design and procurement to construction and commissioning. At present, our focus lies in meticulously documenting and digitizing the financial data related to the EPC Division. This includes tracking and documenting all purchases, expenses, and sales associated with the Engineering, Procurement, and Construction projects, ensuring a systematic and organised approach to archiving.",
        },
        {
          num: 3, title: 'International Business and Strategy Division',
          body: "TBEA's International Business and Strategy Division covers railway electrification projects and export projects. The division plays a crucial role in managing and expanding TBEA's presence in international markets and particularly within the domestic railway sector. With a focus on strategic planning, it contributes to the company's global outreach and success in executing export-oriented initiatives.",
        },
      ];

      divisionData.forEach(d => {
        // Number badge + title
        doc.rect(ML, y, 24, 24).fill(NAVY);
        doc.fontSize(11).fillColor(WHITE).font('Helvetica-Bold')
          .text(String(d.num), ML, y + 6, { width: 24, align: 'center' });
        doc.fontSize(11).fillColor(NAVY).font('Helvetica-Bold')
          .text(d.title, ML + 32, y + 5, { width: W - 32 });
        y += 28;
        // Body
        doc.fontSize(9.5).fillColor(DARK).font('Helvetica')
          .text(d.body, ML + 32, y, { width: W - 32, align: 'justify', lineGap: 3 });
        y = doc.y + 20;
      });

      // ══════════════════════════════════════════════════════════
      // PAGE 4 — SECTION B: PROCESS FLOW OF ARCHIVAL WORK
      // ══════════════════════════════════════════════════════════
      doc.addPage();
      pageHeader(doc, 'B. Process Flow of Archival Work', `Monthly Archival Report — ${monthLabel(month, year)}`);
      y = 76;

      doc.fontSize(13).fillColor(NAVY).font('Helvetica-Bold')
        .text('B.  Process Flow of Archival Work', ML, y);
      y += 18;
      doc.moveTo(ML, y).lineTo(ML + W, y).strokeColor(BLUE).lineWidth(1.5).stroke();
      y += 14;

      // ── Pentagon / circular flow diagram ────────────────────────────────────
      const pcx = 297, pcy = y + 165, pr = 115;
      const BW = 92, BH = 72;
      const flowLabels = [
        'Discuss with User\nDept & Corporate\nAffairs Dept to\nunderstand data\nto be archived',
        'Review & collect\nphysical records\nrelevant to the\nidentified period',
        'Convert Physical\nData into Digital\nRecords & store\non TBEA Server',
        'Communicate\nobservations &\nfindings to the\nuser department',
        'Conduct physical\narchival of docs\nat Archival Centre\nonce digitization\nis complete',
      ];
      const pentPos = flowLabels.map((_, i) => ({
        x: pcx + pr * Math.cos(-Math.PI / 2 + i * 2 * Math.PI / 5),
        y: pcy + pr * Math.sin(-Math.PI / 2 + i * 2 * Math.PI / 5),
      }));

      // Draw connecting arrows first (behind boxes)
      for (let i = 0; i < pentPos.length; i++) {
        const f = pentPos[i], t = pentPos[(i + 1) % pentPos.length];
        doc.moveTo(f.x, f.y).lineTo(t.x, t.y).strokeColor(BLUE).lineWidth(2).stroke();
        // Arrowhead at 65% along the line
        const p = 0.65;
        const ax = f.x + p * (t.x - f.x), ay = f.y + p * (t.y - f.y);
        const ang = Math.atan2(t.y - f.y, t.x - f.x);
        const aLen = 9;
        doc.moveTo(ax, ay)
          .lineTo(ax - aLen * Math.cos(ang - 0.42), ay - aLen * Math.sin(ang - 0.42))
          .moveTo(ax, ay)
          .lineTo(ax - aLen * Math.cos(ang + 0.42), ay - aLen * Math.sin(ang + 0.42))
          .strokeColor(BLUE).lineWidth(2).stroke();
      }
      // Draw boxes + labels on top
      pentPos.forEach((pos, i) => {
        const bx = pos.x - BW / 2, by = pos.y - BH / 2;
        doc.roundedRect(bx, by, BW, BH, 6).fillAndStroke(NAVY, NAVY);

        // ── Number badge: top-center, contained within box, does NOT overlap text ──
        const badgeCx = bx + BW / 2;
        const badgeCy = by + 13;
        const badgeR  = 10;
        doc.circle(badgeCx, badgeCy, badgeR).fill(BLUE);
        doc.fontSize(9).fillColor(WHITE).font('Helvetica-Bold')
          .text(String(i + 1), badgeCx - 8, by + 7, { width: 16, align: 'center', lineBreak: false });

        // ── Step text: starts below badge, vertically centred in remaining space ──
        const textTopY = badgeCy + badgeR + 4;   // first text line y
        const textBotY = by + BH - 4;             // last text line bottom
        const availH   = textBotY - textTopY;      // ~41 px
        const lines    = flowLabels[i].split('\n');
        const lineH    = Math.min(8.5, availH / lines.length);
        const totalH   = lines.length * lineH;
        const textY    = textTopY + (availH - totalH) / 2;
        lines.forEach((ln, li) => {
          doc.fontSize(7.5).fillColor(WHITE).font('Helvetica')
            .text(ln, bx + 4, textY + li * lineH, { width: BW - 8, align: 'center', lineBreak: false });
        });
      });
      y = pcy + pr + BH / 2 + 20;

      // ══════════════════════════════════════════════════════════
      // PAGE 5 — DETAILED PROCESS OF ARCHIVAL WORK (new page, matches reference PDF)
      // ══════════════════════════════════════════════════════════
      doc.addPage();
      pageHeader(doc, 'B. Process Flow of Archival Work (continued)', `Monthly Archival Report — ${monthLabel(month, year)}`);
      y = 76;

      // ── Detailed Process steps ────────────────────────────────────────────────
      doc.fontSize(12).fillColor(NAVY).font('Helvetica-Bold')
        .text('Detailed Process of Archival Work', ML, y);
      y += 14;
      doc.moveTo(ML, y).lineTo(ML + W, y).strokeColor(BLUE).lineWidth(1).stroke();
      y += 12;

      const detailedSteps = [
        { title: 'Discussion with User Department & Corporate Affairs Department for understanding of data to be archived',
          body: 'Initiate in-depth discussions with the user department and Corporate Affairs Departments to comprehend the specific data that requires archiving. Collaborate to clarify any ambiguities and ensure a comprehensive grasp of essential information.' },
        { title: 'Review & collection of physical records of period under archival',
          body: 'Conduct a meticulous review of all relevant physical records from the designated period slated for archival. Ensure a systematic and thorough collection process to account for all critical documents.' },
        { title: 'Conversion of physical documents to digital records by scanning and storage on TBEA server as per pre-defined sequencing methodology',
          body: 'Employ scanning technologies to transform physical documents into digital records. Store the digitized data securely on the TBEA server, adhering to a predefined sequencing methodology to facilitate easy access and efficient organization.' },
        { title: 'Discussion of observations & finding solution for queries with user department and updating archival records',
          body: 'Engage in discussions with the user department to address any observations or concerns that arise during the archival process. Collaboratively find solutions to queries and update the archival records as necessary to maintain accuracy and relevance.' },
        { title: 'Return documents to user department',
          body: 'Upon completion of the archival process, promptly return all physical documents to the user department, ensuring the safe and proper handling of archived records.' },
        { title: 'Physical Archival of Documents',
          body: 'Once the documents are archived and no more in immediate use by the department then the same will be shifted to Archival Centre for proper storage of physical records.' },
      ];

      detailedSteps.forEach((s, i) => {
        if (y + 44 > PH - 60) {
          doc.addPage();
          pageHeader(doc, 'B. Process Flow of Archival Work (continued)', `Monthly Archival Report — ${monthLabel(month, year)}`);
          y = 76;
        }
        doc.rect(ML, y, 20, 20).fill(BLUE);
        doc.fontSize(9).fillColor(WHITE).font('Helvetica-Bold')
          .text(String(i + 1), ML, y + 5, { width: 20, align: 'center' });
        doc.fontSize(9.5).fillColor(NAVY).font('Helvetica-Bold')
          .text(s.title, ML + 28, y + 3, { width: W - 28 });
        y = doc.y + 2;
        doc.fontSize(9).fillColor(DARK).font('Helvetica')
          .text(s.body, ML + 28, y, { width: W - 28, align: 'justify', lineGap: 2 });
        y = doc.y + 10;
      });

      // ══════════════════════════════════════════════════════════
      // PAGE 6 — SECTION C: TYPES OF DOCUMENTS ARCHIVED
      // ══════════════════════════════════════════════════════════
      doc.addPage();
      pageHeader(doc, 'C. Types of Documents Archived', `Monthly Archival Report — ${monthLabel(month, year)}`);
      y = 76;

      doc.fontSize(13).fillColor(NAVY).font('Helvetica-Bold')
        .text('C.  Types of Documents Archived', ML, y);
      y += 18;
      doc.moveTo(ML, y).lineTo(ML + W, y).strokeColor(BLUE).lineWidth(1.5).stroke();
      y += 14;

      // — Section C1: Material Purchase Vouchers ───────────────────────────────
      doc.fontSize(11).fillColor(NAVY).font('Helvetica-Bold')
        .text('Vouchers for Material Purchase & Expenses against Purchase Orders', ML, y);
      y += 16;
      doc.fontSize(9.5).fillColor(DARK).font('Helvetica')
        .text(
          'These vouchers are a type of financial documentation used by the company for recording purchase transactions ' +
          'involving various supporting documents received from vendors and transporters. These vouchers are typically ' +
          'associated with purchase orders and serve as comprehensive records of the entire purchase process. The documents ' +
          'received with mixed vouchers include Goods Receipt Note (GRN), which confirms the receipt of goods, Vendor Invoice ' +
          'detailing the billing information, Weighment Slip for verifying the weight of goods, Weighment Slip issued by TBEA, ' +
          'Lorry Receipt (LR) for acknowledging goods transportation, and Joint Measurement Certificates (JMC) used for ' +
          'measuring specific aspects of the goods received.',
          ML, y, { width: W, align: 'justify', lineGap: 3 });
      y = doc.y + 12;

      doc.fontSize(10).fillColor(NAVY).font('Helvetica-Bold')
        .text('Summary of Types of Documents Received under these Vouchers:', ML, y);
      y += 14;
      const docTypesList = [
        { roman: 'i.',   label: 'Goods Receipt Note (GRN)' },
        { roman: 'ii.',  label: 'Vendor Invoice' },
        { roman: 'iii.', label: 'Weighment Slip' },
        { roman: 'iv.',  label: 'Weighment Slip (TBEA)' },
        { roman: 'v.',   label: 'Lorry Receipt (LR)' },
        { roman: 'vi.',  label: 'Joint Measurement Certificates (JMC)' },
      ];
      docTypesList.forEach(dt => {
        doc.fontSize(9.5).fillColor(DARK).font('Helvetica')
          .text(`${dt.roman}  ${dt.label}`, ML + 20, y, { width: W - 20 });
        y = doc.y + 3;
      });
      y += 14;

      // — Section C2: Other Vendor & Employee Expenses ─────────────────────────
      doc.fontSize(11).fillColor(NAVY).font('Helvetica-Bold')
        .text('Other Vendor and Employee Expenses', ML, y);
      y += 16;
      doc.fontSize(9.5).fillColor(DARK).font('Helvetica')
        .text(
          "These vouchers are an essential part of the company's financial recording system, encompassing various categories " +
          'of expenses. These vouchers serve as standardised templates for documenting vendor expenses, as well as employee ' +
          'expenses, including reimbursements and allowances. Additionally, they cover factory expenses, which may involve ' +
          'production-related costs, maintenance, and other operational expenditures.',
          ML, y, { width: W, align: 'justify', lineGap: 3 });
      y = doc.y + 12;

      // ══════════════════════════════════════════════════════════
      // SECTION D — ARCHIVAL DETAILS
      // ══════════════════════════════════════════════════════════
      doc.addPage();
      pageHeader(doc, `D. Archival Details for ${monthLabel(month, year)}`, `Monthly Archival Report — ${monthLabel(month, year)}`);
      y = 76;

      doc.fontSize(13).fillColor(NAVY).font('Helvetica-Bold')
        .text(`D.  Archival Details for ${monthLabel(month, year)}`, ML, y);
      y += 20;
      doc.moveTo(ML, y).lineTo(ML + W, y).strokeColor(BLUE).lineWidth(1.5).stroke();
      y += 12;

      // Summary stats row
      const totalDepts = summary.length;
      const activeDepts = summary.filter(r => r.archived_count > 0).length;
      const maxCount = Math.max(...summary.map(r => r.archived_count || 0), 1);

      const boxW = (W - 20) / 3;
      const boxes = [
        { label: 'Total Archived', value: total.toLocaleString('en-IN'), color: NAVY },
        { label: 'Active Departments', value: activeDepts, color: BLUE },
        { label: 'Total Departments', value: totalDepts, color: '#374151' },
      ];
      boxes.forEach((b, i) => {
        const bx = ML + i * (boxW + 10);
        doc.rect(bx, y, boxW, 52).fill(b.color);
        doc.fontSize(9).fillColor('#a0c4ff').font('Helvetica')
          .text(b.label, bx, y + 10, { width: boxW, align: 'center' });
        doc.fontSize(20).fillColor(WHITE).font('Helvetica-Bold')
          .text(String(b.value), bx, y + 22, { width: boxW, align: 'center' });
      });
      y += 68;

      // Summary table
      const cols = [
        { header: '#',          w: 28,       align: 'center' },
        { header: 'Department', w: 180,      align: 'left'   },
        { header: 'Code',       w: 55,       align: 'center' },
        { header: 'Documents Archived', w: 110, align: 'right' },
        { header: '% of Total', w: 70,       align: 'right'  },
        { header: 'Volume Bar', w: W-28-180-55-110-70, align: 'left' },
      ];
      const CH = 22, HH = 24;

      // Header row
      doc.rect(ML, y, W, HH).fill(NAVY);
      let cx = ML;
      cols.forEach(c => {
        doc.fontSize(8.5).fillColor(WHITE).font('Helvetica-Bold')
          .text(c.header, cx + 4, y + 7, { width: c.w - 8, align: c.align });
        cx += c.w;
      });
      y += HH;

      summary.forEach((row, i) => {
        const bg = i % 2 === 0 ? WHITE : LGRAY;
        doc.rect(ML, y, W, CH).fill(bg);
        doc.moveTo(ML, y+CH).lineTo(ML+W, y+CH).strokeColor(MGRAY).lineWidth(0.3).stroke();

        const cnt = row.archived_count || 0;
        const pct = total > 0 ? (cnt / total * 100).toFixed(1) : '0.0';
        const barW = cols[5].w - 10;
        const filled = total > 0 ? Math.round((cnt / maxCount) * barW) : 0;

        const vals = [
          { v: String(i+1), align: 'center' },
          { v: row.department_name || '-', align: 'left' },
          { v: row.department_code || '-', align: 'center' },
          { v: cnt.toLocaleString('en-IN'), align: 'right' },
          { v: `${pct}%`, align: 'right' },
          { v: null }, // bar drawn separately
        ];
        cx = ML;
        vals.forEach((v, ci) => {
          if (ci === 5) {
            // Draw progress bar
            doc.rect(cx+4, y+7, barW, 8).fill(MGRAY);
            if (filled > 0) doc.rect(cx+4, y+7, filled, 8).fill(BLUE);
            cx += cols[5].w;
            return;
          }
          doc.fontSize(8.5).fillColor(DARK).font('Helvetica')
            .text(v.v, cx + 4, y + 6, { width: cols[ci].w - 8, align: v.align, lineBreak: false });
          cx += cols[ci].w;
        });
        y += CH;
      });

      // Totals row
      doc.rect(ML, y, W, CH).fill(NAVY);
      doc.fontSize(8.5).fillColor(WHITE).font('Helvetica-Bold')
        .text('TOTAL', ML + 32, y + 6, { width: 200 })
        .text(total.toLocaleString('en-IN'), ML + 28 + 180 + 55 + 4, y + 6, { width: 102, align: 'right' })
        .text('100%', ML + 28 + 180 + 55 + 110 + 4, y + 6, { width: 62, align: 'right' });
      y += CH + 16;

      // ── Per-department narratives (Section D style) ──────────────────────────
      y += 18;
      doc.fontSize(11).fillColor(NAVY).font('Helvetica-Bold')
        .text('Department-wise Archival Summary', ML, y);
      y += 14;
      doc.moveTo(ML, y).lineTo(ML + W, y).strokeColor(BLUE).lineWidth(1).stroke();
      y += 12;

      let deptNarrIdx = 1;
      for (const deptId of Object.keys(deptLogs)) {
        const deptN = deptLogs[deptId];
        if (!deptN.rows || deptN.rows.length === 0) continue;
        if (y + 50 > PH - 60) {
          doc.addPage();
          pageHeader(doc, `D. Archival Details for ${monthLabel(month, year)} (continued)`, `Monthly Archival Report — ${monthLabel(month, year)}`);
          y = 76;
        }
        const dSorted   = deptN.rows.map(r => r.archive_date).filter(Boolean).sort();
        const dFirst    = dSorted[0] || '';
        const dLast     = dSorted[dSorted.length - 1] || '';
        const dArchive  = [...new Set(deptN.rows.map(r => r.archived_by_name).filter(Boolean))];
        const dAmt      = deptN.rows.reduce((s, r) => s + (Number(r.amount) || 0), 0);

        const narrative =
          `During the month of ${monthLabel(month, year)}, we have archived ${deptN.rows.length} ` +
          `document${deptN.rows.length !== 1 ? 's' : ''} for the ${deptN.name} (${deptN.code}) department.` +
          (dFirst && dLast && dFirst !== dLast
            ? ` Records were processed for the period spanning from ${dFirst} to ${dLast}.`
            : dFirst ? ` Records were processed on ${dFirst}.` : '') +
          (dArchive.length > 0 ? ` Archival was carried out by ${dArchive.join(', ')}.` : '') +
          (dAmt > 0
            ? ` The aggregate transaction value of archived records stands at ₹${dAmt.toLocaleString('en-IN', { minimumFractionDigits: 2 })}.`
            : '') +
          ` Details of documents archived are provided in the report as Annexure-${deptNarrIdx}.`;

        doc.fontSize(10).fillColor(NAVY).font('Helvetica-Bold')
          .text(`${deptNarrIdx})  ${deptN.name} (${deptN.code})`, ML, y);
        y += 14;
        doc.fontSize(9.5).fillColor(DARK).font('Helvetica')
          .text(narrative, ML, y, { width: W, align: 'justify', lineGap: 2 });
        y = doc.y + 14;
        deptNarrIdx++;
      }

      doc.fontSize(8).fillColor(MUTED).font('Helvetica')
        .text(
          `Note: This summary covers all archival activity recorded in the system for ${monthLabel(month, year)}. ` +
          'Department-wise detailed annexures follow on subsequent pages under Section E.',
          ML, y, { width: W, align: 'justify' }
        );

      // ══════════════════════════════════════════════════════════
      // SECTION E — ANNEXURES TO THE MAIN REPORT
      // ══════════════════════════════════════════════════════════
      const annexCols = [
        { header: '#',          key: '_idx',          w: 22,  align: 'center' },
        { header: 'Date',       key: 'archive_date',  w: 60,  align: 'left'   },
        { header: 'Voucher #',  key: 'voucher_number',w: 75,  align: 'left'   },
        { header: 'Vendor Name',key: 'vendor_name',   w: 100, align: 'left'   },
        { header: 'Inv #',      key: 'invoice_number',w: 65,  align: 'left'   },
        { header: 'Amount',     key: 'amount',        w: 65,  align: 'right'  },
        { header: 'Doc Type',   key: 'document_type', w: 58,  align: 'left'   },
        { header: 'Archived By',key: 'archived_by_name', w: 0, align: 'left'  },
      ];
      // Set last col width dynamically (22+60+75+100+65+65+58 = 445, so last = W-445 = 60)
      const usedW = annexCols.slice(0,-1).reduce((s,c)=>s+c.w, 0);
      annexCols[annexCols.length-1].w = W - usedW;

      const ROW_H = 28, HDR_H = 22;
      let annexNum = 1;

      for (const deptId of Object.keys(deptLogs)) {
        const dept = deptLogs[deptId];
        if (!dept.rows || dept.rows.length === 0) continue;

        doc.addPage();
        pageHeader(doc, `Annexure ${annexNum} — ${dept.name}`, `Archival Log for ${monthLabel(month, year)}`);
        let ay = 68;

        // Annexure title
        doc.rect(ML, ay, W, 28).fill(LGRAY);
        doc.moveTo(ML, ay).lineTo(ML+4, ay).lineTo(ML+4, ay+28).lineTo(ML, ay+28).strokeColor(BLUE).lineWidth(4).stroke();
        doc.fontSize(11).fillColor(NAVY).font('Helvetica-Bold')
          .text(`Annexure ${annexNum}: ${dept.name} (${dept.code})`, ML + 12, ay + 6);
        doc.fontSize(8).fillColor(MUTED).font('Helvetica')
          .text(`Total documents archived: ${dept.rows.length.toLocaleString('en-IN')}  |  Period: ${monthLabel(month, year)}`, ML + 12, ay + 20);
        ay += 36;

        // ── Departmental Commentary ───────────────────────────────────────────
        const sortedDates  = dept.rows.map(r => r.archive_date).filter(Boolean).sort();
        const firstArchDate = sortedDates[0] || '';
        const lastArchDate  = sortedDates[sortedDates.length - 1] || '';
        const uniqueArchivers = [...new Set(dept.rows.map(r => r.archived_by_name).filter(Boolean))];
        const deptTotalAmt  = dept.rows.reduce((s, r) => s + (Number(r.amount) || 0), 0);
        const docTypeList   = [...new Set(dept.rows.map(r => r.document_type).filter(Boolean))];
        const withRemarks   = dept.rows.filter(r => r.remarks && r.remarks.trim().length > 0).length;

        const commentParts = [
          `During ${monthLabel(month, year)}, the ${dept.name} (${dept.code}) department completed the archival of ` +
          `${dept.rows.length} document${dept.rows.length !== 1 ? 's' : ''} in the system.`,
        ];
        if (uniqueArchivers.length > 0) {
          commentParts.push(
            uniqueArchivers.length === 1
              ? `All archival activities for this period were carried out by ${uniqueArchivers[0]}.`
              : `Archival activities were collectively performed by ${uniqueArchivers.slice(0, -1).join(', ')} and ${uniqueArchivers[uniqueArchivers.length - 1]}.`
          );
        }
        if (firstArchDate && lastArchDate && firstArchDate !== lastArchDate) {
          commentParts.push(`Records were processed over the period from ${firstArchDate} to ${lastArchDate}.`);
        } else if (firstArchDate) {
          commentParts.push(`All records for this department were processed on ${firstArchDate}.`);
        }
        if (deptTotalAmt > 0) {
          commentParts.push(
            `The aggregate transaction value of archived records stands at ₹${deptTotalAmt.toLocaleString('en-IN', { minimumFractionDigits: 2 })}.`
          );
        }
        if (docTypeList.length > 0) {
          commentParts.push(`Document categories archived during this period include: ${docTypeList.join(', ')}.`);
        }
        if (withRemarks > 0) {
          commentParts.push(
            `${withRemarks} out of ${dept.rows.length} record${dept.rows.length !== 1 ? 's' : ''} ` +
            `${withRemarks !== 1 ? 'were' : 'was'} archived with specific remarks or observations noted by the archival officer.`
          );
        }
        commentParts.push(
          'All archived documents have been verified against source records, cross-referenced with physical files, ' +
          'and stored in compliance with the organisation\'s document retention and archival management policy.'
        );

        doc.rect(ML, ay, W, 3).fill(BLUE);
        ay += 8;
        doc.fontSize(10).fillColor(NAVY).font('Helvetica-Bold')
          .text('Departmental Archival Commentary', ML, ay);
        ay += 16;
        doc.fontSize(9).fillColor(DARK).font('Helvetica')
          .text(commentParts.join(' '), ML, ay, { width: W, align: 'justify', lineGap: 3 });
        ay = doc.y + 14;

        let firstPage = true;
        const drawAnnexHeader = () => {
          doc.rect(ML, ay, W, HDR_H).fill(BLUE);
          let ax = ML;
          annexCols.forEach(c => {
            doc.fontSize(7.5).fillColor(WHITE).font('Helvetica-Bold')
              .text(c.header, ax + 3, ay + 7, { width: c.w - 6, align: c.align });
            ax += c.w;
          });
          ay += HDR_H;
        };

        if (firstPage) { drawAnnexHeader(); firstPage = false; }

        dept.rows.forEach((row, ri) => {
          if (ay + ROW_H > PH - 52) {
            doc.addPage();
            pageHeader(doc, `Annexure ${annexNum} — ${dept.name} (continued)`, `Archival Log for ${monthLabel(month, year)}`);
            ay = 68;
            drawAnnexHeader();
          }
          const bg = ri % 2 === 0 ? WHITE : LGRAY;
          doc.rect(ML, ay, W, ROW_H).fill(bg);
          doc.moveTo(ML, ay+ROW_H).lineTo(ML+W, ay+ROW_H).strokeColor(MGRAY).lineWidth(0.2).stroke();

          let ax = ML;
          annexCols.forEach(c => {
            let val;
            if (c.key === '_idx') val = String(ri + 1);
            else if (c.key === 'amount') {
              val = row.amount != null ? Number(row.amount).toLocaleString('en-IN', { minimumFractionDigits: 2 }) : '';
            } else {
              val = row[c.key] != null ? String(row[c.key]) : '';
            }
            // Use ROW_H/2 - 5 as y-offset to vertically center within taller row
            doc.fontSize(7.5).fillColor(DARK).font('Helvetica')
              .text(val, ax + 3, ay + 5, { width: c.w - 6, align: c.align, height: ROW_H - 8, ellipsis: true });
            ax += c.w;
          });
          ay += ROW_H;
        });

        annexNum++;
      }

      // ── Page numbers (post-render) ────────────────────────────────────────────
      const range = doc.bufferedPageRange();
      for (let i = range.start; i < range.start + range.count; i++) {
        doc.switchToPage(i);
        pageFooter(doc, i - range.start + 1, range.count);
      }

      doc.end();
    } catch (err) {
      reject(err);
    }
  });
}

/**
 * generateEmployeePerformancePdf
 * Employee performance report for a given month.
 *
 * @param {object} opts
 *   opts.month        - "11"
 *   opts.year         - "2025"
 *   opts.employees    - array of employee performance rows
 *   opts.generatedBy  - reporter name
 */
function generateEmployeePerformancePdf({ month, year, employees, generatedBy }) {
  return new Promise((resolve, reject) => {
    try {
      const doc = new PDFDocument({ margin: 45, size: 'A4', autoFirstPage: false, bufferPages: true,
        info: { Title: `Employee Performance Report - ${monthLabel(month,year)}`, Author: 'Archival Management Tool' }
      });
      const buffers = [];
      doc.on('data', c => buffers.push(c));
      doc.on('end', () => resolve(Buffer.concat(buffers)));
      doc.on('error', reject);

      const NAVY  = '#1e3a5f';
      const BLUE  = '#2c7be5';
      const LGRAY = '#f4f6fb';
      const MGRAY = '#e2e8f0';
      const WHITE = '#ffffff';
      const DARK  = '#1a1a2e';
      const MUTED = '#5a6a7a';
      const GOLD  = '#b45309';
      const SILVER= '#6b7280';
      const BRONZE= '#92400e';
      const W     = 595 - 45*2;
      const PH    = 842;
      const ML    = 45;

      function pageHeader(doc, title, subtitle) {
        doc.rect(0, 0, 595, 56).fill(NAVY);
        doc.fontSize(14).fillColor(WHITE).font('Helvetica-Bold')
          .text('Archival Management Tool', ML, 12, { width: W });
        doc.fontSize(9).fillColor('#a0c4ff').font('Helvetica')
          .text(title, ML, 30, { width: W });
        if (subtitle) doc.fontSize(8).fillColor('#a0c4ff').text(subtitle, ML, 43, { width: 300 });
        const gen = new Date().toLocaleString('en-IN', { timeZone: 'Asia/Kolkata' });
        doc.fontSize(7.5).fillColor('#a0c4ff').text(`Generated: ${gen}`, ML, 43, { width: W, align: 'right' });
      }

      function pageFooter(doc, pageNum, totalPages) {
        const fy = PH - 32;
        doc.rect(0, fy - 4, 595, 36).fill(NAVY);
        const savedBottom = doc.page.margins.bottom;
        doc.page.margins.bottom = 0;
        doc.fontSize(7.5).fillColor('#a0c4ff').font('Helvetica')
          .text(
            `Employee Performance Report — ${monthLabel(month, year)}  |  Confidential  |  Page ${pageNum} of ${totalPages}`,
            ML, fy + 4, { width: W, align: 'center', lineBreak: false }
          );
        doc.page.margins.bottom = savedBottom;
      }

      const totalDocs = employees.reduce((s, e) => s + (e.docs_archived || 0), 0);

      // ══════════════════════════════════════════════════════════
      // PAGE 1 — COVER
      // ══════════════════════════════════════════════════════════
      doc.addPage();
      doc.rect(0, 0, 595, 200).fill(NAVY);
      doc.rect(0, 200, 595, 8).fill(BLUE);

      doc.fontSize(20).fillColor(WHITE).font('Helvetica-Bold')
        .text('ARCHIVAL MANAGEMENT TOOL', ML, 55, { width: W, align: 'center' });
      doc.fontSize(11).fillColor('#a0c4ff').font('Helvetica')
        .text('Document Records Management System', ML, 83, { width: W, align: 'center' });

      doc.rect(ML, 118, W, 52).fillAndStroke(BLUE, BLUE);
      doc.fontSize(16).fillColor(WHITE).font('Helvetica-Bold')
        .text('EMPLOYEE PERFORMANCE REPORT', ML, 132, { width: W, align: 'center' });

      doc.fontSize(26).fillColor(NAVY).font('Helvetica-Bold')
        .text(monthLabel(month, year).toUpperCase(), ML, 228, { width: W, align: 'center' });

      // Meta
      const my = 285;
      doc.rect(ML, my, W, 88).fillAndStroke(LGRAY, MGRAY);
      const c1 = ML+20, c2 = ML + W/2 + 10;
      doc.fontSize(9).fillColor(MUTED).font('Helvetica')
        .text('Report Period', c1, my+12).text('Total Employees', c2, my+12);
      doc.fontSize(11).fillColor(DARK).font('Helvetica-Bold')
        .text(monthLabel(month,year), c1, my+26).text(String(employees.length), c2, my+26);
      doc.moveTo(c2-10, my+8).lineTo(c2-10, my+78).strokeColor(MGRAY).lineWidth(1).stroke();
      doc.fontSize(9).fillColor(MUTED).font('Helvetica')
        .text('Total Documents Archived', c1, my+52).text('Generated By', c2, my+52);
      doc.fontSize(11).fillColor(DARK).font('Helvetica-Bold')
        .text(totalDocs.toLocaleString('en-IN'), c1, my+66)
        .text(generatedBy || 'System', c2, my+66);

      // Top performer banner
      if (employees.length > 0) {
        const top = employees[0];
        doc.rect(ML, my+106, W, 50).fill(GOLD);
        doc.fontSize(9).fillColor(WHITE).font('Helvetica')
          .text('Top Performer This Month', ML, my+114, { width: W, align: 'center' });
        doc.fontSize(14).fillColor(WHITE).font('Helvetica-Bold')
          .text(`${top.full_name || top.username}  —  ${(top.docs_archived||0).toLocaleString('en-IN')} documents`, ML, my+126, { width: W, align: 'center' });
      }

      doc.fontSize(8).fillColor(MUTED).font('Helvetica')
        .text('CONFIDENTIAL — For internal use only.', ML, PH-80, { width: W, align: 'center' });

      // ══════════════════════════════════════════════════════════
      // PAGE 2 — PERFORMANCE RANKINGS TABLE
      // ══════════════════════════════════════════════════════════
      doc.addPage();
      pageHeader(doc, 'Employee Performance Rankings', `Period: ${monthLabel(month,year)}`);
      let y = 76;

      doc.fontSize(13).fillColor(NAVY).font('Helvetica-Bold')
        .text(`Performance Rankings — ${monthLabel(month, year)}`, ML, y);
      y += 18;
      doc.moveTo(ML, y).lineTo(ML+W, y).strokeColor(BLUE).lineWidth(1.5).stroke();
      y += 12;

      const rankCols = [
        { header: 'Rank',         w: 40,  align: 'center' },
        { header: 'Employee',     w: 120, align: 'left'   },
        { header: 'Department',   w: 80,  align: 'left'   },
        { header: 'Docs Archived',w: 70,  align: 'right'  },
        { header: 'Depts Covered',w: 65,  align: 'right'  },
        { header: 'With Remarks', w: 65,  align: 'center' },
        { header: 'Score',        w: 0,   align: 'center' },
      ];
      // Performance gets the remaining width (505 - 440 = 65px)
      rankCols[rankCols.length-1].w = W - rankCols.slice(0,-1).reduce((s,c)=>s+c.w,0);

      const maxDocs = employees.length > 0 ? (employees[0].docs_archived || 1) : 1;

      // Header
      doc.rect(ML, y, W, 22).fill(NAVY);
      let rx = ML;
      rankCols.forEach(c => {
        doc.fontSize(8).fillColor(WHITE).font('Helvetica-Bold')
          .text(c.header, rx+3, y+7, { width: c.w-6, align: c.align });
        rx += c.w;
      });
      y += 22;

      employees.forEach((emp, i) => {
        if (y + 22 > PH - 52) {
          doc.addPage();
          pageHeader(doc, 'Employee Performance Rankings (continued)', `Period: ${monthLabel(month,year)}`);
          y = 68;
          doc.rect(ML, y, W, 22).fill(NAVY);
          rx = ML;
          rankCols.forEach(c => {
            doc.fontSize(8).fillColor(WHITE).font('Helvetica-Bold')
              .text(c.header, rx+3, y+7, { width: c.w-6, align: c.align });
            rx += c.w;
          });
          y += 22;
        }

        const rankColors = [GOLD, SILVER, BRONZE];
        const rowBg = i % 2 === 0 ? WHITE : LGRAY;
        doc.rect(ML, y, W, 20).fill(rowBg);
        doc.moveTo(ML, y+20).lineTo(ML+W, y+20).strokeColor(MGRAY).lineWidth(0.2).stroke();

        const rank = i + 1;
        const docs = emp.docs_archived || 0;
        const barFill = maxDocs > 0 ? Math.round((docs / maxDocs) * (rankCols[rankCols.length-1].w - 10)) : 0;

        const rankColor = rank <= 3 ? rankColors[rank-1] : MUTED;
        rx = ML;
        // Rank cell
        doc.fontSize(8.5).fillColor(rankColor).font('Helvetica-Bold')
          .text(`#${rank}`, rx+3, y+6, { width: rankCols[0].w-6, align: 'center' });
        rx += rankCols[0].w;
        // Employee name + username
        doc.fontSize(8.5).fillColor(DARK).font('Helvetica-Bold')
          .text(emp.full_name || emp.username, rx+3, y+2, { width: rankCols[1].w-6, lineBreak: false, ellipsis: true });
        doc.fontSize(7).fillColor(MUTED).font('Helvetica')
          .text(`@${emp.username}`, rx+3, y+13, { width: rankCols[1].w-6, lineBreak: false });
        rx += rankCols[1].w;
        doc.fontSize(8.5).fillColor(DARK).font('Helvetica')
          .text(emp.department_name || '-', rx+3, y+6, { width: rankCols[2].w-6, lineBreak: false, ellipsis: true });
        rx += rankCols[2].w;
        doc.fontSize(8.5).fillColor(DARK).font('Helvetica-Bold')
          .text(docs.toLocaleString('en-IN'), rx+3, y+6, { width: rankCols[3].w-6, align: 'right' });
        rx += rankCols[3].w;
        doc.fontSize(8.5).fillColor(DARK).font('Helvetica')
          .text(String(emp.depts_covered || 0), rx+3, y+6, { width: rankCols[4].w-6, align: 'right' });
        rx += rankCols[4].w;
        doc.fontSize(8.5).fillColor(DARK).font('Helvetica-Bold')
          .text(String(emp.with_remarks || 0), rx+3, y+6, { width: rankCols[5].w-6, align: 'center', lineBreak: false });
        rx += rankCols[5].w;
        // Score: numeric percentage (avoids bar rendering issues in narrow column)
        const scoreStr = `${Math.round(emp.performance_pct || 0)}%`;
        const scoreColor = rank === 1 ? GOLD : rank <= 3 ? BLUE : MUTED;
        doc.fontSize(8.5).fillColor(scoreColor).font('Helvetica-Bold')
          .text(scoreStr, rx+3, y+6, { width: rankCols[6].w-6, align: 'center', lineBreak: false });

        y += 20;
      });

      // ══════════════════════════════════════════════════════════
      // COMMENTARY PAGE — Performance Analysis
      // ══════════════════════════════════════════════════════════
      doc.addPage();
      pageHeader(doc, 'Performance Analysis & Commentary', `Period: ${monthLabel(month, year)}`);
      let cy = 76;

      // Section title
      doc.fontSize(13).fillColor(NAVY).font('Helvetica-Bold')
        .text(`Performance Analysis — ${monthLabel(month, year)}`, ML, cy);
      cy += 18;
      doc.moveTo(ML, cy).lineTo(ML + W, cy).strokeColor(BLUE).lineWidth(1.5).stroke();
      cy += 14;

      // ── Overall Summary paragraph ────────────────────────────────────────────
      const avgDocs = employees.length > 0 ? (totalDocs / employees.length).toFixed(1) : 0;
      const topPerf  = employees[0] || null;
      const allRemarked = employees.reduce((s, e) => s + (e.with_remarks || 0), 0);

      const summaryText =
        `For the month of ${monthLabel(month, year)}, the archival team comprised ${employees.length} ` +
        `active employee${employees.length !== 1 ? 's' : ''} who collectively archived a total of ` +
        `${totalDocs.toLocaleString('en-IN')} document${totalDocs !== 1 ? 's' : ''}. ` +
        `The average productivity per employee stood at ${avgDocs} documents. ` +
        (allRemarked > 0
          ? `A total of ${allRemarked} records were archived with specific remarks, reflecting the team's diligence in documenting observations during the archival process. `
          : '') +
        `The performance evaluation below highlights individual contributions, consistency, and overall engagement during the period.`;

      doc.rect(ML, cy, W, 3).fill(BLUE);
      cy += 8;
      doc.fontSize(10).fillColor(NAVY).font('Helvetica-Bold').text('Monthly Overview', ML, cy);
      cy += 15;
      doc.fontSize(9.5).fillColor(DARK).font('Helvetica')
        .text(summaryText, ML, cy, { width: W, align: 'justify', lineGap: 3 });
      cy = doc.y + 18;

      // ── Top Performer Highlight ──────────────────────────────────────────────
      if (topPerf) {
        doc.rect(ML, cy, W, 3).fill(GOLD);
        cy += 8;
        doc.fontSize(10).fillColor(NAVY).font('Helvetica-Bold').text('Top Performer Highlight', ML, cy);
        cy += 15;

        const topText =
          `${topPerf.full_name || topPerf.username} led the team this month with ${(topPerf.docs_archived || 0).toLocaleString('en-IN')} ` +
          `document${topPerf.docs_archived !== 1 ? 's' : ''} archived` +
          (topPerf.department_name ? `, representing the ${topPerf.department_name} department` : '') +
          `. ` +
          (topPerf.depts_covered > 1 ? `Their work spanned ${topPerf.depts_covered} departments, demonstrating cross-departmental versatility. ` : '') +
          (topPerf.with_remarks > 0
            ? `${topPerf.with_remarks} of their records included remarks, reflecting thoroughness in documentation. `
            : '') +
          (topPerf.first_archive && topPerf.last_archive && topPerf.first_archive !== topPerf.last_archive
            ? `Archival activities were carried out from ${topPerf.first_archive} to ${topPerf.last_archive}.`
            : topPerf.first_archive ? `Archival activities were recorded on ${topPerf.first_archive}.` : '');

        doc.fontSize(9.5).fillColor(DARK).font('Helvetica')
          .text(topText, ML, cy, { width: W, align: 'justify', lineGap: 3 });
        cy = doc.y + 18;
      }

      // ── Individual Employee Observations ────────────────────────────────────
      if (employees.length > 0) {
        doc.rect(ML, cy, W, 3).fill(BLUE);
        cy += 8;
        doc.fontSize(10).fillColor(NAVY).font('Helvetica-Bold').text('Individual Employee Observations', ML, cy);
        cy += 15;

        employees.forEach((emp, i) => {
          if (cy + 52 > PH - 60) {
            doc.addPage();
            pageHeader(doc, 'Performance Analysis & Commentary (continued)', `Period: ${monthLabel(month, year)}`);
            cy = 68;
          }

          // ASCII-only rank labels — Unicode symbols (★✦◆) break Helvetica rendering
          const rankLabel = i === 0 ? '#1' : i === 1 ? '#2' : i === 2 ? '#3' : `#${i + 1}`;
          const perfLabel = emp.performance_pct >= 90 ? 'Excellent' : emp.performance_pct >= 70 ? 'Good' : emp.performance_pct >= 50 ? 'Satisfactory' : 'Needs Improvement';
          const empColor  = i === 0 ? GOLD : i === 1 ? SILVER : i === 2 ? BRONZE : NAVY;

          // Name on left portion, dept + perf label on right
          // doc.x/doc.y are set explicitly between calls to break PDFKit's lineBreak:false
          // continuation state, which otherwise causes the dept text to render inline
          // immediately after the name instead of jumping to the intended x position.
          const nameStr = `${rankLabel}  ${emp.full_name || emp.username}`;
          const deptStr = `(${emp.department_name || 'N/A'})  —  ${perfLabel}`;
          const nameColW = 270;
          doc.fontSize(9.5).fillColor(empColor).font('Helvetica-Bold')
            .text(nameStr, ML, cy, { width: nameColW, lineBreak: false, ellipsis: true });
          // Reset cursor to break continuation state before rendering dept text
          doc.x = ML + nameColW + 6;
          doc.y = cy + 1;
          doc.fontSize(8.5).fillColor(MUTED).font('Helvetica')
            .text(deptStr, { width: W - nameColW - 6, lineBreak: false, ellipsis: true });
          cy += 14;

          const empObs =
            `Archived ${(emp.docs_archived || 0).toLocaleString('en-IN')} document${emp.docs_archived !== 1 ? 's' : ''}` +
            (emp.depts_covered > 1 ? ` across ${emp.depts_covered} departments` : '') +
            (emp.with_remarks > 0 ? `, with ${emp.with_remarks} record${emp.with_remarks !== 1 ? 's' : ''} carrying specific remarks` : '') +
            (emp.first_archive && emp.last_archive && emp.first_archive !== emp.last_archive
              ? `. Active from ${emp.first_archive} to ${emp.last_archive}.`
              : emp.first_archive ? `. Active on ${emp.first_archive}.` : '.') +
            (i === 0 ? ' Recognised as the highest contributor this month.' : '');

          doc.fontSize(8.5).fillColor(DARK).font('Helvetica')
            .text(empObs, ML + 10, cy, { width: W - 10, align: 'justify', lineGap: 2 });
          cy = doc.y + 10;
        });
      }

      // ── Closing Remarks ──────────────────────────────────────────────────────
      if (cy + 60 > PH - 60) {
        doc.addPage();
        pageHeader(doc, 'Performance Analysis & Commentary (continued)', `Period: ${monthLabel(month, year)}`);
        cy = 68;
      }
      cy += 6;
      doc.rect(ML, cy, W, 3).fill(MGRAY);
      cy += 10;
      doc.fontSize(9).fillColor(MUTED).font('Helvetica').font('Helvetica-Oblique')
        .text(
          'This report has been generated by the Archival Management Tool based on records maintained in the system. ' +
          'Performance metrics are derived from the archive log for the stated period. ' +
          'This document is confidential and intended solely for internal review purposes.',
          ML, cy, { width: W, align: 'justify', lineGap: 3 }
        );

      // ── Page numbers ──────────────────────────────────────────────────────────
      const range = doc.bufferedPageRange();
      for (let i = range.start; i < range.start + range.count; i++) {
        doc.switchToPage(i);
        pageFooter(doc, i - range.start + 1, range.count);
      }

      doc.end();
    } catch (err) {
      reject(err);
    }
  });
}

module.exports = { generateArchiveLogPdf, generateMonthlyReportPdf, generateEmployeePerformancePdf };
