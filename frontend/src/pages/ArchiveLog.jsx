import React, { useState, useEffect, useCallback } from 'react'
import { useAuth } from '../context/AuthContext'
import { archiveAPI, departmentsAPI, reportsAPI, documentsAPI, archiveConfigAPI } from '../services/api'
import Modal from '../components/Modal'
import {
  Archive, Search, X, Download, Printer, Eye, Lock,
  ChevronLeft, ChevronRight, FileText, Flag, CheckCircle,
  AlertTriangle, Paperclip, MapPin, Edit2, Save
} from 'lucide-react'
import { format, parseISO } from 'date-fns'
import toast from 'react-hot-toast'

const INR = new Intl.NumberFormat('en-IN', { style: 'currency', currency: 'INR', maximumFractionDigits: 2 })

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

const downloadFile = (blob, filename) => {
  const url = window.URL.createObjectURL(blob)
  const a = document.createElement('a')
  a.href = url; a.download = filename; a.click()
  window.URL.revokeObjectURL(url)
}

const formatDate = (str) => {
  if (!str) return '-'
  try { return format(parseISO(str), 'dd MMM yyyy') } catch { return str }
}

const formatTime = (str) => {
  if (!str) return '-'
  try { return format(parseISO(str), 'hh:mm a') } catch { return '-' }
}

const formatDateTime = (str) => {
  if (!str) return '-'
  try { return format(parseISO(str), 'dd MMM yyyy, hh:mm a') } catch { return str }
}

