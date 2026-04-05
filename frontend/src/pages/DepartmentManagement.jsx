import React, { useState, useEffect } from 'react'
import { departmentsAPI } from '../services/api'
import Modal from '../components/Modal'
import {
  Building2, Plus, Pencil, ToggleLeft, ToggleRight, AlertCircle,
  RefreshCw, CheckCircle, XCircle, FileArchive, Users
} from 'lucide-react'
import { format, parseISO } from 'date-fns'
import toast from 'react-hot-toast'

const formatDate = (str) => {
  if (!str) return '-'
  try { return format(parseISO(str), 'dd MMM yyyy') } catch { return str }
}

function DeptForm({ dept, onSave, onClose }) {
  const isEdit = !!dept
  const [form, setForm] = useState({
    code: dept?.code || '',
    name: dept?.name || '',
    description: dept?.description || ''
  })
  const [errors, setErrors] = useState({})
  const [loading, setLoading] = useState(false)

  const validate = () => {
    const errs = {}
    if (!form.code.trim()) errs.code = 'Code is required'
    else if (form.code.length > 20) errs.code = 'Max 20 characters'
    if (!form.name.trim()) errs.name = 'Name is required'
    else if (form.name.length < 2) errs.name = 'Min 2 characters'
    return errs
  }

  const handleSubmit = async (e) => {
    e.preventDefault()
    const errs = validate()
    if (Object.keys(errs).length) { setErrors(errs); return }
    setErrors({})
    setLoading(true)
    try {
      const payload = {
        ...form,
        code: form.code.toUpperCase().trim(),
        name: form.name.trim(),
        description: form.description.trim()
      }
      if (isEdit) {
        await departmentsAPI.update(dept.id, payload)
        toast.success('Department updated')
      } else {
        await departmentsAPI.create(payload)
        toast.success('Department created')
      }
      onSave()
    } catch (err) {
      toast.error(err.response?.data?.message || (isEdit ? 'Update failed' : 'Create failed'))
    } finally {
      setLoading(false)
    }
  }

  return (
    <form onSubmit={handleSubmit} className="space-y-4">
      <div>
        <label className="block text-sm font-medium text-gray-700 mb-1">
          Department Code *
        </label>
        <input
          type="text"
          value={form.code}
          onChange={e => { setForm(p => ({ ...p, code: e.target.value.toUpperCase() })); setErrors(p => ({ ...p, code: '' })) }}
          placeholder="e.g. FIN, HR, OPS"
          className={`input-field font-mono ${errors.code ? 'border-red-400' : ''}`}
          maxLength={20}
          disabled={isEdit}
        />
        {errors.code && <p className="text-red-500 text-xs mt-1">{errors.code}</p>}
        {!isEdit && <p className="text-xs text-gray-400 mt-1">Auto-converted to uppercase. Cannot be changed after creation.</p>}
      </div>
      <div>
        <label className="block text-sm font-medium text-gray-700 mb-1">
          Department Name *
        </label>
        <input
          type="text"
          value={form.name}
          onChange={e => { setForm(p => ({ ...p, name: e.target.value })); setErrors(p => ({ ...p, name: '' })) }}
          placeholder="e.g. Finance & Accounts"
          className={`input-field ${errors.name ? 'border-red-400' : ''}`}
        />
        {errors.name && <p className="text-red-500 text-xs mt-1">{errors.name}</p>}
      </div>
      <div>
        <label className="block text-sm font-medium text-gray-700 mb-1">
          Description
        </label>
        <textarea
          value={form.description}
          onChange={e => setForm(p => ({ ...p, description: e.target.value }))}
          placeholder="Optional description for this department"
          rows={3}
          className="input-field resize-none"
        />
      </div>

      <div className="flex gap-3 pt-2 border-t border-gray-100">
        <button type="submit" disabled={loading} className="btn-primary flex items-center gap-2 flex-1">
          {loading ? <div className="w-4 h-4 border-2 border-white border-t-transparent rounded-full animate-spin" /> : null}
          {isEdit ? 'Update Department' : 'Create Department'}
        </button>
        <button type="button" onClick={onClose} className="btn-secondary">Cancel</button>
      </div>
    </form>
  )
}

