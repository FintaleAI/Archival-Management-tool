import React, { createContext, useContext, useState, useEffect } from 'react'
import { authAPI } from '../services/api'

const AuthContext = createContext(null)

export const AuthProvider = ({ children }) => {
  const [user, setUser] = useState(null)
  const [loading, setLoading] = useState(true)

  // On mount, verify session by hitting /api/auth/me.
  // The HttpOnly cookie is sent automatically — no localStorage needed.
  useEffect(() => {
    authAPI.me()
      .then(({ data }) => {
        if (data.success) setUser(data.data.user)
      })
      .catch(() => {
        // 401 means no valid session — that's fine, user just isn't logged in
      })
      .finally(() => setLoading(false))
  }, [])

  const login = async (username, password) => {
    try {
      const { data } = await authAPI.login({ username, password })
      if (data.success) {
        // Cookie is set by the server; we only need the user object
        setUser(data.data.user)
        return { success: true }
      }
      return { success: false, message: data.message || 'Login failed' }
    } catch (err) {
      return { success: false, message: err.response?.data?.message || 'Login failed' }
    }
  }

  const logout = async () => {
    try {
      await authAPI.logout()
    } catch (err) {
      // Log but don't block — cookie expiry on the server side handles the session
      console.error('Logout request failed (session may already be expired):', err?.message)
    }
    setUser(null)
  }

  const hasRole = (...roles) => user && roles.includes(user.role)

  const canAccessDepartment = (deptId) => {
    if (!user) return false
    if (user.role === 'super_admin') return true
    return user.department_id === deptId
  }

  return (
    <AuthContext.Provider value={{
      user,
      loading,
      login,
      logout,
      isAuthenticated: !!user,
      hasRole,
      canAccessDepartment
    }}>
      {children}
    </AuthContext.Provider>
  )
}

export const useAuth = () => {
  const ctx = useContext(AuthContext)
  if (!ctx) throw new Error('useAuth must be used within AuthProvider')
  return ctx
}
