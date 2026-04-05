import React, { useState, useEffect, useCallback, useRef } from 'react'
import { useAuth } from '../context/AuthContext'
import { archiveAPI, departmentsAPI, documentsAPI } from '../services/api'
import {
  Archive, Search, ChevronLeft, ChevronRight, Eye, Trash2,
  Download, FileText, Paperclip, MapPin, X, RefreshCw,
  Filter, Building2, Calendar, AlertTriangle, Edit2, Save, Upload, Plus
} from 'lucide-react'
import { format, parseISO } from 'date-fns'
import toast from 'react-hot-toast'

const INR = new Intl.NumberFormat('en-IN', { style: 'currency', currency: 'INR', maximumFractionDigits: 2 })

function formatDate(str) {
  if (!str) return '-'
  try { return format(parseISO(str), 'dd MMM yyyy') } catch { return str }
}

function formatDateTime(str) {
  if (!str) return '-'
  try { return format(parseISO(str), 'dd MMM yyyy, hh:mm a') } catch { return str }
}

// ── Documents panel for an archived record ──────────────────────────────────
function AttachmentsPanel({ masterRecordId, canEdit }) {
  const [docs, setDocs] = useState([])
  const [loading, setLoading] = useState(true)
  const [uploading, setUploading] = useState(false)
  const fileRef = useRef(null)

  const loadDocs = () => {
    if (!masterRecordId) return
    setLoading(true)
    documentsAPI.getForRecord(masterRecordId)
      .then(r => setDocs(r.data?.data?.documents || []))
      .catch(() => {})
      .finally(() => setLoading(false))
  }

  useEffect(() => { loadDocs() }, [masterRecordId])

  const handleDownload = async (doc) => {
    try {
      const { data } = await documentsAPI.download(doc.id)
      const url = window.URL.createObjectURL(data)
      const a = document.createElement('a')
      a.href = url; a.download = doc.original_name; a.click()
      window.URL.revokeObjectURL(url)
    } catch { toast.error('Download failed') }
  }

  const handleUpload = async (e) => {
    const files = Array.from(e.target.files)
    if (!files.length) return
    setUploading(true)
    try {
      for (const file of files) {
        const fd = new FormData()
        fd.append('file', file)
        await documentsAPI.upload(masterRecordId, fd)
      }
      toast.success(`${files.length} file${files.length > 1 ? 's' : ''} uploaded`)
      loadDocs()
    } catch (err) {
      toast.error(err.response?.data?.message || 'Upload failed')
    } finally {
      setUploading(false)
      if (fileRef.current) fileRef.current.value = ''
    }
  }

  if (loading) return <p className="text-xs text-gray-400 py-2">Loading attachments…</p>

  return (
    <div>
      {docs.length === 0
        ? <p className="text-xs text-gray-400 py-1 italic">No attachments</p>
        : (
          <ul className="space-y-1 mt-1">
            {docs.map(doc => (
              <li key={doc.id} className="flex items-center gap-2 p-1.5 bg-gray-50 rounded">
                <FileText size={12} className="text-blue-400 flex-shrink-0" />
                <span className="flex-1 text-xs text-gray-700 truncate" title={doc.original_name}>
                  {doc.original_name}
                </span>
                <button onClick={() => handleDownload(doc)} className="p-1 text-blue-500 hover:text-blue-700 rounded" title="Download">
                  <Download size={12} />
                </button>
              </li>
            ))}
          </ul>
        )
      }
      {canEdit && (
        <div className="mt-2">
          <input ref={fileRef} type="file" multiple className="hidden" onChange={handleUpload} />
          <button
            onClick={() => fileRef.current?.click()}
            disabled={uploading}
            className="flex items-center gap-1.5 text-xs text-blue-600 hover:text-blue-800 font-medium disabled:opacity-60"
          >
            {uploading
              ? <div className="w-3 h-3 border border-blue-500 border-t-transparent rounded-full animate-spin" />
              : <Plus size={12} />}
            {uploading ? 'Uploading…' : 'Upload Document'}
          </button>
        </div>
      )}
    </div>
  )
}

