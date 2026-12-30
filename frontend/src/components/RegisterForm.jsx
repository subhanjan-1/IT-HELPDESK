import { useState } from 'react'
import { Link, useNavigate } from 'react-router-dom'
import { useAuth } from '../context/AuthContext'

export function RegisterForm() {
  const { register } = useAuth()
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
      await register(username.trim(), password)
      navigate('/home', { replace: true })
    } catch (err) {
      setError(err.message || 'Registration failed.')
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
            <h1 className="text-xl font-bold tracking-tight text-[#0B1628]">User Registration</h1>
            <p className="text-xs text-[#475D7A]">
              Create a user account. Admin accounts cannot be self-registered.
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
            <label htmlFor="reg-username" className="mb-1.5 block text-xs font-semibold text-[#0B1628]">
              Username
            </label>
            <input
              id="reg-username"
              type="text"
              required
              minLength={3}
              maxLength={50}
              pattern="^[a-zA-Z0-9_]+$"
              value={username}
              onChange={(e) => setUsername(e.target.value)}
              placeholder="Letters, numbers, underscores (min 3)"
              className="w-full rounded-lg border border-[#C5D4E8] bg-white px-3.5 py-2.5 text-sm text-[#0B1628] outline-none transition duration-200 hover:border-[#3B6EA5] focus:border-[#1B3A63] focus:shadow-[0_0_0_3px_rgba(27,58,99,0.16)]"
            />
          </div>

          <div>
            <label htmlFor="reg-password" className="mb-1.5 block text-xs font-semibold text-[#0B1628]">
              Password
            </label>
            <input
              id="reg-password"
              type="password"
              required
              minLength={8}
              maxLength={128}
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              placeholder="Minimum 8 characters"
              className="w-full rounded-lg border border-[#C5D4E8] bg-white px-3.5 py-2.5 text-sm text-[#0B1628] outline-none transition duration-200 hover:border-[#3B6EA5] focus:border-[#1B3A63] focus:shadow-[0_0_0_3px_rgba(27,58,99,0.16)]"
            />
          </div>

          <button
            type="submit"
            disabled={submitting}
            className="w-full rounded-lg bg-gradient-to-r from-[#0B1628] via-[#1B3A63] to-[#2563EB] px-4 py-2.5 text-sm font-semibold text-white shadow-md transition-all duration-200 hover:-translate-y-0.5 hover:shadow-lg active:translate-y-0 disabled:opacity-60"
          >
            {submitting ? 'Creating account...' : 'Register'}
          </button>
        </form>

        <div className="mt-6 border-t border-[#E2E7EE] pt-4 text-center text-xs text-[#475D7A]">
          Already have an account?{' '}
          <Link to="/login" className="font-semibold text-[#1B3A63] transition hover:text-[#2563EB] hover:underline">
            Sign in
          </Link>
      </div>
    </div>
  )
}
