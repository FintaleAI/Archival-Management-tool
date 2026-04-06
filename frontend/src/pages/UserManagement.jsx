import React, { useState, useEffect } from 'react'
import { useAuth } from '../context/AuthContext'
import { usersAPI, departmentsAPI } from '../services/api'
import Modal from '../components/Modal'
import {
  Users, Plus, Search, X, Pencil, Trash2, ToggleLeft, ToggleRight,
  Eye, EyeOff, RefreshCw, AlertCircle, UserCheck, UserX, FilePenLine, KeyRound
} from 'lucide-react'
import { format, parseISO } from 'date-fns'
import toast from 'react-hot-toast'

const ROLES = [
  { value: 'super_admin', label: 'Super Admin' },
  { value: 'controller_admin', label: 'Controller Admin' },
  { value: 'archival_user', label: 'Archival User' },
  { value: 'hod_viewer', label: 'HOD / Viewer' }
]

const ROLE_LABELS = {
  super_admin: 'Super Admin',
  controller_admin: 'Controller',
  archival_user: 'Archival User',
  hod_viewer: 'HOD/Viewer'
}

const ROLE_COLORS = {
  super_admin: 'bg-purple-100 text-purple-700',
  controller_admin: 'bg-blue-100 text-blue-700',
  archival_user: 'bg-green-100 text-green-700',
  hod_viewer: 'bg-orange-100 text-orange-700'
}

const formatDate = (str) => {
  if (!str) return 'Never'
  try { return format(parseISO(str), 'dd MMM yyyy, hh:mm a') } catch { return str }
}