// ── Record Detail Drawer ─────────────────────────────────────────────────────
function RecordDrawer({ entry: initialEntry, onClose, onDelete, canDelete, currentUser }) {
  const [entry, setEntry] = useState(initialEntry)
  const [confirmingDelete, setConfirmingDelete] = useState(false)
  const [deleting, setDeleting] = useState(false)
  const [editingLocation, setEditingLocation] = useState(false)
  const [locationForm, setLocationForm] = useState({
    archival_room_number: initialEntry.archival_room_number || '',
    file_number: initialEntry.file_number || '',
    store_rack_details: initialEntry.store_rack_details || '',
  })
  const [savingLocation, setSavingLocation] = useState(false)

  const canEdit = currentUser?.role === 'super_admin' || currentUser?.role === 'controller_admin' ||
    (currentUser?.role === 'archival_user' && currentUser?.can_edit_archive)

  const handleDelete = async () => {
    setDeleting(true)
    try {
      await onDelete(entry.id)
      onClose()
    } finally {
      setDeleting(false)
      setConfirmingDelete(false)
    }
  }

  const handleSaveLocation = async () => {
    setSavingLocation(true)
    try {
      const { data } = await archiveAPI.updateLocation(entry.id, locationForm)
      setEntry(prev => ({ ...prev, ...locationForm, ...(data?.data?.entry || {}) }))
      setEditingLocation(false)
      toast.success('Physical location saved.')
    } catch (err) {
      toast.error(err.response?.data?.message || 'Failed to save location')
    } finally {
      setSavingLocation(false)
    }
  }

  const fields = [
    { label: 'Voucher Number',   value: entry.voucher_number },
    { label: 'GRN Number',       value: entry.grn_number },
    { label: 'Invoice Number',   value: entry.invoice_number },
    { label: 'Invoice Date',     value: formatDate(entry.invoice_date) },
    { label: 'Vendor Name',      value: entry.vendor_name },
    { label: 'Vendor Code',      value: entry.vendor_code },
    { label: 'PO Number',        value: entry.po_number },
    { label: 'Amount',           value: entry.amount ? INR.format(entry.amount) : '-' },
    { label: 'Voucher Date',     value: formatDate(entry.transaction_date) },
    { label: 'Organisation',     value: entry.cost_center },
    { label: 'GL Account',       value: entry.gl_account },
    { label: 'Document Type',    value: entry.document_type },
    { label: 'Financial Year',   value: entry.financial_year },
    { label: 'Department',       value: entry.department_name },
    { label: 'Description',      value: entry.description },
  ]

  return (
    <div className="fixed inset-0 z-50 flex justify-end">
      <div className="absolute inset-0 bg-black bg-opacity-30" onClick={onClose} />
      <div className="relative z-10 w-full max-w-lg bg-white shadow-2xl flex flex-col h-full overflow-hidden">
        {/* Header */}
        <div className="flex items-center justify-between px-5 py-4 border-b border-gray-100 bg-gray-50">
          <div>
            <h3 className="text-base font-semibold text-gray-800">Archived Record</h3>
            <p className="text-xs text-gray-500 mt-0.5">{entry.voucher_number || `Archive #${entry.id}`}</p>
          </div>
          <button onClick={onClose} className="p-1.5 rounded-lg text-gray-400 hover:text-gray-600 hover:bg-gray-100">
            <X size={16} />
          </button>
        </div>

        {/* Content */}
        <div className="flex-1 overflow-y-auto p-5 space-y-4">
          {/* Archive metadata */}
          <div className="bg-green-50 border border-green-200 rounded-xl p-3">
            <p className="text-xs font-semibold text-green-700 uppercase tracking-wide mb-2 flex items-center gap-1.5">
              <Archive size={12} /> Archive Details
            </p>
            <div className="grid grid-cols-2 gap-2 text-xs">
              <div>
                <p className="text-gray-500">Archived By</p>
                <p className="font-medium text-gray-800">{entry.archived_by_name || '-'}</p>
              </div>
              <div>
                <p className="text-gray-500">Archive Date</p>
                <p className="font-medium text-gray-800">
                  {entry.archive_date ? `${entry.archive_date} ${entry.archive_time || ''}`.trim() : formatDate(entry.archived_at)}
                </p>
              </div>
              {entry.remarks && (
                <div className="col-span-2">
                  <p className="text-gray-500">Remarks</p>
                  <p className="font-medium text-gray-800">{entry.remarks}</p>
                </div>
              )}
            </div>
          </div>

          {/* Physical location — always shown, editable if permitted */}
          <div className="bg-blue-50 border border-blue-100 rounded-xl p-3">
            <div className="flex items-center justify-between mb-2">
              <p className="text-xs font-semibold text-blue-700 uppercase tracking-wide flex items-center gap-1.5">
                <MapPin size={12} /> Physical Location
              </p>
              {canEdit && !editingLocation && (
                <button
                  onClick={() => { setLocationForm({ archival_room_number: entry.archival_room_number || '', file_number: entry.file_number || '', store_rack_details: entry.store_rack_details || '' }); setEditingLocation(true) }}
                  className="flex items-center gap-1 text-xs text-blue-600 hover:text-blue-800 font-medium"
                >
                  <Edit2 size={11} /> {(entry.archival_room_number || entry.file_number || entry.store_rack_details) ? 'Edit' : 'Add Location'}
                </button>
              )}
              {canEdit && editingLocation && (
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
              )}
            </div>

            {editingLocation ? (
              <div className="space-y-2">
                <div className="grid grid-cols-2 gap-2">
                  <div>
                    <label className="text-xs text-gray-500 block mb-0.5">Archival Room No.</label>
                    <input type="text" value={locationForm.archival_room_number} onChange={e => setLocationForm(p => ({ ...p, archival_room_number: e.target.value }))} placeholder="e.g. Room 3B" className="input-field text-xs" />
                  </div>
                  <div>
                    <label className="text-xs text-gray-500 block mb-0.5">File Number</label>
                    <input type="text" value={locationForm.file_number} onChange={e => setLocationForm(p => ({ ...p, file_number: e.target.value }))} placeholder="e.g. F-2024-001" className="input-field text-xs" />
                  </div>
                </div>
                <div>
                  <label className="text-xs text-gray-500 block mb-0.5">Store Rack Details</label>
                  <input type="text" value={locationForm.store_rack_details} onChange={e => setLocationForm(p => ({ ...p, store_rack_details: e.target.value }))} placeholder="e.g. Rack 5, Shelf 2" className="input-field text-xs" />
                </div>
              </div>
            ) : (
              <div className="grid grid-cols-2 gap-2 text-xs">
                <div>
                  <p className="text-gray-500">Room</p>
                  <p className="font-medium text-gray-800">{entry.archival_room_number || <span className="text-gray-400 italic">Not set</span>}</p>
                </div>
                <div>
                  <p className="text-gray-500">File No.</p>
                  <p className="font-medium text-gray-800">{entry.file_number || <span className="text-gray-400 italic">Not set</span>}</p>
                </div>
                <div className="col-span-2">
                  <p className="text-gray-500">Rack Details</p>
                  <p className="font-medium text-gray-800">{entry.store_rack_details || <span className="text-gray-400 italic">Not set</span>}</p>
                </div>
              </div>
            )}
          </div>

          {/* Record fields */}
          <div>
            <p className="text-xs font-semibold text-gray-500 uppercase tracking-wide mb-2">Record Details</p>
            <div className="grid grid-cols-2 gap-x-4 gap-y-2.5">
              {fields.map(({ label, value }) => (
                <div key={label}>
                  <p className="text-xs text-gray-400">{label}</p>
                  <p className="text-sm font-medium text-gray-800">{value || '-'}</p>
                </div>
              ))}
            </div>
          </div>

          {/* Attachments */}
          <div className="border border-gray-200 rounded-xl p-3">
            <p className="text-xs font-semibold text-gray-700 mb-1.5 flex items-center gap-1.5">
              <Paperclip size={12} className="text-gray-400" /> Attached Documents
            </p>
            <AttachmentsPanel masterRecordId={entry.master_record_id} canEdit={canEdit} />
          </div>
        </div>

        {/* Footer actions — super_admin delete */}
        {canDelete && (
          <div className="px-5 py-4 border-t border-gray-100 bg-gray-50">
            {!confirmingDelete ? (
              <button
                onClick={() => setConfirmingDelete(true)}
                className="flex items-center gap-2 w-full px-4 py-2.5 bg-red-50 border border-red-200 text-red-600 hover:bg-red-100 rounded-lg text-sm font-medium transition-colors"
              >
                <Trash2 size={15} />
                Delete This Archived Record
              </button>
            ) : (
              <div className="space-y-2">
                <div className="flex items-start gap-2 p-3 bg-red-50 border border-red-200 rounded-lg">
                  <AlertTriangle size={15} className="text-red-500 flex-shrink-0 mt-0.5" />
                  <p className="text-xs text-red-700">
                    This will delete the archive log entry and un-archive the master record. The action is logged to audit trail. Are you sure?
                  </p>
                </div>
                <div className="flex gap-2">
                  <button
                    onClick={handleDelete}
                    disabled={deleting}
                    className="flex-1 flex items-center justify-center gap-1.5 px-4 py-2 bg-red-600 hover:bg-red-700 text-white rounded-lg text-sm font-medium transition-colors"
                  >
                    {deleting
                      ? <div className="w-3.5 h-3.5 border-2 border-white border-t-transparent rounded-full animate-spin" />
                      : <Trash2 size={13} />}
                    Yes, Delete
                  </button>
                  <button
                    onClick={() => setConfirmingDelete(false)}
                    className="flex-1 px-4 py-2 bg-white border border-gray-200 text-gray-600 hover:bg-gray-50 rounded-lg text-sm font-medium transition-colors"
                  >
                    Cancel
                  </button>
                </div>
              </div>
            )}
          </div>
        )}
      </div>
    </div>
  )
}

