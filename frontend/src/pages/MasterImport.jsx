import React, { useState, useEffect, useRef } from 'react'
import { useAuth } from '../context/AuthContext'
import { masterAPI, departmentsAPI } from '../services/api'
import { Upload, FileSpreadsheet, CheckCircle, XCircle, Trash2, Download, AlertCircle, RefreshCw, Lock, Search, List, X } from 'lucide-react'
import { format, parseISO } from 'date-fns'
import toast from 'react-hot-toast'

const downloadFile = (blob, filename) => {
  const url = window.URL.createObjectURL(blob)
  const a = document.createElement('a')
  a.href = url
  a.download = filename
  a.click()
  window.URL.revokeObjectURL(url)
}

const SAMPLE_HEADERS = [
  'Voucher Number', 'Organisation', 'Voucher Date', 'Vendor Code', 'Vendor Name',
  'PO Number', 'GRN Number', 'Invoice Date', 'Invoice Number', 'Invoice Amount'
]

const downloadSampleTemplate = () => {
  const rows = [
    SAMPLE_HEADERS,
    ['214010010', 'Finance Dept', '15/01/2024', 'V001', 'ARCHANA SINGH', 'PO-001', '5703200001566', '10/01/2024', 'RA-07/2021/ARCHANA', '10000.00'],
    ['214010011', 'Finance Dept', '20/01/2024', 'V002', 'SAMPLE VENDOR', 'PO-002', '5703200001567', '15/01/2024', 'INV-2024-002', '25000.00']
  ]
  const csvContent = rows.map(r => r.join(',')).join('\n')
  const blob = new Blob([csvContent], { type: 'text/csv' })
  downloadFile(blob, 'master_template.csv')
  toast.success('Sample template downloaded')
}