function UserForm({ user, departments, onSave, onClose }) {
  const isEdit = !!user
  const [form, setForm] = useState({
    username: user?.username || '',
    email: user?.email || '',
    full_name: user?.full_name || '',
    role: user?.role || 'archival_user',
    department_id: user?.department_id || '',
    password: '',
    confirm_password: ''
  })
  const [errors, setErrors] = useState({})
  const [loading, setLoading] = useState(false)
  const [showPassword, setShowPassword] = useState(false)
  const [showConfirm, setShowConfirm] = useState(false)

  const validate = () => {
    const errs = {}
    if (!form.username.trim()) errs.username = 'Username is required'
    else if (form.username.length < 3) errs.username = 'Min 3 characters'
    if (!form.email.trim()) errs.email = 'Email is required'
    else if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(form.email)) errs.email = 'Invalid email format'
    if (!form.full_name.trim()) errs.full_name = 'Full name is required'
    if (!form.role) errs.role = 'Role is required'
    if (form.role !== 'super_admin' && !form.department_id) errs.department_id = 'Department is required for this role'
    if (!isEdit || form.password) {
      if (!isEdit && !form.password) errs.password = 'Password is required'
      if (form.password && form.password.length < 8) errs.password = 'Min 8 characters'
      if (form.password && form.password !== form.confirm_password) errs.confirm_password = 'Passwords do not match'
    }
    return errs
  }

  const handleSubmit = async (e) => {
    e.preventDefault()
    const errs = validate()
    if (Object.keys(errs).length) { setErrors(errs); return }
    setErrors({})
    setLoading(true)
    try {
      const payload = { ...form }
      if (!payload.password) { delete payload.password; delete payload.confirm_password }
      delete payload.confirm_password
      if (isEdit) {
        await usersAPI.update(user.id, payload)
        toast.success('User updated successfully')
      } else {
        await usersAPI.create(payload)
        toast.success('User created successfully')
      }
      onSave()
    } catch (err) {
      toast.error(err.response?.data?.message || (isEdit ? 'Update failed' : 'Create failed'))
    } finally {
      setLoading(false)
    }
  }

  const needsDept = form.role !== 'super_admin'

  return (
    <form onSubmit={handleSubmit} className="space-y-4">
      <div className="grid grid-cols-2 gap-4">
        <div>
          <label className="block text-sm font-medium text-gray-700 mb-1">Username *</label>
          <input
            type="text"
            value={form.username}
            onChange={e => { setForm(p => ({ ...p, username: e.target.value })); setErrors(p => ({ ...p, username: '' })) }}
            className={`input-field ${errors.username ? 'border-red-400' : ''}`}
            placeholder="john_doe"
            disabled={isEdit}
          />
          {errors.username && <p className="text-red-500 text-xs mt-1">{errors.username}</p>}
        </div>
        <div>
          <label className="block text-sm font-medium text-gray-700 mb-1">Full Name *</label>
          <input
            type="text"
            value={form.full_name}
            onChange={e => { setForm(p => ({ ...p, full_name: e.target.value })); setErrors(p => ({ ...p, full_name: '' })) }}
            className={`input-field ${errors.full_name ? 'border-red-400' : ''}`}
            placeholder="John Doe"
          />
          {errors.full_name && <p className="text-red-500 text-xs mt-1">{errors.full_name}</p>}
        </div>
        <div className="col-span-2">
          <label className="block text-sm font-medium text-gray-700 mb-1">Email *</label>
          <input
            type="email"
            value={form.email}
            onChange={e => { setForm(p => ({ ...p, email: e.target.value })); setErrors(p => ({ ...p, email: '' })) }}
            className={`input-field ${errors.email ? 'border-red-400' : ''}`}
            placeholder="john@example.com"
          />
          {errors.email && <p className="text-red-500 text-xs mt-1">{errors.email}</p>}
        </div>
        <div>
          <label className="block text-sm font-medium text-gray-700 mb-1">Role *</label>
          <select
            value={form.role}
            onChange={e => { setForm(p => ({ ...p, role: e.target.value, department_id: '' })); setErrors(p => ({ ...p, role: '', department_id: '' })) }}
            className={`input-field ${errors.role ? 'border-red-400' : ''}`}
          >
            {ROLES.map(r => <option key={r.value} value={r.value}>{r.label}</option>)}
          </select>
          {errors.role && <p className="text-red-500 text-xs mt-1">{errors.role}</p>}
        </div>
        {needsDept && (
          <div>
            <label className="block text-sm font-medium text-gray-700 mb-1">Department *</label>
            <select
              value={form.department_id}
              onChange={e => { setForm(p => ({ ...p, department_id: e.target.value })); setErrors(p => ({ ...p, department_id: '' })) }}
              className={`input-field ${errors.department_id ? 'border-red-400' : ''}`}
            >
              <option value="">Select Department</option>
              {departments.map(d => <option key={d.id} value={d.id}>{d.name}</option>)}
            </select>
            {errors.department_id && <p className="text-red-500 text-xs mt-1">{errors.department_id}</p>}
          </div>
        )}
        <div>
          <label className="block text-sm font-medium text-gray-700 mb-1">
            Password {isEdit && <span className="text-gray-400 font-normal">(leave blank to keep)</span>}
            {!isEdit && <span className="text-red-500"> *</span>}
          </label>
          <div className="relative">
            <input
              type={showPassword ? 'text' : 'password'}
              value={form.password}
              onChange={e => { setForm(p => ({ ...p, password: e.target.value })); setErrors(p => ({ ...p, password: '' })) }}
              className={`input-field pr-10 ${errors.password ? 'border-red-400' : ''}`}
              placeholder="Min 8 characters"
            />
            <button type="button" onClick={() => setShowPassword(p => !p)} className="absolute right-3 top-1/2 -translate-y-1/2 text-gray-400">
              {showPassword ? <EyeOff size={14} /> : <Eye size={14} />}
            </button>
          </div>
          {errors.password && <p className="text-red-500 text-xs mt-1">{errors.password}</p>}
        </div>
        <div>
          <label className="block text-sm font-medium text-gray-700 mb-1">Confirm Password</label>
          <div className="relative">
            <input
              type={showConfirm ? 'text' : 'password'}
              value={form.confirm_password}
              onChange={e => { setForm(p => ({ ...p, confirm_password: e.target.value })); setErrors(p => ({ ...p, confirm_password: '' })) }}
              className={`input-field pr-10 ${errors.confirm_password ? 'border-red-400' : ''}`}
              placeholder="Repeat password"
            />
            <button type="button" onClick={() => setShowConfirm(p => !p)} className="absolute right-3 top-1/2 -translate-y-1/2 text-gray-400">
              {showConfirm ? <EyeOff size={14} /> : <Eye size={14} />}
            </button>
          </div>
          {errors.confirm_password && <p className="text-red-500 text-xs mt-1">{errors.confirm_password}</p>}
        </div>
      </div>

      <div className="flex gap-3 pt-2 border-t border-gray-100 mt-4">
        <button type="submit" disabled={loading} className="btn-primary flex items-center gap-2 flex-1">
          {loading ? <div className="w-4 h-4 border-2 border-white border-t-transparent rounded-full animate-spin" /> : null}
          {isEdit ? 'Update User' : 'Create User'}
        </button>
        <button type="button" onClick={onClose} className="btn-secondary">Cancel</button>
      </div>
    </form>
  )
}