// ── Detail view inside modal ─────────────────────────────────────────────────
function RecordDetailView({ record: initialRecord, currentUser }) {
  const [record, setRecord] = useState(initialRecord)
  const [docs, setDocs] = useState([])
  const [editingLocation, setEditingLocation] = useState(false)
  const [locationForm, setLocationForm] = useState({
    archival_room_number: initialRecord.archival_room_number || '',
    file_number: initialRecord.file_number || '',
    store_rack_details: initialRecord.store_rack_details || '',
  })
  const [savingLocation, setSavingLocation] = useState(false)

  useEffect(() => {
    if (record.master_record_id) loadDocs(record.master_record_id)
  }, [record.master_record_id])

  const loadDocs = async (id) => {
    try {
      const { data } = await documentsAPI.getForRecord(id)
      setDocs(data?.data?.documents || [])
    } catch {}
  }

  const handleDownload = async (doc) => {
    try {
      const { data } = await documentsAPI.download(doc.id)
      downloadFile(data, doc.original_name)
    } catch { toast.error('Download failed') }
  }

  const handleSaveLocation = async () => {
    setSavingLocation(true)
    try {
      const { data } = await archiveAPI.updateLocation(record.id, locationForm)
      setRecord(data?.data?.entry || { ...record, ...locationForm })
      setEditingLocation(false)
      toast.success('Physical location saved.')
    } catch (err) {
      toast.error(err.response?.data?.message || 'Failed to save location')
    } finally {
      setSavingLocation(false)
    }
  }

  // Display only the essential archival fields (matches what was entered at archiving time)
  const essentialFields = [
    { label: 'Financial Year',   value: record.financial_year },
    { label: 'Voucher Number',   value: record.voucher_number },
    { label: 'Vendor Name',      value: record.vendor_name },
    { label: 'Amount',           value: record.amount ? INR.format(record.amount) : '-' },
    { label: 'Transaction Date', value: formatDate(record.transaction_date) },
    { label: 'Document Type',    value: record.document_type },
  ]

  return (
    <div className="space-y-4">
      {/* Essential archive fields */}
      <div className="grid grid-cols-2 gap-x-6 gap-y-3">
        {essentialFields.map(({ label, value }) => (
          <div key={label}>
            <p className="text-xs font-medium text-gray-500 uppercase tracking-wide">{label}</p>
            <p className="text-sm text-gray-800 mt-0.5 font-medium">{value || '-'}</p>
          </div>
        ))}
      </div>

      {/* Full record fields (collapsible) */}
      <details className="group">
        <summary className="text-xs text-blue-600 cursor-pointer hover:text-blue-800 font-medium">
          Show all fields ▸
        </summary>
        <div className="mt-2 grid grid-cols-2 gap-x-6 gap-y-2 pt-2 border-t border-gray-100">
          {[
            { label: 'GRN Number',    value: record.grn_number },
            { label: 'Invoice Number', value: record.invoice_number },
            { label: 'Cost Center',   value: record.cost_center },
            { label: 'GL Account',    value: record.gl_account },
            { label: 'Description',   value: record.description },
            { label: 'Department',    value: record.department_name },
          ].map(({ label, value }) => (
            <div key={label}>
              <p className="text-xs font-medium text-gray-400 uppercase tracking-wide">{label}</p>
              <p className="text-sm text-gray-700 mt-0.5">{value || '-'}</p>
            </div>
          ))}
        </div>
      </details>

      {/* Archive info */}
      <div className="bg-green-50 border border-green-200 rounded-xl p-4">
        <h4 className="text-sm font-semibold text-green-800 mb-2 flex items-center gap-2">
          <CheckCircle size={14} /> Archive Information
        </h4>
        <div className="grid grid-cols-2 gap-3 text-sm">
          <div>
            <p className="text-xs text-gray-500">Archived By</p>
            <p className="font-medium text-gray-800">{record.archived_by_name || record.archived_by || '-'}</p>
          </div>
          <div>
            <p className="text-xs text-gray-500">Archive Date & Time</p>
            <p className="font-medium text-gray-800">
              {record.archive_date ? `${formatDate(record.archive_date)} ${record.archive_time || ''}`.trim() : formatDateTime(record.archived_at)}
            </p>
          </div>
          <div className="col-span-2">
            <p className="text-xs text-gray-500">Remarks</p>
            <p className="font-medium text-gray-800">{record.remarks || '-'}</p>
          </div>
        </div>
      </div>

      {/* Physical file location — always shown, editable based on role */}
      <div className="bg-blue-50 border border-blue-200 rounded-xl p-4">
        <div className="flex items-center justify-between mb-2">
          <h4 className="text-sm font-semibold text-blue-800 flex items-center gap-2">
            <MapPin size={14} /> Physical File Location
          </h4>
          {(() => {
            const canEdit = currentUser?.role === 'super_admin' || currentUser?.role === 'controller_admin' ||
              (currentUser?.role === 'archival_user' && currentUser?.can_edit_archive)
            if (!canEdit) return null
            return !editingLocation ? (
              <button
                onClick={() => { setLocationForm({ archival_room_number: record.archival_room_number || '', file_number: record.file_number || '', store_rack_details: record.store_rack_details || '' }); setEditingLocation(true) }}
                className="flex items-center gap-1 text-xs text-blue-600 hover:text-blue-800 font-medium"
              >
                <Edit2 size={12} /> {(record.archival_room_number || record.file_number || record.store_rack_details) ? 'Edit' : 'Add Location'}
              </button>
            ) : (
              <div className="flex gap-2">
                <button onClick={() => setEditingLocation(false)} className="text-xs text-gray-500 hover:text-gray-700">Cancel</button>
                <button
                  onClick={handleSaveLocation}
                  disabled={savingLocation}
                  className="flex items-center gap-1 text-xs bg-blue-600 text-white px-2 py-0.5 rounded hover:bg-blue-700 disabled:opacity-60"
                >
                  <Save size={11} /> {savingLocation ? 'Saving…' : 'Save'}
                </button>
              </div>
            )
          })()}
        </div>
        {editingLocation ? (
          <div className="space-y-2">
            <div className="grid grid-cols-2 gap-2">
              <div>
                <label className="text-xs text-gray-500 block mb-0.5">Archival Room No.</label>
                <input type="text" value={locationForm.archival_room_number} onChange={e => setLocationForm(p => ({ ...p, archival_room_number: e.target.value }))}
                  placeholder="e.g. Room 3B" className="input-field text-sm" />
              </div>
              <div>
                <label className="text-xs text-gray-500 block mb-0.5">File Number</label>
                <input type="text" value={locationForm.file_number} onChange={e => setLocationForm(p => ({ ...p, file_number: e.target.value }))}
                  placeholder="e.g. F-2024-001" className="input-field text-sm" />
              </div>
            </div>
            <div>
              <label className="text-xs text-gray-500 block mb-0.5">Store Rack Details</label>
              <input type="text" value={locationForm.store_rack_details} onChange={e => setLocationForm(p => ({ ...p, store_rack_details: e.target.value }))}
                placeholder="e.g. Rack 5, Shelf 2" className="input-field text-sm" />
            </div>
          </div>
        ) : (
          <div className="grid grid-cols-2 gap-3 text-sm">
            <div>
              <p className="text-xs text-gray-500">Archival Room No.</p>
              <p className="font-medium text-gray-800">{record.archival_room_number || <span className="text-gray-400 italic">Not set</span>}</p>
            </div>
            <div>
              <p className="text-xs text-gray-500">File Number</p>
              <p className="font-medium text-gray-800">{record.file_number || <span className="text-gray-400 italic">Not set</span>}</p>
            </div>
            <div className="col-span-2">
              <p className="text-xs text-gray-500">Store Rack Details</p>
              <p className="font-medium text-gray-800">{record.store_rack_details || <span className="text-gray-400 italic">Not set</span>}</p>
            </div>
          </div>
        )}
      </div>

      {/* Attached documents */}
      {docs.length > 0 && (
        <div className="border border-gray-200 rounded-xl p-3">
          <h4 className="text-sm font-semibold text-gray-700 mb-2 flex items-center gap-2">
            <Paperclip size={14} className="text-gray-400" /> Attached Documents ({docs.length})
          </h4>
          <ul className="space-y-1.5">
            {docs.map(doc => (
              <li key={doc.id} className="flex items-center gap-2 p-2 bg-gray-50 rounded">
                <FileText size={13} className="text-blue-400" />
                <span className="flex-1 text-xs text-gray-700 truncate">{doc.original_name}</span>
                <button onClick={() => handleDownload(doc)} className="text-blue-500 hover:text-blue-700 p-1 rounded">
                  <Download size={13} />
                </button>
              </li>
            ))}
          </ul>
        </div>
      )}
    </div>
  )
}

