import { useState } from 'react'
import { Link, useNavigate } from 'react-router-dom'
import { useAuth } from '../context/AuthContext'

export function LoginForm({ role = 'user' }) {
  const isAdminLogin = role === 'admin'
  const { login } = useAuth()
  const navigate = useNavigate()

  const [username, setUsername] = useState('')
  const [password, setPassword] = useState('')
  const [error, setError] = useState('')
  const [submitting, setSubmitting] = useState(false)

  const handleSubmit = async (e) => {
    e.preventDefault()
    setError('')
    setSubmitting(true)
    try {
      const user = await login(username.trim(), password, isAdminLogin ? 'admin' : 'user')
      navigate(user.role === 'admin' ? '/admin' : '/home', { replace: true })
    } catch (err) {
      setError(err.message || 'Sign in failed.')
    } finally {
      setSubmitting(false)
    }
  }

  return (
    <div className="w-full max-w-md rounded-2xl border border-white/20 bg-white/95 p-8 shadow-[0_20px_50px_-12px_rgba(0,0,0,0.45)] backdrop-blur transition-all duration-300 hover:-translate-y-1.5 hover:border-[#60A5FA]/50 hover:shadow-[0_30px_70px_-12px_rgba(37,99,235,0.35),0_15px_35px_-10px_rgba(0,0,0,0.5)]">
      <div className="mb-6 flex items-center gap-3">
          <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-gradient-to-br from-[#0B1628] to-[#1B3A63] text-xs font-bold text-white shadow-md">
            IT
          </div>
          <div>
            <h1 className="text-xl font-bold tracking-tight text-[#0B1628]">
              {isAdminLogin ? 'Admin Login' : 'User Login'}
            </h1>
            <p className="text-xs text-[#475D7A]">
              {isAdminLogin
                ? 'Authorized IT administrators only'
                : 'Sign in to access your IT Helpdesk account'}
            </p>
          </div>
        </div>

        <form onSubmit={handleSubmit} className="space-y-4">
          {error && (
            <div className="rounded-lg border border-red-200 bg-red-50 px-3 py-2 text-xs text-red-700">
              {error}
            </div>
          )}

          <div>
            <label htmlFor="username" className="mb-1.5 block text-xs font-semibold text-[#0B1628]">
              Username
            </label>
            <input
              id="username"
              type="text"
              required
              autoComplete="username"
              value={username}
              onChange={(e) => setUsername(e.target.value)}
              placeholder={isAdminLogin ? 'Enter admin username' : 'Enter username'}
              className="w-full rounded-lg border border-[#C5D4E8] bg-white px-3.5 py-2.5 text-sm text-[#0B1628] outline-none transition duration-200 hover:border-[#3B6EA5] focus:border-[#1B3A63] focus:shadow-[0_0_0_3px_rgba(27,58,99,0.16)]"
            />
          </div>

          <div>
            <label htmlFor="password" className="mb-1.5 block text-xs font-semibold text-[#0B1628]">
              Password
            </label>
            <input
              id="password"
              type="password"
              required
              autoComplete="current-password"
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              placeholder="Enter your password"
              className="w-full rounded-lg border border-[#C5D4E8] bg-white px-3.5 py-2.5 text-sm text-[#0B1628] outline-none transition duration-200 hover:border-[#3B6EA5] focus:border-[#1B3A63] focus:shadow-[0_0_0_3px_rgba(27,58,99,0.16)]"
            />
          </div>

          <button
            type="submit"
            disabled={submitting}
            className="w-full rounded-lg bg-gradient-to-r from-[#0B1628] via-[#1B3A63] to-[#2563EB] px-4 py-2.5 text-sm font-semibold text-white shadow-md transition-all duration-200 hover:-translate-y-0.5 hover:shadow-lg active:translate-y-0 disabled:opacity-60"
          >
            {submitting ? 'Signing in...' : isAdminLogin ? 'Sign in as Admin' : 'Sign in'}
          </button>
        </form>

        <div className="mt-6 flex flex-col items-center gap-2 border-t border-[#E2E7EE] pt-4 text-xs text-[#475D7A]">
          {!isAdminLogin && (
            <p>
              New user?{' '}
              <Link to="/register" className="font-semibold text-[#1B3A63] transition hover:text-[#2563EB] hover:underline">
                Create an account
              </Link>
            </p>
          )}
          <p>
            {isAdminLogin ? (
              <Link to="/login" className="transition hover:text-[#0B1628] hover:underline">
                Go to User Login
              </Link>
            ) : (
              <Link to="/admin/login" className="transition hover:text-[#0B1628] hover:underline">
                Admin Login
              </Link>
            )}
          </p>
      </div>
    </div>
  )
}
