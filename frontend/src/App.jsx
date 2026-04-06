import React, { Suspense, lazy } from 'react'
import { Routes, Route, Navigate } from 'react-router-dom'
import { AuthProvider, useAuth } from './context/AuthContext'
import { ActiveDeptProvider } from './context/ActiveDeptContext'
import Layout from './components/Layout'
import LoadingSpinner from './components/LoadingSpinner'
import { ROLES, ALL_ROLES, ROUTES } from './constants'

// ─── Lazy-loaded pages (route-based code splitting) ──────────────────────────
// Each page is loaded only when the user navigates to it, reducing initial bundle size.
const Login              = lazy(() => import('./pages/Login'))
const Dashboard          = lazy(() => import('./pages/Dashboard'))
const MasterImport       = lazy(() => import('./pages/MasterImport'))
const SearchArchive      = lazy(() => import('./pages/SearchArchive'))
const ArchiveLog         = lazy(() => import('./pages/ArchiveLog'))
const ArchivedRecords    = lazy(() => import('./pages/ArchivedRecords'))
const AuditLog           = lazy(() => import('./pages/AuditLog'))
const Reports            = lazy(() => import('./pages/Reports'))
const UserManagement     = lazy(() => import('./pages/UserManagement'))
const DepartmentManagement = lazy(() => import('./pages/DepartmentManagement'))
const ArchiveConfig      = lazy(() => import('./pages/ArchiveConfig'))
const UserGuide          = lazy(() => import('./pages/UserGuide'))

// ─── Protected route wrapper ─────────────────────────────────────────────────
const ProtectedRoute = ({ children, roles }) => {
  const { isAuthenticated, loading, hasRole } = useAuth()
  if (loading) return <LoadingSpinner />
  if (!isAuthenticated) return <Navigate to={ROUTES.LOGIN} replace />
  if (roles && !hasRole(...roles)) return <Navigate to={ROUTES.DASHBOARD} replace />
  return children
}

// ─── Route tree ──────────────────────────────────────────────────────────────
const AppRoutes = () => {
  const { isAuthenticated, loading } = useAuth()
  if (loading) return <LoadingSpinner />

  return (
    <Suspense fallback={<LoadingSpinner />}>
      <Routes>
        <Route
          path={ROUTES.LOGIN}
          element={!isAuthenticated ? <Login /> : <Navigate to={ROUTES.DASHBOARD} replace />}
        />
        <Route path="/" element={<Navigate to={ROUTES.DASHBOARD} replace />} />

        <Route element={<ProtectedRoute><Layout /></ProtectedRoute>}>
          <Route path={ROUTES.DASHBOARD} element={<Dashboard />} />

          <Route path={ROUTES.MASTER_IMPORT} element={
            <ProtectedRoute roles={[ROLES.SUPER_ADMIN, ROLES.CONTROLLER_ADMIN]}>
              <MasterImport />
            </ProtectedRoute>
          } />

          <Route path={ROUTES.SEARCH_ARCHIVE} element={
            <ProtectedRoute roles={[ROLES.SUPER_ADMIN, ROLES.CONTROLLER_ADMIN, ROLES.ARCHIVAL_USER, ROLES.HOD_VIEWER]}>
              <SearchArchive />
            </ProtectedRoute>
          } />

          <Route path={ROUTES.ARCHIVE_LOG} element={
            <ProtectedRoute roles={ALL_ROLES}><ArchiveLog /></ProtectedRoute>
          } />
          <Route path={ROUTES.ARCHIVED_RECORDS} element={
            <ProtectedRoute roles={ALL_ROLES}><ArchivedRecords /></ProtectedRoute>
          } />

          <Route path={ROUTES.AUDIT_LOG} element={
            <ProtectedRoute roles={[ROLES.SUPER_ADMIN, ROLES.CONTROLLER_ADMIN]}>
              <AuditLog />
            </ProtectedRoute>
          } />

          <Route path={ROUTES.REPORTS} element={
            <ProtectedRoute roles={[ROLES.SUPER_ADMIN, ROLES.CONTROLLER_ADMIN]}>
              <Reports />
            </ProtectedRoute>
          } />

          <Route path={ROUTES.USERS} element={
            <ProtectedRoute roles={[ROLES.SUPER_ADMIN]}>
              <UserManagement />
            </ProtectedRoute>
          } />

          <Route path={ROUTES.DEPARTMENTS} element={
            <ProtectedRoute roles={[ROLES.SUPER_ADMIN, ROLES.CONTROLLER_ADMIN]}>
              <DepartmentManagement />
            </ProtectedRoute>
          } />

          <Route path={ROUTES.ARCHIVE_CONFIG} element={
            <ProtectedRoute roles={[ROLES.SUPER_ADMIN, ROLES.CONTROLLER_ADMIN]}>
              <ArchiveConfig />
            </ProtectedRoute>
          } />

          <Route path={ROUTES.USER_GUIDE} element={<UserGuide />} />
        </Route>

        <Route path="*" element={<Navigate to={ROUTES.DASHBOARD} replace />} />
      </Routes>
    </Suspense>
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
