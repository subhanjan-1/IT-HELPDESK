import { useCallback, useEffect, useRef, useState } from 'react'
import { Footer } from '../components/Footer'
import { Navbar } from '../components/Navbar'
import { SummaryStatCard } from '../components/SummaryStatCard'
import { TicketListSection } from '../components/TicketListSection'
import { UpdateTicketStatusModal } from '../components/UpdateTicketStatusModal'
import { useAuth } from '../context/AuthContext'

const API_BASE_URL = (import.meta.env.VITE_API_BASE_URL || 'http://127.0.0.1:8081').replace(
  /\/+$/,
  ''
)

export function AdminDashboard() {
  const { user, token } = useAuth()
  const [tickets, setTickets] = useState([])
  const [stats, setStats] = useState({
    total: 0,
    open: 0,
    in_progress: 0,
    hold: 0,
    resolved: 0,
    closed: 0,
  })
  const [loading, setLoading] = useState(true)
  const [updatingId, setUpdatingId] = useState(null)
  const [editingTicket, setEditingTicket] = useState(null)
  const [sortBy, setSortBy] = useState('created_at')
  const [sortOrder, setSortOrder] = useState('desc')
  const [raisedByFilter, setRaisedByFilter] = useState('All')
  const [userOptions, setUserOptions] = useState([])
  const [error, setError] = useState('')
  const [toast, setToast] = useState(null)
  const toastTimerRef = useRef(null)

  const showToast = useCallback((message, type = 'success') => {
    setToast({ message, type })
    if (toastTimerRef.current) clearTimeout(toastTimerRef.current)
    toastTimerRef.current = setTimeout(() => setToast(null), 3000)
  }, [])

  useEffect(() => {
    return () => {
      if (toastTimerRef.current) clearTimeout(toastTimerRef.current)
    }
  }, [])

  const fetchDashboard = useCallback(
    async (
      nextSortBy = sortBy,
      nextSortOrder = sortOrder,
      nextRaisedBy = raisedByFilter
    ) => {
      setLoading(true)
      setError('')
      try {
        const headers = { Authorization: `Bearer ${token}` }
        const params = new URLSearchParams({
          sort_by: nextSortBy,
          sort_order: nextSortOrder,
        })
        if (nextRaisedBy && nextRaisedBy !== 'All') {
          params.set('raised_by', String(nextRaisedBy))
        }
        const [ticketsRes, statsRes] = await Promise.all([
          fetch(`${API_BASE_URL}/tickets?${params.toString()}`, { headers }),
          fetch(`${API_BASE_URL}/tickets/stats`, { headers }),
        ])

        const [ticketsBody, statsBody] = await Promise.all([
          ticketsRes.json().catch(() => ({})),
          statsRes.json().catch(() => ({})),
        ])

        if (!ticketsRes.ok) {
          throw new Error(ticketsBody?.message || ticketsBody?.detail || 'Failed to load tickets.')
        }
        if (!statsRes.ok) {
          throw new Error(statsBody?.message || statsBody?.detail || 'Failed to load stats.')
        }

        const fetchedTickets = Array.isArray(ticketsBody?.data) ? ticketsBody.data : []
        setTickets(fetchedTickets)
        if (nextRaisedBy === 'All') {
          const seen = new Map()
          for (const t of fetchedTickets) {
            if (t.created_by != null && !seen.has(t.created_by)) {
              seen.set(t.created_by, {
                value: t.created_by,
                label: `${t.created_by_username || 'User'} (#${t.created_by})`,
              })
            }
          }
          setUserOptions(Array.from(seen.values()))
        }
        if (statsBody?.data) setStats(statsBody.data)
      } catch (err) {
        setError(err.message || 'Failed to load admin dashboard.')
      } finally {
        setLoading(false)
      }
    }, [token, sortBy, sortOrder, raisedByFilter])

  useEffect(() => {
    if (token) fetchDashboard(sortBy, sortOrder, raisedByFilter)
  }, [token, sortBy, sortOrder, raisedByFilter, fetchDashboard])

  const hasResolvedTickets = tickets.some((t) => t.status === 'Resolved')

  useEffect(() => {
    if (!token || !hasResolvedTickets) return
    const timer = setInterval(async () => {
      try {
        const headers = { Authorization: `Bearer ${token}` }
        const params = new URLSearchParams({
          sort_by: sortBy,
          sort_order: sortOrder,
        })
        if (raisedByFilter && raisedByFilter !== 'All') {
          params.set('raised_by', String(raisedByFilter))
        }
        const [ticketsRes, statsRes] = await Promise.all([
          fetch(`${API_BASE_URL}/tickets?${params.toString()}`, { headers }),
          fetch(`${API_BASE_URL}/tickets/stats`, { headers }),
        ])
        const [ticketsBody, statsBody] = await Promise.all([
          ticketsRes.json().catch(() => ({})),
          statsRes.json().catch(() => ({})),
        ])
        if (ticketsRes.ok && Array.isArray(ticketsBody?.data)) {
          setTickets(ticketsBody.data)
          setEditingTicket((prev) => {
            if (!prev) return null
            const latest = ticketsBody.data.find((t) => t.ticket_id === prev.ticket_id)
            return latest ? { ...prev, ...latest } : prev
          })
        }
        if (statsRes.ok && statsBody?.data) setStats(statsBody.data)
      } catch {
        // Ignore transient polling errors
      }
    }, 30000)
    return () => clearInterval(timer)
  }, [token, hasResolvedTickets, sortBy, sortOrder, raisedByFilter])

  const handleSortChange = (nextSortBy, nextSortOrder) => {
    setSortBy(nextSortBy)
    setSortOrder(nextSortOrder)
  }

  const handleUpdateStatus = async (ticketId, nextStatus, resolutionNotes) => {
    setUpdatingId(ticketId)
    setError('')
    try {
      const res = await fetch(`${API_BASE_URL}/tickets/${ticketId}`, {
        method: 'PATCH',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${token}`,
        },
        body: JSON.stringify({
          status: nextStatus,
          resolution_notes: resolutionNotes || null,
        }),
      })
      const body = await res.json().catch(() => ({}))
      if (!res.ok) {
        throw new Error(body?.message || body?.detail || 'Failed to update ticket status.')
      }

      const updated = body?.data
      if (updated) {
        setTickets((prev) =>
          prev.map((ticket) => (ticket.ticket_id === ticketId ? updated : ticket))
        )
      }
      showToast(`Ticket #${ticketId} updated to ${nextStatus}.`, 'success')

      const statsRes = await fetch(`${API_BASE_URL}/tickets/stats`, {
        headers: { Authorization: `Bearer ${token}` },
      })
      const statsBody = await statsRes.json().catch(() => ({}))
      if (statsRes.ok && statsBody?.data) setStats(statsBody.data)
    } catch (err) {
      setError(err.message || 'Failed to update ticket status.')
      showToast(err.message || 'Failed to update ticket status.', 'error')
      throw err
    } finally {
      setUpdatingId(null)
    }
  }

  return (
    <div className="flex min-h-screen flex-col bg-gradient-to-br from-[#07101F] via-[#0B1628] to-[#1B3A63] text-[#0B1628]">
      <Navbar variant="dark" />

      <main className="mx-auto w-full max-w-[1400px] flex-1 space-y-6 px-6 py-8">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <h1 className="text-2xl font-bold tracking-tight text-white">Admin Dashboard</h1>
            <p className="mt-1 text-sm text-[#CBD5E1]">
              Welcome back, <span className="font-semibold text-white">{user?.username}</span>.
              Review and update tickets generated by users.
            </p>
          </div>
          <button
            type="button"
            onClick={fetchDashboard}
            disabled={loading}
            className="rounded-xl border border-white/25 bg-white/10 px-4 py-2 text-xs font-semibold text-white transition hover:bg-white/20 disabled:opacity-60"
          >
            {loading ? 'Refreshing...' : 'Refresh'}
          </button>
        </div>

        {error && (
          <div
            role="alert"
            className="flex items-center justify-between gap-3 rounded-xl border border-red-200 bg-red-50 px-4 py-3 text-xs font-medium text-red-700"
          >
            <span>{error}</span>
            <button
              type="button"
              onClick={() => setError('')}
              className="text-red-700 hover:underline"
            >
              Dismiss
            </button>
          </div>
        )}

        <section className="grid gap-4 sm:grid-cols-2 lg:grid-cols-6">
          <SummaryStatCard label="Total Tickets" value={stats.total} hint="All submitted" />
          <SummaryStatCard label="Open" value={stats.open} hint="Awaiting action" />
          <SummaryStatCard label="In Progress" value={stats.in_progress} hint="Being resolved" />
          <SummaryStatCard label="Hold" value={stats.hold ?? 0} hint="Paused / waiting" />
          <SummaryStatCard label="Resolved" value={stats.resolved} hint="Completed" />
          <SummaryStatCard label="Closed" value={stats.closed} hint="Archived" />
        </section>

        {loading ? (
          <section className="rounded-2xl border border-[#E2E7EE] bg-white p-10 text-center text-sm text-[#475D7A] shadow-sm">
            Loading tickets from server...
          </section>
        ) : (
          <TicketListSection
            tickets={tickets}
            title="Tickets Generated by Users"
            isAdmin
            updatingId={updatingId}
            sortBy={sortBy}
            sortOrder={sortOrder}
            onSortChange={handleSortChange}
            raisedByFilter={raisedByFilter}
            raisedByOptions={userOptions}
            onRaisedByChange={setRaisedByFilter}
            onEditStatus={setEditingTicket}
            onViewTicket={setEditingTicket}
          />
        )}
      </main>

      <UpdateTicketStatusModal
        ticket={editingTicket}
        onClose={() => setEditingTicket(null)}
        onSave={handleUpdateStatus}
        submitting={editingTicket ? updatingId === editingTicket.ticket_id : false}
      />

      {toast && (
        <div
          role="status"
          className={`fixed right-5 bottom-5 z-50 flex items-center gap-3 rounded-xl border px-4 py-3 text-xs font-semibold shadow-xl ${toast.type === 'error'
            ? 'border-red-300 bg-red-50 text-red-800'
            : 'border-emerald-300 bg-emerald-50 text-emerald-800'
            }`}
        >
          <span
            className={`h-2 w-2 rounded-full ${toast.type === 'error' ? 'bg-red-600' : 'bg-emerald-600'
              }`}
          />
          <span>{toast.message}</span>
          <button
            type="button"
            onClick={() => setToast(null)}
            aria-label="Dismiss notification"
            className="ml-1 opacity-70 transition hover:opacity-100"
          >
            ✕
          </button>
        </div>
      )}

      <Footer variant="dark" />
    </div>
  )
}
