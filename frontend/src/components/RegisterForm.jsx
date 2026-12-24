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
    <div className="w-full max-w-md rounded-2xl border border-[#E2E7EE] bg-white p-8 shadow-sm">
      <div className="mb-6 flex items-center gap-3">
        <div className="flex h-9 w-9 items-center justify-center rounded-lg bg-[#1B3A63] text-xs font-bold text-white">
          IT
        </div>
        <div>
          <h1 className="text-lg font-semibold text-[#0B1628]">User Registration</h1>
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
          <label htmlFor="reg-username" className="mb-1 block text-xs font-medium text-[#0B1628]">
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
            className="w-full rounded-lg border border-[#E2E7EE] bg-white px-3 py-2 text-sm text-[#0B1628] outline-none focus:border-[#1B3A63]"
          />
        </div>

        <div>
          <label htmlFor="reg-password" className="mb-1 block text-xs font-medium text-[#0B1628]">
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
            className="w-full rounded-lg border border-[#E2E7EE] bg-white px-3 py-2 text-sm text-[#0B1628] outline-none focus:border-[#1B3A63]"
          />
        </div>

        <button
          type="submit"
          disabled={submitting}
          className="w-full rounded-lg bg-[#1B3A63] px-4 py-2.5 text-sm font-medium text-white transition hover:bg-[#142D4F] disabled:opacity-60"
        >
          {submitting ? 'Creating account...' : 'Register'}
        </button>
      </form>

      <div className="mt-6 border-t border-[#E2E7EE] pt-4 text-center text-xs text-[#475D7A]">
        Already have an account?{' '}
        <Link to="/login" className="font-medium text-[#1B3A63] hover:underline">
          Sign in
        </Link>
      </div>
    </div>
  )
}
