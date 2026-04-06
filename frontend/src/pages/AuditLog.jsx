import React, { useState, useEffect } from 'react'
import { auditAPI } from '../services/api'
import { ClipboardList, Search, X, Download, ChevronLeft, ChevronRight, RefreshCw, Info } from 'lucide-react'
import { format, parseISO } from 'date-fns'
import toast from 'react-hot-toast'
import { PAGINATION_LIMITS } from '../constants'

const downloadFile = (blob, filename) => {
  const url = window.URL.createObjectURL(blob)
  const a = document.createElement('a')
  a.href = url
  a.download = filename
  a.click()
  window.URL.revokeObjectURL(url)
}

const ACTION_OPTIONS = [
  { value: '', label: 'All Actions' },
  { value: 'LOGIN', label: 'Login' },
  { value: 'LOGOUT', label: 'Logout' },
  { value: 'LOGIN_FAILED', label: 'Login Failed' },
  { value: 'SEARCH', label: 'Search' },
  { value: 'ARCHIVE_SUBMIT', label: 'Archive Submit' },
  { value: 'MASTER_UPLOAD', label: 'Master Upload' },
  { value: 'EXPORT_EXCEL', label: 'Export Excel' },
  { value: 'EXPORT_PDF', label: 'Export PDF' },
  { value: 'FLAG_REVIEW', label: 'Flag Review' },
  { value: 'RESOLVE_FLAG', label: 'Resolve Flag' },
  { value: 'USER_CREATE', label: 'User Create' },
  { value: 'USER_UPDATE', label: 'User Update' },
  { value: 'USER_DELETE', label: 'User Delete' },
  { value: 'DEPT_CREATE', label: 'Dept Create' },
  { value: 'DEPT_UPDATE', label: 'Dept Update' }
]

const ACTION_COLORS = {
  LOGIN: 'bg-green-100 text-green-700',
  LOGOUT: 'bg-gray-100 text-gray-600',
  LOGIN_FAILED: 'bg-red-100 text-red-700',
  SEARCH: 'bg-blue-100 text-blue-700',
  ARCHIVE_SUBMIT: 'bg-emerald-100 text-emerald-700',
  MASTER_UPLOAD: 'bg-purple-100 text-purple-700',
  EXPORT_EXCEL: 'bg-teal-100 text-teal-700',
  EXPORT_PDF: 'bg-orange-100 text-orange-700',
  FLAG_REVIEW: 'bg-yellow-100 text-yellow-700',
  RESOLVE_FLAG: 'bg-indigo-100 text-indigo-700',
  USER_CREATE: 'bg-pink-100 text-pink-700',
  USER_UPDATE: 'bg-violet-100 text-violet-700',
  USER_DELETE: 'bg-red-100 text-red-700'
}

const formatDateTime = (str) => {
  if (!str) return '-'
  try { return format(parseISO(str), 'dd MMM yyyy, hh:mm:ss a') } catch { return str }
}