function DeleteConfirm({ dept, onConfirm, onClose }) {
  const [loading, setLoading] = useState(false)
  const handleDelete = async () => {
    setLoading(true)
    try {
      await departmentsAPI.delete(dept.id)
      toast.success('Department deleted')
      onConfirm()
    } catch (err) {
      toast.error(err.response?.data?.message || 'Delete failed. Department may have associated records.')
    } finally {
      setLoading(false)
    }
  }
  return (
    <div className="text-center py-4">
      <div className="w-14 h-14 bg-red-100 rounded-full flex items-center justify-center mx-auto mb-4">
        <AlertCircle size={28} className="text-red-600" />
      </div>
      <h3 className="text-lg font-semibold text-gray-800">Delete Department?</h3>
      <p className="text-gray-500 mt-2 text-sm">
        Are you sure you want to delete <strong>{dept.name}</strong> ({dept.code})?<br />
        This will fail if the department has associated records or users.
      </p>
      <div className="flex gap-3 mt-6 justify-center">
        <button onClick={handleDelete} disabled={loading} className="btn-danger flex items-center gap-2 px-6">
          {loading ? <div className="w-4 h-4 border-2 border-white border-t-transparent rounded-full animate-spin" /> : null}
          Delete
        </button>
        <button onClick={onClose} className="btn-secondary px-6">Cancel</button>
      </div>
    </div>
  )
}

