import { Link, useNavigate } from 'react-router-dom'
import { useAuth } from '../context/AuthContext'

export function Navbar() {
  const { isAuthenticated, isAdmin, user, logout } = useAuth()
  const navigate = useNavigate()

  const handleLogout = () => {
    logout()
    navigate('/login')
  }

  return (
    <header className="border-b border-[#E2E7EE] bg-white">
      <div className="mx-auto flex max-w-5xl items-center justify-between px-6 py-4">
        <Link to="/" className="flex items-center gap-2.5">
          <div className="flex h-8 w-8 items-center justify-center rounded-lg bg-[#1B3A63] text-xs font-bold text-white">
            IT
          </div>
          <span className="text-sm font-semibold tracking-wide text-[#0B1628]">IT HELPDESK</span>
        </Link>

        <nav className="flex items-center gap-4 text-sm font-medium text-[#475D7A]">
          {!isAuthenticated ? (
            <>
              <Link to="/login" className="transition hover:text-[#0B1628]">
                User Login
              </Link>
              <Link to="/admin/login" className="transition hover:text-[#0B1628]">
                Admin Login
              </Link>
              <Link
                to="/register"
                className="rounded-lg bg-[#1B3A63] px-3.5 py-1.5 text-xs font-medium text-white transition hover:bg-[#142D4F]"
              >
                Register
              </Link>
            </>
          ) : (
            <>
              <Link
                to={isAdmin ? '/admin' : '/dashboard'}
                className="transition hover:text-[#0B1628]"
              >
                Dashboard
              </Link>
              <span className="hidden text-xs text-[#475D7A] sm:inline">{user?.username}</span>
              <button
                type="button"
                onClick={handleLogout}
                className="rounded-lg border border-[#E2E7EE] bg-white px-3 py-1.5 text-xs font-medium text-[#0B1628] transition hover:bg-[#F5F7FA]"
              >
                Logout
              </button>
            </>
          )}
        </nav>
      </div>
    </header>
  )
}
