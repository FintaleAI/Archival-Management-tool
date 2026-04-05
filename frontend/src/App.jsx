import React from 'react'
import { Routes, Route, Navigate } from 'react-router-dom'
import { AuthProvider, useAuth } from './context/AuthContext'
import { ActiveDeptProvider } from './context/ActiveDeptContext'
import Layout from './components/Layout'
import Login from './pages/Login'
import Dashboard from './pages/Dashboard'
import MasterImport from './pages/MasterImport'
import SearchArchive from './pages/SearchArchive'
import ArchiveLog from './pages/ArchiveLog'
import AuditLog from './pages/AuditLog'
import Reports from './pages/Reports'
import UserManagement from './pages/UserManagement'
import DepartmentManagement from './pages/DepartmentManagement'
import ArchiveConfig from './pages/ArchiveConfig'
import ArchivedRecords from './pages/ArchivedRecords'
import UserGuide from './pages/UserGuide'
import LoadingSpinner from './components/LoadingSpinner'

const ProtectedRoute = ({ children, roles }) => {
  const { isAuthenticated, loading, hasRole } = useAuth()
  if (loading) return <LoadingSpinner />
  if (!isAuthenticated) return <Navigate to="/login" replace />
  if (roles && !hasRole(...roles)) return <Navigate to="/dashboard" replace />
  return children
}

const AppRoutes = () => {
  const { isAuthenticated, loading } = useAuth()
  if (loading) return <LoadingSpinner />

  return (
    <Routes>
      <Route path="/login" element={!isAuthenticated ? <Login /> : <Navigate to="/dashboard" replace />} />
      <Route path="/" element={<Navigate to="/dashboard" replace />} />
      <Route element={<ProtectedRoute><Layout /></ProtectedRoute>}>
        <Route path="/dashboard" element={<Dashboard />} />
        <Route path="/master-import" element={
          <ProtectedRoute roles={['super_admin', 'controller_admin']}>
            <MasterImport />
          </ProtectedRoute>
        } />
        <Route path="/search-archive" element={
          <ProtectedRoute roles={['super_admin', 'controller_admin', 'archival_user', 'hod_viewer']}>
            <SearchArchive />
          </ProtectedRoute>
        } />
        <Route path="/archive-log" element={<ArchiveLog />} />
        <Route path="/archived-records" element={<ArchivedRecords />} />
        <Route path="/audit-log" element={
          <ProtectedRoute roles={['super_admin', 'controller_admin']}>
            <AuditLog />
          </ProtectedRoute>
        } />
        <Route path="/reports" element={
          <ProtectedRoute roles={['super_admin', 'controller_admin']}>
            <Reports />
          </ProtectedRoute>
        } />
        <Route path="/users" element={
          <ProtectedRoute roles={['super_admin']}>
            <UserManagement />
          </ProtectedRoute>
        } />
        <Route path="/departments" element={
          <ProtectedRoute roles={['super_admin', 'controller_admin']}>
            <DepartmentManagement />
          </ProtectedRoute>
        } />
        <Route path="/archive-config" element={
          <ProtectedRoute roles={['super_admin', 'controller_admin']}>
            <ArchiveConfig />
          </ProtectedRoute>
        } />
        <Route path="/user-guide" element={<UserGuide />} />
      </Route>
      <Route path="*" element={<Navigate to="/dashboard" replace />} />
    </Routes>
  )
}

export default function App() {
  return (
    <AuthProvider>
      <ActiveDeptProvider>
        <AppRoutes />
      </ActiveDeptProvider>
    </AuthProvider>
  )
}
