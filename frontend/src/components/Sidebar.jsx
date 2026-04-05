import React from 'react'
import { NavLink, useNavigate } from 'react-router-dom'
import { useAuth } from '../context/AuthContext'
import {
  LayoutDashboard, Search, Upload, Archive, ClipboardList,
  BarChart2, Users, Building2, LogOut, FileArchive, Settings, FolderArchive, BookOpen,
  ChevronLeft, PanelLeftClose, PanelLeftOpen
} from 'lucide-react'
import toast from 'react-hot-toast'

const NAV_ITEMS = [
  {
    path: '/dashboard',
    label: 'Dashboard',
    icon: LayoutDashboard,
    roles: ['super_admin', 'controller_admin', 'archival_user', 'hod_viewer']
  },
  {
    path: '/search-archive',
    label: 'Search & Archive',
    icon: Search,
    roles: ['super_admin', 'controller_admin', 'archival_user', 'hod_viewer']
  },
  {
    path: '/master-import',
    label: 'Master Import',
    icon: Upload,
    roles: ['super_admin', 'controller_admin']
  },
  {
    path: '/archive-log',
    label: 'Archive Log',
    icon: Archive,
    roles: ['super_admin', 'controller_admin', 'archival_user', 'hod_viewer']
  },
  {
    path: '/archived-records',
    label: 'Archived Records',
    icon: FolderArchive,
    roles: ['super_admin', 'controller_admin', 'archival_user', 'hod_viewer']
  },
  {
    path: '/reports',
    label: 'Reports',
    icon: BarChart2,
    roles: ['super_admin', 'controller_admin']
  },
  {
    path: '/audit-log',
    label: 'Audit Log',
    icon: ClipboardList,
    roles: ['super_admin', 'controller_admin']
  },
  {
    path: '/users',
    label: 'User Management',
    icon: Users,
    roles: ['super_admin']
  },
  {
    path: '/departments',
    label: 'Departments',
    icon: Building2,
    roles: ['super_admin', 'controller_admin']
  },
  {
    path: '/archive-config',
    label: 'Archive Config',
    icon: Settings,
    roles: ['super_admin', 'controller_admin']
  },
  {
    path: '/user-guide',
    label: 'User Guide',
    icon: BookOpen,
    roles: ['super_admin', 'controller_admin', 'archival_user', 'hod_viewer']
  }
]

const ROLE_LABELS = {
  super_admin: 'Super Admin',
  controller_admin: 'Controller',
  archival_user: 'Archival User',
  hod_viewer: 'HOD / Viewer'
}

const ROLE_COLORS = {
  super_admin: 'bg-purple-500',
  controller_admin: 'bg-blue-400',
  archival_user: 'bg-green-500',
  hod_viewer: 'bg-orange-500'
}

