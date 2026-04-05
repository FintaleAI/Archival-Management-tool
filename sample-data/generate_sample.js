/**
 * Run this script to generate a sample Excel master file:
 *   node generate_sample.js
 *
 * Requires: npm install xlsx
 * Or run from backend directory after npm install (xlsx is already included)
 */

const XLSX = require('xlsx');
const path = require('path');

const headers = [
  'Voucher Number',
  'GRN Number',
  'Invoice Number',
  'Vendor Name',
  'Amount',
  'Transaction Date',
  'Description',
  'Document Type',
  'Cost Center',
  'GL Account',
];

const docTypes = [
  'Purchase Invoice', 'Payment Voucher', 'Journal Voucher',
  'Receipt Voucher', 'GRN', 'Sales Invoice', 'Credit Note', 'Debit Note',
];

const vendors = [
  'Tech Solutions Pvt Ltd', 'Global Supplies Co', 'Prime Services Ltd',
  'Alpha Enterprises', 'Beta Trading Co', 'Sigma Materials Ltd',
  'Omega Systems Inc', 'Delta Consulting', 'Gamma Logistics',
];

const rows = [headers];

for (let i = 1; i <= 30; i++) {
  const docType = docTypes[(i - 1) % docTypes.length];
  const isGrn    = docType === 'GRN';
  const isInvoice = docType.includes('Invoice') || docType.includes('Note');
  const isVoucher = docType.includes('Voucher');

  const day   = String((i % 28) + 1).padStart(2, '0');
  const month = String(Math.ceil(i / 4) % 12 + 1).padStart(2, '0');

  rows.push([
    isVoucher ? `FIN-VCH-${String(i).padStart(4,'0')}` : '',
    isGrn     ? `GRN-${String(i).padStart(4,'0')}`     : '',
    isInvoice ? `INV-${String(i).padStart(4,'0')}`      : '',
    vendors[(i - 1) % vendors.length],
    (Math.random() * 200000 + 10000).toFixed(2),
    `${day}/${month}/2024`,
    `${docType} - ${vendors[(i-1) % vendors.length]}`,
    docType,
    `CC-${(i % 4 + 1) * 100}`,
    `${4000 + (i % 7) * 10}`,
  ]);
}

const ws = XLSX.utils.aoa_to_sheet(rows);

// Column widths
ws['!cols'] = [
  { wch: 18 }, { wch: 14 }, { wch: 14 }, { wch: 28 },
  { wch: 14 }, { wch: 16 }, { wch: 40 }, { wch: 20 },
  { wch: 12 }, { wch: 12 },
];

const wb = XLSX.utils.book_new();
XLSX.utils.book_append_sheet(wb, ws, 'Finance Master');

const outPath = path.join(__dirname, 'sample_master.xlsx');
XLSX.writeFile(wb, outPath);
console.log(`Sample Excel created: ${outPath}`);
console.log(`Rows: ${rows.length - 1} records`);