function ResetPasswordModal({ user, onClose }) {
  const [form, setForm]           = useState({ new_password: '', confirm_password: '' })
  const [errors, setErrors]       = useState({})
  const [loading, setLoading]     = useState(false)
  const [showNew, setShowNew]     = useState(false)
  const [showConfirm, setShowConfirm] = useState(false)

  const validate = () => {
    const errs = {}
    if (!form.new_password)                                        errs.new_password = 'Password is required.'
    else if (form.new_password.length < 8)                         errs.new_password = 'Minimum 8 characters.'
    else if (!/[A-Z]/.test(form.new_password))                     errs.new_password = 'Must contain at least one uppercase letter.'
    else if (!/[0-9]/.test(form.new_password))                     errs.new_password = 'Must contain at least one number.'
    else if (!/[^A-Za-z0-9]/.test(form.new_password))             errs.new_password = 'Must contain at least one special character.'
    if (!form.confirm_password)                                    errs.confirm_password = 'Please confirm the password.'
    else if (form.new_password !== form.confirm_password)          errs.confirm_password = 'Passwords do not match.'
    return errs
  }

  const handleSubmit = async (e) => {
    e.preventDefault()
    const errs = validate()
    if (Object.keys(errs).length) { setErrors(errs); return }
    setErrors({})
    setLoading(true)
    try {
      await usersAPI.resetPassword(user.id, { new_password: form.new_password })
      toast.success(`Password for "${user.username}" reset successfully.`)
      onClose()
    } catch (err) {
      toast.error(err.response?.data?.message || 'Password reset failed.')
    } finally {
      setLoading(false)
    }
  }

  return (
    <form onSubmit={handleSubmit} className="space-y-5">
      {/* Target user info */}
      <div className="flex items-center gap-3 p-3 bg-blue-50 rounded-lg border border-blue-100">
        <div className="w-9 h-9 bg-blue-100 rounded-full flex items-center justify-center flex-shrink-0">
          <KeyRound size={16} className="text-blue-600" />
        </div>
        <div>
          <p className="text-sm font-semibold text-gray-800">{user.full_name || user.username}</p>
          <p className="text-xs text-gray-500">@{user.username} · {user.email}</p>
        </div>
      </div>

      {/* New password */}
      <div>
        <label className="block text-sm font-medium text-gray-700 mb-1">New Password <span className="text-red-500">*</span></label>
        <div className="relative">
          <input
            type={showNew ? 'text' : 'password'}
            value={form.new_password}
            onChange={e => { setForm(p => ({ ...p, new_password: e.target.value })); setErrors(p => ({ ...p, new_password: '' })) }}
            className={`input-field pr-10 ${errors.new_password ? 'border-red-400' : ''}`}
            placeholder="Min 8 chars, uppercase, number, special char"
            autoComplete="new-password"
          />
          <button type="button" onClick={() => setShowNew(p => !p)} className="absolute right-3 top-1/2 -translate-y-1/2 text-gray-400 hover:text-gray-600">
            {showNew ? <EyeOff size={14} /> : <Eye size={14} />}
          </button>
        </div>
        {errors.new_password && <p className="text-red-500 text-xs mt-1">{errors.new_password}</p>}
      </div>

      {/* Confirm password */}
      <div>
        <label className="block text-sm font-medium text-gray-700 mb-1">Confirm Password <span className="text-red-500">*</span></label>
        <div className="relative">
          <input
            type={showConfirm ? 'text' : 'password'}
            value={form.confirm_password}
            onChange={e => { setForm(p => ({ ...p, confirm_password: e.target.value })); setErrors(p => ({ ...p, confirm_password: '' })) }}
            className={`input-field pr-10 ${errors.confirm_password ? 'border-red-400' : ''}`}
            placeholder="Repeat new password"
            autoComplete="new-password"
          />
          <button type="button" onClick={() => setShowConfirm(p => !p)} className="absolute right-3 top-1/2 -translate-y-1/2 text-gray-400 hover:text-gray-600">
            {showConfirm ? <EyeOff size={14} /> : <Eye size={14} />}
          </button>
        </div>
        {errors.confirm_password && <p className="text-red-500 text-xs mt-1">{errors.confirm_password}</p>}
      </div>

      <div className="flex gap-3 pt-2 border-t border-gray-100">
        <button type="submit" disabled={loading} className="btn-primary flex items-center gap-2 flex-1">
          {loading
            ? <div className="w-4 h-4 border-2 border-white border-t-transparent rounded-full animate-spin" />
            : <KeyRound size={14} />}
          Reset Password
        </button>
        <button type="button" onClick={onClose} className="btn-secondary">Cancel</button>
      </div>
    </form>
  )
}