export default function Sidebar({ collapsed = false, onToggleCollapse, onClose }) {
  const { user, logout } = useAuth()
  const navigate = useNavigate()

  const handleLogout = async () => {
    await logout()
    toast.success('Logged out successfully')
    navigate('/login')
  }

  const visibleItems = NAV_ITEMS.filter(item =>
    user && item.roles.includes(user.role)
  )

  const initials = user
    ? (user.full_name || user.username || 'U')
        .split(' ')
        .map(w => w[0])
        .join('')
        .toUpperCase()
        .slice(0, 2)
    : 'U'

  return (
    <aside
      className={`sidebar flex flex-col h-full no-print transition-all duration-300 ease-out ${
        collapsed ? 'items-center' : ''
      }`}
      style={{
        backgroundColor: '#1e3a5f',
        minWidth: collapsed ? '88px' : '260px',
        width: collapsed ? '88px' : '260px'
      }}
    >
      <div className={`flex items-center gap-3 px-5 py-5 border-b border-blue-800 ${collapsed ? 'justify-center px-3' : ''}`}>
        <div className="w-9 h-9 bg-blue-500 rounded-lg flex items-center justify-center flex-shrink-0">
          <FileArchive size={20} className="text-white" />
        </div>
        {!collapsed && (
          <div className="flex flex-col min-w-0">
            <span className="text-white font-bold text-base leading-tight">Fintale Archive Vault</span>
            <span className="text-blue-300 text-xs">Archival Management</span>
          </div>
        )}
        {onToggleCollapse && (
          <button
            onClick={onToggleCollapse}
            className={`hidden lg:flex items-center justify-center rounded-lg border border-blue-700 bg-blue-950/30 text-blue-200 hover:bg-blue-800 hover:text-white transition-colors ${
              collapsed ? 'h-9 w-9' : 'ml-auto h-9 w-9'
            }`}
            title={collapsed ? 'Expand sidebar' : 'Collapse sidebar'}
          >
            {collapsed ? <PanelLeftOpen size={16} /> : <PanelLeftClose size={16} />}
          </button>
        )}
        {onClose && (
          <button
            onClick={onClose}
            className="ml-auto text-blue-300 hover:text-white lg:hidden"
            title="Close sidebar"
          >
            <ChevronLeft size={20} />
          </button>
        )}
      </div>

      <nav className={`flex-1 py-4 overflow-y-auto ${collapsed ? 'px-2' : 'px-3'}`}>
        <ul className="space-y-1">
          {visibleItems.map(item => {
            const Icon = item.icon
            return (
              <li key={item.path}>
                <NavLink
                  to={item.path}
                  onClick={onClose}
                  title={collapsed ? item.label : undefined}
                  className={({ isActive }) =>
                    `flex items-center rounded-lg text-sm font-medium transition-colors duration-150 ${
                      isActive
                        ? 'bg-blue-500 text-white'
                        : 'text-blue-100 hover:bg-blue-800 hover:text-white'
                    } ${collapsed ? 'justify-center px-3 py-3' : 'gap-3 px-3 py-2.5'}`
                  }
                >
                  <Icon size={18} className="flex-shrink-0" />
                  {!collapsed && <span>{item.label}</span>}
                </NavLink>
              </li>
            )
          })}
        </ul>
      </nav>

      <div className={`px-3 py-4 border-t border-blue-800 ${collapsed ? 'px-2' : ''}`}>
        <div className={`flex items-center px-2 py-2 mb-2 ${collapsed ? 'justify-center' : 'gap-3'}`}>
          <div className="w-9 h-9 bg-blue-500 rounded-full flex items-center justify-center flex-shrink-0">
            <span className="text-white text-sm font-bold">{initials}</span>
          </div>
          {!collapsed && (
            <div className="flex-1 min-w-0">
              <p className="text-white text-sm font-medium truncate">
                {user?.full_name || user?.username}
              </p>
              <span className={`inline-block text-white text-xs px-1.5 py-0.5 rounded ${ROLE_COLORS[user?.role] || 'bg-gray-500'} mt-0.5`}>
                {ROLE_LABELS[user?.role] || user?.role}
              </span>
            </div>
          )}
        </div>
        <button
          onClick={handleLogout}
          title={collapsed ? 'Logout' : undefined}
          className={`flex items-center w-full rounded-lg text-sm font-medium text-blue-200 hover:bg-red-600 hover:text-white transition-colors duration-150 ${
            collapsed ? 'justify-center px-3 py-3' : 'gap-2 px-3 py-2.5'
          }`}
        >
          <LogOut size={16} />
          {!collapsed && <span>Logout</span>}
        </button>
      </div>

      <div className={`px-5 py-3 border-t border-blue-900 text-center ${collapsed ? 'px-2' : ''}`}>
        {collapsed ? (
          <a
            href="https://www.fintale.io"
            target="_blank"
            rel="noopener noreferrer"
            className="inline-flex h-8 w-8 items-center justify-center rounded-lg text-blue-300 hover:bg-blue-800 hover:text-white transition-colors duration-150"
            title="Powered by Fintale"
          >
            <Building2 size={16} />
          </a>
        ) : (
          <p className="text-blue-400 text-xs">
            powered by{' '}
            <a
              href="https://www.fintale.io"
              target="_blank"
              rel="noopener noreferrer"
              className="text-blue-300 hover:text-white underline transition-colors duration-150"
            >
              www.fintale.io
            </a>
          </p>
        )}
      </div>
    </aside>
  )
}
