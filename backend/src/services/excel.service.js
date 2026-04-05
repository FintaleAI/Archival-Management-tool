const XLSX = require('xlsx');

// ─── Column Header Mapping ────────────────────────────────────────────────────
// Maps all known header variations (lowercase, trimmed) to canonical field names
const COLUMN_MAP = {
  // voucher_number
  'voucher number': 'voucher_number',
  'voucher no': 'voucher_number',
  'voucher no.': 'voucher_number',
  'voucher#': 'voucher_number',
  'voucher_number': 'voucher_number',
  'voucherno': 'voucher_number',
  'voucher': 'voucher_number',
  'doc. no': 'voucher_number',
  'doc.no': 'voucher_number',
  'doc no': 'voucher_number',
  'doc no.': 'voucher_number',
  'document no': 'voucher_number',
  'document no.': 'voucher_number',
  'document number': 'voucher_number',

  // grn_number
  'grn number': 'grn_number',
  'grn no': 'grn_number',
  'grn no.': 'grn_number',
  'grn#': 'grn_number',
  'grn_number': 'grn_number',
  'grnno': 'grn_number',
  'grn': 'grn_number',
  'goods receipt no': 'grn_number',
  'goods receipt number': 'grn_number',
  'receipt no': 'grn_number',
  'receipt number': 'grn_number',
  'migo no': 'grn_number',
  'migo number': 'grn_number',
  'reference': 'grn_number',
  'reference no': 'grn_number',
  'reference no.': 'grn_number',
  'ref no': 'grn_number',
  'ref no.': 'grn_number',
  'ref.': 'grn_number',

  // invoice_number
  'invoice number': 'invoice_number',
  'invoice no': 'invoice_number',
  'invoice no.': 'invoice_number',
  'invoice#': 'invoice_number',
  'invoice_number': 'invoice_number',
  'invoiceno': 'invoice_number',
  'invoice': 'invoice_number',
  'bill no': 'invoice_number',
  'bill no.': 'invoice_number',
  'bill number': 'invoice_number',

  // vendor_name
  'vendor name': 'vendor_name',
  'vendor': 'vendor_name',
  'vendor_name': 'vendor_name',
  'supplier name': 'vendor_name',
  'supplier': 'vendor_name',
  'party name': 'vendor_name',
  'name': 'vendor_name',
  'name 1': 'vendor_name',
  'name1': 'vendor_name',

  // amount
  'amount': 'amount',
  'value': 'amount',
  'amt': 'amount',
  'total amount': 'amount',
  'total amt': 'amount',
  'total': 'amount',
  'grand total': 'amount',
  'invoice amount': 'amount',
  'invoice amt': 'amount',
  'inv amount': 'amount',
  'inv amt': 'amount',
  'inv. amt': 'amount',
  'inv.amt': 'amount',
  'bill amount': 'amount',
  'bill amt': 'amount',
  'net amount': 'amount',
  'net amt': 'amount',
  'payable amount': 'amount',
  'payable amt': 'amount',
  'voucher amount': 'amount',
  'voucher amt': 'amount',
  'transaction amount': 'amount',
  'txn amount': 'amount',
  'txn amt': 'amount',
  'amount (inr)': 'amount',
  'amount(inr)': 'amount',
  'inr amount': 'amount',
  'debit amount': 'amount',
  'credit amount': 'amount',
  'basic amount': 'amount',
  'local amount': 'amount',
  'lc amount': 'amount',
  'amount in local currency': 'amount',
  'amount in inr': 'amount',
  'amount in document currency': 'amount',
  'document amount': 'amount',
  'doc amount': 'amount',
  'posting amount': 'amount',
  'payment amount': 'amount',
  'gross amount': 'amount',
  'taxable amount': 'amount',
  'base amount': 'amount',
  'tds amount': 'amount',
  'clearing amount': 'amount',
  'amount in local cur.': 'amount',
  'lc amt': 'amount',
  'amount in lc': 'amount',

  // transaction_date (Voucher Date)
  'transaction date': 'transaction_date',
  'transaction_date': 'transaction_date',
  'date': 'transaction_date',
  'doc date': 'transaction_date',
  'document date': 'transaction_date',
  'txn date': 'transaction_date',
  'posting date': 'transaction_date',
  'voucher date': 'transaction_date',
  'vouch date': 'transaction_date',
  'entry date': 'transaction_date',
  'payment date': 'transaction_date',
  'value date': 'transaction_date',
  'clearing date': 'transaction_date',
  'booking date': 'transaction_date',
  'pstng date': 'transaction_date',
  'pstng dt': 'transaction_date',
  'posting dt': 'transaction_date',
  'doc. date': 'transaction_date',

  // description
  'description': 'description',
  'narration': 'description',
  'particulars': 'description',
  'remarks': 'description',
  'details': 'description',
  'desc': 'description',
  'text': 'description',
  'header text': 'description',
  'item text': 'description',
  'line item text': 'description',

  // document_type
  'document type': 'document_type',
  'doc type': 'document_type',
  'document_type': 'document_type',
  'type': 'document_type',
  'doc_type': 'document_type',
  'doc. type': 'document_type',
  'doc.type': 'document_type',
  'doctype': 'document_type',
  'document category': 'document_type',
  'voucher type': 'document_type',
  'typ': 'document_type',

  // cost_center / organisation
  'cost center': 'cost_center',
  'cost centre': 'cost_center',
  'cost_center': 'cost_center',
  'cost_centre': 'cost_center',
  'costcenter': 'cost_center',
  'cc': 'cost_center',
  'organisation': 'cost_center',
  'organization': 'cost_center',
  'org': 'cost_center',
  'org.': 'cost_center',
  'profit center': 'cost_center',
  'profit centre': 'cost_center',
  'business area': 'cost_center',
  'company code': 'cost_center',
  'comp. code': 'cost_center',
  'comp.code': 'cost_center',
  'compcode': 'cost_center',
  'plant': 'cost_center',
  'bus.area': 'cost_center',
  'bus. area': 'cost_center',
  'profit ctr': 'cost_center',
  'profit.ctr': 'cost_center',
  'prctr': 'cost_center',
  'segment': 'cost_center',
  'division': 'cost_center',
  'unit': 'cost_center',
  'department': 'cost_center',
  'co. code': 'cost_center',
  'co code': 'cost_center',
  'cocd': 'cost_center',
  'ccode': 'cost_center',

  // gl_account
  'gl account': 'gl_account',
  'gl code': 'gl_account',
  'account code': 'gl_account',
  'gl_account': 'gl_account',
  'gl_code': 'gl_account',
  'g/l account': 'gl_account',
  'g/l code': 'gl_account',
  'glaccount': 'gl_account',
  'g/l acct': 'gl_account',
  'gl acct': 'gl_account',
  'gl acct.': 'gl_account',
  'account number': 'gl_account',
  'account no': 'gl_account',
  'account no.': 'gl_account',
  'acct': 'gl_account',
  'acct.': 'gl_account',
  'ledger account': 'gl_account',
  'ledger acct': 'gl_account',
  'ledger code': 'gl_account',
  'head of account': 'gl_account',
  'account': 'gl_account',
  'g/l': 'gl_account',

  // po_number
  'po number': 'po_number',
  'po no': 'po_number',
  'po no.': 'po_number',
  'po#': 'po_number',
  'po_number': 'po_number',
  'purchase order': 'po_number',
  'purchase order no': 'po_number',
  'purchase order number': 'po_number',
  'po': 'po_number',
  'purch. doc.': 'po_number',
  'purch. doc': 'po_number',
  'purch doc': 'po_number',
  'purchasing doc': 'po_number',

  // invoice_date
  'invoice date': 'invoice_date',
  'invoice_date': 'invoice_date',
  'inv date': 'invoice_date',
  'inv_date': 'invoice_date',
  'invoice dt': 'invoice_date',
  'bill date': 'invoice_date',
  'baseline date': 'invoice_date',
  'baseline dt': 'invoice_date',

  // vendor_code
  'vendor code': 'vendor_code',
  'vendor_code': 'vendor_code',
  'vendor id': 'vendor_code',
  'vendor_id': 'vendor_code',
  'supplier code': 'vendor_code',
  'supplier id': 'vendor_code',
  'vendor cd': 'vendor_code',
  'vendor no': 'vendor_code',
  'vendor no.': 'vendor_code',
  'party code': 'vendor_code',
  'party id': 'vendor_code',
  'creditor': 'vendor_code',
  'creditor no': 'vendor_code',
  'account no.': 'vendor_code',

  // financial_year
  'financial year': 'financial_year',
  'financial_year': 'financial_year',
  'fy': 'financial_year',
  'f.y.': 'financial_year',
  'fin year': 'financial_year',
  'fiscal year': 'financial_year',
  'year': 'financial_year',
};