function DeleteConfirm({ user, onConfirm, onClose }) {
  const [loading, setLoading] = useState(false)
  const handleDelete = async () => {
    setLoading(true)
    try {
      await usersAPI.delete(user.id)
      toast.success('User deleted')
      onConfirm()
    } catch (err) {
      toast.error(err.response?.data?.message || 'Delete failed')
    } finally {
      setLoading(false)
    }
  }
  return (
    <div className="text-center py-4">
      <div className="w-14 h-14 bg-red-100 rounded-full flex items-center justify-center mx-auto mb-4">
        <AlertCircle size={28} className="text-red-600" />
      </div>
      <h3 className="text-lg font-semibold text-gray-800">Delete User?</h3>
      <p className="text-gray-500 mt-2 text-sm">
        Are you sure you want to delete <strong>{user.full_name || user.username}</strong>?<br />
        This action cannot be undone.
      </p>
      <div className="flex gap-3 mt-6 justify-center">
        <button onClick={handleDelete} disabled={loading} className="btn-danger flex items-center gap-2 px-6">
          {loading ? <div className="w-4 h-4 border-2 border-white border-t-transparent rounded-full animate-spin" /> : <Trash2 size={14} />}
          Delete
        </button>
        <button onClick={onClose} className="btn-secondary px-6">Cancel</button>
      </div>
    </div>
  )
}

