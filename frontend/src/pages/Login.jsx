import React, { useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { useAuth } from '../context/AuthContext'
import { Eye, EyeOff, FileArchive, Shield, Clock, Search, Lock } from 'lucide-react'
import toast from 'react-hot-toast'

export default function Login() {
  const { login } = useAuth()
  const navigate = useNavigate()

  const [form, setForm] = useState({ username: '', password: '' })
  const [showPassword, setShowPassword] = useState(false)
  const [loading, setLoading] = useState(false)
  const [errors, setErrors] = useState({})

  const validate = () => {
    const errs = {}
    if (!form.username.trim()) errs.username = 'Username is required'
    if (!form.password.trim()) errs.password = 'Password is required'
    return errs
  }

  const handleSubmit = async (e) => {
    e.preventDefault()
    const errs = validate()
    if (Object.keys(errs).length) {
      setErrors(errs)
      return
    }
    setErrors({})
    setLoading(true)
    const result = await login(form.username.trim(), form.password)
    setLoading(false)
    if (result.success) {
      toast.success('Welcome back!')
      navigate('/dashboard')
    } else {
      toast.error(result.message || 'Login failed')
    }
  }

  const handleChange = (e) => {
    const { name, value } = e.target
    setForm(prev => ({ ...prev, [name]: value }))
    if (errors[name]) setErrors(prev => ({ ...prev, [name]: '' }))
  }

  return (
    <div className="min-h-screen flex">
      {/* Left Panel */}
      <div
        className="hidden lg:flex flex-col justify-between w-2/5 p-12 text-white"
        style={{ backgroundColor: '#1e3a5f' }}
      >
        <div>
          <div className="flex items-center gap-3 mb-12">
            <div className="w-12 h-12 bg-blue-500 rounded-xl flex items-center justify-center">
              <FileArchive size={26} className="text-white" />
            </div>
            <div>
              <h1 className="text-xl font-bold">Fintale Archive Vault</h1>
              <p className="text-blue-300 text-sm">v1.0.0 — Archival Management</p>
            </div>
          </div>

          <div className="mb-10">
            <h2 className="text-3xl font-bold mb-4 leading-tight">
              Fintale Archive Vault
            </h2>
            <p className="text-blue-200 text-base leading-relaxed">
              A centralized platform for tracking, archiving and auditing financial documents across departments.
            </p>
          </div>

          <div className="space-y-5">
            {[
              { icon: Search, text: 'Search & Archive records by Voucher, GRN, Invoice numbers' },
              { icon: Shield, text: 'Role-based access control with full audit trail' },
              { icon: Clock, text: 'Real-time tracking of archival progress by department' },
              { icon: Lock, text: 'Immutable archive log — tamper-proof record keeping' }
            ].map(({ icon: Icon, text }, i) => (
              <div key={i} className="flex items-start gap-3">
                <div className="w-8 h-8 bg-blue-700 rounded-lg flex items-center justify-center flex-shrink-0 mt-0.5">
                  <Icon size={15} className="text-blue-300" />
                </div>
                <p className="text-blue-100 text-sm leading-relaxed">{text}</p>
              </div>
            ))}
          </div>
        </div>

        <div className="text-blue-400 text-xs space-y-1">
          <p>© 2025 Fintale Archive Vault. All rights reserved.</p>
          <p>
            powered by{' '}
            <a
              href="https://www.fintale.io"
              target="_blank"
              rel="noopener noreferrer"
              className="text-blue-300 hover:text-white underline transition-colors"
            >
              www.fintale.io
            </a>
          </p>
        </div>
      </div>

      {/* Right Panel */}
      <div className="flex-1 flex flex-col items-center justify-center bg-gray-50 p-8">
        {/* Mobile Logo */}
        <div className="lg:hidden flex items-center gap-3 mb-8">
          <div className="w-10 h-10 bg-blue-600 rounded-xl flex items-center justify-center">
            <FileArchive size={22} className="text-white" />
          </div>
          <h1 className="text-lg font-bold text-gray-800">Fintale Archive Vault</h1>
        </div>

        <div className="w-full max-w-md">
          <div className="bg-white rounded-2xl shadow-lg border border-gray-200 p-8">
            <div className="mb-8">
              <h2 className="text-2xl font-bold text-gray-900">Sign In</h2>
              <p className="text-gray-500 text-sm mt-1">Enter your credentials to continue</p>
            </div>

            <form onSubmit={handleSubmit} className="space-y-5">
              {/* Username */}
              <div>
                <label className="block text-sm font-medium text-gray-700 mb-1.5">
                  Username
                </label>
                <input
                  type="text"
                  name="username"
                  value={form.username}
                  onChange={handleChange}
                  placeholder="Enter your username"
                  className={`input-field ${errors.username ? 'border-red-400 focus:ring-red-400' : ''}`}
                  autoComplete="username"
                  autoFocus
                />
                {errors.username && (
                  <p className="text-red-500 text-xs mt-1">{errors.username}</p>
                )}
              </div>

              {/* Password */}
              <div>
                <label className="block text-sm font-medium text-gray-700 mb-1.5">
                  Password
                </label>
                <div className="relative">
                  <input
                    type={showPassword ? 'text' : 'password'}
                    name="password"
                    value={form.password}
                    onChange={handleChange}
                    placeholder="Enter your password"
                    className={`input-field pr-10 ${errors.password ? 'border-red-400 focus:ring-red-400' : ''}`}
                    autoComplete="current-password"
                  />
                  <button
                    type="button"
                    onClick={() => setShowPassword(p => !p)}
                    className="absolute right-3 top-1/2 -translate-y-1/2 text-gray-400 hover:text-gray-600"
                    tabIndex={-1}
                  >
                    {showPassword ? <EyeOff size={16} /> : <Eye size={16} />}
                  </button>
                </div>
                {errors.password && (
                  <p className="text-red-500 text-xs mt-1">{errors.password}</p>
                )}
              </div>

              {/* Submit */}
              <button
                type="submit"
                disabled={loading}
                className="btn-primary w-full flex items-center justify-center gap-2 py-2.5 text-base mt-2"
              >
                {loading ? (
                  <>
                    <div className="w-4 h-4 border-2 border-white border-t-transparent rounded-full animate-spin" />
                    Signing in...
                  </>
                ) : 'Sign In'}
              </button>
            </form>
          </div>

          {/* Demo credentials */}
          <div className="mt-4 bg-blue-50 border border-blue-200 rounded-xl p-4">
            <p className="text-xs font-semibold text-blue-700 mb-2 uppercase tracking-wide">Demo Credentials</p>
            <div className="grid grid-cols-2 gap-2 text-xs text-blue-800">
              <div className="bg-white rounded-lg px-3 py-2 border border-blue-100">
                <p className="font-semibold text-blue-900">Super Admin</p>
                <p>admin / Admin@123</p>
              </div>
              <div className="bg-white rounded-lg px-3 py-2 border border-blue-100">
                <p className="font-semibold text-blue-900">Controller</p>
                <p>finance_ctrl / Test@1234</p>
              </div>
              <div className="bg-white rounded-lg px-3 py-2 border border-blue-100">
                <p className="font-semibold text-blue-900">Archival User</p>
                <p>john_arch / Test@1234</p>
              </div>
              <div className="bg-white rounded-lg px-3 py-2 border border-blue-100">
                <p className="font-semibold text-blue-900">HOD Viewer</p>
                <p>hod_finance / Test@1234</p>
              </div>
            </div>
          </div>
        </div>
      </div>
    </div>
  )
}
