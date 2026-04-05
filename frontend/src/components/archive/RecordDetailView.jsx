import React, { useState, useEffect } from 'react'
import { archiveAPI, documentsAPI } from '../../services/api'
import { formatDate, formatDateTime, downloadFile, INR } from '../../utils'
import { ROLES } from '../../constants'
import { CheckCircle, MapPin, Edit2, Save, Paperclip, FileText, Download } from 'lucide-react'
import toast from 'react-hot-toast'

/**
 * Detailed view of a single archive log entry.
 * Shown inside a modal. Allows editing physical location for authorised users.
 */
export default function RecordDetailView({ record: initialRecord, currentUser }) {
  const [record, setRecord] = useState(initialRecord)
  const [docs, setDocs] = useState([])
  const [editingLocation, setEditingLocation] = useState(false)
  const [locationForm, setLocationForm] = useState({
    archival_room_number: initialRecord.archival_room_number || '',
    file_number:          initialRecord.file_number || '',
    store_rack_details:   initialRecord.store_rack_details || '',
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

  const canEditLocation = (
    currentUser?.role === ROLES.SUPER_ADMIN ||
    currentUser?.role === ROLES.CONTROLLER_ADMIN ||
    (currentUser?.role === ROLES.ARCHIVAL_USER && currentUser?.can_edit_archive)
  )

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
      {/* Essential fields */}
      <div className="grid grid-cols-2 gap-x-6 gap-y-3">
        {essentialFields.map(({ label, value }) => (
          <div key={label}>
            <p className="text-xs font-medium text-gray-500 uppercase tracking-wide">{label}</p>
            <p className="text-sm text-gray-800 mt-0.5 font-medium">{value || '-'}</p>
          </div>
        ))}
      </div>

      {/* All fields (collapsible) */}
      <details className="group">
        <summary className="text-xs text-blue-600 cursor-pointer hover:text-blue-800 font-medium">
          Show all fields ▸
        </summary>
        <div className="mt-2 grid grid-cols-2 gap-x-6 gap-y-2 pt-2 border-t border-gray-100">
          {[
            { label: 'GRN Number',     value: record.grn_number },
            { label: 'Invoice Number', value: record.invoice_number },
            { label: 'Cost Center',    value: record.cost_center },
            { label: 'GL Account',     value: record.gl_account },
            { label: 'Description',    value: record.description },
            { label: 'Department',     value: record.department_name },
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
            <p className="text-xs text-gray-500">Archive Date &amp; Time</p>
            <p className="font-medium text-gray-800">
              {record.archive_date
                ? `${formatDate(record.archive_date)} ${record.archive_time || ''}`.trim()
                : formatDateTime(record.archived_at)}
            </p>
          </div>
          <div className="col-span-2">
            <p className="text-xs text-gray-500">Remarks</p>
            <p className="font-medium text-gray-800">{record.remarks || '-'}</p>
          </div>
        </div>
      </div>

      {/* Physical file location */}
      <div className="bg-blue-50 border border-blue-200 rounded-xl p-4">
        <div className="flex items-center justify-between mb-2">
          <h4 className="text-sm font-semibold text-blue-800 flex items-center gap-2">
            <MapPin size={14} /> Physical File Location
          </h4>
          {canEditLocation && (
            !editingLocation ? (
              <button
                onClick={() => {
                  setLocationForm({
                    archival_room_number: record.archival_room_number || '',
                    file_number:          record.file_number || '',
                    store_rack_details:   record.store_rack_details || '',
                  })
                  setEditingLocation(true)
                }}
                className="flex items-center gap-1 text-xs text-blue-600 hover:text-blue-800 font-medium"
              >
                <Edit2 size={12} />
                {(record.archival_room_number || record.file_number || record.store_rack_details)
                  ? 'Edit' : 'Add Location'}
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
          )}
        </div>

        {editingLocation ? (
          <div className="space-y-2">
            <div className="grid grid-cols-2 gap-2">
              <div>
                <label className="text-xs text-gray-500 block mb-0.5">Archival Room No.</label>
                <input
                  type="text"
                  value={locationForm.archival_room_number}
                  onChange={e => setLocationForm(p => ({ ...p, archival_room_number: e.target.value }))}
                  placeholder="e.g. Room 3B"
                  className="input-field text-sm"
                />
              </div>
              <div>
                <label className="text-xs text-gray-500 block mb-0.5">File Number</label>
                <input
                  type="text"
                  value={locationForm.file_number}
                  onChange={e => setLocationForm(p => ({ ...p, file_number: e.target.value }))}
                  placeholder="e.g. F-2024-001"
                  className="input-field text-sm"
                />
              </div>
            </div>
            <div>
              <label className="text-xs text-gray-500 block mb-0.5">Store Rack Details</label>
              <input
                type="text"
                value={locationForm.store_rack_details}
                onChange={e => setLocationForm(p => ({ ...p, store_rack_details: e.target.value }))}
                placeholder="e.g. Rack 5, Shelf 2"
                className="input-field text-sm"
              />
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