export default function UserManagement() {
  const { hasRole } = useAuth()
  const [users, setUsers] = useState([])
  const [departments, setDepartments] = useState([])
  const [loading, setLoading] = useState(true)
  const [filters, setFilters] = useState({ search: '', role: '', status: '' })
  const [pagination, setPagination] = useState({ page: 1, limit: 25, total: 0 })
  const [modal, setModal] = useState(null) // null | 'create' | 'edit' | 'delete'
  const [selectedUser, setSelectedUser] = useState(null)

  useEffect(() => {
    fetchDepartments()
    fetchUsers()
  }, [])

  const fetchDepartments = async () => {
    try {
      const { data } = await departmentsAPI.getAll({ active: true })
      setDepartments(data?.data?.departments || data?.data || [])
    } catch {}
  }

  const fetchUsers = async (page = 1) => {
    setLoading(true)
    try {
      const params = { page, limit: pagination.limit }
      if (filters.role) params.role = filters.role
      if (filters.status) params.status = filters.status
      if (filters.search) params.search = filters.search
      const { data } = await usersAPI.getAll(params)
      setUsers(data?.data?.users || data?.data || [])
      setPagination(p => ({ ...p, page, total: data?.data?.pagination?.total || data?.data?.total || 0 }))
    } catch (err) {
      toast.error('Failed to load users')
    } finally {
      setLoading(false)
    }
  }

  const handleToggleStatus = async (user) => {
    try {
      await usersAPI.toggleStatus(user.id)
      toast.success(`User ${user.is_active ? 'deactivated' : 'activated'}`)
      fetchUsers(pagination.page)
    } catch (err) {
      toast.error(err.response?.data?.message || 'Status toggle failed')
    }
  }

  const handleToggleArchiveEdit = async (user) => {
    try {
      const { data } = await usersAPI.toggleArchiveEdit(user.id)
      toast.success(data.message || `Archive editing ${user.can_edit_archive ? 'disabled' : 'enabled'}`)
      fetchUsers(pagination.page)
    } catch (err) {
      toast.error(err.response?.data?.message || 'Toggle failed')
    }
  }

  const openEdit          = (user) => { setSelectedUser(user); setModal('edit') }
  const openDelete        = (user) => { setSelectedUser(user); setModal('delete') }
  const openResetPassword = (user) => { setSelectedUser(user); setModal('reset-password') }
  const closeModal        = () => { setModal(null); setSelectedUser(null) }

  const totalPages = Math.ceil(pagination.total / pagination.limit)

  return (
    <div className="space-y-5">
      {/* Header + Filters */}
      <div className="card p-5">
        <div className="flex flex-wrap items-center justify-between gap-4 mb-4">
          <div>
            <h2 className="text-lg font-semibold text-gray-800">User Management</h2>
            <p className="text-sm text-gray-500">{pagination.total} total users</p>
          </div>
          <button
            onClick={() => setModal('create')}
            className="btn-primary flex items-center gap-2"
          >
            <Plus size={16} /> Add User
          </button>
        </div>

        <div className="flex flex-wrap gap-3">
          <div className="flex-1 min-w-48">
            <input
              type="text"
              value={filters.search}
              onChange={e => setFilters(p => ({ ...p, search: e.target.value }))}
              placeholder="Search by username, name, email..."
              className="input-field"
            />
          </div>
          <select
            value={filters.role}
            onChange={e => setFilters(p => ({ ...p, role: e.target.value }))}
            className="input-field w-40"
          >
            <option value="">All Roles</option>
            {ROLES.map(r => <option key={r.value} value={r.value}>{r.label}</option>)}
          </select>
          <select
            value={filters.status}
            onChange={e => setFilters(p => ({ ...p, status: e.target.value }))}
            className="input-field w-36"
          >
            <option value="">All Status</option>
            <option value="active">Active</option>
            <option value="inactive">Inactive</option>
          </select>
          <button onClick={() => fetchUsers(1)} disabled={loading} className="btn-primary flex items-center gap-2">
            {loading ? <div className="w-4 h-4 border-2 border-white border-t-transparent rounded-full animate-spin" /> : <Search size={14} />}
            Search
          </button>
          <button onClick={() => { setFilters({ search: '', role: '', status: '' }); fetchUsers(1) }} className="btn-secondary flex items-center gap-2">
            <X size={14} /> Reset
          </button>
        </div>
      </div>

      {/* Table */}
      <div className="card">
        {loading ? (
          <div className="p-10 text-center">
            <div className="w-8 h-8 border-2 border-blue-500 border-t-transparent rounded-full animate-spin mx-auto" />
            <p className="text-sm text-gray-500 mt-3">Loading users...</p>
          </div>
        ) : users.length === 0 ? (
          <div className="p-10 text-center text-gray-400">
            <Users size={36} className="mx-auto mb-2 opacity-40" />
            <p className="text-sm font-medium text-gray-600">No users found</p>
          </div>
        ) : (
          <>
            <div className="overflow-x-auto">
              <table className="w-full text-sm">
                <thead>
                  <tr className="table-header">
                    <th className="px-4 py-3 text-left">#</th>
                    <th className="px-4 py-3 text-left">Username</th>
                    <th className="px-4 py-3 text-left">Full Name</th>
                    <th className="px-4 py-3 text-left">Email</th>
                    <th className="px-4 py-3 text-left">Role</th>
                    <th className="px-4 py-3 text-left">Department</th>
                    <th className="px-4 py-3 text-left">Status</th>
                    <th className="px-4 py-3 text-left">Last Login</th>
                    {hasRole('super_admin') && <th className="px-4 py-3 text-center">Can Edit Archives</th>}
                    <th className="px-4 py-3 text-center">Actions</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-gray-50">
                  {users.map((user, i) => (
                    <tr key={user.id} className="hover:bg-gray-50 transition-colors">
                      <td className="px-4 py-3 text-gray-400 text-xs">{(pagination.page - 1) * pagination.limit + i + 1}</td>
                      <td className="px-4 py-3 font-mono text-xs font-semibold text-gray-800">{user.username}</td>
                      <td className="px-4 py-3 text-gray-800">{user.full_name || '-'}</td>
                      <td className="px-4 py-3 text-gray-500 text-xs">{user.email || '-'}</td>
                      <td className="px-4 py-3">
                        <span className={`px-2 py-0.5 rounded-full text-xs font-medium ${ROLE_COLORS[user.role] || 'bg-gray-100 text-gray-600'}`}>
                          {ROLE_LABELS[user.role] || user.role}
                        </span>
                      </td>
                      <td className="px-4 py-3 text-gray-600 text-xs">{user.department_name || '-'}</td>
                      <td className="px-4 py-3">
                        {user.is_active !== false ? (
                          <span className="flex items-center gap-1 text-green-600 text-xs font-medium">
                            <UserCheck size={13} /> Active
                          </span>
                        ) : (
                          <span className="flex items-center gap-1 text-red-500 text-xs font-medium">
                            <UserX size={13} /> Inactive
                          </span>
                        )}
                      </td>
                      <td className="px-4 py-3 text-gray-400 text-xs whitespace-nowrap">
                        {formatDate(user.last_login)}
                      </td>
                      {hasRole('super_admin') && (
                        <td className="px-4 py-3 text-center">
                          {user.role === 'archival_user' ? (
                            <button
                              onClick={() => handleToggleArchiveEdit(user)}
                              title={user.can_edit_archive ? 'Disable archive editing' : 'Enable archive editing'}
                              className={`inline-flex items-center gap-1 px-2 py-1 rounded text-xs font-medium transition-colors ${
                                user.can_edit_archive
                                  ? 'bg-green-100 text-green-700 hover:bg-green-200'
                                  : 'bg-gray-100 text-gray-500 hover:bg-gray-200'
                              }`}
                            >
                              <FilePenLine size={12} />
                              {user.can_edit_archive ? 'Enabled' : 'Disabled'}
                            </button>
                          ) : (
                            <span className="text-xs text-gray-300">—</span>
                          )}
                        </td>
                      )}
                      <td className="px-4 py-3">
                        <div className="flex items-center justify-center gap-1">
                          <button
                            onClick={() => openEdit(user)}
                            className="p-1.5 text-blue-500 hover:text-blue-700 hover:bg-blue-50 rounded transition-colors"
                            title="Edit user"
                          >
                            <Pencil size={14} />
                          </button>
                          <button
                            onClick={() => openResetPassword(user)}
                            className="p-1.5 text-violet-500 hover:text-violet-700 hover:bg-violet-50 rounded transition-colors"
                            title="Reset password"
                          >
                            <KeyRound size={14} />
                          </button>
                          <button
                            onClick={() => handleToggleStatus(user)}
                            className={`p-1.5 rounded transition-colors ${
                              user.is_active !== false
                                ? 'text-orange-500 hover:text-orange-700 hover:bg-orange-50'
                                : 'text-green-500 hover:text-green-700 hover:bg-green-50'
                            }`}
                            title={user.is_active !== false ? 'Deactivate' : 'Activate'}
                          >
                            {user.is_active !== false ? <ToggleLeft size={16} /> : <ToggleRight size={16} />}
                          </button>
                          <button
                            onClick={() => openDelete(user)}
                            className="p-1.5 text-red-400 hover:text-red-600 hover:bg-red-50 rounded transition-colors"
                            title="Delete user"
                          >
                            <Trash2 size={14} />
                          </button>
                        </div>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>

            {/* Pagination */}
            {totalPages > 1 && (
              <div className="px-5 py-4 border-t border-gray-100 flex flex-wrap items-center justify-between gap-3 text-sm text-gray-600">
                <p>Showing {(pagination.page - 1) * pagination.limit + 1}–{Math.min(pagination.page * pagination.limit, pagination.total)} of {pagination.total}</p>
                <div className="flex items-center gap-1">
                  <button onClick={() => fetchUsers(pagination.page - 1)} disabled={pagination.page === 1} className="p-1.5 rounded hover:bg-gray-100 disabled:opacity-40 disabled:cursor-not-allowed">
                    ←
                  </button>
                  {[...Array(Math.min(totalPages, 7))].map((_, idx) => {
                    const p = idx + 1
                    return (
                      <button key={p} onClick={() => fetchUsers(p)} className={`w-8 h-8 rounded text-sm ${p === pagination.page ? 'bg-blue-600 text-white' : 'hover:bg-gray-100'}`}>
                        {p}
                      </button>
                    )
                  })}
                  <button onClick={() => fetchUsers(pagination.page + 1)} disabled={pagination.page >= totalPages} className="p-1.5 rounded hover:bg-gray-100 disabled:opacity-40 disabled:cursor-not-allowed">
                    →
                  </button>
                </div>
              </div>
            )}
          </>
        )}
      </div>

      {/* Modals */}
      {modal === 'create' && (
        <Modal title="Add New User" onClose={closeModal} size="lg">
          <UserForm departments={departments} onSave={() => { closeModal(); fetchUsers(1) }} onClose={closeModal} />
        </Modal>
      )}
      {modal === 'edit' && selectedUser && (
        <Modal title={`Edit User — ${selectedUser.username}`} onClose={closeModal} size="lg">
          <UserForm user={selectedUser} departments={departments} onSave={() => { closeModal(); fetchUsers(pagination.page) }} onClose={closeModal} />
        </Modal>
      )}
      {modal === 'delete' && selectedUser && (
        <Modal title="Confirm Delete" onClose={closeModal} size="sm">
          <DeleteConfirm user={selectedUser} onConfirm={() => { closeModal(); fetchUsers(pagination.page) }} onClose={closeModal} />
        </Modal>
      )}
      {modal === 'reset-password' && selectedUser && (
        <Modal title="Reset User Password" onClose={closeModal} size="sm">
          <ResetPasswordModal user={selectedUser} onClose={closeModal} />
        </Modal>
      )}
    </div>
  )
}
