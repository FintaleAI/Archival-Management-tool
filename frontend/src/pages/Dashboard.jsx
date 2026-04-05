import React, { useState, useEffect } from 'react'
import { useNavigate } from 'react-router-dom'
import { useAuth } from '../context/AuthContext'
import { archiveAPI, reportsAPI, usersAPI } from '../services/api'
import {
  FileArchive, Users, Clock, CheckCircle2, AlertCircle,
  TrendingUp, Search, Upload, Archive, RefreshCw, ChevronRight
} from 'lucide-react'
import { format, parseISO } from 'date-fns'
import toast from 'react-hot-toast'

const INR = new Intl.NumberFormat('en-IN', { style: 'currency', currency: 'INR', maximumFractionDigits: 0 })

const StatusBadge = ({ status }) => {
  const map = {
    archived: 'bg-green-100 text-green-700',
    pending: 'bg-yellow-100 text-yellow-700',
    under_review: 'bg-orange-100 text-orange-700'
  }
  return (
    <span className={`px-2 py-0.5 rounded-full text-xs font-medium ${map[status] || 'bg-gray-100 text-gray-600'}`}>
      {status?.replace('_', ' ') || 'N/A'}
    </span>
  )
}

export default function Dashboard() {
  const { user, hasRole } = useAuth()
  const navigate = useNavigate()

  const [stats, setStats] = useState({ total: 0, archivedToday: 0, pending: 0, totalUsers: 0 })
  const [recentLogs, setRecentLogs] = useState([])
  const [pendingData, setPendingData] = useState([])
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState(null)

  const fetchDashboard = async () => {
    setLoading(true)
    setError(null)
    try {
      const results = await Promise.allSettled([
        archiveAPI.getLog({ limit: 10, page: 1 }),
        reportsAPI.pending({}),
        hasRole('super_admin') ? usersAPI.getAll({ limit: 1 }) : Promise.resolve(null)
      ])

      // Recent archive log
      if (results[0].status === 'fulfilled') {
        const d = results[0].value.data
        setRecentLogs(d?.data?.entries || d?.data?.records || [])
        const total = d?.data?.pagination?.total || d?.data?.total || 0
        setStats(prev => ({ ...prev, total }))
      }

      // Pending stats — /reports/pending returns { data: { records: [...], pagination: { total } } }
      if (results[1].status === 'fulfilled') {
        const payload = results[1].value.data?.data
        const pending = payload?.pagination?.total ?? (Array.isArray(payload?.records) ? payload.records.length : 0)
        setPendingData([]) // dept progress breakdown not available from this endpoint
        setStats(prev => ({ ...prev, pending }))
      }

      // Total users
      if (results[2].status === 'fulfilled' && results[2].value) {
        const d = results[2].value.data
        setStats(prev => ({ ...prev, totalUsers: d?.data?.pagination?.total || d?.data?.total || 0 }))
      }
    } catch (err) {
      setError('Failed to load dashboard data')
    } finally {
      setLoading(false)
    }
  }

  useEffect(() => { fetchDashboard() }, [])

  const StatCard = ({ label, value, icon: Icon, color, sub }) => (
    <div className="card p-5 flex items-center gap-4">
      <div className={`w-12 h-12 rounded-xl flex items-center justify-center flex-shrink-0 ${color}`}>
        <Icon size={22} className="text-white" />
      </div>
      <div>
        <p className="text-2xl font-bold text-gray-900">{value?.toLocaleString() ?? '-'}</p>
        <p className="text-sm text-gray-500">{label}</p>
        {sub && <p className="text-xs text-gray-400 mt-0.5">{sub}</p>}
      </div>
    </div>
  )

  const formatDate = (str) => {
    if (!str) return '-'
    try { return format(parseISO(str), 'dd MMM yyyy') } catch { return str }
  }

  if (loading) {
    return (
      <div className="flex flex-col gap-4">
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
          {[...Array(4)].map((_, i) => (
            <div key={i} className="card p-5 h-24 animate-pulse bg-gray-100" />
          ))}
        </div>
        <div className="card p-5 h-64 animate-pulse bg-gray-100" />
      </div>
    )
  }

  if (error) {
    return (
      <div className="card p-8 text-center">
        <AlertCircle size={40} className="text-red-400 mx-auto mb-3" />
        <p className="text-gray-600">{error}</p>
        <button onClick={fetchDashboard} className="btn-primary mt-4">
          Retry
        </button>
      </div>
    )
  }

  return (
    <div className="space-y-6">
      {/* Welcome Banner */}
      <div
        className="rounded-xl p-6 text-white"
        style={{ background: 'linear-gradient(135deg, #1e3a5f 0%, #2563eb 100%)' }}
      >
        <div className="flex items-center justify-between">
          <div>
            <h2 className="text-xl font-bold">
              Welcome back, {user?.full_name || user?.username}!
            </h2>
            <p className="text-blue-200 text-sm mt-1">
              {format(new Date(), "EEEE, dd MMMM yyyy")} — Have a productive day.
            </p>
          </div>
          <button
            onClick={fetchDashboard}
            className="flex items-center gap-2 bg-white bg-opacity-20 hover:bg-opacity-30 text-white text-sm px-3 py-2 rounded-lg transition-colors"
          >
            <RefreshCw size={14} />
            Refresh
          </button>
        </div>
      </div>

      {/* Stats Cards */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        <StatCard
          label="Total Records"
          value={stats.total}
          icon={FileArchive}
          color="bg-blue-600"
          sub="Uploaded in master"
        />
        <StatCard
          label="Archived Today"
          value={stats.archivedToday}
          icon={CheckCircle2}
          color="bg-green-600"
          sub="Today's activity"
        />
        <StatCard
          label="Pending Archival"
          value={stats.pending}
          icon={Clock}
          color="bg-yellow-500"
          sub="Awaiting processing"
        />
        {hasRole('super_admin') && (
          <StatCard
            label="Total Users"
            value={stats.totalUsers}
            icon={Users}
            color="bg-purple-600"
            sub="Active accounts"
          />
        )}
        {!hasRole('super_admin') && (
          <StatCard
            label="Under Review"
            value={0}
            icon={AlertCircle}
            color="bg-orange-500"
            sub="Flagged records"
          />
        )}
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        {/* Recent Archive Log */}
        <div className="lg:col-span-2 card">
          <div className="px-5 py-4 border-b border-gray-100 flex items-center justify-between">
            <h3 className="font-semibold text-gray-800">Recent Archive Activity</h3>
            <button
              onClick={() => navigate('/archive-log')}
              className="text-sm text-blue-600 hover:text-blue-700 flex items-center gap-1"
            >
              View All <ChevronRight size={14} />
            </button>
          </div>
          {recentLogs.length === 0 ? (
            <div className="p-10 text-center text-gray-400">
              <Archive size={36} className="mx-auto mb-2 opacity-40" />
              <p className="text-sm">No archive records yet</p>
            </div>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full text-sm">
                <thead>
                  <tr className="table-header">
                    <th className="px-4 py-3 text-left">Voucher #</th>
                    <th className="px-4 py-3 text-left">Vendor</th>
                    <th className="px-4 py-3 text-left">Date</th>
                    <th className="px-4 py-3 text-left">Status</th>
                    <th className="px-4 py-3 text-right">Amount</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-gray-50">
                  {recentLogs.slice(0, 10).map((row, i) => (
                    <tr key={i} className="hover:bg-gray-50 transition-colors">
                      <td className="px-4 py-3 font-mono text-xs text-blue-700">
                        {row.voucher_number || '-'}
                      </td>
                      <td className="px-4 py-3 text-gray-700 max-w-[160px] truncate">
                        {row.vendor_name || '-'}
                      </td>
                      <td className="px-4 py-3 text-gray-500 whitespace-nowrap">
                        {formatDate(row.archive_date || row.transaction_date)}
                      </td>
                      <td className="px-4 py-3">
                        <StatusBadge status={row.status || 'archived'} />
                      </td>
                      <td className="px-4 py-3 text-right text-gray-700">
                        {row.amount ? INR.format(row.amount) : '-'}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </div>

        {/* Right column: Quick Actions + Dept Progress */}
        <div className="space-y-5">
          {/* Quick Actions */}
          <div className="card p-5">
            <h3 className="font-semibold text-gray-800 mb-4">Quick Actions</h3>
            <div className="space-y-2">
              {hasRole('super_admin', 'controller_admin', 'archival_user') && (
                <button
                  onClick={() => navigate('/search-archive')}
                  className="flex items-center gap-3 w-full px-4 py-3 bg-blue-50 hover:bg-blue-100 text-blue-700 rounded-lg transition-colors text-sm font-medium"
                >
                  <Search size={16} />
                  Search & Archive Records
                </button>
              )}
              <button
                onClick={() => navigate('/archive-log')}
                className="flex items-center gap-3 w-full px-4 py-3 bg-green-50 hover:bg-green-100 text-green-700 rounded-lg transition-colors text-sm font-medium"
              >
                <Archive size={16} />
                View Archive Log
              </button>
              {hasRole('super_admin', 'controller_admin') && (
                <button
                  onClick={() => navigate('/master-import')}
                  className="flex items-center gap-3 w-full px-4 py-3 bg-purple-50 hover:bg-purple-100 text-purple-700 rounded-lg transition-colors text-sm font-medium"
                >
                  <Upload size={16} />
                  Import Master Records
                </button>
              )}
              {hasRole('super_admin', 'controller_admin') && (
                <button
                  onClick={() => navigate('/reports')}
                  className="flex items-center gap-3 w-full px-4 py-3 bg-orange-50 hover:bg-orange-100 text-orange-700 rounded-lg transition-colors text-sm font-medium"
                >
                  <TrendingUp size={16} />
                  View Reports
                </button>
              )}
            </div>
          </div>

          {/* Department Progress */}
          {pendingData.length > 0 && (
            <div className="card p-5">
              <h3 className="font-semibold text-gray-800 mb-4">Department Progress</h3>
              <div className="space-y-3">
                {pendingData.slice(0, 6).map((dept, i) => {
                  const total = (dept.total || 0)
                  const archived = (dept.archived || 0)
                  const pct = total > 0 ? Math.round((archived / total) * 100) : 0
                  return (
                    <div key={i}>
                      <div className="flex justify-between text-xs text-gray-600 mb-1">
                        <span className="font-medium truncate max-w-[140px]">{dept.department_name || dept.department}</span>
                        <span>{pct}%</span>
                      </div>
                      <div className="h-2 bg-gray-100 rounded-full overflow-hidden">
                        <div
                          className="h-full rounded-full transition-all"
                          style={{
                            width: `${pct}%`,
                            backgroundColor: pct >= 80 ? '#16a34a' : pct >= 50 ? '#2563eb' : '#f59e0b'
                          }}
                        />
                      </div>
                      <p className="text-xs text-gray-400 mt-0.5">{archived} / {total} archived</p>
                    </div>
                  )
                })}
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  )
}
