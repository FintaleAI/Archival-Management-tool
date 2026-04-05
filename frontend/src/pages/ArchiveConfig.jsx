import React, { useState, useEffect } from 'react'
import { useAuth } from '../context/AuthContext'
import { departmentsAPI, archiveConfigAPI } from '../services/api'
import { Settings, Plus, Trash2, Save, ChevronDown, ChevronUp, MessageSquare, Columns } from 'lucide-react'
import toast from 'react-hot-toast'

const FIELD_TYPES = ['text', 'number', 'date', 'select']

// All available master record columns — used as dropdown options
const MASTER_FIELDS = [
  { key: 'voucher_number',   label: 'Voucher Number' },
  { key: 'grn_number',       label: 'GRN Number' },
  { key: 'invoice_number',   label: 'Invoice Number' },
  { key: 'invoice_date',     label: 'Invoice Date' },
  { key: 'vendor_name',      label: 'Vendor Name' },
  { key: 'vendor_code',      label: 'Vendor Code' },
  { key: 'po_number',        label: 'PO Number' },
  { key: 'amount',           label: 'Amount (INR)' },
  { key: 'transaction_date', label: 'Transaction Date' },
  { key: 'description',      label: 'Description' },
  { key: 'document_type',    label: 'Document Type' },
  { key: 'cost_center',      label: 'Cost Center / Org.' },
  { key: 'gl_account',       label: 'GL Account' },
  { key: 'financial_year',   label: 'Financial Year' },
]

const isStandardKey = (v) => MASTER_FIELDS.some(mf => mf.key === v)

// ── Field key selector ─────────────────────────────────────────────────────────
// Defined OUTSIDE ArchiveConfig so React doesn't remount it on every parent
// re-render (which would reset the mode state and break custom-key entry).
const FieldKeySelect = ({ value, usedKeys, onChange }) => {
  const initMode = value && !isStandardKey(value) ? 'custom' : 'standard'
  const [mode, setMode] = React.useState(initMode)
  // customDraft holds what the user is typing; avoids calling onChange('') on mode switch
  const [customDraft, setCustomDraft] = React.useState(initMode === 'custom' ? (value || '') : '')

  // Sync when value changes externally (e.g. department switch reloads fields)
  const prevValue = React.useRef(value)
  useEffect(() => {
    if (prevValue.current === value) return
    prevValue.current = value
    if (value && !isStandardKey(value)) {
      setMode('custom')
      setCustomDraft(value)
    } else {
      setMode('standard')
      setCustomDraft('')
    }
  }, [value])

  return (
    <div className="flex gap-2">
      <select
        value={mode === 'custom' ? '__custom__' : (value || '')}
        onChange={(e) => {
          const sel = e.target.value
          if (sel === '__custom__') {
            setMode('custom')
            setCustomDraft('')
            // Don't fire onChange yet — wait for user to type the custom key
          } else {
            setMode('standard')
            setCustomDraft('')
            onChange(sel)
          }
        }}
        className={`input-field text-sm ${mode === 'custom' ? 'w-40 flex-shrink-0' : 'flex-1'}`}
      >
        <option value="">— Select field —</option>
        {MASTER_FIELDS
          .filter(mf => !usedKeys.includes(mf.key) || mf.key === value)
          .map(mf => <option key={mf.key} value={mf.key}>{mf.label}</option>)
        }
        <option value="__custom__">✏ Custom field key…</option>
      </select>

      {mode === 'custom' && (
        <input
          type="text"
          value={customDraft}
          onChange={(e) => {
            setCustomDraft(e.target.value)
            onChange(e.target.value)
          }}
          placeholder="e.g. customer_name"
          className="input-field text-sm flex-1"
          autoFocus
          autoComplete="off"
        />
      )}
    </div>
  )
}

