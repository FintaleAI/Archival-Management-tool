import React, { useState, useEffect } from 'react'
import { useLocation } from 'react-router-dom'
import { useAuth } from '../context/AuthContext'
import { useActiveDept } from '../context/ActiveDeptContext'
import { Bell, Menu, Building2, PanelLeftClose, PanelLeftOpen } from 'lucide-react'
import { format } from 'date-fns'

const PAGE_TITLES = {
  '/dashboard': 'Dashboard',
  '/search-archive': 'Search & Archive',
  '/master-import': 'Master Import',
  '/archive-log': 'Archive Log',
  '/archived-records': 'Archived Records',
  '/reports': 'Reports',
  '/audit-log': 'Audit Log',
  '/users': 'User Management',
  '/departments': 'Department Management',
  '/archive-config': 'Archive Configuration'
}

const ROLE_LABELS = {
  super_admin: 'Super Admin',
  controller_admin: 'Controller Admin',
  archival_user: 'Archival User',
  hod_viewer: 'HOD / Viewer'
}

const ROLE_COLORS = {
  super_admin: 'bg-purple-100 text-purple-700',
  controller_admin: 'bg-blue-100 text-blue-700',
  archival_user: 'bg-green-100 text-green-700',
  hod_viewer: 'bg-orange-100 text-orange-700'
}

export default function Header({ onMenuToggle, onSidebarToggle, sidebarCollapsed, isScrolled }) {
  const location = useLocation()
  const { user } = useAuth()
  const { activeDept } = useActiveDept()
  const [currentTime, setCurrentTime] = useState(new Date())

  useEffect(() => {
    const timer = setInterval(() => setCurrentTime(new Date()), 60000)
    return () => clearInterval(timer)
  }, [])

  const pageTitle = PAGE_TITLES[location.pathname] || 'Fintale Archive Vault'

  return (
    <header
      className={`header sticky top-0 z-30 flex items-center gap-4 px-4 py-3 no-print transition-all duration-300 ${
        isScrolled
          ? 'bg-white/70 backdrop-blur-md border-b border-white/60 shadow-sm'
          : 'bg-transparent border-b border-transparent'
      }`}
    >
      <button
        onClick={onMenuToggle}
        className="lg:hidden p-2 rounded-lg text-gray-500 hover:bg-gray-100 transition-colors"
        title="Open menu"
      >
        <Menu size={20} />
      </button>

      <button
        onClick={onSidebarToggle}
        className="hidden lg:flex p-2 rounded-lg text-gray-500 hover:bg-white/70 transition-colors"
        title={sidebarCollapsed ? 'Expand sidebar' : 'Collapse sidebar'}
      >
        {sidebarCollapsed ? <PanelLeftOpen size={18} /> : <PanelLeftClose size={18} />}
      </button>

      <div className="flex-1 min-w-0">
        <h1 className="text-xl font-semibold text-gray-800">{pageTitle}</h1>
        <p className="text-xs text-gray-500 mt-0.5">
          {format(currentTime, 'EEEE, dd MMM yyyy · hh:mm a')}
        </p>
      </div>

      {user && user.role !== 'super_admin' && (activeDept?.name || user.department_name) && (
        <div className={`hidden sm:flex items-center gap-1.5 px-3 py-1.5 rounded-lg transition-colors ${
          isScrolled ? 'bg-white/80' : 'bg-white/55'
        }`}>
          <Building2 size={14} className="text-gray-500" />
          <span className="text-sm text-gray-600 font-medium">
            {activeDept?.name || user.department_name}
          </span>
        </div>
      )}

      <button className="relative p-2 rounded-lg text-gray-500 hover:bg-white/70 transition-colors">
        <Bell size={20} />
        <span className="absolute top-1.5 right-1.5 w-2 h-2 bg-red-500 rounded-full"></span>
      </button>

      <div className="flex items-center gap-2">
        <div className="text-right hidden sm:block">
          <p className="text-sm font-medium text-gray-800 leading-tight">
            {user?.full_name || user?.username}
          </p>
          <span className={`text-xs px-2 py-0.5 rounded-full font-medium ${ROLE_COLORS[user?.role] || 'bg-gray-100 text-gray-600'}`}>
            {ROLE_LABELS[user?.role] || user?.role}
          </span>
        </div>
        <div
          className="w-9 h-9 rounded-full flex items-center justify-center text-white text-sm font-bold flex-shrink-0"
          style={{ backgroundColor: '#1e3a5f' }}
        >
          {(user?.full_name || user?.username || 'U').slice(0, 1).toUpperCase()}
        </div>
      </div>
    </header>
  )
}
