import React, { useState, useEffect, useRef, useMemo } from 'react'
import { useAuth } from '../context/AuthContext'
import { useActiveDept } from '../context/ActiveDeptContext'
import { masterAPI, archiveAPI, departmentsAPI, archiveConfigAPI, documentsAPI } from '../services/api'
import Modal from '../components/Modal'
import {
  Search, X, Filter, Eye, Archive, Flag, CheckCircle,
  Clock, AlertTriangle, ChevronLeft, ChevronRight, FileArchive,
  Upload, Paperclip, Download, Trash2, FileText, Plus
} from 'lucide-react'
import { format, parseISO } from 'date-fns'
import toast from 'react-hot-toast'
import { PAGINATION_LIMITS } from '../constants'

const INR = new Intl.NumberFormat('en-IN', { style: 'currency', currency: 'INR', maximumFractionDigits: 2 })

const DOC_TYPES = ['All', 'Purchase Invoice', 'Sales Invoice', 'Payment Voucher', 'Receipt Voucher', 'Journal Voucher', 'GRN', 'Other']

// Fields shown in the record VIEW (all fields)
const ALL_VIEW_FIELDS = [
  { label: 'Voucher Number',   key: 'voucher_number' },
  { label: 'GRN Number',       key: 'grn_number' },
  { label: 'Invoice Number',   key: 'invoice_number' },
  { label: 'Vendor Name',      key: 'vendor_name' },
  { label: 'Amount',           key: 'amount', format: v => v ? INR.format(v) : '-' },
  { label: 'Transaction Date', key: 'transaction_date', format: formatDate },
  { label: 'Document Type',    key: 'document_type' },
  { label: 'Cost Center',      key: 'cost_center' },
  { label: 'GL Account',       key: 'gl_account' },
  { label: 'Department',       key: 'department_name' },
  { label: 'Financial Year',   key: 'financial_year' },
  { label: 'Description',      key: 'description' },
]

// Default archive form fields for Finance (used as fallback)
const DEFAULT_ARCHIVE_FIELDS = [
  { field_key: 'financial_year',   field_label: 'Financial Year' },
  { field_key: 'voucher_number',   field_label: 'Voucher Number' },
  { field_key: 'vendor_name',      field_label: 'Vendor Name' },
  { field_key: 'amount',           field_label: 'Amount (INR)', format: v => v ? INR.format(v) : '-' },
  { field_key: 'transaction_date', field_label: 'Transaction Date', format: formatDate },
  { field_key: 'document_type',    field_label: 'Document Type' },
]

// Maps a dept_search_columns field_key → text filter config (only searchable text fields)
const FILTERABLE_KEYS = {
  voucher_number: { placeholder: 'VCH-001' },
  grn_number:     { placeholder: 'GRN-001' },
  invoice_number: { placeholder: 'INV-001' },
  vendor_name:    { placeholder: 'Vendor name...' },
  vendor_code:    { placeholder: 'VND-001' },
  po_number:      { placeholder: 'PO-001' },
  cost_center:    { placeholder: 'Cost center / project...' },
  description:    { placeholder: 'Customer name...' },
}

// Default text filters shown when no department is selected
const DEFAULT_TEXT_FILTERS = ['voucher_number', 'grn_number', 'invoice_number', 'vendor_name']

function formatDate(str) {
  if (!str) return '-'
  try { return format(parseISO(str), 'dd MMM yyyy') } catch { return str }
}

function formatDateTime(str) {
  if (!str) return '-'
  try { return format(parseISO(str), 'dd MMM yyyy, hh:mm a') } catch { return str }
}

