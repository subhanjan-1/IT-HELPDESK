import { Link, useLocation, useNavigate } from 'react-router-dom'
import { useAuth } from '../context/AuthContext'

export function Navbar({ variant = 'light' }) {
  const { isAuthenticated, isAdmin, user, logout } = useAuth()
  const navigate = useNavigate()
  const { pathname } = useLocation()
  const isDark = variant === 'dark'
  const logoTarget = isAuthenticated ? (isAdmin ? '/admin' : '/home') : '/login'

  const handleLogout = () => {
    logout()
    navigate('/login')
  }

  const navLinkClass = (active) => {
    if (isDark) {
      return active
        ? 'rounded-lg border border-white bg-white px-3.5 py-1.5 text-xs font-semibold text-[#0B1628] shadow-sm'
        : 'rounded-lg border border-transparent px-3.5 py-1.5 text-xs font-medium text-[#CBD5E1] transition hover:border-white/25 hover:text-white'
    }
    return active
      ? 'rounded-lg border border-[#1B3A63] bg-white px-3.5 py-1.5 text-xs font-semibold text-[#0B1628]'
      : 'rounded-lg border border-transparent px-3.5 py-1.5 text-xs font-medium text-[#475D7A] transition hover:border-[#C5D4E8] hover:text-[#0B1628]'
  }

  return (
    <header
      className={
        isDark
          ? 'border-b border-white/10 bg-[#07101F]/60 backdrop-blur-md'
          : 'border-b border-[#E2E7EE] bg-white'
      }
    >
      <div className="flex w-full items-center justify-between px-6 py-4">
        <Link to={logoTarget} className="flex items-center gap-2.5">
          <div
            className={`flex h-8 w-8 items-center justify-center rounded-lg text-xs font-bold text-white shadow-sm ${
              isDark
                ? 'bg-gradient-to-br from-[#1B3A63] to-[#2563EB]'
                : 'bg-[#1B3A63]'
            }`}
          >
            IT
          </div>
          <span
            className={`text-sm font-semibold tracking-wide ${
              isDark ? 'text-white' : 'text-[#0B1628]'
            }`}
          >
            IT HELPDESK
          </span>
        </Link>

        <nav className="flex items-center gap-2">
          {!isAuthenticated ? (
            <>
              <Link to="/login" className={navLinkClass(pathname === '/login')}>
                User Login
              </Link>
              <Link to="/admin/login" className={navLinkClass(pathname === '/admin/login')}>
                Admin Login
              </Link>
            </>
          ) : (
            <>
              {isAdmin ? (
                <>
                  <Link
                    to="/admin"
                    className={navLinkClass(pathname === '/admin')}
                  >
                    Dashboard
                  </Link>
                  <Link
                    to="/admin/documents"
                    className={navLinkClass(pathname === '/admin/documents')}
                  >
                    Documents
                  </Link>
                </>
              ) : (
                <>
                  <Link to="/home" className={navLinkClass(pathname === '/home')}>
                    Chat
                  </Link>
                  <Link to="/dashboard" className={navLinkClass(pathname === '/dashboard')}>
                    My Tickets
                  </Link>
                </>
              )}
              <span
                className={`hidden px-2 text-xs sm:inline ${
                  isDark ? 'text-[#94A3B8]' : 'text-[#475D7A]'
                }`}
              >
                {user?.username}
              </span>
              <button
                type="button"
                onClick={handleLogout}
                className={`rounded-lg border px-3 py-1.5 text-xs font-medium transition ${
                  isDark
                    ? 'border-white/20 bg-white/10 text-white hover:bg-white/20'
                    : 'border-[#E2E7EE] bg-white text-[#0B1628] hover:bg-[#F5F7FA]'
                }`}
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
