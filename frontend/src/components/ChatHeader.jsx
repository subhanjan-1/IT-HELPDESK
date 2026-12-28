import { Link, useNavigate } from 'react-router-dom'
import { useAuth } from '../context/AuthContext'

export function ChatHeader({ onCreateTicket }) {
  const { user, isAdmin, logout } = useAuth()
  const navigate = useNavigate()

  const handleLogout = () => {
    logout()
    navigate('/login')
  }

  return (
    <header className="sticky top-0 z-20 border-b border-white/10 bg-[#0B1628] text-white">
      <div className="flex w-full items-center justify-between gap-4 px-5 py-3.5">
        <Link to="/home" className="flex items-center gap-3">
          <div className="flex h-9 w-9 items-center justify-center rounded-xl bg-[#1B3A63] text-xs font-bold text-white shadow-sm">
            IT
          </div>
          <div>
            <p className="text-sm font-semibold leading-tight tracking-wide text-white">
              IT Helpdesk
            </p>
            <p className="text-[11px] text-[#94A3B8]">Knowledge Assistant</p>
          </div>
        </Link>

        <div className="flex items-center gap-3">
          {user?.username && (
            <span className="hidden text-xs font-medium text-[#CBD5E1] sm:inline">
              {user.username}
            </span>
          )}

          <Link
            to={isAdmin ? '/admin' : '/dashboard'}
            className="rounded-lg border border-white/20 bg-white/5 px-3 py-1.5 text-xs font-medium text-white transition hover:bg-white/15"
          >
            {isAdmin ? 'Dashboard' : 'My Tickets'}
          </Link>

          <button
            type="button"
            onClick={handleLogout}
            className="rounded-lg border border-white/20 bg-white/10 px-3 py-1.5 text-xs font-medium text-white transition hover:bg-white/20"
          >
            Logout
          </button>

          <button
            type="button"
            onClick={onCreateTicket}
            className="inline-flex items-center gap-1.5 rounded-lg bg-white px-4 py-2 text-xs font-semibold text-[#0B1628] shadow-sm transition hover:-translate-y-0.5 hover:bg-[#F5F7FA] hover:shadow-md active:translate-y-0"
          >
            <span aria-hidden="true" className="text-sm leading-none">
              +
            </span>
            Create Ticket
          </button>
        </div>
      </div>
    </header>
  )
}