// ── Flag Review Modal ────────────────────────────────────────────────────────
function FlagModal({ record, onClose, onSuccess }) {
  const [reason, setReason] = useState('')
  const [submitting, setSubmitting] = useState(false)

  const handleSubmit = async () => {
    if (!reason.trim()) { toast.error('Please provide a reason'); return }
    setSubmitting(true)
    try {
      await archiveAPI.flagReview({ record_id: record.master_record_id, reason: reason.trim() })
      toast.success('Record marked as pending review')
      onSuccess()
    } catch (err) {
      toast.error(err.response?.data?.message || 'Failed to flag record')
    } finally { setSubmitting(false) }
  }

  return (
    <div className="space-y-4">
      <div className="flex items-start gap-3 bg-orange-50 border border-orange-200 rounded-xl p-3">
        <AlertTriangle size={16} className="text-orange-500 mt-0.5 flex-shrink-0" />
        <div>
          <p className="text-sm font-medium text-orange-800">Mark for Review</p>
          <p className="text-xs text-orange-600 mt-0.5">
            This will flag the record as "Pending Review". The archive entry remains immutable.
          </p>
        </div>
      </div>
      <div>
        <label className="block text-sm font-medium text-gray-700 mb-1.5">
          Reason <span className="text-red-500">*</span>
        </label>
        <textarea
          value={reason}
          onChange={e => setReason(e.target.value)}
          placeholder="Explain why this archived record needs review..."
          rows={3}
          className="input-field resize-none"
          autoFocus
        />
      </div>
      <div className="flex gap-3">
        <button
          onClick={handleSubmit}
          disabled={submitting}
          className="flex items-center gap-2 px-4 py-2 bg-orange-500 hover:bg-orange-600 text-white font-medium rounded-lg transition-colors flex-1"
        >
          {submitting
            ? <div className="w-4 h-4 border-2 border-white border-t-transparent rounded-full animate-spin" />
            : <Flag size={15} />}
          Mark for Review
        </button>
        <button onClick={onClose} className="btn-secondary">Cancel</button>
      </div>
    </div>
  )
}

