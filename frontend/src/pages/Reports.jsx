import React, { useState, useEffect } from 'react'
import { reportsAPI, departmentsAPI } from '../services/api'
import { BarChart2, Download, FileText, Search, X, RefreshCw, AlertCircle, Trophy, Calendar } from 'lucide-react'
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

const INR = new Intl.NumberFormat('en-IN', { style: 'currency', currency: 'INR', maximumFractionDigits: 0 })

const formatDate = (str) => {
  if (!str) return '-'
  try { return format(parseISO(str), 'dd MMM yyyy') } catch { return str }
}

const MONTHS = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec']

// CSS-only bar chart
function BarChart({ data, valueKey = 'count', labelKey = 'label', maxValue }) {
  const max = maxValue || Math.max(...data.map(d => d[valueKey] || 0), 1)
  return (
    <div className="flex items-end gap-2 h-40 mt-4">
      {data.map((item, i) => {
        const val = item[valueKey] || 0
        const height = max > 0 ? Math.round((val / max) * 100) : 0
        return (
          <div key={i} className="flex flex-col items-center flex-1 min-w-0">
            <span className="text-xs text-gray-600 mb-1 font-medium">{val}</span>
            <div className="w-full flex items-end" style={{ height: '100px' }}>
              <div
                className="w-full rounded-t transition-all duration-500"
                style={{
                  height: `${height}%`,
                  backgroundColor: '#3b82f6',
                  minHeight: val > 0 ? '4px' : '0'
                }}
              />
            </div>
            <span className="text-xs text-gray-500 mt-1 truncate w-full text-center">{item[labelKey]}</span>
          </div>
        )
      })}
    </div>
  )
}

// Tab button
function TabBtn({ label, active, onClick }) {
  return (
    <button
      onClick={onClick}
      className={`px-4 py-2.5 text-sm font-medium rounded-t-lg border-b-2 transition-colors ${
        active
          ? 'border-blue-600 text-blue-600 bg-blue-50'
          : 'border-transparent text-gray-500 hover:text-gray-700 hover:bg-gray-50'
      }`}
    >
      {label}
    </button>
  )
}