export default function MasterImport() {
  const { hasRole } = useAuth()
  const fileInputRef = useRef(null)

  const [departments, setDepartments] = useState([])
  const [batches, setBatches] = useState([])
  const [batchesLoading, setBatchesLoading] = useState(true)

  const [form, setForm] = useState({ department_id: '', financial_year: '' })
  const [selectedFile, setSelectedFile] = useState(null)
  const [dragging, setDragging] = useState(false)
  const [uploading, setUploading] = useState(false)
  const [uploadProgress, setUploadProgress] = useState(0)
  const [uploadResult, setUploadResult] = useState(null)
  const [formErrors, setFormErrors] = useState({})
  const [inspecting, setInspecting] = useState(false)
  const [headerReport, setHeaderReport] = useState(null)
  const [batchRecordsModal, setBatchRecordsModal] = useState(null) // { batch, records }
  const [loadingBatchRecords, setLoadingBatchRecords] = useState(false)

  useEffect(() => {
    fetchDepartments()
    fetchBatches()
  }, [])

  const fetchDepartments = async () => {
    try {
      const { data } = await departmentsAPI.getAll({ active: true })
      setDepartments(data?.data?.departments || data?.data || [])
    } catch {
      toast.error('Failed to load departments')
    }
  }

  const fetchBatches = async () => {
    setBatchesLoading(true)
    try {
      const { data } = await masterAPI.getBatches({ limit: 20 })
      setBatches(data?.data?.batches || data?.data || [])
    } catch {
      toast.error('Failed to load batches')
    } finally {
      setBatchesLoading(false)
    }
  }

  const handleFileSelect = (file) => {
    if (!file) return
    const ext = file.name.split('.').pop().toLowerCase()
    if (!['xlsx', 'xls', 'csv'].includes(ext)) {
      toast.error('Only .xlsx, .xls, or .csv files are allowed')
      return
    }
    setSelectedFile(file)
    setUploadResult(null)
    setHeaderReport(null)
  }

  const handleInspectHeaders = async () => {
    if (!selectedFile) { toast.error('Please select a file first'); return }
    setInspecting(true)
    setHeaderReport(null)
    try {
      const { data } = await masterAPI.inspectHeaders(selectedFile)
      setHeaderReport(data?.data)
    } catch (err) {
      toast.error(err.response?.data?.message || 'Failed to inspect file')
    } finally {
      setInspecting(false)
    }
  }

  const handleDrop = (e) => {
    e.preventDefault()
    setDragging(false)
    const file = e.dataTransfer.files[0]
    handleFileSelect(file)
  }

  const validate = () => {
    const errs = {}
    if (!form.department_id) errs.department_id = 'Department is required'
    if (!form.financial_year.trim()) errs.financial_year = 'Financial Year is required'
    else if (!/^\d{4}-\d{2}$/.test(form.financial_year.trim())) errs.financial_year = 'Format: YYYY-YY (e.g. 2024-25)'
    if (!selectedFile) errs.file = 'Please select a file'
    return errs
  }

  const handleUpload = async () => {
    const errs = validate()
    if (Object.keys(errs).length) {
      setFormErrors(errs)
      return
    }
    setFormErrors({})
    setUploading(true)
    setUploadProgress(0)

    const formData = new FormData()
    formData.append('file', selectedFile)
    formData.append('department_id', form.department_id)
    formData.append('financial_year', form.financial_year.trim())

    try {
      const { data } = await masterAPI.upload(formData, (progressEvent) => {
        const pct = Math.round((progressEvent.loaded * 100) / progressEvent.total)
        setUploadProgress(pct)
      })
      setUploadResult(data?.data || data)
      toast.success('File uploaded successfully!')
      setSelectedFile(null)
      setForm({ department_id: '', financial_year: '' })
      fetchBatches()
    } catch (err) {
      toast.error(err.response?.data?.message || 'Upload failed')
    } finally {
      setUploading(false)
    }
  }

  const handleDeleteBatch = async (batchId) => {
    if (!window.confirm('Are you sure you want to delete this batch? This cannot be undone.')) return
    try {
      await masterAPI.deleteBatch(batchId)
      toast.success('Batch deleted')
      fetchBatches()
    } catch (err) {
      const msg = err.response?.data?.message || ''
      if (msg.includes('archived')) {
        // Offer to open records modal for individual deletion
        toast.error(msg + ' — Use "View Records" to delete individual records.')
      } else {
        toast.error(msg || 'Delete failed')
      }
    }
  }

  const handleViewBatchRecords = async (batch) => {
    setLoadingBatchRecords(true)
    setBatchRecordsModal({ batch, records: [] })
    try {
      const { data } = await masterAPI.getBatchRecords(batch.batch_id)
      setBatchRecordsModal({ batch, records: data?.data?.records || [] })
    } catch (err) {
      toast.error('Failed to load batch records')
      setBatchRecordsModal(null)
    } finally {
      setLoadingBatchRecords(false)
    }
  }

  const handleDeleteRecord = async (recordId) => {
    if (!window.confirm('Delete this record? Archive log entries for this record will be retained as audit trail.')) return
    try {
      await masterAPI.deleteRecord(recordId)
      toast.success('Record deleted')
      // Refresh modal records
      if (batchRecordsModal) {
        const { data } = await masterAPI.getBatchRecords(batchRecordsModal.batch.batch_id)
        const records = data?.data?.records || []
        if (records.length === 0) {
          setBatchRecordsModal(null)
        } else {
          setBatchRecordsModal(p => ({ ...p, records }))
        }
      }
      fetchBatches()
    } catch (err) {
      toast.error(err.response?.data?.message || 'Delete failed')
    }
  }

  const handleLockBatch = async (batch) => {
    if (!window.confirm(`Lock batch "${batch.filename}"? Once locked it cannot be deleted and no further records can be archived.`)) return
    try {
      await masterAPI.lockBatch(batch.batch_id)
      toast.success('Batch locked successfully')
      fetchBatches()
    } catch (err) {
      toast.error(err.response?.data?.message || 'Lock failed')
    }
  }

  const formatDate = (str) => {
    if (!str) return '-'
    try { return format(parseISO(str), 'dd MMM yyyy') } catch { return str }
  }

  const formatSize = (bytes) => {
    if (!bytes) return '-'
    if (bytes < 1024) return `${bytes} B`
    if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`
    return `${(bytes / 1024 / 1024).toFixed(1)} MB`
  }

  return (
    <div className="space-y-6">
      {/* Upload Card */}
      <div className="card p-6">
        <div className="flex items-center justify-between mb-6">
          <div>
            <h2 className="text-lg font-semibold text-gray-800">Upload Master Records</h2>
            <p className="text-sm text-gray-500 mt-0.5">Upload Excel/CSV files to import records into the master database</p>
          </div>
          <button onClick={downloadSampleTemplate} className="btn-secondary flex items-center gap-2 text-sm">
            <Download size={15} />
            Sample Template
          </button>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 gap-5 mb-6">
          {/* Department */}
          <div>
            <label className="block text-sm font-medium text-gray-700 mb-1.5">Department *</label>
            <select
              value={form.department_id}
              onChange={e => { setForm(p => ({ ...p, department_id: e.target.value })); setFormErrors(p => ({ ...p, department_id: '' })) }}
              className={`input-field ${formErrors.department_id ? 'border-red-400' : ''}`}
            >
              <option value="">Select Department</option>
              {departments.map(d => (
                <option key={d.id} value={d.id}>{d.name} ({d.code})</option>
              ))}
            </select>
            {formErrors.department_id && <p className="text-red-500 text-xs mt-1">{formErrors.department_id}</p>}
          </div>

          {/* Financial Year */}
          <div>
            <label className="block text-sm font-medium text-gray-700 mb-1.5">Financial Year *</label>
            <input
              type="text"
              value={form.financial_year}
              onChange={e => { setForm(p => ({ ...p, financial_year: e.target.value })); setFormErrors(p => ({ ...p, financial_year: '' })) }}
              placeholder="e.g. 2024-25"
              className={`input-field ${formErrors.financial_year ? 'border-red-400' : ''}`}
            />
            {formErrors.financial_year && <p className="text-red-500 text-xs mt-1">{formErrors.financial_year}</p>}
          </div>
        </div>

        {/* Drop Zone */}
        <div
          className={`border-2 border-dashed rounded-xl p-8 text-center cursor-pointer transition-colors ${
            dragging ? 'border-blue-500 bg-blue-50' : formErrors.file ? 'border-red-400 bg-red-50' : 'border-gray-300 hover:border-blue-400 hover:bg-blue-50'
          }`}
          onClick={() => fileInputRef.current?.click()}
          onDragOver={e => { e.preventDefault(); setDragging(true) }}
          onDragLeave={() => setDragging(false)}
          onDrop={handleDrop}
        >
          <input
            ref={fileInputRef}
            type="file"
            accept=".xlsx,.xls,.csv"
            className="hidden"
            onChange={e => handleFileSelect(e.target.files[0])}
          />
          {selectedFile ? (
            <div className="flex flex-col items-center gap-2">
              <FileSpreadsheet size={36} className="text-green-500" />
              <p className="font-medium text-gray-800">{selectedFile.name}</p>
              <p className="text-sm text-gray-500">{formatSize(selectedFile.size)}</p>
              <button
                type="button"
                onClick={e => { e.stopPropagation(); setSelectedFile(null); setUploadResult(null) }}
                className="text-xs text-red-500 hover:text-red-700 underline"
              >
                Remove file
              </button>
            </div>
          ) : (
            <div className="flex flex-col items-center gap-3">
              <Upload size={36} className="text-gray-400" />
              <div>
                <p className="font-medium text-gray-700">Drag & drop your file here</p>
                <p className="text-sm text-gray-400 mt-1">or <span className="text-blue-600">click to browse</span></p>
              </div>
              <p className="text-xs text-gray-400">Supported: .xlsx, .xls, .csv</p>
            </div>
          )}
        </div>
        {formErrors.file && <p className="text-red-500 text-xs mt-1">{formErrors.file}</p>}

        {/* Progress bar */}
        {uploading && (
          <div className="mt-4">
            <div className="flex justify-between text-sm text-gray-600 mb-1">
              <span>Uploading...</span>
              <span>{uploadProgress}%</span>
            </div>
            <div className="h-2 bg-gray-200 rounded-full overflow-hidden">
              <div
                className="h-full bg-blue-500 rounded-full transition-all duration-300"
                style={{ width: `${uploadProgress}%` }}
              />
            </div>
          </div>
        )}

        {/* Upload Result */}
        {uploadResult && (
          <div className="mt-5 p-4 bg-green-50 border border-green-200 rounded-xl">
            <h4 className="font-semibold text-green-800 mb-3 flex items-center gap-2">
              <CheckCircle size={18} /> Upload Summary
            </h4>
            <div className="grid grid-cols-3 gap-4">
              <div className="text-center">
                <p className="text-2xl font-bold text-gray-800">{uploadResult.total_records || uploadResult.totalRecords || 0}</p>
                <p className="text-xs text-gray-500 mt-0.5">Total Records</p>
              </div>
              <div className="text-center">
                <p className="text-2xl font-bold text-green-600">{uploadResult.success_records || uploadResult.successRecords || 0}</p>
                <p className="text-xs text-gray-500 mt-0.5">Successful</p>
              </div>
              <div className="text-center">
                <p className="text-2xl font-bold text-red-500">{uploadResult.failed_records || uploadResult.failedRecords || 0}</p>
                <p className="text-xs text-gray-500 mt-0.5">Failed</p>
              </div>
            </div>
            {uploadResult.unmappedHeaders?.length > 0 ? (
              <div className="mt-3 text-xs text-amber-700 bg-amber-50 border border-amber-200 rounded px-3 py-2">
                ⚠ <strong>{uploadResult.unmappedHeaders.length} column(s) not recognised</strong> — saved as blank:&nbsp;
                <strong>{uploadResult.unmappedHeaders.join(', ')}</strong>
              </div>
            ) : uploadResult.headerMapping ? (
              <div className="mt-3 text-xs text-green-700 bg-green-50 border border-green-200 rounded px-3 py-2">
                ✓ All {Object.keys(uploadResult.headerMapping).length} columns recognised and imported successfully.
              </div>
            ) : null}
          </div>
        )}

        {/* Header Inspection Report */}
        {headerReport && (
          <div className="mt-5 p-4 bg-gray-50 border border-gray-200 rounded-xl">
            <h4 className="font-semibold text-gray-800 mb-3 flex items-center gap-2">
              <Search size={16} className="text-blue-600" />
              Column Header Detection — {headerReport.totalRows} data rows found
            </h4>
            <div className="overflow-x-auto">
              <table className="w-full text-xs">
                <thead>
                  <tr className="text-left border-b border-gray-200">
                    <th className="pb-2 pr-4 font-semibold text-gray-600">Column in Your File</th>
                    <th className="pb-2 font-semibold text-gray-600">Maps To Field</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-gray-100">
                  {Object.entries(headerReport.headerMapping || {}).map(([header, fieldInfo]) => {
                    const fieldName = fieldInfo?.field || fieldInfo || null
                    const method    = fieldInfo?.method || null
                    return (
                      <tr key={header} className={fieldName ? '' : 'bg-red-50'}>
                        <td className="py-1.5 pr-4 font-mono text-gray-700">"{header}"</td>
                        <td className="py-1.5">
                          {fieldName
                            ? <span className="text-green-700 font-medium">
                                ✓ {fieldName}
                                {method === 'fuzzy' && <span className="ml-1 text-xs text-amber-600">(auto-detected)</span>}
                              </span>
                            : <span className="text-red-600 font-medium">✗ Not recognised — will be ignored</span>
                          }
                        </td>
                      </tr>
                    )
                  })}
                </tbody>
              </table>
            </div>
            {headerReport.unmappedHeaders?.length > 0 ? (
              <p className="mt-3 text-xs text-amber-700 bg-amber-50 border border-amber-100 rounded px-3 py-2">
                ⚠ {headerReport.unmappedHeaders.length} column(s) not recognised and will be skipped:&nbsp;
                <strong>{headerReport.unmappedHeaders.join(', ')}</strong>
              </p>
            ) : (
              <p className="mt-3 text-xs text-green-700 bg-green-50 border border-green-100 rounded px-3 py-2">
                ✓ All {Object.keys(headerReport.headerMapping || {}).length} columns recognised successfully. Safe to upload.
              </p>
            )}
          </div>
        )}

        {/* Upload Button */}
        <div className="mt-5 flex justify-end gap-3">
          {selectedFile && (
            <button
              onClick={handleInspectHeaders}
              disabled={inspecting || uploading}
              className="btn-secondary flex items-center gap-2 px-4"
            >
              {inspecting
                ? <><div className="w-4 h-4 border-2 border-gray-400 border-t-transparent rounded-full animate-spin" /> Checking...</>
                : <><Search size={15} /> Check Columns</>
              }
            </button>
          )}
          <button
            onClick={handleUpload}
            disabled={uploading}
            className="btn-primary flex items-center gap-2 px-6"
          >
            {uploading ? (
              <><div className="w-4 h-4 border-2 border-white border-t-transparent rounded-full animate-spin" /> Uploading...</>
            ) : (
              <><Upload size={16} /> Upload Records</>
            )}
          </button>
        </div>
      </div>

      {/* Batches Table */}
      <div className="card">
        <div className="px-5 py-4 border-b border-gray-100 flex items-center justify-between">
          <h3 className="font-semibold text-gray-800">Upload History</h3>
          <button onClick={fetchBatches} className="p-1.5 text-gray-400 hover:text-gray-600 rounded">
            <RefreshCw size={15} />
          </button>
        </div>
        {batchesLoading ? (
          <div className="p-8 text-center text-gray-400">
            <div className="w-6 h-6 border-2 border-blue-500 border-t-transparent rounded-full animate-spin mx-auto" />
          </div>
        ) : batches.length === 0 ? (
          <div className="p-10 text-center text-gray-400">
            <FileSpreadsheet size={36} className="mx-auto mb-2 opacity-40" />
            <p className="text-sm">No uploads yet</p>
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-sm">
              <thead>
                <tr className="table-header">
                  <th className="px-4 py-3 text-left">#</th>
                  <th className="px-4 py-3 text-left">Filename</th>
                  <th className="px-4 py-3 text-left">Department</th>
                  <th className="px-4 py-3 text-left">FY</th>
                  <th className="px-4 py-3 text-right">Archived / Total</th>
                  <th className="px-4 py-3 text-left">Upload Date</th>
                  <th className="px-4 py-3 text-left">Uploaded By</th>
                  {hasRole('super_admin', 'controller_admin') && <th className="px-4 py-3 text-center">Actions</th>}
                </tr>
              </thead>
              <tbody className="divide-y divide-gray-50">
                {batches.map((batch, i) => {
                  const total    = batch.total_records || batch.total || 0
                  const archived = batch.archived_count || 0
                  const locked   = batch.is_locked === 1
                  const fullyArchived = total > 0 && archived >= total
                  return (
                    <tr key={batch.batch_id || i} className={`hover:bg-gray-50 transition-colors ${locked ? 'bg-green-50/30' : ''}`}>
                      <td className="px-4 py-3 text-gray-500">{i + 1}</td>
                      <td className="px-4 py-3 font-medium text-gray-800 max-w-[200px] truncate" title={batch.filename}>
                        {batch.filename || '-'}
                        {locked && <Lock size={11} className="inline ml-1.5 text-green-600" />}
                      </td>
                      <td className="px-4 py-3 text-gray-600">{batch.department_name || '-'}</td>
                      <td className="px-4 py-3">
                        <span className="bg-blue-50 text-blue-700 text-xs px-2 py-0.5 rounded font-medium">
                          {batch.financial_year || '-'}
                        </span>
                      </td>
                      <td className="px-4 py-3 text-right">
                        <span className={`font-medium ${fullyArchived ? 'text-green-700' : 'text-gray-800'}`}>
                          {archived.toLocaleString()}
                        </span>
                        <span className="text-gray-400"> / {total.toLocaleString()}</span>
                      </td>
                      <td className="px-4 py-3 text-gray-500 whitespace-nowrap">
                        {formatDate(batch.uploaded_at || batch.created_at)}
                      </td>
                      <td className="px-4 py-3 text-gray-600">{batch.uploaded_by_name || '-'}</td>
                      {hasRole('super_admin', 'controller_admin') && (
                        <td className="px-4 py-3 text-center">
                          <div className="flex items-center justify-center gap-1.5">
                            {/* Lock button / badge */}
                            {locked ? (
                              <span className="flex items-center gap-1 text-xs text-green-700 font-medium bg-green-100 px-2 py-0.5 rounded-full">
                                <Lock size={10} /> Locked
                              </span>
                            ) : fullyArchived ? (
                              <button
                                onClick={() => handleLockBatch(batch)}
                                className="flex items-center gap-1 text-xs px-2 py-1 bg-blue-600 hover:bg-blue-700 text-white rounded transition-colors"
                                title="Lock this batch"
                              >
                                <Lock size={11} /> Lock
                              </button>
                            ) : (
                              <button
                                disabled
                                className="flex items-center gap-1 text-xs px-2 py-1 bg-gray-100 text-gray-400 rounded cursor-not-allowed"
                                title={`${total - archived} record(s) not yet archived`}
                              >
                                <Lock size={11} /> Lock
                              </button>
                            )}
                            {/* View Records — super_admin, to manage individual records */}
                            {hasRole('super_admin') && archived > 0 && (
                              <button
                                onClick={() => handleViewBatchRecords(batch)}
                                className="p-1.5 text-blue-400 hover:text-blue-600 hover:bg-blue-50 rounded transition-colors"
                                title="View individual records (delete specific ones)"
                              >
                                <List size={15} />
                              </button>
                            )}
                            {/* Delete entire batch — super_admin only, disabled if locked or has archived records */}
                            {hasRole('super_admin') && (
                              <button
                                onClick={() => archived > 0 ? handleViewBatchRecords(batch) : handleDeleteBatch(batch.batch_id)}
                                disabled={locked}
                                className={`p-1.5 rounded transition-colors disabled:opacity-30 disabled:cursor-not-allowed ${
                                  archived > 0
                                    ? 'text-amber-400 hover:text-amber-600 hover:bg-amber-50'
                                    : 'text-red-400 hover:text-red-600 hover:bg-red-50'
                                }`}
                                title={locked ? 'Locked batches cannot be deleted' : archived > 0 ? 'Has archived records — manage individual records' : 'Delete entire batch'}
                              >
                                <Trash2 size={15} />
                              </button>
                            )}
                          </div>
                        </td>
                      )}
                    </tr>
                  )
                })}
              </tbody>
            </table>
          </div>
        )}
      </div>

      {/* Batch Records Modal — individual record management */}
      {batchRecordsModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/40">
          <div className="bg-white rounded-2xl shadow-2xl w-full max-w-3xl mx-4 max-h-[80vh] flex flex-col">
            <div className="px-5 py-4 border-b border-gray-100 flex items-center justify-between">
              <div>
                <h3 className="font-semibold text-gray-800">Records in Batch</h3>
                <p className="text-xs text-gray-500 mt-0.5">{batchRecordsModal.batch.filename} · {batchRecordsModal.batch.financial_year}</p>
              </div>
              <button onClick={() => setBatchRecordsModal(null)} className="p-1.5 text-gray-400 hover:text-gray-600 rounded">
                <X size={18} />
              </button>
            </div>
            <div className="flex-1 overflow-y-auto">
              {loadingBatchRecords ? (
                <div className="p-10 text-center text-gray-400">
                  <div className="w-6 h-6 border-2 border-blue-500 border-t-transparent rounded-full animate-spin mx-auto" />
                </div>
              ) : batchRecordsModal.records.length === 0 ? (
                <div className="p-10 text-center text-gray-400 text-sm">No records found in this batch.</div>
              ) : (
                <table className="w-full text-sm">
                  <thead>
                    <tr className="table-header text-xs">
                      <th className="px-4 py-2.5 text-left">Voucher No.</th>
                      <th className="px-4 py-2.5 text-left">Invoice No.</th>
                      <th className="px-4 py-2.5 text-left">Vendor</th>
                      <th className="px-4 py-2.5 text-left">Status</th>
                      <th className="px-4 py-2.5 text-center">Delete</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-gray-50">
                    {batchRecordsModal.records.map(rec => (
                      <tr key={rec.id} className="hover:bg-gray-50">
                        <td className="px-4 py-2.5 font-mono text-xs text-gray-800">{rec.voucher_number || '-'}</td>
                        <td className="px-4 py-2.5 text-xs text-gray-600">{rec.invoice_number || '-'}</td>
                        <td className="px-4 py-2.5 text-xs text-gray-600 max-w-[160px] truncate">{rec.vendor_name || '-'}</td>
                        <td className="px-4 py-2.5">
                          <span className={`text-xs px-2 py-0.5 rounded-full font-medium ${
                            rec.status === 'archived' ? 'bg-green-100 text-green-700' :
                            rec.status === 'under_review' ? 'bg-amber-100 text-amber-700' :
                            'bg-gray-100 text-gray-600'
                          }`}>{rec.status}</span>
                        </td>
                        <td className="px-4 py-2.5 text-center">
                          <button
                            onClick={() => handleDeleteRecord(rec.id)}
                            className="p-1 text-red-400 hover:text-red-600 hover:bg-red-50 rounded transition-colors"
                            title={rec.status === 'archived' ? 'Delete (archive log retained)' : 'Delete record'}
                          >
                            <Trash2 size={14} />
                          </button>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              )}
            </div>
            <div className="px-5 py-3 border-t border-gray-100 flex justify-between items-center text-xs text-gray-500">
              <span>{batchRecordsModal.records.length} record(s) · Archived records' audit log is preserved after deletion</span>
              <button onClick={() => setBatchRecordsModal(null)} className="btn-secondary px-3 py-1.5 text-xs">Close</button>
            </div>
          </div>
        </div>
      )}
    </div>
  )
}
