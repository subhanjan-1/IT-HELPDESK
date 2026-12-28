import { useCallback, useEffect, useRef, useState } from 'react'
import { CreateTicketModal } from '../components/CreateTicketModal'
import { Footer } from '../components/Footer'
import { Navbar } from '../components/Navbar'
import { SummaryStatCard } from '../components/SummaryStatCard'
import { TicketListSection } from '../components/TicketListSection'
import { useAuth } from '../context/AuthContext'

const API_BASE_URL = (import.meta.env.VITE_API_BASE_URL || 'http://127.0.0.1:8081').replace(
  /\/+$/,
  ''
)

const STATUS_STEPS = ['Open', 'In Progress', 'Resolved', 'Closed']

const PRIORITY_STYLES = {
  High: 'border-red-500 text-red-600 bg-red-50',
  Medium: 'border-orange-500 text-orange-600 bg-orange-50',
  Low: 'border-emerald-600 text-emerald-700 bg-emerald-50',
}

function formatDate(value) {
  if (!value) return '-'
  const date = new Date(value)
  return Number.isNaN(date.getTime()) ? String(value) : date.toLocaleString()
}

export function UserDashboard() {
  const { user, token } = useAuth()
  const [tickets, setTickets] = useState([])
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')
  const [ticketModalOpen, setTicketModalOpen] = useState(false)
  const [submittingTicket, setSubmittingTicket] = useState(false)
  const [selectedTicket, setSelectedTicket] = useState(null)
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

  const fetchMyTickets = useCallback(async () => {
    setLoading(true)
    setError('')
    try {
      const res = await fetch(`${API_BASE_URL}/tickets/my`, {
        headers: { Authorization: `Bearer ${token}` },
      })
      const body = await res.json().catch(() => ({}))
      if (!res.ok) {
        throw new Error(body?.message || body?.detail || 'Failed to load tickets.')
      }
      setTickets(Array.isArray(body?.data) ? body.data : [])
    } catch (err) {
      setError(err.message || 'Failed to load tickets.')
    } finally {
      setLoading(false)
    }
  }, [token])

  useEffect(() => {
    if (token) fetchMyTickets()
  }, [token, fetchMyTickets])

  const handleCreateTicket = async (payload) => {
    setSubmittingTicket(true)
    try {
      const res = await fetch(`${API_BASE_URL}/tickets`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${token}`,
        },
        body: JSON.stringify(payload),
      })
      const body = await res.json().catch(() => ({}))
      if (!res.ok) {
        throw new Error(body?.message || body?.detail || 'Failed to create ticket.')
      }
      if (body?.data) {
        setTickets((prev) => [body.data, ...prev])
      } else {
        await fetchMyTickets()
      }
      const createdId = body?.data?.ticket_id
      showToast(
        createdId ? `Ticket #${createdId} created successfully.` : 'Ticket created successfully.',
        'success'
      )
    } finally {
      setSubmittingTicket(false)
    }
  }

  const openCount = tickets.filter((t) => t.status === 'Open').length
  const inProgressCount = tickets.filter((t) => t.status === 'In Progress').length
  const resolvedCount = tickets.filter(
    (t) => t.status === 'Resolved' || t.status === 'Closed'
  ).length

  const currentStepIndex = selectedTicket
    ? Math.max(0, STATUS_STEPS.indexOf(selectedTicket.status))
    : 0

  return (
    <div className="flex min-h-screen flex-col bg-gradient-to-br from-[#07101F] via-[#0B1628] to-[#1B3A63] text-[#0B1628]">
      <Navbar variant="dark" />

      <main className="mx-auto w-full max-w-6xl flex-1 space-y-6 px-5 py-8">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <h1 className="text-2xl font-bold tracking-tight text-white">My Tickets</h1>
            <p className="mt-1 text-sm text-[#CBD5E1]">
              Signed in as <span className="font-semibold text-white">{user?.username}</span>.
              Click any ticket to track its status and details.
            </p>
          </div>
          <div className="flex items-center gap-2.5">
            <button
              type="button"
              onClick={fetchMyTickets}
              disabled={loading}
              className="rounded-xl border border-white/25 bg-white/10 px-4 py-2 text-xs font-semibold text-white transition hover:bg-white/20 disabled:opacity-60"
            >
              {loading ? 'Refreshing...' : 'Refresh'}
            </button>
            <button
              type="button"
              onClick={() => setTicketModalOpen(true)}
              className="inline-flex items-center gap-1.5 rounded-xl bg-white px-4 py-2 text-xs font-semibold text-[#0B1628] shadow-sm transition hover:bg-[#F5F7FA]"
            >
              <span aria-hidden="true" className="text-sm leading-none">
                +
              </span>
              Create Ticket
            </button>
          </div>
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

        <section className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
          <SummaryStatCard label="Total Tickets" value={tickets.length} hint="All raised by you" />
          <SummaryStatCard label="Open" value={openCount} hint="Awaiting IT support" />
          <SummaryStatCard label="In Progress" value={inProgressCount} hint="Being worked on" />
          <SummaryStatCard label="Resolved / Closed" value={resolvedCount} hint="Completed" />
        </section>

        {loading ? (
          <section className="rounded-2xl border border-[#E2E7EE] bg-white p-10 text-center text-sm text-[#475D7A] shadow-sm">
            Loading your tickets...
          </section>
        ) : (
          <TicketListSection
            tickets={tickets}
            title="My Submitted Tickets"
            onViewTicket={(ticket) => setSelectedTicket(ticket)}
          />
        )}
      </main>

      <CreateTicketModal
        isOpen={ticketModalOpen}
        onClose={() => setTicketModalOpen(false)}
        onSubmit={handleCreateTicket}
        submitting={submittingTicket}
      />

      {selectedTicket && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-[#07101F]/75 px-4 backdrop-blur-sm"
          role="dialog"
          aria-modal="true"
        >
          <div className="w-full max-w-lg overflow-hidden rounded-2xl border border-white/15 bg-white shadow-2xl">
            <div className="bg-gradient-to-r from-[#07101F] via-[#0B1628] to-[#1B3A63] p-6 text-white">
              <div className="flex items-start justify-between gap-4">
                <div>
                  <span className="font-mono text-xs text-[#94A3B8]">
                    Ticket #{selectedTicket.display_ticket_number ?? selectedTicket.ticket_id}
                  </span>
                  <h3 className="mt-1 text-lg font-semibold leading-snug">
                    {selectedTicket.title}
                  </h3>
                </div>
                <button
                  type="button"
                  onClick={() => setSelectedTicket(null)}
                  aria-label="Close modal"
                  className="rounded-lg px-2 py-1 text-sm text-[#CBD5E1] transition hover:bg-white/10 hover:text-white"
                >
                  ✕
                </button>
              </div>
              <p className="mt-2 text-xs leading-relaxed text-[#CBD5E1]">
                {selectedTicket.description}
              </p>
            </div>

            <div className="space-y-5 p-6">
              <div>
                <p className="mb-3 text-[11px] font-semibold tracking-wider text-[#64748B] uppercase">
                  Ticket Status Progress
                </p>
                <div className="grid grid-cols-4 gap-2">
                  {STATUS_STEPS.map((step, index) => {
                    const completed = index <= currentStepIndex
                    const current = index === currentStepIndex
                    return (
                      <div key={step} className="text-center">
                        <div
                          className={`mx-auto mb-1.5 h-2 rounded-full transition ${
                            completed ? 'bg-[#1B3A63]' : 'bg-[#E2E7EE]'
                          }`}
                        />
                        <span
                          className={`text-[11px] ${
                            current
                              ? 'font-bold text-[#0B1628]'
                              : completed
                                ? 'font-medium text-[#1B3A63]'
                                : 'text-[#94A3B8]'
                          }`}
                        >
                          {step}
                        </span>
                      </div>
                    )
                  })}
                </div>
              </div>

              <div className="grid grid-cols-2 gap-3 text-xs">
                <div className="rounded-xl border border-[#E2E7EE] bg-[#F5F7FA] p-3">
                  <p className="text-[11px] font-medium text-[#64748B]">Category</p>
                  <p className="mt-1 font-semibold text-[#0B1628]">{selectedTicket.category}</p>
                </div>
                <div className="rounded-xl border border-[#E2E7EE] bg-[#F5F7FA] p-3">
                  <p className="text-[11px] font-medium text-[#64748B]">Priority</p>
                  <span
                    className={`mt-1 inline-flex rounded-full border px-2.5 py-0.5 text-[11px] font-semibold ${
                      PRIORITY_STYLES[selectedTicket.priority] ||
                      'border-[#E2E7EE] bg-white text-[#475D7A]'
                    }`}
                  >
                    {selectedTicket.priority}
                  </span>
                </div>
                <div className="rounded-xl border border-[#E2E7EE] bg-[#F5F7FA] p-3">
                  <p className="text-[11px] font-medium text-[#64748B]">Created</p>
                  <p className="mt-1 font-semibold text-[#0B1628]">
                    {formatDate(selectedTicket.created_at)}
                  </p>
                </div>
                <div className="rounded-xl border border-[#E2E7EE] bg-[#F5F7FA] p-3">
                  <p className="text-[11px] font-medium text-[#64748B]">Last Updated</p>
                  <p className="mt-1 font-semibold text-[#0B1628]">
                    {formatDate(selectedTicket.updated_at)}
                  </p>
                </div>
              </div>

              {selectedTicket.resolution_notes && (
                <div className="rounded-xl border border-[#C5D4E8] bg-[#EEF3F9] p-3.5 text-xs text-[#0B1628]">
                  <p className="font-semibold">Resolution Notes</p>
                  <p className="mt-1 text-[#475D7A]">{selectedTicket.resolution_notes}</p>
                </div>
              )}

              <div className="flex justify-end">
                <button
                  type="button"
                  onClick={() => setSelectedTicket(null)}
                  className="rounded-lg bg-[#0B1628] px-5 py-2 text-xs font-semibold text-white transition hover:bg-[#1B3A63]"
                >
                  Close
                </button>
              </div>
            </div>
          </div>
        </div>
      )}

      {toast && (
        <div
          role="status"
          className={`fixed right-5 bottom-5 z-50 flex items-center gap-3 rounded-xl border px-4 py-3 text-xs font-semibold shadow-xl ${
            toast.type === 'error'
              ? 'border-red-300 bg-red-50 text-red-800'
              : 'border-emerald-300 bg-emerald-50 text-emerald-800'
          }`}
        >
          <span
            className={`h-2 w-2 rounded-full ${
              toast.type === 'error' ? 'bg-red-600' : 'bg-emerald-600'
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