// Monthly Summary Tab
function MonthlyTab({ departments }) {
  const [filters, setFilters] = useState({ department_id: '', year: String(new Date().getFullYear()), financial_year: '' })
  const [data, setData] = useState([])
  const [loading, setLoading] = useState(false)
  const [exporting, setExporting] = useState({ excel: false, pdf: false })

  const fetch = async () => {
    setLoading(true)
    try {
      const params = { ...filters }
      Object.keys(params).forEach(k => { if (!params[k]) delete params[k] })
      const { data: res } = await reportsAPI.monthly(params)
      setData(res?.data?.monthlyCounts || [])
    } catch {
      toast.error('Failed to load monthly report')
    } finally {
      setLoading(false)
    }
  }

  const exportExcel = async () => {
    setExporting(p => ({ ...p, excel: true }))
    try {
      const params = { type: 'monthly', ...filters }
      Object.keys(params).forEach(k => { if (!params[k]) delete params[k] })
      const { data: blob } = await reportsAPI.exportExcel(params)
      downloadFile(blob, `monthly_report_${format(new Date(), 'yyyyMMdd')}.xlsx`)
      toast.success('Exported')
    } catch { toast.error('Export failed') }
    finally { setExporting(p => ({ ...p, excel: false })) }
  }

  const exportPdf = async () => {
    setExporting(p => ({ ...p, pdf: true }))
    try {
      const params = { type: 'monthly', ...filters }
      Object.keys(params).forEach(k => { if (!params[k]) delete params[k] })
      const { data: blob } = await reportsAPI.exportPdf(params)
      downloadFile(blob, `monthly_report_${format(new Date(), 'yyyyMMdd')}.pdf`)
      toast.success('Exported')
    } catch { toast.error('Export failed') }
    finally { setExporting(p => ({ ...p, pdf: false })) }
  }

  // Build chart data — API returns rows with month like "2025-01"
  const chartData = MONTHS.map((month, idx) => ({
    label: month,
    count: data.filter(d => parseInt((d.month || '').split('-')[1]) === idx + 1)
              .reduce((sum, d) => sum + (d.archived_count || d.count || 0), 0)
  }))

  return (
    <div className="space-y-4">
      {/* Filters */}
      <div className="flex flex-wrap gap-3 items-end">
        <div>
          <label className="block text-xs font-medium text-gray-600 mb-1">Department</label>
          <select value={filters.department_id} onChange={e => setFilters(p => ({ ...p, department_id: e.target.value }))} className="input-field w-48">
            <option value="">All Departments</option>
            {departments.map(d => <option key={d.id} value={d.id}>{d.name}</option>)}
          </select>
        </div>
        <div>
          <label className="block text-xs font-medium text-gray-600 mb-1">Year</label>
          <input type="number" value={filters.year} onChange={e => setFilters(p => ({ ...p, year: e.target.value }))} placeholder="2024" className="input-field w-28" />
        </div>
        <div>
          <label className="block text-xs font-medium text-gray-600 mb-1">Financial Year</label>
          <input type="text" value={filters.financial_year} onChange={e => setFilters(p => ({ ...p, financial_year: e.target.value }))} placeholder="2024-25" className="input-field w-32" />
        </div>
        <button onClick={fetch} disabled={loading} className="btn-primary flex items-center gap-2">
          {loading ? <div className="w-4 h-4 border-2 border-white border-t-transparent rounded-full animate-spin" /> : <Search size={14} />}
          Load
        </button>
        <button onClick={exportExcel} disabled={exporting.excel} className="flex items-center gap-1.5 text-sm px-3 py-2 bg-green-600 hover:bg-green-700 text-white rounded-lg">
          {exporting.excel ? <div className="w-3 h-3 border-2 border-white border-t-transparent rounded-full animate-spin" /> : <Download size={13} />} Excel
        </button>
        <button onClick={exportPdf} disabled={exporting.pdf} className="flex items-center gap-1.5 text-sm px-3 py-2 bg-red-600 hover:bg-red-700 text-white rounded-lg">
          {exporting.pdf ? <div className="w-3 h-3 border-2 border-white border-t-transparent rounded-full animate-spin" /> : <FileText size={13} />} PDF
        </button>
      </div>

      {data.length > 0 && (
        <div className="card p-5">
          <h4 className="font-medium text-gray-700 mb-2">Monthly Archive Count — {filters.year}</h4>
          <BarChart data={chartData} valueKey="count" labelKey="label" />
        </div>
      )}

      {/* Table */}
      {loading ? (
        <div className="py-10 text-center"><div className="w-6 h-6 border-2 border-blue-500 border-t-transparent rounded-full animate-spin mx-auto" /></div>
      ) : data.length === 0 ? (
        <div className="py-8 text-center text-gray-400">
          <BarChart2 size={32} className="mx-auto mb-2 opacity-40" />
          <p className="text-sm">Select filters and click Load to view report</p>
        </div>
      ) : (
        <div className="overflow-x-auto rounded-xl border border-gray-200">
          <table className="w-full text-sm">
            <thead>
              <tr className="table-header">
                <th className="px-4 py-3 text-left">#</th>
                <th className="px-4 py-3 text-left">Month</th>
                <th className="px-4 py-3 text-right">Archived Count</th>
                <th className="px-4 py-3 text-left">Department</th>
                <th className="px-4 py-3 text-left">Financial Year</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-gray-100 bg-white">
              {data.map((row, i) => {
                const [yr, mo] = (row.month || '').split('-')
                const monthLabel = mo ? `${MONTHS[parseInt(mo, 10) - 1]} ${yr}` : (row.month || '-')
                return (
                <tr key={i} className="hover:bg-gray-50">
                  <td className="px-4 py-3 text-gray-400 text-xs">{i + 1}</td>
                  <td className="px-4 py-3 text-gray-700">{monthLabel}</td>
                  <td className="px-4 py-3 text-right font-semibold text-gray-800">
                    {(row.archived_count || row.count || 0).toLocaleString()}
                  </td>
                  <td className="px-4 py-3 text-gray-600">{row.department_name || '-'}</td>
                  <td className="px-4 py-3 text-gray-600">{row.financial_year || '-'}</td>
                </tr>
                )
              })}
            </tbody>
          </table>
        </div>
      )}
    </div>
  )
}