const DEFAULT_SEARCH_COLS = [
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

function formatCell(key, value) {
  if (value === null || value === undefined || value === '') return '-'
  if (key === 'amount') return INR.format(value)
  if (key.endsWith('_date') || key.endsWith('_at')) return formatDate(String(value))
  return String(value)
}

const StatusBadge = ({ status }) => {
  const map = {
    archived:     'bg-green-100 text-green-700 border-green-200',
    pending:      'bg-yellow-100 text-yellow-700 border-yellow-200',
    under_review: 'bg-orange-100 text-orange-700 border-orange-200'
  }
  const labels = { archived: 'Archived', pending: 'Pending', under_review: 'Under Review' }
  return (
    <span className={`px-2 py-0.5 rounded-full text-xs font-medium border ${map[status] || 'bg-gray-100 text-gray-600 border-gray-200'}`}>
      {labels[status] || status || 'Pending'}
    </span>
  )
}

// ── Document Attachments Panel ──────────────────────────────────────────────
function DocumentPanel({ record, canEdit = true }) {
  const fileRef = useRef(null)
  const [docs, setDocs] = useState([])
  const [uploading, setUploading] = useState(false)

  useEffect(() => { loadDocs() }, [record.id])

  const loadDocs = async () => {
    try {
      const { data } = await documentsAPI.getForRecord(record.id)
      setDocs(data?.data?.documents || [])
    } catch {}
  }

  const handleUpload = async (e) => {
    const file = e.target.files?.[0]
    if (!file) return
    const formData = new FormData()
    formData.append('document', file)
    setUploading(true)
    try {
      await documentsAPI.upload(record.id, formData)
      toast.success('Document uploaded')
      loadDocs()
    } catch (err) {
      toast.error(err.response?.data?.message || 'Upload failed')
    } finally {
      setUploading(false)
      e.target.value = ''
    }
  }

  const handleDownload = async (doc) => {
    try {
      const { data } = await documentsAPI.download(doc.id)
      const url = window.URL.createObjectURL(data)
      const a = document.createElement('a')
      a.href = url; a.download = doc.original_name; a.click()
      window.URL.revokeObjectURL(url)
    } catch { toast.error('Download failed') }
  }

  const handleDelete = async (doc) => {
    if (!window.confirm(`Remove "${doc.original_name}"?`)) return
    try {
      await documentsAPI.delete(doc.id)
      toast.success('Document removed')
      loadDocs()
    } catch { toast.error('Delete failed') }
  }

  const fmtSize = (bytes) => {
    if (!bytes) return ''
    if (bytes < 1024) return `${bytes} B`
    if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`
    return `${(bytes / (1024 * 1024)).toFixed(1)} MB`
  }

  return (
    <div className="mt-4 border border-gray-200 rounded-xl p-4">
      <div className="flex items-center justify-between mb-3">
        <h4 className="text-sm font-semibold text-gray-700 flex items-center gap-2">
          <Paperclip size={14} className="text-gray-400" />
          Attached Documents
          {docs.length > 0 && <span className="bg-blue-100 text-blue-700 text-xs px-1.5 py-0.5 rounded-full">{docs.length}</span>}
        </h4>
        {canEdit && (
          <div>
            <input
              ref={fileRef}
              type="file"
              accept=".pdf,.jpg,.jpeg,.png,.doc,.docx"
              className="hidden"
              onChange={handleUpload}
            />
            <button
              onClick={() => fileRef.current?.click()}
              disabled={uploading}
              className="flex items-center gap-1.5 text-xs px-3 py-1.5 bg-blue-600 hover:bg-blue-700 text-white rounded-lg transition-colors"
            >
              {uploading
                ? <div className="w-3 h-3 border-2 border-white border-t-transparent rounded-full animate-spin" />
                : <Upload size={12} />}
              Upload
            </button>
          </div>
        )}
      </div>

      {docs.length === 0 ? (
        <p className="text-xs text-gray-400 text-center py-3">No documents attached yet</p>
      ) : (
        <ul className="space-y-1.5">
          {docs.map(doc => (
            <li key={doc.id} className="flex items-center gap-2 p-2 bg-gray-50 rounded-lg">
              <FileText size={14} className="text-blue-400 flex-shrink-0" />
              <span className="flex-1 text-xs text-gray-700 truncate" title={doc.original_name}>
                {doc.original_name}
              </span>
              {doc.file_size && <span className="text-xs text-gray-400">{fmtSize(doc.file_size)}</span>}
              <button onClick={() => handleDownload(doc)} className="p-1 text-blue-500 hover:text-blue-700 rounded" title="Download">
                <Download size={13} />
              </button>
              {canEdit && (
                <button onClick={() => handleDelete(doc)} className="p-1 text-red-400 hover:text-red-600 rounded" title="Remove">
                  <Trash2 size={13} />
                </button>
              )}
            </li>
          ))}
        </ul>
      )}
    </div>
  )
}

// ── Record Detail Modal ─────────────────────────────────────────────────────
function RecordDetail({ record, onArchive, onFlag, onClose }) {
  const { hasRole } = useAuth()
  const [remarks, setRemarks]             = useState('')
  const [customRemarks, setCustomRemarks] = useState('')
  const [flagReason, setFlagReason]       = useState('')
  const [mode, setMode]                   = useState('view') // view | archive | flag
  const [submitting, setSubmitting]       = useState(false)
  const [physicalLocation, setPhysicalLocation] = useState({
    archival_room_number: '', file_number: '', store_rack_details: ''
  })
  const [locationErrors, setLocationErrors] = useState({})

  // Archive config from API
  const [archiveFields, setArchiveFields] = useState(DEFAULT_ARCHIVE_FIELDS)
  const [predefinedRemarks, setPredefinedRemarks] = useState([])
  const [viewCols, setViewCols] = useState(null) // dept-specific display cols for view section

  const isArchived = record.status === 'archived'

  useEffect(() => {
    if (record.department_id) {
      fetchConfig(record.department_id)
      fetchViewCols(record.department_id)
    }
    fetchRemarks(record.department_id)
  }, [record.department_id])

  const fetchConfig = async (deptId) => {
    try {
      const { data } = await archiveConfigAPI.getConfig(deptId)
      const fields = data?.data?.fields || []
      if (fields.length > 0) setArchiveFields(fields.map(f => ({ field_key: f.field_key, field_label: f.field_label })))
    } catch {}
  }

  const fetchViewCols = async (deptId) => {
    try {
      const { data } = await archiveConfigAPI.getSearchColumns(deptId)
      const cols = data?.data?.columns || []
      if (cols.length > 0) setViewCols(cols)
    } catch {}
  }

  const fetchRemarks = async (deptId) => {
    try {
      const { data } = await archiveConfigAPI.getRemarks(deptId)
      setPredefinedRemarks(data?.data?.remarks || [])
    } catch {}
  }

  const finalRemarks = () => {
    if (remarks === '__custom__') return customRemarks.trim()
    if (remarks && customRemarks.trim()) return `${remarks} — ${customRemarks.trim()}`
    return remarks || customRemarks.trim()
  }

  const handleSubmitArchive = async () => {
    const r = finalRemarks() // remarks is optional
    // Physical location is optional — clear any stale errors
    setLocationErrors({})
    setSubmitting(true)
    try {
      await archiveAPI.submit({
        master_record_id: record.id,
        remarks: r,
        archival_room_number: physicalLocation.archival_room_number.trim(),
        file_number: physicalLocation.file_number.trim(),
        store_rack_details: physicalLocation.store_rack_details.trim(),
      })
      toast.success('Record archived successfully!')
      onArchive()
    } catch (err) {
      toast.error(err.response?.data?.message || 'Archive failed')
    } finally { setSubmitting(false) }
  }

  const handleSubmitFlag = async () => {
    if (!flagReason.trim()) { toast.error('Please provide a reason for flagging'); return }
    setSubmitting(true)
    try {
      await archiveAPI.flagReview({ master_record_id: record.id, remarks: flagReason.trim() })
      toast.success('Record flagged for review')
      onClose()
    } catch (err) {
      toast.error(err.response?.data?.message || 'Flag failed')
    } finally { setSubmitting(false) }
  }

  return (
    <div className="space-y-4">
      {/* Status */}
      <div className="flex items-center gap-2">
        <StatusBadge status={record.status || 'pending'} />
        {isArchived && (
          <span className="text-xs text-gray-500">
            Archived on {formatDateTime(record.archive_date || record.archived_at)}
          </span>
        )}
      </div>

      {/* Record fields — uses dept-configured search columns if available, else generic fields */}
      <div className="grid grid-cols-2 gap-x-6 gap-y-3">
        {(viewCols
          ? viewCols.map(c => ({ label: c.field_label, key: c.field_key }))
          : ALL_VIEW_FIELDS
        ).map(({ label, key, format: fmt }) => (
          <div key={key}>
            <p className="text-xs font-medium text-gray-500 uppercase tracking-wide">{label}</p>
            <p className="text-sm text-gray-800 mt-0.5 font-medium">
              {fmt ? fmt(record[key]) : formatCell(key, record[key])}
            </p>
          </div>
        ))}
      </div>

      {/* Archive info if already archived */}
      {isArchived && (
        <div className="bg-green-50 border border-green-200 rounded-xl p-4">
          <h4 className="text-sm font-semibold text-green-800 mb-2 flex items-center gap-2">
            <CheckCircle size={15} /> Archive Details
          </h4>
          <div className="grid grid-cols-2 gap-3 text-sm">
            <div>
              <p className="text-xs text-gray-500">Archived By</p>
              <p className="font-medium text-gray-800">{record.archived_by_name || record.archived_by || '-'}</p>
            </div>
            <div>
              <p className="text-xs text-gray-500">Archive Date</p>
              <p className="font-medium text-gray-800">{formatDate(record.archive_date || record.archived_at)}</p>
            </div>
            <div className="col-span-2">
              <p className="text-xs text-gray-500">Remarks</p>
              <p className="font-medium text-gray-800">{record.remarks || '-'}</p>
            </div>
          </div>
        </div>
      )}

      {/* PDF Attachments — HOD Viewer can download but not upload or delete */}
      <DocumentPanel record={record} canEdit={hasRole('super_admin', 'controller_admin', 'archival_user')} />

      {/* Actions for non-archived */}
      {!isArchived && hasRole('super_admin', 'controller_admin', 'archival_user') && (
        <div className="border-t border-gray-100 pt-4 space-y-3">

          {mode === 'view' && (
            <div className="flex gap-3">
              <button onClick={() => setMode('archive')} className="btn-success flex items-center gap-2 flex-1">
                <Archive size={15} /> Archive Record
              </button>
              <button
                onClick={() => setMode('flag')}
                className="flex items-center gap-2 px-4 py-2 bg-orange-500 hover:bg-orange-600 text-white font-medium rounded-lg transition-colors flex-1"
              >
                <Flag size={15} /> Flag for Review
              </button>
            </div>
          )}

          {mode === 'archive' && (
            <div className="space-y-3">
              {/* Key fields summary */}
              <div className="bg-blue-50 border border-blue-200 rounded-xl p-3">
                <p className="text-xs font-semibold text-blue-700 mb-2 uppercase tracking-wide">Archiving Record</p>
                <div className="grid grid-cols-2 gap-2 text-xs">
                  {archiveFields.map(f => (
                    <div key={f.field_key}>
                      <span className="text-gray-500">{f.field_label}: </span>
                      <span className="font-medium text-gray-800">
                        {f.field_key === 'amount' && record[f.field_key]
                          ? INR.format(record[f.field_key])
                          : f.field_key === 'transaction_date'
                          ? formatDate(record[f.field_key])
                          : (record[f.field_key] || '-')}
                      </span>
                    </div>
                  ))}
                </div>
              </div>

              {/* Remarks dropdown */}
              <div>
                <label className="block text-sm font-medium text-gray-700 mb-1.5">
                  Remarks <span className="text-xs text-gray-400 font-normal">(optional)</span>
                </label>
                <select
                  value={remarks}
                  onChange={e => setRemarks(e.target.value)}
                  className="input-field"
                >
                  <option value="">— Select a remark —</option>
                  {predefinedRemarks.map(r => (
                    <option key={r.id} value={r.remark_text}>{r.remark_text}</option>
                  ))}
                  <option value="__custom__">Other (type below)...</option>
                </select>
              </div>

              {/* Additional/custom notes */}
              {(remarks === '__custom__' || (remarks && remarks !== '__custom__')) && (
                <div>
                  <label className="block text-sm font-medium text-gray-700 mb-1.5">
                    {remarks === '__custom__' ? 'Custom Remark' : 'Additional Notes (optional)'}
                    {remarks === '__custom__' && <span className="text-red-500"> *</span>}
                  </label>
                  <textarea
                    value={customRemarks}
                    onChange={e => setCustomRemarks(e.target.value)}
                    placeholder={remarks === '__custom__' ? 'Enter your custom remark...' : 'Any additional notes...'}
                    rows={2}
                    className="input-field resize-none"
                  />
                </div>
              )}

              {/* Physical File Location — required */}
              <div className="border border-blue-100 bg-blue-50/50 rounded-xl p-3 space-y-2.5">
                <p className="text-xs font-semibold text-blue-700 uppercase tracking-wide">
                  Physical File Location <span className="text-blue-400 font-normal normal-case">(optional — can be added later)</span>
                </p>
                <div className="grid grid-cols-2 gap-2">
                  <div>
                    <label className="block text-xs font-medium text-gray-600 mb-1">Archival Room No.</label>
                    <input
                      type="text"
                      value={physicalLocation.archival_room_number}
                      onChange={e => { setPhysicalLocation(p => ({ ...p, archival_room_number: e.target.value })); setLocationErrors(p => ({ ...p, archival_room_number: '' })) }}
                      placeholder="e.g. Room 3B"
                      className={`input-field text-sm ${locationErrors.archival_room_number ? 'border-red-400' : ''}`}
                    />
                    {locationErrors.archival_room_number && <p className="text-red-500 text-xs mt-0.5">{locationErrors.archival_room_number}</p>}
                  </div>
                  <div>
                    <label className="block text-xs font-medium text-gray-600 mb-1">File Number</label>
                    <input
                      type="text"
                      value={physicalLocation.file_number}
                      onChange={e => { setPhysicalLocation(p => ({ ...p, file_number: e.target.value })); setLocationErrors(p => ({ ...p, file_number: '' })) }}
                      placeholder="e.g. F-2024-001"
                      className={`input-field text-sm ${locationErrors.file_number ? 'border-red-400' : ''}`}
                    />
                    {locationErrors.file_number && <p className="text-red-500 text-xs mt-0.5">{locationErrors.file_number}</p>}
                  </div>
                </div>
                <div>
                  <label className="block text-xs font-medium text-gray-600 mb-1">Store Rack Details</label>
                  <input
                    type="text"
                    value={physicalLocation.store_rack_details}
                    onChange={e => { setPhysicalLocation(p => ({ ...p, store_rack_details: e.target.value })); setLocationErrors(p => ({ ...p, store_rack_details: '' })) }}
                    placeholder="e.g. Rack 5, Shelf 2"
                    className={`input-field text-sm ${locationErrors.store_rack_details ? 'border-red-400' : ''}`}
                  />
                  {locationErrors.store_rack_details && <p className="text-red-500 text-xs mt-0.5">{locationErrors.store_rack_details}</p>}
                </div>
              </div>

              <div className="flex gap-3">
                <button
                  onClick={handleSubmitArchive}
                  disabled={submitting}
                  className="btn-success flex items-center gap-2 flex-1"
                >
                  {submitting
                    ? <div className="w-4 h-4 border-2 border-white border-t-transparent rounded-full animate-spin" />
                    : <Archive size={15} />}
                  Submit to Archive
                </button>
                <button onClick={() => setMode('view')} className="btn-secondary">Cancel</button>
              </div>
            </div>
          )}

          {mode === 'flag' && (
            <div className="space-y-3">
              <div>
                <label className="block text-sm font-medium text-gray-700 mb-1.5">
                  Reason for Flagging <span className="text-red-500">*</span>
                </label>
                <textarea
                  value={flagReason}
                  onChange={e => setFlagReason(e.target.value)}
                  placeholder="Describe why this record needs review..."
                  rows={3}
                  className="input-field resize-none"
                />
              </div>
              <div className="flex gap-3">
                <button
                  onClick={handleSubmitFlag}
                  disabled={submitting}
                  className="flex items-center gap-2 px-4 py-2 bg-orange-500 hover:bg-orange-600 text-white font-medium rounded-lg transition-colors flex-1"
                >
                  {submitting
                    ? <div className="w-4 h-4 border-2 border-white border-t-transparent rounded-full animate-spin" />
                    : <Flag size={15} />}
                  Submit Flag
                </button>
                <button onClick={() => setMode('view')} className="btn-secondary">Cancel</button>
              </div>
            </div>
          )}
        </div>
      )}
    </div>
  )
}

// ── Main Search & Archive Page ───────────────────────────────────────────────
export default function SearchArchive() {
  const { user, hasRole } = useAuth()
  const { setActiveDept } = useActiveDept()

  // Clear the active dept chip when leaving this page
  useEffect(() => () => setActiveDept(null), [])

  const [departments, setDepartments] = useState([])
  const [filters, setFilters] = useState({
    voucher_number: '',
    grn_number: '',
    invoice_number: '',
    vendor_name: '',
    vendor_code: '',
    po_number: '',
    cost_center: '',
    description: '',
    document_type: '',
    financial_year: '',
    // hod_viewer is locked to their own department; all other roles can choose freely
    department_id: hasRole('hod_viewer') ? (user?.department_id || '') : '',
    start_date: '',
    end_date: '',
    status: ''
  })
  const [results, setResults]       = useState([])
  const [loading, setLoading]       = useState(false)
  const [searched, setSearched]     = useState(false)
  const [pagination, setPagination] = useState({ page: 1, limit: 25, total: 0 })
  const [selectedRecord, setSelectedRecord] = useState(null)
  const [sortConfig, setSortConfig] = useState({ key: '', dir: 'asc' })
  const [searchCols, setSearchCols] = useState(null) // null = use defaults

  // Determine which department's column config to load
  const effectiveDeptId = filters.department_id || user?.department_id?.toString() || ''

  useEffect(() => {
    if (effectiveDeptId) fetchSearchCols(effectiveDeptId)
    else setSearchCols(null)
  }, [effectiveDeptId])

  const fetchSearchCols = async (deptId) => {
    try {
      const { data } = await archiveConfigAPI.getSearchColumns(deptId)
      const cols = data?.data?.columns || []
      setSearchCols(cols.length > 0 ? cols : null)
    } catch { setSearchCols(null) }
  }

  const activeCols = searchCols ?? DEFAULT_SEARCH_COLS

  // Compute which text filter inputs to render based on the selected department's columns.
  // When a dept is selected: show only the columns that have a filterable text mapping.
  // When no dept is selected: fall back to the default 4 text filters.
  const visibleTextFilters = useMemo(() => {
    const deptCols = filters.department_id && searchCols ? activeCols : null
    const keys = deptCols
      ? deptCols.map(c => c.field_key).filter(k => FILTERABLE_KEYS[k])
      : DEFAULT_TEXT_FILTERS
    return keys.map(k => ({
      field_key: k,
      label: (activeCols.find(c => c.field_key === k)?.field_label) ||
             k.replace(/_/g, ' ').replace(/\b\w/g, l => l.toUpperCase()),
      placeholder: FILTERABLE_KEYS[k]?.placeholder || ''
    }))
  }, [filters.department_id, searchCols, activeCols])

  useEffect(() => { fetchDepartments() }, [])

  const fetchDepartments = async () => {
    try {
      const { data } = await departmentsAPI.getAll({ active: true })
      setDepartments(data?.data?.departments || data?.data || [])
    } catch {}
  }

  const handleSearch = async (page = 1) => {
    setLoading(true)
    setSearched(true)
    try {
      const params = { ...filters, page, limit: pagination.limit }
      Object.keys(params).forEach(k => { if (!params[k]) delete params[k] })
      const { data } = await masterAPI.search(params)
      setResults(data?.data?.records || data?.data || [])
      setPagination(p => ({ ...p, page, total: data?.data?.pagination?.total || 0 }))
    } catch (err) {
      toast.error(err.response?.data?.message || 'Search failed')
      setResults([])
    } finally { setLoading(false) }
  }

  const handleReset = () => {
    setFilters({
      voucher_number: '', grn_number: '', invoice_number: '', vendor_name: '',
      vendor_code: '', po_number: '', cost_center: '', description: '',
      document_type: '', financial_year: '',
      department_id: hasRole('hod_viewer') ? (user?.department_id || '') : '',
      start_date: '', end_date: '', status: ''
    })
    setResults([])
    setSearched(false)
    setPagination(p => ({ ...p, page: 1, total: 0 }))
  }

  const handleSort = (key) => {
    setSortConfig(prev => ({ key, dir: prev.key === key && prev.dir === 'asc' ? 'desc' : 'asc' }))
  }

  const totalPages  = Math.ceil(pagination.total / pagination.limit)
  const canArchive  = hasRole('super_admin', 'controller_admin', 'archival_user')

  const SortIcon = ({ col }) => {
    if (sortConfig.key !== col) return <span className="ml-1 text-gray-300">↕</span>
    return <span className="ml-1">{sortConfig.dir === 'asc' ? '↑' : '↓'}</span>
  }

  return (
    <div className="space-y-5">
      {/* Filters */}
      <div className="card p-5">
        <div className="flex items-center gap-2 mb-4">
          <Filter size={16} className="text-gray-500" />
          <h3 className="font-semibold text-gray-800">Search Filters</h3>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">

          {/* ── Department selector (always first, except hod_viewer) ── */}
          {!hasRole('hod_viewer') && (
            <div>
              <label className="block text-xs font-medium text-gray-600 mb-1">Department</label>
              <select
                value={filters.department_id}
                onChange={e => {
                  const newDeptId = e.target.value
                  const picked = departments.find(d => String(d.id) === newDeptId)
                  // Update header chip
                  setActiveDept(picked ? { id: picked.id, name: picked.name } : null)
                  // Clear all text filter values when switching department
                  const cleared = Object.fromEntries(Object.keys(FILTERABLE_KEYS).map(k => [k, '']))
                  setFilters(p => ({ ...p, ...cleared, department_id: newDeptId }))
                  setResults([])
                  setSearched(false)
                }}
                className="input-field"
              >
                <option value="">
                  {hasRole('super_admin', 'controller_admin') ? 'All Departments' : '— Select Department —'}
                </option>
                {departments.map(d => <option key={d.id} value={d.id}>{d.name}</option>)}
              </select>
            </div>
          )}

          {/* ── Dynamic text filters driven by the selected dept's search columns ── */}
          {visibleTextFilters.map(({ field_key, label, placeholder }) => (
            <div key={field_key}>
              <label className="block text-xs font-medium text-gray-600 mb-1">{label}</label>
              <input
                type="text"
                value={filters[field_key] || ''}
                onChange={e => setFilters(p => ({ ...p, [field_key]: e.target.value }))}
                placeholder={placeholder}
                className="input-field"
              />
            </div>
          ))}

          {/* ── Standard fixed filters ── */}
          <div>
            <label className="block text-xs font-medium text-gray-600 mb-1">Document Type</label>
            <select value={filters.document_type} onChange={e => setFilters(p => ({ ...p, document_type: e.target.value }))} className="input-field">
              {DOC_TYPES.map(t => <option key={t} value={t === 'All' ? '' : t}>{t}</option>)}
            </select>
          </div>
          <div>
            <label className="block text-xs font-medium text-gray-600 mb-1">Financial Year</label>
            <input type="text" value={filters.financial_year} onChange={e => setFilters(p => ({ ...p, financial_year: e.target.value }))} placeholder="2024-25" className="input-field" />
          </div>
          <div>
            <label className="block text-xs font-medium text-gray-600 mb-1">Start Date</label>
            <input type="date" value={filters.start_date} onChange={e => setFilters(p => ({ ...p, start_date: e.target.value }))} className="input-field" />
          </div>
          <div>
            <label className="block text-xs font-medium text-gray-600 mb-1">End Date</label>
            <input type="date" value={filters.end_date} onChange={e => setFilters(p => ({ ...p, end_date: e.target.value }))} className="input-field" />
          </div>
          <div>
            <label className="block text-xs font-medium text-gray-600 mb-1">Status</label>
            <select value={filters.status} onChange={e => setFilters(p => ({ ...p, status: e.target.value }))} className="input-field">
              <option value="">All</option>
              <option value="pending">Pending</option>
              <option value="archived">Archived</option>
              <option value="under_review">Under Review</option>
            </select>
          </div>
        </div>

        <div className="flex gap-3 mt-4">
          <button onClick={() => handleSearch(1)} disabled={loading} className="btn-primary flex items-center gap-2">
            {loading ? <div className="w-4 h-4 border-2 border-white border-t-transparent rounded-full animate-spin" /> : <Search size={15} />}
            Search
          </button>
          <button onClick={handleReset} className="btn-secondary flex items-center gap-2">
            <X size={15} /> Reset
          </button>
        </div>
      </div>

      {/* Results */}
      <div className="card">
        <div className="px-5 py-4 border-b border-gray-100 flex items-center justify-between">
          <div>
            <h3 className="font-semibold text-gray-800">Search Results</h3>
            {searched && (
              <p className="text-xs text-gray-500 mt-0.5">
                {pagination.total.toLocaleString()} record{pagination.total !== 1 ? 's' : ''} found
              </p>
            )}
          </div>
          <div className="flex items-center gap-2 text-sm text-gray-500">
            <label>Per page:</label>
            <select
              value={pagination.limit}
              onChange={e => setPagination(p => ({ ...p, limit: Number(e.target.value) }))}
              className="border border-gray-300 rounded px-2 py-1 text-sm"
            >
              {PAGINATION_LIMITS.map(n => <option key={n}>{n}</option>)}
            </select>
          </div>
        </div>

        {!searched ? (
          <div className="p-10 text-center text-gray-400">
            <Search size={40} className="mx-auto mb-3 opacity-30" />
            <p className="text-sm">Use the filters above to search for records</p>
          </div>
        ) : loading ? (
          <div className="p-10 text-center">
            <div className="w-8 h-8 border-2 border-blue-500 border-t-transparent rounded-full animate-spin mx-auto" />
            <p className="text-sm text-gray-500 mt-3">Searching...</p>
          </div>
        ) : results.length === 0 ? (
          <div className="p-10 text-center text-gray-400">
            <FileArchive size={36} className="mx-auto mb-2 opacity-40" />
            <p className="text-sm font-medium text-gray-600">No records found</p>
            <p className="text-xs mt-1">Try adjusting your search filters</p>
          </div>
        ) : (
          <>
            <div className="overflow-x-auto">
              <table className="w-full text-sm">
                <thead>
                  <tr className="table-header">
                    <th className="px-4 py-3 text-left">#</th>
                    {activeCols.map(c => (
                      <th
                        key={c.field_key}
                        className={`px-4 py-3 cursor-pointer ${c.field_key === 'amount' ? 'text-right' : 'text-left'}`}
                        onClick={() => handleSort(c.field_key)}
                      >
                        {c.field_label} <SortIcon col={c.field_key} />
                      </th>
                    ))}
                    <th className="px-4 py-3 text-left">Status</th>
                    <th className="px-4 py-3 text-center">Actions</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-gray-50">
                  {results.map((row, i) => (
                    <tr key={row.id || i} className="hover:bg-gray-50 transition-colors">
                      <td className="px-4 py-3 text-gray-400 text-xs">{(pagination.page - 1) * pagination.limit + i + 1}</td>
                      {activeCols.map(c => (
                        <td
                          key={c.field_key}
                          className={`px-4 py-3 text-xs max-w-[160px] truncate ${c.field_key === 'amount' ? 'text-right text-gray-700 whitespace-nowrap' : 'text-gray-700'}`}
                          title={c.field_key === 'amount' ? undefined : String(row[c.field_key] ?? '')}
                        >
                          {formatCell(c.field_key, row[c.field_key])}
                        </td>
                      ))}
                      <td className="px-4 py-3"><StatusBadge status={row.status || 'pending'} /></td>
                      <td className="px-4 py-3">
                        <div className="flex items-center justify-center gap-1">
                          <button
                            onClick={() => setSelectedRecord(row)}
                            className="p-1.5 text-blue-500 hover:text-blue-700 hover:bg-blue-50 rounded transition-colors"
                            title="View Details"
                          >
                            <Eye size={14} />
                          </button>
                          {canArchive && row.status !== 'archived' && (
                            <button
                              onClick={() => setSelectedRecord(row)}
                              className="p-1.5 text-green-500 hover:text-green-700 hover:bg-green-50 rounded transition-colors"
                              title="Archive"
                            >
                              <Archive size={14} />
                            </button>
                          )}
                          {canArchive && row.status !== 'archived' && (
                            <button
                              onClick={() => setSelectedRecord({ ...row, _openFlag: true })}
                              className="p-1.5 text-orange-500 hover:text-orange-700 hover:bg-orange-50 rounded transition-colors"
                              title="Flag for Review"
                            >
                              <Flag size={14} />
                            </button>
                          )}
                        </div>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>

            {totalPages > 1 && (
              <div className="px-5 py-4 border-t border-gray-100 flex items-center justify-between text-sm text-gray-600">
                <p>
                  Showing {(pagination.page - 1) * pagination.limit + 1}–{Math.min(pagination.page * pagination.limit, pagination.total)} of {pagination.total.toLocaleString()}
                </p>
                <div className="flex items-center gap-1">
                  <button onClick={() => handleSearch(pagination.page - 1)} disabled={pagination.page === 1} className="p-1.5 rounded hover:bg-gray-100 disabled:opacity-40 disabled:cursor-not-allowed"><ChevronLeft size={16} /></button>
                  {[...Array(Math.min(totalPages, 7))].map((_, idx) => {
                    const p = idx + 1
                    return (
                      <button key={p} onClick={() => handleSearch(p)} className={`w-8 h-8 rounded text-sm ${p === pagination.page ? 'bg-blue-600 text-white' : 'hover:bg-gray-100'}`}>{p}</button>
                    )
                  })}
                  <button onClick={() => handleSearch(pagination.page + 1)} disabled={pagination.page >= totalPages} className="p-1.5 rounded hover:bg-gray-100 disabled:opacity-40 disabled:cursor-not-allowed"><ChevronRight size={16} /></button>
                </div>
              </div>
            )}
          </>
        )}
      </div>

      {/* Record Detail Modal */}
      {selectedRecord && (
        <Modal
          title={`Record Details — ${selectedRecord.voucher_number || selectedRecord.grn_number || 'N/A'}`}
          onClose={() => setSelectedRecord(null)}
          size="lg"
        >
          <RecordDetail
            record={selectedRecord}
            onArchive={() => { setSelectedRecord(null); handleSearch(pagination.page) }}
            onClose={() => setSelectedRecord(null)}
          />
        </Modal>
      )}
    </div>
  )
}