export default function DepartmentManagement() {
  const [departments, setDepartments] = useState([])
  const [loading, setLoading] = useState(true)
  const [modal, setModal] = useState(null) // null | 'create' | 'edit' | 'delete'
  const [selectedDept, setSelectedDept] = useState(null)

  useEffect(() => {
    fetchDepartments()
  }, [])

  const fetchDepartments = async () => {
    setLoading(true)
    try {
      const { data } = await departmentsAPI.getAll()
      const depts = data?.data?.departments || data?.data || []
      setDepartments(depts)
    } catch (err) {
      toast.error('Failed to load departments')
    } finally {
      setLoading(false)
    }
  }

  const handleToggleStatus = async (dept) => {
    try {
      const payload = { ...dept, is_active: !dept.is_active }
      await departmentsAPI.update(dept.id, { is_active: !dept.is_active })
      toast.success(`Department ${dept.is_active ? 'deactivated' : 'activated'}`)
      fetchDepartments()
    } catch (err) {
      toast.error(err.response?.data?.message || 'Status toggle failed')
    }
  }

  const openEdit = (dept) => { setSelectedDept(dept); setModal('edit') }
  const openDelete = (dept) => { setSelectedDept(dept); setModal('delete') }
  const closeModal = () => { setModal(null); setSelectedDept(null) }

  const activeDepts = departments.filter(d => d.is_active !== false)
  const totalRecords = departments.reduce((sum, d) => sum + (d.total_records || 0), 0)
  const totalArchived = departments.reduce((sum, d) => sum + (d.archived_records || 0), 0)

  return (
    <div className="space-y-5">
      {/* Stats cards */}
      <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
        <div className="card p-5 flex items-center gap-4">
          <div className="w-11 h-11 bg-blue-600 rounded-xl flex items-center justify-center">
            <Building2 size={20} className="text-white" />
          </div>
          <div>
            <p className="text-2xl font-bold text-gray-900">{departments.length}</p>
            <p className="text-sm text-gray-500">Total Departments</p>
          </div>
        </div>
        <div className="card p-5 flex items-center gap-4">
          <div className="w-11 h-11 bg-green-600 rounded-xl flex items-center justify-center">
            <CheckCircle size={20} className="text-white" />
          </div>
          <div>
            <p className="text-2xl font-bold text-gray-900">{activeDepts.length}</p>
            <p className="text-sm text-gray-500">Active Departments</p>
          </div>
        </div>
        <div className="card p-5 flex items-center gap-4">
          <div className="w-11 h-11 bg-purple-600 rounded-xl flex items-center justify-center">
            <FileArchive size={20} className="text-white" />
          </div>
          <div>
            <p className="text-2xl font-bold text-gray-900">{totalRecords.toLocaleString()}</p>
            <p className="text-sm text-gray-500">Total Master Records</p>
          </div>
        </div>
      </div>

      {/* Table */}
      <div className="card">
        <div className="px-5 py-4 border-b border-gray-100 flex items-center justify-between">
          <div>
            <h3 className="font-semibold text-gray-800">Departments</h3>
            <p className="text-xs text-gray-500 mt-0.5">{departments.length} departments configured</p>
          </div>
          <div className="flex items-center gap-2">
            <button onClick={fetchDepartments} className="p-1.5 text-gray-400 hover:text-gray-600 rounded">
              <RefreshCw size={15} />
            </button>
            <button
              onClick={() => setModal('create')}
              className="btn-primary flex items-center gap-2 text-sm"
            >
              <Plus size={15} /> Add Department
            </button>
          </div>
        </div>

        {loading ? (
          <div className="p-10 text-center">
            <div className="w-8 h-8 border-2 border-blue-500 border-t-transparent rounded-full animate-spin mx-auto" />
            <p className="text-sm text-gray-500 mt-3">Loading departments...</p>
          </div>
        ) : departments.length === 0 ? (
          <div className="p-10 text-center text-gray-400">
            <Building2 size={36} className="mx-auto mb-2 opacity-40" />
            <p className="text-sm font-medium text-gray-600">No departments yet</p>
            <p className="text-xs mt-1">Click "Add Department" to create the first one</p>
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-sm">
              <thead>
                <tr className="table-header">
                  <th className="px-4 py-3 text-left">#</th>
                  <th className="px-4 py-3 text-left">Code</th>
                  <th className="px-4 py-3 text-left">Name</th>
                  <th className="px-4 py-3 text-left">Description</th>
                  <th className="px-4 py-3 text-right">Total Records</th>
                  <th className="px-4 py-3 text-right">Archived</th>
                  <th className="px-4 py-3 text-left">Progress</th>
                  <th className="px-4 py-3 text-left">Status</th>
                  <th className="px-4 py-3 text-left">Created</th>
                  <th className="px-4 py-3 text-center">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-gray-50">
                {departments.map((dept, i) => {
                  const total = dept.total_records || 0
                  const archived = dept.archived_records || 0
                  const pct = total > 0 ? Math.round((archived / total) * 100) : 0
                  const isActive = dept.is_active !== false

                  return (
                    <tr key={dept.id} className="hover:bg-gray-50 transition-colors">
                      <td className="px-4 py-3 text-gray-400 text-xs">{i + 1}</td>
                      <td className="px-4 py-3">
                        <span className="font-mono text-xs font-bold text-blue-700 bg-blue-50 px-2 py-1 rounded">
                          {dept.code}
                        </span>
                      </td>
                      <td className="px-4 py-3 font-medium text-gray-800">{dept.name}</td>
                      <td className="px-4 py-3 text-gray-500 text-xs max-w-[200px] truncate" title={dept.description}>
                        {dept.description || '-'}
                      </td>
                      <td className="px-4 py-3 text-right text-gray-700">{total.toLocaleString()}</td>
                      <td className="px-4 py-3 text-right text-green-600 font-medium">{archived.toLocaleString()}</td>
                      <td className="px-4 py-3 w-32">
                        {total > 0 ? (
                          <div className="flex items-center gap-2">
                            <div className="flex-1 h-2 bg-gray-100 rounded-full overflow-hidden">
                              <div
                                className="h-full rounded-full"
                                style={{
                                  width: `${pct}%`,
                                  backgroundColor: pct >= 80 ? '#16a34a' : pct >= 50 ? '#2563eb' : '#f59e0b'
                                }}
                              />
                            </div>
                            <span className="text-xs text-gray-500 w-8 text-right">{pct}%</span>
                          </div>
                        ) : (
                          <span className="text-xs text-gray-300">N/A</span>
                        )}
                      </td>
                      <td className="px-4 py-3">
                        {isActive ? (
                          <span className="flex items-center gap-1 text-green-600 text-xs font-medium">
                            <CheckCircle size={12} /> Active
                          </span>
                        ) : (
                          <span className="flex items-center gap-1 text-red-500 text-xs font-medium">
                            <XCircle size={12} /> Inactive
                          </span>
                        )}
                      </td>
                      <td className="px-4 py-3 text-gray-400 text-xs whitespace-nowrap">
                        {formatDate(dept.created_at)}
                      </td>
                      <td className="px-4 py-3">
                        <div className="flex items-center justify-center gap-1">
                          <button
                            onClick={() => openEdit(dept)}
                            className="p-1.5 text-blue-500 hover:text-blue-700 hover:bg-blue-50 rounded transition-colors"
                            title="Edit department"
                          >
                            <Pencil size={14} />
                          </button>
                          <button
                            onClick={() => handleToggleStatus(dept)}
                            className={`p-1.5 rounded transition-colors ${
                              isActive
                                ? 'text-orange-500 hover:text-orange-700 hover:bg-orange-50'
                                : 'text-green-500 hover:text-green-700 hover:bg-green-50'
                            }`}
                            title={isActive ? 'Deactivate' : 'Activate'}
                          >
                            {isActive ? <ToggleLeft size={16} /> : <ToggleRight size={16} />}
                          </button>
                        </div>
                      </td>
                    </tr>
                  )
                })}
              </tbody>
            </table>
          </div>
        )}
      </div>

      {/* Modals */}
      {modal === 'create' && (
        <Modal title="Add New Department" onClose={closeModal} size="md">
          <DeptForm onSave={() => { closeModal(); fetchDepartments() }} onClose={closeModal} />
        </Modal>
      )}
      {modal === 'edit' && selectedDept && (
        <Modal title={`Edit Department — ${selectedDept.code}`} onClose={closeModal} size="md">
          <DeptForm dept={selectedDept} onSave={() => { closeModal(); fetchDepartments() }} onClose={closeModal} />
        </Modal>
      )}
      {modal === 'delete' && selectedDept && (
        <Modal title="Confirm Delete" onClose={closeModal} size="sm">
          <DeleteConfirm dept={selectedDept} onConfirm={() => { closeModal(); fetchDepartments() }} onClose={closeModal} />
        </Modal>
      )}
    </div>
  )
}
