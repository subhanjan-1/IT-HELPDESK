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
    <div className="w-full max-w-md rounded-2xl border border-[#E2E7EE] bg-white p-8 shadow-sm">
      <div className="mb-6 flex items-center gap-3">
        <div className="flex h-9 w-9 items-center justify-center rounded-lg bg-[#0B1628] text-xs font-bold text-white">
          IT
        </div>
        <div>
          <h1 className="text-lg font-semibold text-[#0B1628]">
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
          <label htmlFor="username" className="mb-1 block text-xs font-medium text-[#0B1628]">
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
            className="w-full rounded-lg border border-[#E2E7EE] bg-white px-3 py-2 text-sm text-[#0B1628] outline-none focus:border-[#1B3A63]"
          />
        </div>

        <div>
          <label htmlFor="password" className="mb-1 block text-xs font-medium text-[#0B1628]">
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
            className="w-full rounded-lg border border-[#E2E7EE] bg-white px-3 py-2 text-sm text-[#0B1628] outline-none focus:border-[#1B3A63]"
          />
        </div>

        <button
          type="submit"
          disabled={submitting}
          className="w-full rounded-lg bg-[#1B3A63] px-4 py-2.5 text-sm font-medium text-white transition hover:bg-[#142D4F] disabled:opacity-60"
        >
          {submitting ? 'Signing in...' : isAdminLogin ? 'Sign in as Admin' : 'Sign in'}
        </button>
      </form>

      <div className="mt-6 flex flex-col items-center gap-2 border-t border-[#E2E7EE] pt-4 text-xs text-[#475D7A]">
        {!isAdminLogin && (
          <p>
            New user?{' '}
            <Link to="/register" className="font-medium text-[#1B3A63] hover:underline">
              Create an account
            </Link>
          </p>
        )}
        <p>
          {isAdminLogin ? (
            <Link to="/login" className="hover:text-[#0B1628] hover:underline">
              Go to User Login
            </Link>
          ) : (
            <Link to="/admin/login" className="hover:text-[#0B1628] hover:underline">
              Admin Login
            </Link>
          )}
        </p>
      </div>
    </div>
  )
}