// ── Main ArchiveLog page ─────────────────────────────────────────────────────
export default function ArchiveLog() {
  const { user, hasRole } = useAuth()

  const [departments, setDepartments] = useState([])
  const [filters, setFilters] = useState({
    department_id: hasRole('super_admin', 'controller_admin') ? '' : (user?.department_id || ''),
    financial_year: '',
    start_date: '',
    end_date: '',
    voucher_number: '',
    archived_by: ''
  })
  const [records, setRecords]       = useState([])
  const [loading, setLoading]       = useState(true)
  const [exporting, setExporting]   = useState({ excel: false, pdf: false })
  const [pagination, setPagination] = useState({ page: 1, limit: 25, total: 0 })
  const [selectedRecord, setSelectedRecord]   = useState(null)
  const [flagRecord, setFlagRecord]           = useState(null)
  const [sortConfig, setSortConfig] = useState({ key: 'archive_date', dir: 'desc' })
  const [searchCols, setSearchCols] = useState(null) // null = use defaults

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

  useEffect(() => {
    fetchDepartments()
    fetchRecords()
  }, [])

  const fetchDepartments = async () => {
    try {
      const { data } = await departmentsAPI.getAll({ active: true })
      setDepartments(data?.data?.departments || data?.data || [])
    } catch {}
  }

  const fetchRecords = async (page = 1, overrideFilters = null) => {
    setLoading(true)
    const f = overrideFilters ?? filters
    try {
      const params = { ...f, page, limit: pagination.limit }
      Object.keys(params).forEach(k => { if (!params[k]) delete params[k] })
      const { data } = await archiveAPI.getLog(params)
      setRecords(data?.data?.entries || data?.data?.records || [])
      setPagination(p => ({ ...p, page, total: data?.data?.pagination?.total || 0 }))
    } catch (err) {
      toast.error(err.response?.data?.message || 'Failed to load archive log')
    } finally { setLoading(false) }
  }

  const handleSearch  = () => fetchRecords(1)
  const handleReset   = () => {
    const reset = {
      department_id: hasRole('super_admin', 'controller_admin') ? '' : (user?.department_id || ''),
      financial_year: '', start_date: '', end_date: '', voucher_number: '', archived_by: ''
    }
    setFilters(reset)
    fetchRecords(1, reset)
  }

  const handleExportExcel = async () => {
    setExporting(p => ({ ...p, excel: true }))
    try {
      const params = { ...filters }
      Object.keys(params).forEach(k => { if (!params[k]) delete params[k] })
      const { data } = await reportsAPI.exportExcel(params)
      downloadFile(data, `archive_log_${format(new Date(), 'yyyyMMdd')}.xlsx`)
      toast.success('Excel exported')
    } catch { toast.error('Export failed') }
    finally { setExporting(p => ({ ...p, excel: false })) }
  }

  const handleExportPdf = async () => {
    setExporting(p => ({ ...p, pdf: true }))
    try {
      const params = { ...filters }
      Object.keys(params).forEach(k => { if (!params[k]) delete params[k] })
      const { data } = await reportsAPI.exportPdf(params)
      downloadFile(data, `archive_log_${format(new Date(), 'yyyyMMdd')}.pdf`)
      toast.success('PDF exported')
    } catch { toast.error('Export failed') }
    finally { setExporting(p => ({ ...p, pdf: false })) }
  }

  const handleSort = (key) => {
    setSortConfig(prev => ({ key, dir: prev.key === key && prev.dir === 'asc' ? 'desc' : 'asc' }))
  }

  const totalPages = Math.ceil(pagination.total / pagination.limit)

  const SortIcon = ({ col }) => {
    if (sortConfig.key !== col) return <span className="ml-1 text-gray-300">↕</span>
    return <span className="ml-1">{sortConfig.dir === 'asc' ? '↑' : '↓'}</span>
  }

  const canFlag = hasRole('super_admin', 'controller_admin', 'archival_user')

  return (
    <div className="space-y-5">
      {/* Immutability notice */}
      <div className="bg-amber-50 border border-amber-200 rounded-xl px-4 py-3 flex items-center gap-3">
        <Lock size={16} className="text-amber-600 flex-shrink-0" />
        <p className="text-sm text-amber-800 font-medium">
          Archive Log is immutable. Records cannot be edited or deleted once archived. You may flag records for review.
        </p>
      </div>

      {/* Filters */}
      <div className="card p-5">
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-6 gap-4">
          {hasRole('super_admin', 'controller_admin') && (
            <div>
              <label className="block text-xs font-medium text-gray-600 mb-1">Department</label>
              <select value={filters.department_id} onChange={e => setFilters(p => ({ ...p, department_id: e.target.value }))} className="input-field">
                <option value="">All Departments</option>
                {departments.map(d => <option key={d.id} value={d.id}>{d.name}</option>)}
              </select>
            </div>
          )}
          <div>
            <label className="block text-xs font-medium text-gray-600 mb-1">Financial Year</label>
            <input type="text" value={filters.financial_year} onChange={e => setFilters(p => ({ ...p, financial_year: e.target.value }))} placeholder="2024-25" className="input-field" />
          </div>
          <div>
            <label className="block text-xs font-medium text-gray-600 mb-1">Voucher #</label>
            <input type="text" value={filters.voucher_number} onChange={e => setFilters(p => ({ ...p, voucher_number: e.target.value }))} placeholder="VCH-001" className="input-field" />
          </div>
          <div>
            <label className="block text-xs font-medium text-gray-600 mb-1">Archived By</label>
            <input type="text" value={filters.archived_by} onChange={e => setFilters(p => ({ ...p, archived_by: e.target.value }))} placeholder="Username" className="input-field" />
          </div>
          <div>
            <label className="block text-xs font-medium text-gray-600 mb-1">Start Date</label>
            <input type="date" value={filters.start_date} onChange={e => setFilters(p => ({ ...p, start_date: e.target.value }))} className="input-field" />
          </div>
          <div>
            <label className="block text-xs font-medium text-gray-600 mb-1">End Date</label>
            <input type="date" value={filters.end_date} onChange={e => setFilters(p => ({ ...p, end_date: e.target.value }))} className="input-field" />
          </div>
        </div>
        <div className="flex gap-3 mt-4">
          <button onClick={handleSearch} disabled={loading} className="btn-primary flex items-center gap-2">
            {loading ? <div className="w-4 h-4 border-2 border-white border-t-transparent rounded-full animate-spin" /> : <Search size={15} />}
            Search
          </button>
          <button onClick={handleReset} className="btn-secondary flex items-center gap-2">
            <X size={15} /> Reset
          </button>
        </div>
      </div>

      {/* Table */}
      <div className="card">
        <div className="px-5 py-4 border-b border-gray-100 flex flex-wrap items-center justify-between gap-3">
          <div>
            <h3 className="font-semibold text-gray-800">Archive Log</h3>
            <p className="text-xs text-gray-500 mt-0.5">{pagination.total.toLocaleString()} records</p>
          </div>
          <div className="flex flex-wrap gap-2 no-print">
            <button onClick={handleExportExcel} disabled={exporting.excel} className="flex items-center gap-1.5 text-sm px-3 py-1.5 bg-green-600 hover:bg-green-700 text-white rounded-lg transition-colors">
              {exporting.excel ? <div className="w-3 h-3 border-2 border-white border-t-transparent rounded-full animate-spin" /> : <Download size={14} />}
              Excel
            </button>
            <button onClick={handleExportPdf} disabled={exporting.pdf} className="flex items-center gap-1.5 text-sm px-3 py-1.5 bg-red-600 hover:bg-red-700 text-white rounded-lg transition-colors">
              {exporting.pdf ? <div className="w-3 h-3 border-2 border-white border-t-transparent rounded-full animate-spin" /> : <FileText size={14} />}
              PDF
            </button>
            <button onClick={() => window.print()} className="flex items-center gap-1.5 text-sm px-3 py-1.5 bg-gray-600 hover:bg-gray-700 text-white rounded-lg transition-colors">
              <Printer size={14} /> Print
            </button>
            <select value={pagination.limit} onChange={e => setPagination(p => ({ ...p, limit: Number(e.target.value) }))} className="border border-gray-300 rounded px-2 py-1.5 text-sm">
              {[10, 25, 50].map(n => <option key={n}>{n}</option>)}
            </select>
          </div>
        </div>

        {loading ? (
          <div className="p-10 text-center">
            <div className="w-8 h-8 border-2 border-blue-500 border-t-transparent rounded-full animate-spin mx-auto" />
            <p className="text-sm text-gray-500 mt-3">Loading archive log...</p>
          </div>
        ) : records.length === 0 ? (
          <div className="p-10 text-center text-gray-400">
            <Archive size={36} className="mx-auto mb-2 opacity-40" />
            <p className="text-sm font-medium text-gray-600">No archived records found</p>
            <p className="text-xs mt-1">Adjust filters to see more records</p>
          </div>
        ) : (
          <>
            <div className="overflow-x-auto">
              <table className="w-full text-sm">
                <thead>
                  <tr className="table-header">
                    <th className="px-3 py-3 text-left">#</th>
                    {activeCols.map(c => (
                      <th
                        key={c.field_key}
                        className={`px-3 py-3 cursor-pointer ${c.field_key === 'amount' ? 'text-right' : 'text-left'}`}
                        onClick={() => handleSort(c.field_key)}
                      >
                        {c.field_label} <SortIcon col={c.field_key} />
                      </th>
                    ))}
                    <th className="px-3 py-3 text-left cursor-pointer" onClick={() => handleSort('archive_date')}>Archived Date <SortIcon col="archive_date" /></th>
                    <th className="px-3 py-3 text-left">Archived By</th>
                    <th className="px-3 py-3 text-left">Remarks</th>
                    <th className="px-3 py-3 text-left">Review</th>
                    <th className="px-3 py-3 text-center no-print">Actions</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-gray-50">
                  {records.map((row, i) => (
                    <tr key={row.id || i} className={`hover:bg-gray-50 transition-colors ${row.is_flagged_for_review ? 'bg-orange-50/40' : ''}`}>
                      <td className="px-3 py-3 text-gray-400 text-xs">{(pagination.page - 1) * pagination.limit + i + 1}</td>
                      {activeCols.map(c => (
                        <td
                          key={c.field_key}
                          className={`px-3 py-3 text-xs max-w-[140px] truncate ${c.field_key === 'amount' ? 'text-right text-gray-700 whitespace-nowrap' : 'text-gray-700'}`}
                          title={c.field_key === 'amount' ? undefined : String(row[c.field_key] ?? '')}
                        >
                          {formatCell(c.field_key, row[c.field_key])}
                        </td>
                      ))}
                      {/* Fixed suffix columns */}
                      <td className="px-3 py-3 text-gray-600 whitespace-nowrap text-xs">
                        {formatDate(row.archive_date || row.archived_at)}
                        {row.archive_time && <span className="text-gray-400 ml-1">{row.archive_time}</span>}
                      </td>
                      <td className="px-3 py-3 text-gray-600 text-xs">{row.archived_by_name || row.archived_by || '-'}</td>
                      <td className="px-3 py-3 text-gray-500 text-xs max-w-[130px] truncate" title={row.remarks}>{row.remarks || '-'}</td>
                      <td className="px-3 py-3">
                        {row.is_flagged_for_review ? (
                          <span className="flex items-center gap-1 text-xs text-orange-600 font-medium">
                            <AlertTriangle size={12} /> Review
                          </span>
                        ) : (
                          <span className="text-xs text-gray-300">—</span>
                        )}
                      </td>
                      <td className="px-3 py-3 text-center no-print">
                        <div className="flex items-center justify-center gap-1">
                          <button
                            onClick={() => setSelectedRecord(row)}
                            className="p-1.5 text-blue-500 hover:text-blue-700 hover:bg-blue-50 rounded transition-colors"
                            title="View Details"
                          >
                            <Eye size={14} />
                          </button>
                          {canFlag && !row.is_flagged_for_review && (
                            <button
                              onClick={() => setFlagRecord(row)}
                              className="p-1.5 text-orange-400 hover:text-orange-600 hover:bg-orange-50 rounded transition-colors"
                              title="Mark for Review"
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
              <div className="px-5 py-4 border-t border-gray-100 flex flex-wrap items-center justify-between gap-3 text-sm text-gray-600 no-print">
                <p>Showing {(pagination.page - 1) * pagination.limit + 1}–{Math.min(pagination.page * pagination.limit, pagination.total)} of {pagination.total.toLocaleString()}</p>
                <div className="flex items-center gap-1">
                  <button onClick={() => fetchRecords(pagination.page - 1)} disabled={pagination.page === 1} className="p-1.5 rounded hover:bg-gray-100 disabled:opacity-40 disabled:cursor-not-allowed"><ChevronLeft size={16} /></button>
                  {[...Array(Math.min(totalPages, 7))].map((_, idx) => {
                    const p = idx + 1
                    return (
                      <button key={p} onClick={() => fetchRecords(p)} className={`w-8 h-8 rounded text-sm ${p === pagination.page ? 'bg-blue-600 text-white' : 'hover:bg-gray-100'}`}>{p}</button>
                    )
                  })}
                  <button onClick={() => fetchRecords(pagination.page + 1)} disabled={pagination.page >= totalPages} className="p-1.5 rounded hover:bg-gray-100 disabled:opacity-40 disabled:cursor-not-allowed"><ChevronRight size={16} /></button>
                </div>
              </div>
            )}
          </>
        )}
      </div>

      {/* Detail Modal */}
      {selectedRecord && (
        <Modal
          title={`Archive Record — ${selectedRecord.voucher_number || 'N/A'}`}
          onClose={() => setSelectedRecord(null)}
          size="lg"
        >
          <RecordDetailView record={selectedRecord} currentUser={user} />
        </Modal>
      )}

      {/* Flag for Review Modal */}
      {flagRecord && (
        <Modal
          title={`Mark for Review — ${flagRecord.voucher_number || 'N/A'}`}
          onClose={() => setFlagRecord(null)}
          size="md"
        >
          <FlagModal
            record={flagRecord}
            onClose={() => setFlagRecord(null)}
            onSuccess={() => { setFlagRecord(null); fetchRecords(pagination.page) }}
          />
        </Modal>
      )}
    </div>
  )
}