// ─── Stripped Map (3rd-tier lookup) ──────────────────────────────────────────
// Built once from COLUMN_MAP: remove ALL non-alphanumeric chars from keys
// Handles cases where SAP strips/replaces punctuation or uses special chars
const STRIPPED_MAP = (() => {
  const map = {};
  for (const [key, val] of Object.entries(COLUMN_MAP)) {
    const stripped = key.replace(/[^a-z0-9]/g, '');
    if (!map[stripped]) map[stripped] = val; // first-wins
  }
  return map;
})();

function stripNormalize(str) {
  return str.replace(/[^a-z0-9]/g, '');
}

// ─── Fuzzy / keyword-based fallback matcher ───────────────────────────────────
// When exact COLUMN_MAP lookup fails, try keyword heuristics
const FUZZY_KEYWORDS = [
  { keywords: ['voucher', 'vouch', 'vch'],          field: 'voucher_number',   excludes: ['date', 'amt', 'amount', 'type'] },
  { keywords: ['grn', 'goods receipt', 'receipt'],  field: 'grn_number',       excludes: ['date'] },
  { keywords: ['invoice', 'inv', 'bill'],            field: 'invoice_number',   excludes: ['date', 'amt', 'amount'] },
  { keywords: ['invoice date', 'inv date', 'bill date'], field: 'invoice_date', excludes: [] },
  { keywords: ['voucher date', 'vouch date', 'posting date', 'doc date', 'pstng', 'transaction date', 'txn date'],
                                                     field: 'transaction_date', excludes: [] },
  { keywords: ['vendor name', 'supplier name', 'party name', 'name 1'],
                                                     field: 'vendor_name',      excludes: ['code', 'id', 'no'] },
  { keywords: ['vendor code', 'vendor no', 'vendor id', 'supplier code', 'party code', 'creditor'],
                                                     field: 'vendor_code',      excludes: ['name'] },
  { keywords: ['amount', 'amt', 'value', 'total'],  field: 'amount',           excludes: ['invoice', 'inv', 'bill'] },
  { keywords: ['organisation', 'organization', 'company code', 'co. code', 'co code', 'bus.area', 'business area', 'profit', 'cost center', 'cost centre'],
                                                     field: 'cost_center',      excludes: [] },
  { keywords: ['g/l', 'gl account', 'ledger', 'account'],
                                                     field: 'gl_account',       excludes: ['vendor', 'supplier', 'party', 'no.', 'number'] },
  { keywords: ['document type', 'doc type', 'doc. type', 'voucher type'],
                                                     field: 'document_type',    excludes: [] },
  { keywords: ['po', 'purchase order', 'purch'],    field: 'po_number',        excludes: ['date'] },
  { keywords: ['description', 'narration', 'text', 'particular'],
                                                     field: 'description',      excludes: [] },
  { keywords: ['financial year', 'fiscal year', 'fy'], field: 'financial_year', excludes: [] },
];