export default function AuditLog() {
  const [filters, setFilters] = useState({
    action: '',
    username: '',
    start_date: '',
    end_date: ''
  })
  const [records, setRecords] = useState([])
  const [loading, setLoading] = useState(true)
  const [exporting, setExporting] = useState(false)
  const [pagination, setPagination] = useState({ page: 1, limit: 25, total: 0 })
  const [expandedRow, setExpandedRow] = useState(null)
  const [sortConfig, setSortConfig] = useState({ key: 'created_at', dir: 'desc' })

  useEffect(() => {
    fetchLogs()
  }, [])

  const fetchLogs = async (page = 1, overrideFilters = null) => {
    setLoading(true)
    const f = overrideFilters ?? filters
    try {
      const params = { ...f, page, limit: pagination.limit }
      Object.keys(params).forEach(k => { if (!params[k]) delete params[k] })
      const { data } = await auditAPI.getLogs(params)
      const logs = data?.data?.logs || data?.data?.records || data?.data || []
      const total = data?.data?.pagination?.total || data?.data?.total || 0
      setRecords(logs)
      setPagination(p => ({ ...p, page, total }))
    } catch (err) {
      toast.error(err.response?.data?.message || 'Failed to load audit logs')
    } finally {
      setLoading(false)
    }
  }

  const handleSearch = () => fetchLogs(1)

  const handleReset = () => {
    const reset = { action: '', username: '', start_date: '', end_date: '' }
    setFilters(reset)
    fetchLogs(1, reset)
  }

  const handleExport = async () => {
    setExporting(true)
    try {
      const params = { ...filters }
      Object.keys(params).forEach(k => { if (!params[k]) delete params[k] })
      const { data } = await auditAPI.exportExcel(params)
      downloadFile(data, `audit_log_${format(new Date(), 'yyyyMMdd')}.xlsx`)
      toast.success('Audit log exported')
    } catch {
      toast.error('Export failed')
    } finally {
      setExporting(false)
    }
  }

  const handleSort = (key) => {
    setSortConfig(prev => ({ key, dir: prev.key === key && prev.dir === 'asc' ? 'desc' : 'asc' }))
  }

  const totalPages = Math.ceil(pagination.total / pagination.limit)

  const SortIcon = ({ col }) => {
    if (sortConfig.key !== col) return <span className="ml-1 text-gray-300">↕</span>
    return <span className="ml-1">{sortConfig.dir === 'asc' ? '↑' : '↓'}</span>
  }

  const truncate = (str, len = 80) => {
    if (!str) return '-'
    if (str.length <= len) return str
    return str.slice(0, len) + '...'
  }

  const formatDetails = (details) => {
    if (!details) return '-'
    if (typeof details === 'object') {
      try { return JSON.stringify(details, null, 2) } catch { return String(details) }
    }
    return String(details)
  }

  return (
    <div className="space-y-5">
      {/* Filters */}
      <div className="card p-5">
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
          <div>
            <label className="block text-xs font-medium text-gray-600 mb-1">Action</label>
            <select
              value={filters.action}
              onChange={e => setFilters(p => ({ ...p, action: e.target.value }))}
              className="input-field"
            >
              {ACTION_OPTIONS.map(opt => (
                <option key={opt.value} value={opt.value}>{opt.label}</option>
              ))}
            </select>
          </div>
          <div>
            <label className="block text-xs font-medium text-gray-600 mb-1">Username</label>
            <input
              type="text"
              value={filters.username}
              onChange={e => setFilters(p => ({ ...p, username: e.target.value }))}
              placeholder="Filter by username"
              className="input-field"
            />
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
            <h3 className="font-semibold text-gray-800">Audit Trail</h3>
            <p className="text-xs text-gray-500 mt-0.5">{pagination.total.toLocaleString()} events</p>
          </div>
          <div className="flex items-center gap-2">
            <button
              onClick={handleExport}
              disabled={exporting}
              className="flex items-center gap-1.5 text-sm px-3 py-1.5 bg-green-600 hover:bg-green-700 text-white rounded-lg transition-colors"
            >
              {exporting ? <div className="w-3 h-3 border-2 border-white border-t-transparent rounded-full animate-spin" /> : <Download size={14} />}
              Export Excel
            </button>
            <select
              value={pagination.limit}
              onChange={e => setPagination(p => ({ ...p, limit: Number(e.target.value) }))}
              className="border border-gray-300 rounded px-2 py-1.5 text-sm"
            >
              {PAGINATION_LIMITS.map(n => <option key={n}>{n}</option>)}
            </select>
            <button onClick={() => fetchLogs(pagination.page)} className="p-1.5 text-gray-400 hover:text-gray-600 rounded">
              <RefreshCw size={15} />
            </button>
          </div>
        </div>

        {loading ? (
          <div className="p-10 text-center">
            <div className="w-8 h-8 border-2 border-blue-500 border-t-transparent rounded-full animate-spin mx-auto" />
            <p className="text-sm text-gray-500 mt-3">Loading audit logs...</p>
          </div>
        ) : records.length === 0 ? (
          <div className="p-10 text-center text-gray-400">
            <ClipboardList size={36} className="mx-auto mb-2 opacity-40" />
            <p className="text-sm font-medium text-gray-600">No audit events found</p>
          </div>
        ) : (
          <>
            <div className="overflow-x-auto">
              <table className="w-full text-sm">
                <thead>
                  <tr className="table-header">
                    <th className="px-4 py-3 text-left">#</th>
                    <th className="px-4 py-3 text-left cursor-pointer" onClick={() => handleSort('created_at')}>
                      Timestamp <SortIcon col="created_at" />
                    </th>
                    <th className="px-4 py-3 text-left cursor-pointer" onClick={() => handleSort('username')}>
                      User <SortIcon col="username" />
                    </th>
                    <th className="px-4 py-3 text-left">Full Name</th>
                    <th className="px-4 py-3 text-left cursor-pointer" onClick={() => handleSort('action')}>
                      Action <SortIcon col="action" />
                    </th>
                    <th className="px-4 py-3 text-left">Details</th>
                    <th className="px-4 py-3 text-left">IP Address</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-gray-50">
                  {records.map((row, i) => (
                    <React.Fragment key={row.id || i}>
                      <tr className="hover:bg-gray-50 transition-colors">
                        <td className="px-4 py-3 text-gray-400 text-xs">
                          {(pagination.page - 1) * pagination.limit + i + 1}
                        </td>
                        <td className="px-4 py-3 text-gray-600 whitespace-nowrap text-xs">
                          {formatDateTime(row.created_at || row.timestamp)}
                        </td>
                        <td className="px-4 py-3 font-mono text-xs font-medium text-gray-800">
                          {row.username || '-'}
                        </td>
                        <td className="px-4 py-3 text-gray-600 text-xs">{row.full_name || '-'}</td>
                        <td className="px-4 py-3">
                          <span className={`px-2 py-0.5 rounded-full text-xs font-medium ${ACTION_COLORS[row.action] || 'bg-gray-100 text-gray-600'}`}>
                            {row.action || '-'}
                          </span>
                        </td>
                        <td className="px-4 py-3 text-gray-500 text-xs max-w-[250px]">
                          <div className="flex items-start gap-1">
                            <span className="truncate">{truncate(formatDetails(row.details || row.description), 70)}</span>
                            {row.details && String(row.details).length > 70 && (
                              <button
                                onClick={() => setExpandedRow(expandedRow === (row.id || i) ? null : (row.id || i))}
                                className="text-blue-500 hover:text-blue-700 flex-shrink-0"
                              >
                                <Info size={13} />
                              </button>
                            )}
                          </div>
                        </td>
                        <td className="px-4 py-3 font-mono text-xs text-gray-500">
                          {row.ip_address || row.ip || '-'}
                        </td>
                      </tr>
                      {expandedRow === (row.id || i) && (
                        <tr className="bg-blue-50">
                          <td colSpan={7} className="px-4 py-3">
                            <pre className="text-xs text-gray-700 whitespace-pre-wrap break-all font-mono bg-white border border-blue-100 rounded p-3 max-h-48 overflow-y-auto">
                              {formatDetails(row.details || row.description)}
                            </pre>
                          </td>
                        </tr>
                      )}
                    </React.Fragment>
                  ))}
                </tbody>
              </table>
            </div>

            {/* Pagination */}
            {totalPages > 1 && (
              <div className="px-5 py-4 border-t border-gray-100 flex flex-wrap items-center justify-between gap-3 text-sm text-gray-600">
                <p>
                  Showing {(pagination.page - 1) * pagination.limit + 1}–{Math.min(pagination.page * pagination.limit, pagination.total)} of {pagination.total.toLocaleString()}
                </p>
                <div className="flex items-center gap-1">
                  <button
                    onClick={() => fetchLogs(pagination.page - 1)}
                    disabled={pagination.page === 1}
                    className="p-1.5 rounded hover:bg-gray-100 disabled:opacity-40 disabled:cursor-not-allowed"
                  >
                    <ChevronLeft size={16} />
                  </button>
                  {[...Array(Math.min(totalPages, 7))].map((_, idx) => {
                    const p = idx + 1
                    return (
                      <button
                        key={p}
                        onClick={() => fetchLogs(p)}
                        className={`w-8 h-8 rounded text-sm ${p === pagination.page ? 'bg-blue-600 text-white' : 'hover:bg-gray-100'}`}
                      >
                        {p}
                      </button>
                    )
                  })}
                  <button
                    onClick={() => fetchLogs(pagination.page + 1)}
                    disabled={pagination.page >= totalPages}
                    className="p-1.5 rounded hover:bg-gray-100 disabled:opacity-40 disabled:cursor-not-allowed"
                  >
                    <ChevronRight size={16} />
                  </button>
                </div>
              </div>
            )}
          </>
        )}
      </div>
    </div>
  )
}
