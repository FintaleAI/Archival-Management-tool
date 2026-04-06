import React, { useState, useEffect, useRef } from 'react'
import { useAuth } from '../context/AuthContext'
import { archiveAPI, departmentsAPI, reportsAPI, archiveConfigAPI } from '../services/api'
import Modal from '../components/Modal'
import Pagination from '../components/Pagination'
import RecordDetailView from '../components/archive/RecordDetailView'
import FlagModal from '../components/archive/FlagModal'
import { formatDate, formatCell, downloadFile, DEFAULT_SEARCH_COLS, cleanParams } from '../utils'
import { PAGINATION_LIMITS } from '../constants'
import { format } from 'date-fns'
import {
  Archive, Search, X, Download, Printer, Eye, Lock,
  FileText, Flag, AlertTriangle
} from 'lucide-react'
import toast from 'react-hot-toast'

export default function ArchiveLog() {
  const { user, hasRole } = useAuth()

  const [departments, setDepartments] = useState([])
  const [filters, setFilters] = useState({
    department_id:  hasRole('super_admin', 'controller_admin') ? '' : (user?.department_id || ''),
    financial_year: '',
    start_date:     '',
    end_date:       '',
    voucher_number: '',
    archived_by:    ''
  })
  const [records, setRecords]       = useState([])
  const [loading, setLoading]       = useState(true)
  const [exporting, setExporting]   = useState({ excel: false, pdf: false })
  const [pagination, setPagination] = useState({ page: 1, limit: 25, total: 0 })
  const [selectedRecord, setSelectedRecord] = useState(null)
  const [flagRecord, setFlagRecord]         = useState(null)
  const [sortConfig, setSortConfig] = useState({ key: 'archive_date', dir: 'desc' })
  const [searchCols, setSearchCols] = useState(null)

  const effectiveDeptId = filters.department_id || user?.department_id?.toString() || ''
  const colsFetchRef = useRef(null)

  useEffect(() => {
    // Cancel any in-flight column fetch before starting a new one (race condition fix)
    if (colsFetchRef.current) colsFetchRef.current.abort()
    if (!effectiveDeptId) { setSearchCols(null); return }
    const controller = new AbortController()
    colsFetchRef.current = controller
    archiveConfigAPI.getSearchColumns(effectiveDeptId, { signal: controller.signal })
      .then(({ data }) => {
        const cols = data?.data?.columns || []
        setSearchCols(cols.length > 0 ? cols : null)
      })
      .catch(err => {
        if (err?.name !== 'CanceledError' && err?.code !== 'ERR_CANCELED') {
          console.error('Failed to load search columns:', err?.message)
          setSearchCols(null)
        }
      })
    return () => controller.abort()
  }, [effectiveDeptId])

  const activeCols = searchCols ?? DEFAULT_SEARCH_COLS

  useEffect(() => {
    fetchDepartments()
    fetchRecords()
  }, [])

  const fetchDepartments = async () => {
    try {
      const { data } = await departmentsAPI.getAll({ active: true })
      setDepartments(data?.data?.departments || data?.data || [])
    } catch (err) {
      console.error('Failed to load departments:', err?.message)
    }
  }

  const fetchRecords = async (page = 1, overrideFilters = null) => {
    setLoading(true)
    const f = overrideFilters ?? filters
    try {
      const params = cleanParams({ ...f, page, limit: pagination.limit })
      const { data } = await archiveAPI.getLog(params)
      setRecords(data?.data?.entries || data?.data?.records || [])
      setPagination(p => ({ ...p, page, total: data?.data?.pagination?.total || 0 }))
    } catch (err) {
      toast.error(err.response?.data?.message || 'Failed to load archive log')
    } finally { setLoading(false) }
  }

  const handleSearch = () => fetchRecords(1)
  const handleReset  = () => {
    const reset = {
      department_id:  hasRole('super_admin', 'controller_admin') ? '' : (user?.department_id || ''),
      financial_year: '', start_date: '', end_date: '', voucher_number: '', archived_by: ''
    }
    setFilters(reset)
    fetchRecords(1, reset)
  }

  const handleExport = async (type) => {
    setExporting(p => ({ ...p, [type]: true }))
    try {
      const params = cleanParams({ ...filters })
      const { data } = type === 'excel'
        ? await reportsAPI.exportExcel(params)
        : await reportsAPI.exportPdf(params)
      downloadFile(data, `archive_log_${format(new Date(), 'yyyyMMdd')}.${type === 'excel' ? 'xlsx' : 'pdf'}`)
      toast.success(`${type === 'excel' ? 'Excel' : 'PDF'} exported`)
    } catch { toast.error('Export failed') }
    finally { setExporting(p => ({ ...p, [type]: false })) }
  }

  const handleSort = (key) => {
    setSortConfig(prev => ({ key, dir: prev.key === key && prev.dir === 'asc' ? 'desc' : 'asc' }))
  }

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
            <button onClick={() => handleExport('excel')} disabled={exporting.excel} className="flex items-center gap-1.5 text-sm px-3 py-1.5 bg-green-600 hover:bg-green-700 text-white rounded-lg transition-colors">
              {exporting.excel ? <div className="w-3 h-3 border-2 border-white border-t-transparent rounded-full animate-spin" /> : <Download size={14} />}
              Excel
            </button>
            <button onClick={() => handleExport('pdf')} disabled={exporting.pdf} className="flex items-center gap-1.5 text-sm px-3 py-1.5 bg-red-600 hover:bg-red-700 text-white rounded-lg transition-colors">
              {exporting.pdf ? <div className="w-3 h-3 border-2 border-white border-t-transparent rounded-full animate-spin" /> : <FileText size={14} />}
              PDF
            </button>
            <button onClick={() => window.print()} className="flex items-center gap-1.5 text-sm px-3 py-1.5 bg-gray-600 hover:bg-gray-700 text-white rounded-lg transition-colors">
              <Printer size={14} /> Print
            </button>
            <select
              value={pagination.limit}
              onChange={e => setPagination(p => ({ ...p, limit: Number(e.target.value) }))}
              className="border border-gray-300 rounded px-2 py-1.5 text-sm"
            >
              {PAGINATION_LIMITS.map(n => <option key={n}>{n}</option>)}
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
                    <th className="px-3 py-3 text-left cursor-pointer" onClick={() => handleSort('archive_date')}>
                      Archived Date <SortIcon col="archive_date" />
                    </th>
                    <th className="px-3 py-3 text-left">Archived By</th>
                    <th className="px-3 py-3 text-left">Remarks</th>
                    <th className="px-3 py-3 text-left">Review</th>
                    <th className="px-3 py-3 text-center no-print">Actions</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-gray-50">
                  {records.map((row, i) => (
                    <tr key={row.id} className={`hover:bg-gray-50 transition-colors ${row.is_flagged_for_review ? 'bg-orange-50/40' : ''}`}>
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
                            aria-label="View details"
                          >
                            <Eye size={14} />
                          </button>
                          {canFlag && !row.is_flagged_for_review && (
                            <button
                              onClick={() => setFlagRecord(row)}
                              className="p-1.5 text-orange-400 hover:text-orange-600 hover:bg-orange-50 rounded transition-colors"
                              title="Mark for Review"
                              aria-label="Mark for review"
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

            <Pagination
              page={pagination.page}
              limit={pagination.limit}
              total={pagination.total}
              onPageChange={(p) => fetchRecords(p)}
            />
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
