import { format, parseISO } from 'date-fns'

// ─── Currency formatter ──────────────────────────────────────────────────────
export const INR = new Intl.NumberFormat('en-IN', {
  style: 'currency',
  currency: 'INR',
  maximumFractionDigits: 2
})

// ─── Date / time formatters ──────────────────────────────────────────────────
export function formatDate(str) {
  if (!str) return '-'
  try { return format(parseISO(str), 'dd MMM yyyy') } catch { return str }
}

export function formatTime(str) {
  if (!str) return '-'
  try { return format(parseISO(str), 'hh:mm a') } catch { return '-' }
}

export function formatDateTime(str) {
  if (!str) return '-'
  try { return format(parseISO(str), 'dd MMM yyyy, hh:mm a') } catch { return str }
}

// ─── Table cell formatter ────────────────────────────────────────────────────
// Formats a value for display in a data table cell based on its field key.
export function formatCell(key, value) {
  if (value === null || value === undefined || value === '') return '-'
  if (key === 'amount') return INR.format(value)
  if (key.endsWith('_date') || key.endsWith('_at')) return formatDate(String(value))
  return String(value)
}

// ─── File download helper ────────────────────────────────────────────────────
export function downloadFile(blob, filename) {
  const url = window.URL.createObjectURL(blob)
  const a = document.createElement('a')
  a.href = url
  a.download = filename
  a.click()
  window.URL.revokeObjectURL(url)
}

// ─── Default search columns (used when no dept config is loaded) ─────────────
export const DEFAULT_SEARCH_COLS = [
  { field_key: 'voucher_number',   field_label: 'Voucher No.' },
  { field_key: 'cost_center',      field_label: 'Organisation' },
  { field_key: 'transaction_date', field_label: 'Voucher Date' },
  { field_key: 'vendor_code',      field_label: 'Vendor Code' },
  { field_key: 'vendor_name',      field_label: 'Vendor Name' },
  { field_key: 'po_number',        field_label: 'PO Number' },
  { field_key: 'grn_number',       field_label: 'GRN Number' },
  { field_key: 'invoice_date',     field_label: 'Invoice Date' },
  { field_key: 'invoice_number',   field_label: 'Invoice Number' },
  { field_key: 'amount',           field_label: 'Invoice Amount' },
]

// ─── Query param cleaner ─────────────────────────────────────────────────────
// Removes empty/null/undefined values from a params object before sending to API
export function cleanParams(params) {
  return Object.fromEntries(
    Object.entries(params).filter(([, v]) => v !== '' && v !== null && v !== undefined)
  )
}