// Pending Archival Tab
function PendingTab({ departments }) {
  const [filters, setFilters] = useState({ department_id: '', financial_year: '' })
  const [data, setData] = useState([])
  const [loading, setLoading] = useState(false)
  const [exporting, setExporting] = useState(false)

  const fetch = async () => {
    setLoading(true)
    try {
      const params = { ...filters }
      Object.keys(params).forEach(k => { if (!params[k]) delete params[k] })
      const { data: res } = await reportsAPI.pending(params)
      setData(res?.data?.records || res?.data || [])
    } catch {
      toast.error('Failed to load pending report')
    } finally {
      setLoading(false)
    }
  }

  const exportExcel = async () => {
    setExporting(true)
    try {
      const params = { type: 'pending', ...filters }
      Object.keys(params).forEach(k => { if (!params[k]) delete params[k] })
      const { data: blob } = await reportsAPI.exportExcel(params)
      downloadFile(blob, `pending_report_${format(new Date(), 'yyyyMMdd')}.xlsx`)
      toast.success('Exported')
    } catch { toast.error('Export failed') }
    finally { setExporting(false) }
  }

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap gap-3 items-end">
        <div>
          <label className="block text-xs font-medium text-gray-600 mb-1">Department</label>
          <select value={filters.department_id} onChange={e => setFilters(p => ({ ...p, department_id: e.target.value }))} className="input-field w-48">
            <option value="">All Departments</option>
            {departments.map(d => <option key={d.id} value={d.id}>{d.name}</option>)}
          </select>
        </div>
        <div>
          <label className="block text-xs font-medium text-gray-600 mb-1">Financial Year</label>
          <input type="text" value={filters.financial_year} onChange={e => setFilters(p => ({ ...p, financial_year: e.target.value }))} placeholder="2024-25" className="input-field w-32" />
        </div>
        <button onClick={fetch} disabled={loading} className="btn-primary flex items-center gap-2">
          {loading ? <div className="w-4 h-4 border-2 border-white border-t-transparent rounded-full animate-spin" /> : <Search size={14} />}
          Load
        </button>
        <button onClick={exportExcel} disabled={exporting} className="flex items-center gap-1.5 text-sm px-3 py-2 bg-green-600 hover:bg-green-700 text-white rounded-lg">
          {exporting ? <div className="w-3 h-3 border-2 border-white border-t-transparent rounded-full animate-spin" /> : <Download size={13} />} Excel
        </button>
      </div>

      {loading ? (
        <div className="py-10 text-center"><div className="w-6 h-6 border-2 border-blue-500 border-t-transparent rounded-full animate-spin mx-auto" /></div>
      ) : data.length === 0 ? (
        <div className="py-8 text-center text-gray-400">
          <AlertCircle size={32} className="mx-auto mb-2 opacity-40" />
          <p className="text-sm">Select filters and click Load to view report</p>
        </div>
      ) : (
        <div className="overflow-x-auto rounded-xl border border-gray-200">
          <table className="w-full text-sm">
            <thead>
              <tr className="table-header">
                <th className="px-4 py-3 text-left">#</th>
                <th className="px-4 py-3 text-left">Department</th>
                <th className="px-4 py-3 text-left">Financial Year</th>
                <th className="px-4 py-3 text-right">Total Records</th>
                <th className="px-4 py-3 text-right">Archived</th>
                <th className="px-4 py-3 text-right">Pending</th>
                <th className="px-4 py-3 text-left">Progress</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-gray-100 bg-white">
              {data.map((row, i) => {
                const total = row.total || 0
                const archived = row.archived || 0
                const pending = row.pending || (total - archived)
                const pct = total > 0 ? Math.round((archived / total) * 100) : 0
                return (
                  <tr key={i} className="hover:bg-gray-50">
                    <td className="px-4 py-3 text-gray-400 text-xs">{i + 1}</td>
                    <td className="px-4 py-3 font-medium text-gray-800">{row.department_name || row.department || '-'}</td>
                    <td className="px-4 py-3 text-gray-600">{row.financial_year || '-'}</td>
                    <td className="px-4 py-3 text-right text-gray-700">{total.toLocaleString()}</td>
                    <td className="px-4 py-3 text-right text-green-600 font-medium">{archived.toLocaleString()}</td>
                    <td className="px-4 py-3 text-right text-yellow-600 font-medium">{pending.toLocaleString()}</td>
                    <td className="px-4 py-3 w-48">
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
                        <span className="text-xs font-medium text-gray-600 w-10 text-right">{pct}%</span>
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
  )
}

// Remarks Report Tab
function RemarksTab({ departments }) {
  const [filters, setFilters] = useState({ department_id: '', start_date: '', end_date: '', financial_year: '' })
  const [data, setData] = useState([])
  const [loading, setLoading] = useState(false)
  const [exporting, setExporting] = useState(false)

  const fetch = async () => {
    setLoading(true)
    try {
      const params = { ...filters }
      Object.keys(params).forEach(k => { if (!params[k]) delete params[k] })
      const { data: res } = await reportsAPI.remarks(params)
      setData(res?.data?.entries || [])
    } catch {
      toast.error('Failed to load remarks report')
    } finally {
      setLoading(false)
    }
  }

  const exportExcel = async () => {
    setExporting(true)
    try {
      const params = { type: 'remarks', ...filters }
      Object.keys(params).forEach(k => { if (!params[k]) delete params[k] })
      const { data: blob } = await reportsAPI.exportExcel(params)
      downloadFile(blob, `remarks_report_${format(new Date(), 'yyyyMMdd')}.xlsx`)
      toast.success('Exported')
    } catch { toast.error('Export failed') }
    finally { setExporting(false) }
  }

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap gap-3 items-end">
        <div>
          <label className="block text-xs font-medium text-gray-600 mb-1">Department</label>
          <select value={filters.department_id} onChange={e => setFilters(p => ({ ...p, department_id: e.target.value }))} className="input-field w-48">
            <option value="">All Departments</option>
            {departments.map(d => <option key={d.id} value={d.id}>{d.name}</option>)}
          </select>
        </div>
        <div>
          <label className="block text-xs font-medium text-gray-600 mb-1">FY</label>
          <input type="text" value={filters.financial_year} onChange={e => setFilters(p => ({ ...p, financial_year: e.target.value }))} placeholder="2024-25" className="input-field w-32" />
        </div>
        <div>
          <label className="block text-xs font-medium text-gray-600 mb-1">Start Date</label>
          <input type="date" value={filters.start_date} onChange={e => setFilters(p => ({ ...p, start_date: e.target.value }))} className="input-field" />
        </div>
        <div>
          <label className="block text-xs font-medium text-gray-600 mb-1">End Date</label>
          <input type="date" value={filters.end_date} onChange={e => setFilters(p => ({ ...p, end_date: e.target.value }))} className="input-field" />
        </div>
        <button onClick={fetch} disabled={loading} className="btn-primary flex items-center gap-2">
          {loading ? <div className="w-4 h-4 border-2 border-white border-t-transparent rounded-full animate-spin" /> : <Search size={14} />}
          Load
        </button>
        <button onClick={exportExcel} disabled={exporting} className="flex items-center gap-1.5 text-sm px-3 py-2 bg-green-600 hover:bg-green-700 text-white rounded-lg">
          {exporting ? <div className="w-3 h-3 border-2 border-white border-t-transparent rounded-full animate-spin" /> : <Download size={13} />} Excel
        </button>
      </div>

      {loading ? (
        <div className="py-10 text-center"><div className="w-6 h-6 border-2 border-blue-500 border-t-transparent rounded-full animate-spin mx-auto" /></div>
      ) : data.length === 0 ? (
        <div className="py-8 text-center text-gray-400">
          <FileText size={32} className="mx-auto mb-2 opacity-40" />
          <p className="text-sm">Select filters and click Load to view report</p>
        </div>
      ) : (
        <div className="overflow-x-auto rounded-xl border border-gray-200">
          <table className="w-full text-sm">
            <thead>
              <tr className="table-header">
                <th className="px-4 py-3 text-left">#</th>
                <th className="px-4 py-3 text-left">Date</th>
                <th className="px-4 py-3 text-left">Voucher #</th>
                <th className="px-4 py-3 text-left">Vendor</th>
                <th className="px-4 py-3 text-left">Remarks</th>
                <th className="px-4 py-3 text-left">Archived By</th>
                <th className="px-4 py-3 text-left">Department</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-gray-100 bg-white">
              {data.map((row, i) => (
                <tr key={i} className="hover:bg-gray-50">
                  <td className="px-4 py-3 text-gray-400 text-xs">{i + 1}</td>
                  <td className="px-4 py-3 text-gray-600 whitespace-nowrap text-xs">{formatDate(row.archive_date || row.date)}</td>
                  <td className="px-4 py-3 font-mono text-xs text-blue-700">{row.voucher_number || '-'}</td>
                  <td className="px-4 py-3 text-gray-700 max-w-[140px] truncate">{row.vendor_name || '-'}</td>
                  <td className="px-4 py-3 text-gray-600 max-w-[200px] truncate" title={row.remarks}>{row.remarks || '-'}</td>
                  <td className="px-4 py-3 text-gray-600">{row.archived_by_name || row.archived_by || '-'}</td>
                  <td className="px-4 py-3 text-gray-600">{row.department_name || '-'}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </div>
  )
}

// User Activity Tab
function UserActivityTab({ departments }) {
  const [filters, setFilters] = useState({ department_id: '', start_date: '', end_date: '' })
  const [data, setData] = useState([])
  const [loading, setLoading] = useState(false)
  const [exporting, setExporting] = useState(false)

  const fetch = async () => {
    setLoading(true)
    try {
      const params = { ...filters }
      Object.keys(params).forEach(k => { if (!params[k]) delete params[k] })
      const { data: res } = await reportsAPI.userActivity(params)
      setData(res?.data?.userTotals || [])
    } catch {
      toast.error('Failed to load user activity')
    } finally {
      setLoading(false)
    }
  }

  const exportExcel = async () => {
    setExporting(true)
    try {
      const params = { type: 'user_activity', ...filters }
      Object.keys(params).forEach(k => { if (!params[k]) delete params[k] })
      const { data: blob } = await reportsAPI.exportExcel(params)
      downloadFile(blob, `user_activity_${format(new Date(), 'yyyyMMdd')}.xlsx`)
      toast.success('Exported')
    } catch { toast.error('Export failed') }
    finally { setExporting(false) }
  }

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

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap gap-3 items-end">
        <div>
          <label className="block text-xs font-medium text-gray-600 mb-1">Department</label>
          <select value={filters.department_id} onChange={e => setFilters(p => ({ ...p, department_id: e.target.value }))} className="input-field w-48">
            <option value="">All Departments</option>
            {departments.map(d => <option key={d.id} value={d.id}>{d.name}</option>)}
          </select>
        </div>
        <div>
          <label className="block text-xs font-medium text-gray-600 mb-1">Start Date</label>
          <input type="date" value={filters.start_date} onChange={e => setFilters(p => ({ ...p, start_date: e.target.value }))} className="input-field" />
        </div>
        <div>
          <label className="block text-xs font-medium text-gray-600 mb-1">End Date</label>
          <input type="date" value={filters.end_date} onChange={e => setFilters(p => ({ ...p, end_date: e.target.value }))} className="input-field" />
        </div>
        <button onClick={fetch} disabled={loading} className="btn-primary flex items-center gap-2">
          {loading ? <div className="w-4 h-4 border-2 border-white border-t-transparent rounded-full animate-spin" /> : <Search size={14} />}
          Load
        </button>
        <button onClick={exportExcel} disabled={exporting} className="flex items-center gap-1.5 text-sm px-3 py-2 bg-green-600 hover:bg-green-700 text-white rounded-lg">
          {exporting ? <div className="w-3 h-3 border-2 border-white border-t-transparent rounded-full animate-spin" /> : <Download size={13} />} Excel
        </button>
      </div>

      {loading ? (
        <div className="py-10 text-center"><div className="w-6 h-6 border-2 border-blue-500 border-t-transparent rounded-full animate-spin mx-auto" /></div>
      ) : data.length === 0 ? (
        <div className="py-8 text-center text-gray-400">
          <BarChart2 size={32} className="mx-auto mb-2 opacity-40" />
          <p className="text-sm">Select filters and click Load to view report</p>
        </div>
      ) : (
        <div className="overflow-x-auto rounded-xl border border-gray-200">
          <table className="w-full text-sm">
            <thead>
              <tr className="table-header">
                <th className="px-4 py-3 text-left">#</th>
                <th className="px-4 py-3 text-left">User</th>
                <th className="px-4 py-3 text-left">Role</th>
                <th className="px-4 py-3 text-left">Department</th>
                <th className="px-4 py-3 text-left">First Archive</th>
                <th className="px-4 py-3 text-right">Total Archived</th>
                <th className="px-4 py-3 text-right">Total Amount</th>
                <th className="px-4 py-3 text-left">Last Activity</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-gray-100 bg-white">
              {data.map((row, i) => (
                <tr key={i} className="hover:bg-gray-50">
                  <td className="px-4 py-3 text-gray-400 text-xs">{i + 1}</td>
                  <td className="px-4 py-3 font-medium text-gray-800">
                    <div>
                      <p>{row.archived_by_name || row.full_name || row.username}</p>
                      <p className="text-xs text-gray-400 font-mono">{row.username || `#${row.archived_by}`}</p>
                    </div>
                  </td>
                  <td className="px-4 py-3">
                    <span className={`px-2 py-0.5 rounded-full text-xs font-medium ${ROLE_COLORS[row.role] || 'bg-gray-100 text-gray-600'}`}>
                      {ROLE_LABELS[row.role] || row.role || '-'}
                    </span>
                  </td>
                  <td className="px-4 py-3 text-gray-600">{row.department_name || '-'}</td>
                  <td className="px-4 py-3 text-gray-500 text-xs whitespace-nowrap">{formatDate(row.first_archive)}</td>
                  <td className="px-4 py-3 text-right font-bold text-blue-600">{(row.total_archived || 0).toLocaleString()}</td>
                  <td className="px-4 py-3 text-right text-gray-700">{INR.format(row.total_amount || 0)}</td>
                  <td className="px-4 py-3 text-gray-500 text-xs whitespace-nowrap">{formatDate(row.last_archive)}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </div>
  )
}

// ── Generate Monthly Report Tab ────────────────────────────────────────────────
const MONTH_OPTS = [
  { v: '01', l: 'January' }, { v: '02', l: 'February' }, { v: '03', l: 'March' },
  { v: '04', l: 'April' },   { v: '05', l: 'May' },      { v: '06', l: 'June' },
  { v: '07', l: 'July' },    { v: '08', l: 'August' },   { v: '09', l: 'September' },
  { v: '10', l: 'October' }, { v: '11', l: 'November' }, { v: '12', l: 'December' },
]

function MonthlyReportTab() {
  const now = new Date()
  const [month, setMonth] = useState(String(now.getMonth() + 1).padStart(2, '0'))
  const [year, setYear] = useState(String(now.getFullYear()))
  const [generating, setGenerating] = useState(false)

  const generate = async () => {
    setGenerating(true)
    try {
      const { data: blob } = await reportsAPI.generateMonthlyReport({ month, year })
      const mName = MONTH_OPTS.find(m => m.v === month)?.l || month
      downloadFile(blob, `Archival_Report_${mName}_${year}.pdf`)
      toast.success('Monthly report generated')
    } catch {
      toast.error('Failed to generate report')
    } finally {
      setGenerating(false)
    }
  }

  return (
    <div className="space-y-6">
      <div className="bg-blue-50 border border-blue-200 rounded-xl px-4 py-3 text-sm text-blue-800">
        <strong>Monthly Archival Report</strong> — Generates a comprehensive PDF covering the archival process overview,
        department-wise summary, and individual department annexures for the selected month.
      </div>

      <div className="card p-6">
        <h3 className="font-semibold text-gray-800 mb-1 flex items-center gap-2">
          <Calendar size={16} className="text-blue-600" /> Select Period
        </h3>
        <p className="text-xs text-gray-500 mb-4">Choose month and year to generate the report</p>
        <div className="flex flex-wrap gap-4 items-end">
          <div>
            <label className="block text-xs font-medium text-gray-600 mb-1">Month</label>
            <select value={month} onChange={e => setMonth(e.target.value)} className="input-field w-44">
              {MONTH_OPTS.map(m => <option key={m.v} value={m.v}>{m.l}</option>)}
            </select>
          </div>
          <div>
            <label className="block text-xs font-medium text-gray-600 mb-1">Year</label>
            <input type="number" value={year} onChange={e => setYear(e.target.value)}
              min="2020" max="2099" className="input-field w-28" />
          </div>
          <button onClick={generate} disabled={generating}
            className="btn-primary flex items-center gap-2 px-5">
            {generating
              ? <div className="w-4 h-4 border-2 border-white border-t-transparent rounded-full animate-spin" />
              : <FileText size={15} />}
            {generating ? 'Generating…' : 'Generate PDF Report'}
          </button>
        </div>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
        {[
          { icon: '📄', title: 'Cover Page', desc: 'Report title, period, total documents archived and department count' },
          { icon: '🔄', title: 'Process Overview', desc: 'Explanation of the archival workflow — upload, verification, submission, physical storage, audit trail' },
          { icon: '📊', title: 'Dept Summary + Annexures', desc: 'Department-wise archive counts with progress bars, followed by full archive log per department' },
        ].map(c => (
          <div key={c.title} className="card p-4 flex gap-3">
            <span className="text-2xl">{c.icon}</span>
            <div>
              <p className="font-medium text-gray-800 text-sm">{c.title}</p>
              <p className="text-xs text-gray-500 mt-0.5">{c.desc}</p>
            </div>
          </div>
        ))}
      </div>
    </div>
  )
}

// ── Employee Performance Tab ───────────────────────────────────────────────────
function EmployeePerformanceTab() {
  const now = new Date()
  const [month, setMonth] = useState(String(now.getMonth() + 1).padStart(2, '0'))
  const [year, setYear] = useState(String(now.getFullYear()))
  const [data, setData] = useState([])
  const [totalDocs, setTotalDocs] = useState(0)
  const [loading, setLoading] = useState(false)
  const [exporting, setExporting] = useState(false)

  const load = async () => {
    setLoading(true)
    try {
      const { data: res } = await reportsAPI.employeePerformance({ month, year })
      setData(res?.data?.employees || [])
      setTotalDocs(res?.data?.totalDocs || 0)
    } catch {
      toast.error('Failed to load performance data')
    } finally {
      setLoading(false)
    }
  }

  const exportPdf = async () => {
    setExporting(true)
    try {
      const { data: blob } = await reportsAPI.exportEmployeePerformancePdf({ month, year })
      const mName = MONTH_OPTS.find(m => m.v === month)?.l || month
      downloadFile(blob, `Employee_Performance_${mName}_${year}.pdf`)
      toast.success('Performance report exported')
    } catch {
      toast.error('Export failed')
    } finally {
      setExporting(false)
    }
  }

  const RANK_STYLES = [
    'bg-yellow-100 text-yellow-800 border border-yellow-300',
    'bg-gray-100 text-gray-700 border border-gray-300',
    'bg-orange-100 text-orange-800 border border-orange-300',
  ]
  const maxDocs = data.length > 0 ? (data[0].docs_archived || 1) : 1

  return (
    <div className="space-y-4">
      {/* Filters */}
      <div className="flex flex-wrap gap-3 items-end">
        <div>
          <label className="block text-xs font-medium text-gray-600 mb-1">Month</label>
          <select value={month} onChange={e => setMonth(e.target.value)} className="input-field w-40">
            {MONTH_OPTS.map(m => <option key={m.v} value={m.v}>{m.l}</option>)}
          </select>
        </div>
        <div>
          <label className="block text-xs font-medium text-gray-600 mb-1">Year</label>
          <input type="number" value={year} onChange={e => setYear(e.target.value)} className="input-field w-28" />
        </div>
        <button onClick={load} disabled={loading} className="btn-primary flex items-center gap-2">
          {loading ? <div className="w-4 h-4 border-2 border-white border-t-transparent rounded-full animate-spin" /> : <Search size={14} />}
          Load
        </button>
        {data.length > 0 && (
          <button onClick={exportPdf} disabled={exporting}
            className="flex items-center gap-1.5 text-sm px-3 py-2 bg-red-600 hover:bg-red-700 text-white rounded-lg">
            {exporting ? <div className="w-3 h-3 border-2 border-white border-t-transparent rounded-full animate-spin" /> : <FileText size={13} />}
            Export PDF
          </button>
        )}
      </div>

      {loading ? (
        <div className="py-10 text-center"><div className="w-6 h-6 border-2 border-blue-500 border-t-transparent rounded-full animate-spin mx-auto" /></div>
      ) : data.length === 0 ? (
        <div className="py-8 text-center text-gray-400">
          <Trophy size={32} className="mx-auto mb-2 opacity-40" />
          <p className="text-sm">Select a month and year, then click Load</p>
        </div>
      ) : (
        <>
          {/* Summary stats */}
          <div className="grid grid-cols-2 md:grid-cols-4 gap-3">
            {[
              { label: 'Total Employees', value: data.length },
              { label: 'Total Docs Archived', value: totalDocs.toLocaleString('en-IN') },
              { label: 'Top Performer', value: data[0]?.full_name || data[0]?.username || '-' },
              { label: 'Avg Docs / Employee', value: data.length > 0 ? Math.round(totalDocs / data.length).toLocaleString('en-IN') : 0 },
            ].map(s => (
              <div key={s.label} className="card p-3">
                <p className="text-xs text-gray-500">{s.label}</p>
                <p className="font-bold text-gray-800 mt-0.5 truncate" title={String(s.value)}>{s.value}</p>
              </div>
            ))}
          </div>

          {/* Rankings table */}
          <div className="overflow-x-auto rounded-xl border border-gray-200">
            <table className="w-full text-sm">
              <thead>
                <tr className="table-header">
                  <th className="px-4 py-3 text-center w-16">Rank</th>
                  <th className="px-4 py-3 text-left">Employee</th>
                  <th className="px-4 py-3 text-left">Department</th>
                  <th className="px-4 py-3 text-right">Docs Archived</th>
                  <th className="px-4 py-3 text-right">Depts Covered</th>
                  <th className="px-4 py-3 text-right">With Remarks</th>
                  <th className="px-4 py-3 text-left w-40">Performance</th>
                  <th className="px-4 py-3 text-left">Period</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-gray-100 bg-white">
                {data.map((emp, i) => {
                  const pct = maxDocs > 0 ? Math.round(((emp.docs_archived || 0) / maxDocs) * 100) : 0
                  const rankStyle = i < 3 ? RANK_STYLES[i] : 'bg-gray-50 text-gray-600'
                  return (
                    <tr key={emp.archived_by || i} className="hover:bg-gray-50">
                      <td className="px-4 py-3 text-center">
                        <span className={`inline-flex items-center justify-center w-8 h-8 rounded-full text-xs font-bold ${rankStyle}`}>
                          {i === 0 ? '🥇' : i === 1 ? '🥈' : i === 2 ? '🥉' : `#${i+1}`}
                        </span>
                      </td>
                      <td className="px-4 py-3">
                        <p className="font-medium text-gray-800">{emp.full_name || emp.username}</p>
                        <p className="text-xs text-gray-400 font-mono">@{emp.username}</p>
                      </td>
                      <td className="px-4 py-3 text-gray-600 text-sm">{emp.department_name || '-'}</td>
                      <td className="px-4 py-3 text-right font-bold text-blue-700">{(emp.docs_archived || 0).toLocaleString('en-IN')}</td>
                      <td className="px-4 py-3 text-right text-gray-700">{emp.depts_covered || 0}</td>
                      <td className="px-4 py-3 text-right text-gray-700">{emp.with_remarks || 0}</td>
                      <td className="px-4 py-3">
                        <div className="flex items-center gap-2">
                          <div className="flex-1 h-2 bg-gray-100 rounded-full overflow-hidden">
                            <div className="h-full rounded-full"
                              style={{ width: `${pct}%`, backgroundColor: i === 0 ? '#b45309' : i < 3 ? '#2563eb' : '#64748b' }} />
                          </div>
                          <span className="text-xs text-gray-500 w-9 text-right">{pct}%</span>
                        </div>
                      </td>
                      <td className="px-4 py-3 text-xs text-gray-500 whitespace-nowrap">
                        {formatDate(emp.first_archive)} – {formatDate(emp.last_archive)}
                      </td>
                    </tr>
                  )
                })}
              </tbody>
            </table>
          </div>
        </>
      )}
    </div>
  )
}

const TABS = ['Monthly Summary', 'Pending Archival', 'Remarks Report', 'User Activity', 'Monthly Report', 'Employee Performance']

export default function Reports() {
  const [activeTab, setActiveTab] = useState(0)
  const [departments, setDepartments] = useState([])

  useEffect(() => {
    departmentsAPI.getAll({ active: true }).then(({ data }) => {
      setDepartments(data?.data?.departments || data?.data || [])
    }).catch(() => {})
  }, [])

  return (
    <div className="space-y-5">
      {/* Tab bar */}
      <div className="card">
        <div className="flex border-b border-gray-200 px-4 pt-2 overflow-x-auto">
          {TABS.map((tab, i) => (
            <TabBtn key={tab} label={tab} active={activeTab === i} onClick={() => setActiveTab(i)} />
          ))}
        </div>
        <div className="p-5">
          {activeTab === 0 && <MonthlyTab departments={departments} />}
          {activeTab === 1 && <PendingTab departments={departments} />}
          {activeTab === 2 && <RemarksTab departments={departments} />}
          {activeTab === 3 && <UserActivityTab departments={departments} />}
          {activeTab === 4 && <MonthlyReportTab />}
          {activeTab === 5 && <EmployeePerformanceTab />}
        </div>
      </div>
    </div>
  )
}