// ── Main Page ────────────────────────────────────────────────────────────────
const CURRENT_FY = (() => {
  const now = new Date()
  const y = now.getFullYear()
  const m = now.getMonth()
  return m >= 3 ? `${y}-${String(y + 1).slice(-2)}` : `${y - 1}-${String(y).slice(-2)}`
})()

export default function ArchivedRecords() {
  const { user, hasRole } = useAuth()
  const canDelete = hasRole('super_admin')

  const [entries, setEntries]           = useState([])
  const [loading, setLoading]           = useState(false)
  const [departments, setDepartments]   = useState([])
  const [pagination, setPagination]     = useState({ page: 1, limit: 20, total: 0 })
  const [selectedEntry, setSelectedEntry] = useState(null)

  const defaultDeptId = hasRole('super_admin', 'controller_admin') ? '' : (user?.department_id?.toString() || '')

  const [filters, setFilters] = useState({
    department_id: defaultDeptId,
    financial_year: '',
    voucher_number: '',
    vendor_name: '',
    start_date: '',
    end_date: '',
  })

  useEffect(() => {
    if (hasRole('super_admin', 'controller_admin')) {
      departmentsAPI.getAll({ active: true })
        .then(r => setDepartments(r.data?.data?.departments || r.data?.data || []))
        .catch(() => {})
    }
  }, [])

  const fetchEntries = useCallback(async (page = 1) => {
    setLoading(true)
    try {
      const params = { ...filters, page, limit: pagination.limit }
      // Remove empty params
      Object.keys(params).forEach(k => { if (!params[k]) delete params[k] })
      const { data } = await archiveAPI.getLog(params)
      setEntries(data?.data?.entries || [])
      setPagination(p => ({ ...p, page, total: data?.data?.pagination?.total || 0 }))
    } catch {
      toast.error('Failed to load archived records')
    } finally {
      setLoading(false)
    }
  }, [filters, pagination.limit])

  useEffect(() => {
    fetchEntries(1)
  }, [])

  const handleSearch = (e) => {
    e.preventDefault()
    fetchEntries(1)
  }

  const handleReset = () => {
    setFilters({
      department_id: defaultDeptId,
      financial_year: '',
      voucher_number: '',
      vendor_name: '',
      start_date: '',
      end_date: '',
    })
    setTimeout(() => fetchEntries(1), 0)
  }

  const handleDelete = async (id) => {
    try {
      await archiveAPI.deleteEntry(id)
      toast.success('Archived record deleted. Master record un-archived.')
      fetchEntries(pagination.page)
    } catch (err) {
      toast.error(err.response?.data?.message || 'Delete failed')
      throw err  // re-throw so drawer knows to keep open
    }
  }

  const totalPages = Math.ceil(pagination.total / pagination.limit)

  return (
    <div className="space-y-5">
      {/* Header */}
      <div className="flex items-center justify-between">
        <div>
          <h2 className="text-lg font-semibold text-gray-800">Archived Records</h2>
          <p className="text-sm text-gray-500 mt-0.5">
            {hasRole('super_admin')
              ? 'View and manage all archived records across departments'
              : 'View archived records for your department'}
          </p>
        </div>
        <button
          onClick={() => fetchEntries(pagination.page)}
          disabled={loading}
          className="btn-secondary flex items-center gap-1.5 text-sm"
        >
          <RefreshCw size={14} className={loading ? 'animate-spin' : ''} />
          Refresh
        </button>
      </div>

      {/* Filters */}
      <div className="card p-4">
        <form onSubmit={handleSearch}>
          <div className="grid grid-cols-2 md:grid-cols-3 lg:grid-cols-4 gap-3 mb-3">
            {/* Department filter - admin/super_admin only */}
            {hasRole('super_admin', 'controller_admin') && (
              <div>
                <label className="block text-xs font-medium text-gray-600 mb-1">Department</label>
                <select
                  value={filters.department_id}
                  onChange={e => setFilters(p => ({ ...p, department_id: e.target.value }))}
                  className="input-field text-sm"
                >
                  <option value="">All Departments</option>
                  {departments.map(d => (
                    <option key={d.id} value={d.id}>{d.name}</option>
                  ))}
                </select>
              </div>
            )}

            {/* Financial Year */}
            <div>
              <label className="block text-xs font-medium text-gray-600 mb-1">Financial Year</label>
              <input
                type="text"
                value={filters.financial_year}
                onChange={e => setFilters(p => ({ ...p, financial_year: e.target.value }))}
                placeholder="e.g. 2024-25"
                className="input-field text-sm"
              />
            </div>

            {/* Voucher Number */}
            <div>
              <label className="block text-xs font-medium text-gray-600 mb-1">Voucher Number</label>
              <input
                type="text"
                value={filters.voucher_number}
                onChange={e => setFilters(p => ({ ...p, voucher_number: e.target.value }))}
                placeholder="Search voucher…"
                className="input-field text-sm"
              />
            </div>

            {/* Vendor Name */}
            <div>
              <label className="block text-xs font-medium text-gray-600 mb-1">Vendor Name</label>
              <input
                type="text"
                value={filters.vendor_name}
                onChange={e => setFilters(p => ({ ...p, vendor_name: e.target.value }))}
                placeholder="Search vendor…"
                className="input-field text-sm"
              />
            </div>

            {/* Date range */}
            <div>
              <label className="block text-xs font-medium text-gray-600 mb-1">Archived From</label>
              <input
                type="date"
                value={filters.start_date}
                onChange={e => setFilters(p => ({ ...p, start_date: e.target.value }))}
                className="input-field text-sm"
              />
            </div>
            <div>
              <label className="block text-xs font-medium text-gray-600 mb-1">Archived To</label>
              <input
                type="date"
                value={filters.end_date}
                onChange={e => setFilters(p => ({ ...p, end_date: e.target.value }))}
                className="input-field text-sm"
              />
            </div>
          </div>

          <div className="flex gap-2">
            <button type="submit" className="btn-primary flex items-center gap-1.5 text-sm">
              <Search size={14} /> Search
            </button>
            <button type="button" onClick={handleReset} className="btn-secondary text-sm">
              Reset
            </button>
          </div>
        </form>
      </div>

      {/* Results */}
      <div className="card overflow-hidden">
        <div className="flex items-center justify-between px-4 py-3 border-b border-gray-100">
          <p className="text-sm font-medium text-gray-700">
            {loading ? 'Loading…' : `${pagination.total.toLocaleString()} archived record${pagination.total !== 1 ? 's' : ''}`}
          </p>
          {pagination.total > 0 && (
            <p className="text-xs text-gray-400">
              Page {pagination.page} of {totalPages}
            </p>
          )}
        </div>

        {loading ? (
          <div className="flex items-center justify-center py-16">
            <div className="w-7 h-7 border-3 border-blue-500 border-t-transparent rounded-full animate-spin" />
          </div>
        ) : entries.length === 0 ? (
          <div className="text-center py-16 text-gray-400">
            <Archive size={36} className="mx-auto mb-3 opacity-30" />
            <p className="text-sm">No archived records found</p>
            <p className="text-xs mt-1">Try adjusting your filters</p>
          </div>
        ) : (
          <>
            <div className="overflow-x-auto">
              <table className="w-full text-sm">
                <thead className="bg-gray-50 border-b border-gray-100">
                  <tr>
                    <th className="px-4 py-2.5 text-left text-xs font-semibold text-gray-500 uppercase tracking-wide">#</th>
                    {hasRole('super_admin', 'controller_admin') && (
                      <th className="px-4 py-2.5 text-left text-xs font-semibold text-gray-500 uppercase tracking-wide">Department</th>
                    )}
                    <th className="px-4 py-2.5 text-left text-xs font-semibold text-gray-500 uppercase tracking-wide">Voucher No.</th>
                    <th className="px-4 py-2.5 text-left text-xs font-semibold text-gray-500 uppercase tracking-wide">Vendor Name</th>
                    <th className="px-4 py-2.5 text-left text-xs font-semibold text-gray-500 uppercase tracking-wide">Amount</th>
                    <th className="px-4 py-2.5 text-left text-xs font-semibold text-gray-500 uppercase tracking-wide">FY</th>
                    <th className="px-4 py-2.5 text-left text-xs font-semibold text-gray-500 uppercase tracking-wide">Archived Date</th>
                    <th className="px-4 py-2.5 text-left text-xs font-semibold text-gray-500 uppercase tracking-wide">Archived By</th>
                    <th className="px-4 py-2.5 text-center text-xs font-semibold text-gray-500 uppercase tracking-wide">Actions</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-gray-50">
                  {entries.map((entry, idx) => (
                    <tr key={entry.id} className="hover:bg-blue-50/30 transition-colors">
                      <td className="px-4 py-2.5 text-xs text-gray-400">
                        {(pagination.page - 1) * pagination.limit + idx + 1}
                      </td>
                      {hasRole('super_admin', 'controller_admin') && (
                        <td className="px-4 py-2.5">
                          <span className="inline-flex items-center gap-1 text-xs text-gray-600">
                            <Building2 size={11} className="text-gray-400" />
                            {entry.department_name || '-'}
                          </span>
                        </td>
                      )}
                      <td className="px-4 py-2.5 font-medium text-gray-800">
                        {entry.voucher_number || '-'}
                      </td>
                      <td className="px-4 py-2.5 text-gray-700 max-w-[160px] truncate" title={entry.vendor_name}>
                        {entry.vendor_name || '-'}
                      </td>
                      <td className="px-4 py-2.5 text-gray-700">
                        {entry.amount ? INR.format(entry.amount) : '-'}
                      </td>
                      <td className="px-4 py-2.5">
                        <span className="text-xs px-1.5 py-0.5 bg-blue-50 text-blue-700 rounded">
                          {entry.financial_year || '-'}
                        </span>
                      </td>
                      <td className="px-4 py-2.5 text-xs text-gray-500">
                        <span className="flex items-center gap-1">
                          <Calendar size={11} />
                          {entry.archive_date ? `${entry.archive_date} ${(entry.archive_time || '').slice(0, 5)}` : '-'}
                        </span>
                      </td>
                      <td className="px-4 py-2.5 text-xs text-gray-500">
                        {entry.archived_by_name || entry.archived_by_username || '-'}
                      </td>
                      <td className="px-4 py-2.5">
                        <div className="flex items-center justify-center gap-1">
                          <button
                            onClick={() => setSelectedEntry(entry)}
                            className="p-1.5 text-blue-500 hover:text-blue-700 hover:bg-blue-50 rounded-lg transition-colors"
                            title="View Details"
                          >
                            <Eye size={14} />
                          </button>
                          {canDelete && (
                            <button
                              onClick={() => { setSelectedEntry(entry) }}
                              className="p-1.5 text-red-400 hover:text-red-600 hover:bg-red-50 rounded-lg transition-colors"
                              title="Delete Record"
                            >
                              <Trash2 size={14} />
                            </button>
                          )}
                        </div>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>

            {/* Pagination */}
            {totalPages > 1 && (
              <div className="flex items-center justify-between px-4 py-3 border-t border-gray-100">
                <button
                  onClick={() => fetchEntries(pagination.page - 1)}
                  disabled={pagination.page <= 1}
                  className="flex items-center gap-1 text-sm text-gray-600 hover:text-gray-800 disabled:opacity-40 disabled:cursor-not-allowed"
                >
                  <ChevronLeft size={16} /> Previous
                </button>
                <div className="flex gap-1">
                  {Array.from({ length: Math.min(totalPages, 7) }, (_, i) => {
                    let pg
                    if (totalPages <= 7) pg = i + 1
                    else if (pagination.page <= 4) pg = i + 1
                    else if (pagination.page >= totalPages - 3) pg = totalPages - 6 + i
                    else pg = pagination.page - 3 + i
                    return (
                      <button
                        key={pg}
                        onClick={() => fetchEntries(pg)}
                        className={`w-8 h-8 text-sm rounded-lg font-medium transition-colors ${
                          pg === pagination.page
                            ? 'bg-blue-600 text-white'
                            : 'text-gray-600 hover:bg-gray-100'
                        }`}
                      >
                        {pg}
                      </button>
                    )
                  })}
                </div>
                <button
                  onClick={() => fetchEntries(pagination.page + 1)}
                  disabled={pagination.page >= totalPages}
                  className="flex items-center gap-1 text-sm text-gray-600 hover:text-gray-800 disabled:opacity-40 disabled:cursor-not-allowed"
                >
                  Next <ChevronRight size={16} />
                </button>
              </div>
            )}
          </>
        )}
      </div>

      {/* Detail Drawer */}
      {selectedEntry && (
        <RecordDrawer
          entry={selectedEntry}
          onClose={() => setSelectedEntry(null)}
          onDelete={handleDelete}
          canDelete={canDelete}
          currentUser={user}
        />
      )}
    </div>
  )
}