function fuzzyMatchHeader(normalized) {
  for (const rule of FUZZY_KEYWORDS) {
    const hasKeyword = rule.keywords.some(kw => normalized.includes(kw));
    if (!hasKeyword) continue;
    const hasExclude = rule.excludes.some(ex => normalized.includes(ex));
    if (hasExclude) continue;
    return rule.field;
  }
  return null;
}

// ─── Normalize header string ──────────────────────────────────────────────────
function normalizeHeader(raw) {
  return String(raw)
    .trim()
    .toLowerCase()
    .replace(/\s+/g, ' ')          // collapse multiple spaces / tabs / newlines
    .replace(/[^\x00-\x7F]/g, '') // strip non-ASCII (smart quotes, etc.)
    .trim();
}

// ─── Excel Serial Date to JS Date ─────────────────────────────────────────────
function excelSerialToDate(serial) {
  const utcDays = Math.floor(serial - 25569);
  const utcValue = utcDays * 86400 * 1000;
  const d = new Date(utcValue);
  const year = d.getUTCFullYear();
  const month = String(d.getUTCMonth() + 1).padStart(2, '0');
  const day = String(d.getUTCDate()).padStart(2, '0');
  return `${year}-${month}-${day}`;
}

// ─── Parse Various Date Formats ───────────────────────────────────────────────
function parseDate(value) {
  if (!value && value !== 0) return null;

  if (typeof value === 'number') {
    if (value > 0 && value < 2958466) {
      return excelSerialToDate(value);
    }
    return null;
  }

  if (typeof value === 'object' && value instanceof Date) {
    const y = value.getFullYear();
    const m = String(value.getMonth() + 1).padStart(2, '0');
    const d = String(value.getDate()).padStart(2, '0');
    return `${y}-${m}-${d}`;
  }

  const str = String(value).trim();
  if (!str) return null;

  // DD/MM/YYYY
  const ddmmyyyy = str.match(/^(\d{1,2})\/(\d{1,2})\/(\d{4})$/);
  if (ddmmyyyy) {
    const [, d, m, y] = ddmmyyyy;
    return `${y}-${m.padStart(2, '0')}-${d.padStart(2, '0')}`;
  }

  // DD-MM-YYYY
  const ddmmyyyy2 = str.match(/^(\d{1,2})-(\d{1,2})-(\d{4})$/);
  if (ddmmyyyy2) {
    const [, d, m, y] = ddmmyyyy2;
    return `${y}-${m.padStart(2, '0')}-${d.padStart(2, '0')}`;
  }

  // YYYY-MM-DD
  const isoDate = str.match(/^(\d{4})-(\d{2})-(\d{2})/);
  if (isoDate) {
    return str.substring(0, 10);
  }

  // DD/MM/YY
  const ddmmyy = str.match(/^(\d{1,2})\/(\d{1,2})\/(\d{2})$/);
  if (ddmmyy) {
    const [, d, m, y] = ddmmyy;
    const fullYear = parseInt(y) < 50 ? `20${y}` : `19${y}`;
    return `${fullYear}-${m.padStart(2, '0')}-${d.padStart(2, '0')}`;
  }

  // DD.MM.YYYY (common in SAP exports)
  const ddmmyyyyDot = str.match(/^(\d{1,2})\.(\d{1,2})\.(\d{4})$/);
  if (ddmmyyyyDot) {
    const [, d, m, y] = ddmmyyyyDot;
    return `${y}-${m.padStart(2, '0')}-${d.padStart(2, '0')}`;
  }

  // DD-MMM-YY or DD-MMM-YYYY or DD/MMM/YYYY (e.g. 06-Apr-17, 29-Mar-2017)
  const ddMmmY = str.match(/^(\d{1,2})[\-\/\s]([A-Za-z]{3})[\-\/\s](\d{2,4})$/);
  if (ddMmmY) {
    const MONTHS = { jan:1,feb:2,mar:3,apr:4,may:5,jun:6,jul:7,aug:8,sep:9,oct:10,nov:11,dec:12 };
    const [, d, mon, y] = ddMmmY;
    const mNum = MONTHS[mon.toLowerCase()];
    if (mNum) {
      const fullYear = y.length === 2 ? (parseInt(y) < 50 ? `20${y}` : `19${y}`) : y;
      return `${fullYear}-${String(mNum).padStart(2, '0')}-${d.padStart(2, '0')}`;
    }
  }

  // Try JS Date parse as last resort
  const parsed = new Date(str);
  if (!isNaN(parsed.getTime())) {
    const y = parsed.getFullYear();
    const m = String(parsed.getMonth() + 1).padStart(2, '0');
    const d = String(parsed.getDate()).padStart(2, '0');
    return `${y}-${m}-${d}`;
  }

  return str;
}