export default function ArchiveConfig() {
  const { user } = useAuth()
  const [departments, setDepartments]     = useState([])
  const [selectedDept, setSelectedDept]   = useState(null)
  const [fields, setFields]               = useState([])
  const [searchCols, setSearchCols]       = useState([])
  const [remarks, setRemarks]             = useState([])
  const [newRemark, setNewRemark]         = useState('')
  const [loading, setLoading]             = useState(false)
  const [saving, setSaving]               = useState(false)
  const [tab, setTab]                     = useState('fields') // 'fields' | 'search' | 'remarks'
  const [customFieldKeys, setCustomFieldKeys] = useState([])

  useEffect(() => { loadDepartments(); loadRemarks(); loadCustomFieldKeys() }, [])

  useEffect(() => {
    if (selectedDept) {
      loadFields(selectedDept.id)
      loadSearchCols(selectedDept.id)
    }
  }, [selectedDept])

  const loadDepartments = async () => {
    try {
      const { data } = await departmentsAPI.getAll({ active: true })
      const depts = data?.data?.departments || data?.data || []
      setDepartments(depts)
      if (depts.length > 0) setSelectedDept(depts[0])
    } catch { toast.error('Failed to load departments') }
  }

  const loadCustomFieldKeys = async () => {
    try {
      const { data } = await archiveConfigAPI.getFieldKeys()
      setCustomFieldKeys(data?.data?.field_keys || [])
    } catch {}
  }

  const loadFields = async (deptId) => {
    setLoading(true)
    try {
      const { data } = await archiveConfigAPI.getConfig(deptId)
      setFields(data?.data?.fields || [])
    } catch { toast.error('Failed to load field config') }
    finally { setLoading(false) }
  }

  const loadSearchCols = async (deptId) => {
    try {
      const { data } = await archiveConfigAPI.getSearchColumns(deptId)
      setSearchCols(data?.data?.columns || [])
    } catch {}
  }

  const loadRemarks = async () => {
    try {
      const { data } = await archiveConfigAPI.getRemarks()
      setRemarks(data?.data?.remarks || [])
    } catch {}
  }

  // ── Archive Field helpers ───────────────────────────────────────────────────
  const usedFieldKeys = fields.map(f => f.field_key)

  const addField = () => {
    setFields(prev => [...prev, { field_key: '', field_label: '', field_type: 'text', is_required: false, display_order: prev.length + 1, _new: true, _id: Date.now() }])
  }

  const removeField = (idx) => setFields(prev => prev.filter((_, i) => i !== idx))

  const updateField = (idx, key, value) => {
    setFields(prev => prev.map((f, i) => {
      if (i !== idx) return f
      const updated = { ...f, [key]: value }
      // When field_key is selected from dropdown, auto-fill label with default
      if (key === 'field_key' && (!f.field_label || MASTER_FIELDS.find(mf => mf.key === f.field_key)?.label === f.field_label)) {
        const mf = MASTER_FIELDS.find(m => m.key === value)
        if (mf) updated.field_label = mf.label
      }
      return updated
    }))
  }

  const moveField = (idx, dir) => {
    const arr = [...fields]
    const swapIdx = idx + dir
    if (swapIdx < 0 || swapIdx >= arr.length) return
    ;[arr[idx], arr[swapIdx]] = [arr[swapIdx], arr[idx]]
    setFields(arr.map((f, i) => ({ ...f, display_order: i + 1 })))
  }

  const handleSaveFields = async () => {
    if (!selectedDept) return
    const invalid = fields.find(f => !f.field_key?.trim() || !f.field_label?.trim())
    if (invalid) { toast.error('All fields must have a key and label'); return }
    setSaving(true)
    try {
      await archiveConfigAPI.updateConfig(selectedDept.id, { fields })
      toast.success('Field configuration saved')
      loadFields(selectedDept.id)
      loadCustomFieldKeys()
    } catch (err) {
      toast.error(err.response?.data?.message || 'Save failed')
    } finally { setSaving(false) }
  }

  // ── Search Column helpers ───────────────────────────────────────────────────
  const usedSearchKeys = searchCols.map(c => c.field_key)

  const addSearchCol = () => {
    setSearchCols(prev => [...prev, { field_key: '', field_label: '', display_order: prev.length + 1, _id: Date.now() }])
  }

  const removeSearchCol = (idx) => setSearchCols(prev => prev.filter((_, i) => i !== idx))

  const updateSearchCol = (idx, key, value) => {
    setSearchCols(prev => prev.map((c, i) => {
      if (i !== idx) return c
      const updated = { ...c, [key]: value }
      if (key === 'field_key' && (!c.field_label || MASTER_FIELDS.find(mf => mf.key === c.field_key)?.label === c.field_label)) {
        const mf = MASTER_FIELDS.find(m => m.key === value)
        if (mf) updated.field_label = mf.label
      }
      return updated
    }))
  }

  const moveSearchCol = (idx, dir) => {
    const arr = [...searchCols]
    const swapIdx = idx + dir
    if (swapIdx < 0 || swapIdx >= arr.length) return
    ;[arr[idx], arr[swapIdx]] = [arr[swapIdx], arr[idx]]
    setSearchCols(arr.map((c, i) => ({ ...c, display_order: i + 1 })))
  }

  const handleSaveSearchCols = async () => {
    if (!selectedDept) return
    const invalid = searchCols.find(c => !c.field_key?.trim() || !c.field_label?.trim())
    if (invalid) { toast.error('All columns must have a field and label'); return }
    setSaving(true)
    try {
      await archiveConfigAPI.updateSearchColumns(selectedDept.id, { columns: searchCols })
      toast.success('Search columns saved')
      loadSearchCols(selectedDept.id)
      loadCustomFieldKeys()
    } catch (err) {
      toast.error(err.response?.data?.message || 'Save failed')
    } finally { setSaving(false) }
  }

  // ── Remarks helpers ─────────────────────────────────────────────────────────
  const handleAddRemark = async () => {
    if (!newRemark.trim()) return
    try {
      await archiveConfigAPI.addRemark({ remark_text: newRemark.trim() })
      setNewRemark('')
      loadRemarks()
      toast.success('Remark added')
    } catch { toast.error('Failed to add remark') }
  }

  const handleDeleteRemark = async (id) => {
    try {
      await archiveConfigAPI.deleteRemark(id)
      loadRemarks()
      toast.success('Remark removed')
    } catch { toast.error('Failed to remove remark') }
  }

  // ── Shared: department sidebar ──────────────────────────────────────────────
  const DeptSidebar = () => (
    <div className="card p-4">
      <h3 className="text-sm font-semibold text-gray-700 mb-3">Departments</h3>
      <ul className="space-y-1">
        {departments.map(d => (
          <li key={d.id}>
            <button
              onClick={() => setSelectedDept(d)}
              className={`w-full text-left px-3 py-2 rounded-lg text-sm transition-colors ${selectedDept?.id === d.id ? 'bg-blue-600 text-white' : 'hover:bg-gray-100 text-gray-700'}`}
            >
              {d.name}
              <span className={`ml-2 text-xs ${selectedDept?.id === d.id ? 'text-blue-200' : 'text-gray-400'}`}>{d.code}</span>
            </button>
          </li>
        ))}
      </ul>
    </div>
  )

  return (
    <div className="space-y-5">
      <div className="bg-blue-50 border border-blue-200 rounded-xl px-4 py-3 flex items-center gap-3">
        <Settings size={16} className="text-blue-600 flex-shrink-0" />
        <p className="text-sm text-blue-800 font-medium">
          Configure archive form fields, search display columns, and predefined remarks per department.
        </p>
      </div>

      {/* Tabs */}
      <div className="flex gap-2 border-b border-gray-200">
        <button
          onClick={() => setTab('fields')}
          className={`px-4 py-2.5 text-sm font-medium border-b-2 transition-colors ${tab === 'fields' ? 'border-blue-600 text-blue-600' : 'border-transparent text-gray-500 hover:text-gray-700'}`}
        >
          <span className="flex items-center gap-2"><Settings size={14} /> Archive Form Fields</span>
        </button>
        <button
          onClick={() => setTab('search')}
          className={`px-4 py-2.5 text-sm font-medium border-b-2 transition-colors ${tab === 'search' ? 'border-blue-600 text-blue-600' : 'border-transparent text-gray-500 hover:text-gray-700'}`}
        >
          <span className="flex items-center gap-2"><Columns size={14} /> Search &amp; Log Columns</span>
        </button>
        <button
          onClick={() => setTab('remarks')}
          className={`px-4 py-2.5 text-sm font-medium border-b-2 transition-colors ${tab === 'remarks' ? 'border-blue-600 text-blue-600' : 'border-transparent text-gray-500 hover:text-gray-700'}`}
        >
          <span className="flex items-center gap-2"><MessageSquare size={14} /> Predefined Remarks</span>
        </button>
      </div>

      {/* ── Tab: Archive Form Fields ── */}
      {tab === 'fields' && (
        <div className="grid grid-cols-1 lg:grid-cols-4 gap-5">
          <DeptSidebar />

          <div className="lg:col-span-3 card p-5">
            <div className="flex items-center justify-between mb-4">
              <div>
                <h3 className="font-semibold text-gray-800">
                  {selectedDept?.name || 'Select a department'} — Archive Form Fields
                </h3>
                <p className="text-xs text-gray-500 mt-0.5">
                  Fields shown in the confirmation summary when archiving a record
                </p>
              </div>
              <div className="flex gap-2">
                <button onClick={addField} className="btn-secondary flex items-center gap-1.5 text-sm">
                  <Plus size={14} /> Add Field
                </button>
                <button onClick={handleSaveFields} disabled={saving || !selectedDept} className="btn-primary flex items-center gap-1.5 text-sm">
                  {saving ? <div className="w-4 h-4 border-2 border-white border-t-transparent rounded-full animate-spin" /> : <Save size={14} />}
                  Save
                </button>
              </div>
            </div>

            {loading ? (
              <div className="py-8 text-center"><div className="w-6 h-6 border-2 border-blue-500 border-t-transparent rounded-full animate-spin mx-auto" /></div>
            ) : fields.length === 0 ? (
              <div className="py-8 text-center text-gray-400">
                <Settings size={32} className="mx-auto mb-2 opacity-30" />
                <p className="text-sm">No fields configured. Click "Add Field" to start.</p>
              </div>
            ) : (
              <div className="space-y-3">
                {fields.map((field, idx) => (
                  <div key={field._id || field.id || idx} className="flex items-start gap-3 p-3 bg-gray-50 rounded-xl border border-gray-200">
                    <div className="flex flex-col gap-1 pt-1">
                      <button onClick={() => moveField(idx, -1)} disabled={idx === 0} className="p-0.5 hover:bg-gray-200 rounded disabled:opacity-30"><ChevronUp size={14} /></button>
                      <button onClick={() => moveField(idx, 1)} disabled={idx === fields.length - 1} className="p-0.5 hover:bg-gray-200 rounded disabled:opacity-30"><ChevronDown size={14} /></button>
                    </div>
                    <div className="grid grid-cols-2 md:grid-cols-4 gap-3 flex-1">
                      <div>
                        <label className="block text-xs text-gray-500 mb-1">Field</label>
                        <FieldKeySelect
                          value={field.field_key}
                          usedKeys={usedFieldKeys}
                          onChange={v => updateField(idx, 'field_key', v)}
                          selfIdx={idx}
                        />
                      </div>
                      <div>
                        <label className="block text-xs text-gray-500 mb-1">Display Label</label>
                        <input
                          value={field.field_label}
                          onChange={e => updateField(idx, 'field_label', e.target.value)}
                          placeholder="Voucher Number"
                          className="input-field text-sm"
                        />
                      </div>
                      <div>
                        <label className="block text-xs text-gray-500 mb-1">Type</label>
                        <select value={field.field_type} onChange={e => updateField(idx, 'field_type', e.target.value)} className="input-field text-sm">
                          {FIELD_TYPES.map(t => <option key={t}>{t}</option>)}
                        </select>
                      </div>
                      <div className="flex items-end gap-3">
                        <label className="flex items-center gap-2 text-sm text-gray-700 pb-2">
                          <input type="checkbox" checked={!!field.is_required} onChange={e => updateField(idx, 'is_required', e.target.checked)} className="rounded" />
                          Required
                        </label>
                        <button onClick={() => removeField(idx)} className="pb-2 p-1.5 text-red-400 hover:text-red-600 hover:bg-red-50 rounded">
                          <Trash2 size={14} />
                        </button>
                      </div>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>
        </div>
      )}

      {/* ── Tab: Search & Log Columns ── */}
      {tab === 'search' && (
        <div className="grid grid-cols-1 lg:grid-cols-4 gap-5">
          <DeptSidebar />

          <div className="lg:col-span-3 card p-5">
            <div className="flex items-center justify-between mb-4">
              <div>
                <h3 className="font-semibold text-gray-800">
                  {selectedDept?.name || 'Select a department'} — Search &amp; Archive Log Columns
                </h3>
                <p className="text-xs text-gray-500 mt-0.5">
                  Columns shown in Search &amp; Archive results and Archive Log for this department
                </p>
              </div>
              <div className="flex gap-2">
                <button onClick={addSearchCol} className="btn-secondary flex items-center gap-1.5 text-sm">
                  <Plus size={14} /> Add Column
                </button>
                <button onClick={handleSaveSearchCols} disabled={saving || !selectedDept} className="btn-primary flex items-center gap-1.5 text-sm">
                  {saving ? <div className="w-4 h-4 border-2 border-white border-t-transparent rounded-full animate-spin" /> : <Save size={14} />}
                  Save
                </button>
              </div>
            </div>

            <div className="bg-amber-50 border border-amber-200 rounded-lg px-3 py-2 mb-4 text-xs text-amber-800">
              Archive Log always appends: <strong>Archived Date/Time · Archived By · Remarks</strong> after these columns.
            </div>

            {loading ? (
              <div className="py-8 text-center"><div className="w-6 h-6 border-2 border-blue-500 border-t-transparent rounded-full animate-spin mx-auto" /></div>
            ) : searchCols.length === 0 ? (
              <div className="py-8 text-center text-gray-400">
                <Columns size={32} className="mx-auto mb-2 opacity-30" />
                <p className="text-sm">No columns configured. Default columns will be shown.</p>
                <p className="text-xs mt-1">Click "Add Column" to define custom columns for this department.</p>
              </div>
            ) : (
              <div className="space-y-3">
                {searchCols.map((col, idx) => (
                  <div key={col._id || col.id || idx} className="flex items-start gap-3 p-3 bg-gray-50 rounded-xl border border-gray-200">
                    <div className="flex flex-col gap-1 pt-1">
                      <button onClick={() => moveSearchCol(idx, -1)} disabled={idx === 0} className="p-0.5 hover:bg-gray-200 rounded disabled:opacity-30"><ChevronUp size={14} /></button>
                      <button onClick={() => moveSearchCol(idx, 1)} disabled={idx === searchCols.length - 1} className="p-0.5 hover:bg-gray-200 rounded disabled:opacity-30"><ChevronDown size={14} /></button>
                    </div>
                    <div className="grid grid-cols-2 gap-3 flex-1">
                      <div>
                        <label className="block text-xs text-gray-500 mb-1">Field</label>
                        <FieldKeySelect
                          value={col.field_key}
                          usedKeys={usedSearchKeys}
                          onChange={v => updateSearchCol(idx, 'field_key', v)}
                          selfIdx={idx}
                        />
                      </div>
                      <div className="flex gap-3">
                        <div className="flex-1">
                          <label className="block text-xs text-gray-500 mb-1">Column Header</label>
                          <input
                            value={col.field_label}
                            onChange={e => updateSearchCol(idx, 'field_label', e.target.value)}
                            placeholder="Vouch No."
                            className="input-field text-sm"
                          />
                        </div>
                        <div className="flex items-end pb-0">
                          <button onClick={() => removeSearchCol(idx)} className="p-1.5 text-red-400 hover:text-red-600 hover:bg-red-50 rounded mb-0.5">
                            <Trash2 size={14} />
                          </button>
                        </div>
                      </div>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>
        </div>
      )}

      {/* ── Tab: Predefined Remarks ── */}
      {tab === 'remarks' && (
        <div className="card p-5">
          <h3 className="font-semibold text-gray-800 mb-1">Predefined Remarks</h3>
          <p className="text-xs text-gray-500 mb-4">These remarks appear as dropdown options in the archival form</p>

          <div className="flex gap-3 mb-4">
            <input
              value={newRemark}
              onChange={e => setNewRemark(e.target.value)}
              onKeyDown={e => e.key === 'Enter' && handleAddRemark()}
              placeholder="Add a new remark..."
              className="input-field flex-1"
            />
            <button onClick={handleAddRemark} disabled={!newRemark.trim()} className="btn-primary flex items-center gap-2">
              <Plus size={15} /> Add
            </button>
          </div>

          <div className="space-y-2">
            {remarks.map((r, i) => (
              <div key={r.id} className="flex items-center gap-3 p-3 bg-gray-50 rounded-xl border border-gray-200">
                <span className="w-5 h-5 flex items-center justify-center text-xs text-gray-400 font-medium">{i + 1}</span>
                <span className="flex-1 text-sm text-gray-800">{r.remark_text}</span>
                <button onClick={() => handleDeleteRemark(r.id)} className="p-1.5 text-red-400 hover:text-red-600 hover:bg-red-50 rounded">
                  <Trash2 size={14} />
                </button>
              </div>
            ))}
            {remarks.length === 0 && (
              <div className="py-6 text-center text-gray-400 text-sm">No predefined remarks yet</div>
            )}
          </div>
        </div>
      )}
    </div>
  )
}
