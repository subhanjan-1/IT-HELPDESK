import { Link, useLocation, useNavigate } from 'react-router-dom'
import { useAuth } from '../context/AuthContext'

export function Navbar({ variant = 'light', onCreateTicket }) {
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
          ? 'sticky top-0 z-20 border-b border-white/10 bg-[#0B1628] text-white'
          : 'border-b border-[#E2E7EE] bg-white'
      }
    >
      <div className="flex w-full items-center justify-between px-6 py-4">
        <Link to={logoTarget} className="flex items-center gap-2.5">
          <div
            className={`flex h-8 w-8 items-center justify-center rounded-lg text-xs font-bold text-white shadow-sm ${isDark
              ? 'bg-gradient-to-br from-[#1B3A63] to-[#2563EB]'
              : 'bg-[#1B3A63]'
              }`}
          >
            IT
          </div>
          <span
            className={`text-sm font-semibold tracking-wide ${isDark ? 'text-white' : 'text-[#0B1628]'
              }`}
          >
            IT HELPDESK
          </span>
        </Link>

        <nav className="flex items-center gap-3">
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
              {onCreateTicket && (
                <button
                  type="button"
                  onClick={onCreateTicket}
                  className="inline-flex items-center gap-1.5 rounded-lg bg-white px-3.5 py-1.5 text-xs font-semibold text-[#0B1628] shadow-sm transition hover:-translate-y-0.5 hover:bg-[#F5F7FA] hover:shadow-md active:translate-y-0"
                >
                  <span aria-hidden="true" className="text-sm leading-none">
                    +
                  </span>
                  Create Ticket
                </button>
              )}
              <div className="group relative ml-1">
                <button
                  type="button"
                  aria-label={`Account menu for ${user?.username || 'user'}`}
                  aria-haspopup="menu"
                  className={`flex h-9 w-9 items-center justify-center rounded-full border text-xs font-bold uppercase shadow-xs transition ${isDark
                    ? 'border-white/80 bg-white text-[#0B1628] hover:bg-[#E2E8F0]'
                    : 'border-[#1B3A63]/30 bg-[#1B3A63] text-white hover:bg-[#142D4F]'
                    }`}
                >
                  {(user?.username?.trim()?.[0] || 'U').toUpperCase()}
                </button>

                <div
                  role="menu"
                  className="pointer-events-none invisible absolute right-0 z-30 w-48 pt-2 opacity-0 transition-all duration-150 group-focus-within:pointer-events-auto group-focus-within:visible group-focus-within:opacity-100 group-hover:pointer-events-auto group-hover:visible group-hover:opacity-100"
                >
                  <div className="overflow-hidden rounded-xl border border-[#E2E7EE] bg-white shadow-xl">
                    <div className="border-b border-[#E2E7EE] bg-[#F8FAFC] px-3.5 py-2.5">
                      <p className="truncate text-xs font-semibold text-[#0B1628]" title={user?.username}>
                        {user?.username || 'User'}
                      </p>
                      <p className="text-[10.5px] font-medium text-[#64748B]">
                        {isAdmin ? 'Administrator' : 'Employee'}
                      </p>
                    </div>
                    <div className="p-1.5">
                      <button
                        type="button"
                        role="menuitem"
                        onClick={handleLogout}
                        className="flex w-full items-center gap-2 rounded-lg px-2.5 py-2 text-left text-xs font-semibold text-red-600 transition hover:bg-red-50"
                      >
                        <svg
                          className="h-3.5 w-3.5 shrink-0"
                          viewBox="0 0 24 24"
                          fill="none"
                          stroke="currentColor"
                          strokeWidth="2"
                          aria-hidden="true"
                        >
                          <path d="M9 21H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h4" />
                          <path d="m16 17 5-5-5-5" />
                          <path d="M21 12H9" />
                        </svg>
                        <span>Logout</span>
                      </button>
                    </div>
                  </div>
                </div>
              </div>
            </>
          )}
        </nav>
      </div>
    </header>
  )
}