// ─── Parse Amount ─────────────────────────────────────────────────────────────
function parseAmount(value) {
  if (value === null || value === undefined || value === '') return null;
  if (typeof value === 'number') return value;
  // Remove currency symbols, commas, spaces, and handle parentheses for negatives
  const str = String(value)
    .replace(/[,$₹€£\s]/g, '')
    .replace(/\((\d+\.?\d*)\)/, '-$1');  // (1234) → -1234
  const num = parseFloat(str);
  return isNaN(num) ? null : num;
}

// ─── Find Best Header Row ─────────────────────────────────────────────────────
// Scans the first N rows to find which row has the most COLUMN_MAP matches.
// Returns the index of the best header row.
function findHeaderRowIndex(rows, maxScan = 10) {
  let bestIdx = 0;
  let bestScore = 0;

  const limit = Math.min(maxScan, rows.length);
  for (let i = 0; i < limit; i++) {
    const row = rows[i];
    if (!row) continue;
    let score = 0;
    for (const cell of row) {
      if (!cell) continue;
      const norm = normalizeHeader(cell);
      if (COLUMN_MAP[norm]) {
        score++;
      } else if (fuzzyMatchHeader(norm)) {
        score += 0.5; // partial credit for fuzzy match
      } else if (STRIPPED_MAP[stripNormalize(norm)]) {
        score += 0.5; // partial credit for stripped match
      }
    }
    if (score > bestScore) {
      bestScore = score;
      bestIdx = i;
    }
  }

  return bestIdx;
}

// ─── Main Export: parseExcelFile ──────────────────────────────────────────────
function parseExcelFile(filePath) {
  const workbook = XLSX.readFile(filePath, { cellDates: false, raw: false });

  const sheetName = workbook.SheetNames[0];
  if (!sheetName) {
    throw new Error('Excel file contains no sheets.');
  }

  const worksheet = workbook.Sheets[sheetName];

  const rawWorkbook = XLSX.readFile(filePath, { cellDates: false, raw: true });
  const rawSheet = rawWorkbook.Sheets[rawWorkbook.SheetNames[0]];

  const rows    = XLSX.utils.sheet_to_json(worksheet, { header: 1, defval: null, raw: false });
  const rawRows = XLSX.utils.sheet_to_json(rawSheet,  { header: 1, defval: null, raw: true  });

  if (rows.length < 2) {
    throw new Error('Excel file has no data rows (must have a header row and at least one data row).');
  }

  // ── Auto-detect header row (handles SAP-style report titles above headers) ──
  const headerRowIdx = findHeaderRowIndex(rows);
  const headerRow    = rows[headerRowIdx];

  const columnMapping = {}; // colIndex → canonical field name
  const matchMethod   = {}; // colIndex → 'exact' | 'fuzzy' (for diagnostics)

  headerRow.forEach((header, idx) => {
    if (!header) return;
    const normalized = normalizeHeader(header);

    // 1. Exact match
    if (COLUMN_MAP[normalized]) {
      columnMapping[idx] = COLUMN_MAP[normalized];
      matchMethod[idx]   = 'exact';
      return;
    }

    // 2. Fuzzy / keyword match
    const fuzzy = fuzzyMatchHeader(normalized);
    if (fuzzy) {
      // Only assign if this field hasn't been mapped yet (first-wins)
      const alreadyMapped = Object.values(columnMapping).includes(fuzzy);
      if (!alreadyMapped) {
        columnMapping[idx] = fuzzy;
        matchMethod[idx]   = 'fuzzy';
      }
      return;
    }

    // 3. Stripped match — remove all non-alphanumeric chars and try again
    // Handles SAP headers with special chars, soft hyphens, non-breaking spaces, etc.
    const stripped = stripNormalize(normalized);
    if (stripped && STRIPPED_MAP[stripped]) {
      const alreadyMapped = Object.values(columnMapping).includes(STRIPPED_MAP[stripped]);
      if (!alreadyMapped) {
        columnMapping[idx] = STRIPPED_MAP[stripped];
        matchMethod[idx]   = 'stripped';
      }
    }
  });

  const unmappedHeaders = headerRow
    .filter((h, idx) => h && !columnMapping[idx])
    .map(h => String(h).trim());

  const records = [];
  const errors  = [];

  for (let rowIdx = headerRowIdx + 1; rowIdx < rows.length; rowIdx++) {
    const row    = rows[rowIdx];
    const rawRow = rawRows[rowIdx] || [];

    if (!row || row.every(cell => cell === null || cell === undefined || String(cell).trim() === '')) {
      continue;
    }

    const record = {
      voucher_number:   null,
      grn_number:       null,
      invoice_number:   null,
      invoice_date:     null,
      vendor_name:      null,
      vendor_code:      null,
      po_number:        null,
      amount:           null,
      transaction_date: null,
      description:      null,
      document_type:    null,
      cost_center:      null,
      gl_account:       null,
    };

    let hasData = false;

    Object.entries(columnMapping).forEach(([colIdx, fieldName]) => {
      const idx       = parseInt(colIdx);
      const cellValue = row[idx];
      const rawValue  = rawRow[idx];

      if (cellValue === null || cellValue === undefined) return;

      hasData = true;

      if (fieldName === 'transaction_date' || fieldName === 'invoice_date') {
        record[fieldName] = parseDate(
          rawValue !== null && rawValue !== undefined ? rawValue : cellValue
        );
      } else if (fieldName === 'amount') {
        record[fieldName] = parseAmount(
          rawValue !== null && rawValue !== undefined ? rawValue : cellValue
        );
      } else {
        const strVal = String(cellValue).trim();
        record[fieldName] = strVal || null;
      }
    });

    if (hasData) {
      records.push(record);
    }
  }

  // Build header-mapping summary for diagnostics
  const headerMapping = {};
  headerRow.forEach((h, idx) => {
    if (!h) return;
    const label = String(h).trim();
    headerMapping[label] = columnMapping[idx]
      ? { field: columnMapping[idx], method: matchMethod[idx] || 'exact' }
      : null;
  });

  return {
    records,
    errors,
    unmappedHeaders,
    headerMapping,
    headerRowIndex: headerRowIdx,    // diagnostic: which row was used as headers
    columnCount: Object.keys(columnMapping).length,  // how many columns were mapped
  };
}

module.exports = { parseExcelFile };
