import { useCallback, useEffect, useRef, useState } from 'react'
import { CreateTicketModal } from '../components/CreateTicketModal'
import { Footer } from '../components/Footer'
import { Navbar } from '../components/Navbar'
import { SummaryStatCard } from '../components/SummaryStatCard'
import { TicketListSection } from '../components/TicketListSection'
import { useAuth } from '../context/AuthContext'
import {
  ALLOWED_IMAGE_TYPES,
  MAX_IMAGE_BYTES,
  parseImageUrls,
  uploadTicketImages,
} from '../utils/ticketImages'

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

function parseTicketThread(text = '') {
  const tokenRegex = /\n\n\[(Admin Hold|User Reply|Image)\]:\s*/g
  const parts = String(text).split(tokenRegex)
  const original = parts[0]?.trim() || 'No description provided.'
  const messages = []
  const attachments = []

  for (let i = 1; i < parts.length; i += 2) {
    const tag = parts[i]
    const body = (parts[i + 1] || '').trim()
    if (!body) continue
    if (tag === 'Image') {
      if (messages.length > 0 && messages[messages.length - 1].role === 'user') {
        const last = messages[messages.length - 1]
        last.image_urls = [...(last.image_urls || []), body]
      } else {
        attachments.push(body)
      }
      continue
    }
    messages.push({
      role: tag === 'Admin Hold' ? 'admin' : 'user',
      text: body,
      image_urls: [],
    })
  }

  return { original, messages, attachments }
}

const STEP_COLORS = {
  Open: 'bg-blue-600',
  'In Progress': 'bg-amber-500',
  Hold: 'bg-purple-600',
  Resolved: 'bg-emerald-600',
  Closed: 'bg-slate-600',
}

export function UserDashboard() {
  const { user, token } = useAuth()
  const [tickets, setTickets] = useState([])
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')
  const [ticketModalOpen, setTicketModalOpen] = useState(false)
  const [submittingTicket, setSubmittingTicket] = useState(false)
  const [selectedTicket, setSelectedTicket] = useState(null)
  const [activeStatusTab, setActiveStatusTab] = useState(null)
  const [holdReply, setHoldReply] = useState('')
  const [holdImages, setHoldImages] = useState([])
  const [holdReplyError, setHoldReplyError] = useState('')
  const [submittingHoldReply, setSubmittingHoldReply] = useState(false)
  const [unresolvedPopupOpen, setUnresolvedPopupOpen] = useState(false)
  const [confirmedResolvedIds, setConfirmedResolvedIds] = useState([])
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

  const hasResolvedTickets = tickets.some((t) => t.status === 'Resolved')

  useEffect(() => {
    if (!token || !hasResolvedTickets) return
    const timer = setInterval(async () => {
      try {
        const res = await fetch(`${API_BASE_URL}/tickets/my`, {
          headers: { Authorization: `Bearer ${token}` },
        })
        const body = await res.json().catch(() => ({}))
        if (!res.ok || !Array.isArray(body?.data)) return
        setTickets(body.data)
        setSelectedTicket((prev) => {
          if (!prev) return null
          const latest = body.data.find((t) => t.ticket_id === prev.ticket_id)
          return latest ? { ...prev, ...latest } : prev
        })
      } catch {
        // Ignore transient polling errors
      }
    }, 30000)
    return () => clearInterval(timer)
  }, [token, hasResolvedTickets])

  const handleCreateTicket = async (payload) => {
    setSubmittingTicket(true)
    try {
      const { imageFiles, ...ticketFields } = payload
      const image_urls = await uploadTicketImages(API_BASE_URL, token, imageFiles || [])

      const res = await fetch(`${API_BASE_URL}/tickets`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${token}`,
        },
        body: JSON.stringify({
          ...ticketFields,
          ...(image_urls.length > 0 ? { image_urls } : {}),
        }),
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

  const clearHoldImages = () => {
    setHoldImages((prev) => {
      prev.forEach((item) => URL.revokeObjectURL(item.preview))
      return []
    })
  }

  const removeHoldImage = (index) => {
    setHoldImages((prev) => {
      const target = prev[index]
      if (target) URL.revokeObjectURL(target.preview)
      return prev.filter((_, idx) => idx !== index)
    })
  }

  const handleHoldImageChange = (e) => {
    const selected = Array.from(e.target.files || [])
    e.target.value = ''
    if (selected.length === 0) return

    const valid = []
    for (const file of selected) {
      if (!ALLOWED_IMAGE_TYPES.includes(file.type)) {
        setHoldReplyError('Only PNG, JPEG, and WEBP images are supported.')
        continue
      }
      if (file.size > MAX_IMAGE_BYTES) {
        setHoldReplyError(`"${file.name}" exceeds 1 MB and was skipped.`)
        continue
      }
      valid.push({ file, preview: URL.createObjectURL(file) })
    }

    if (valid.length > 0) {
      if (valid.length === selected.length) setHoldReplyError('')
      setHoldImages((prev) => [...prev, ...valid])
    }
  }

  const closeTicketModal = () => {
    setSelectedTicket(null)
    setActiveStatusTab(null)
    setHoldReply('')
    clearHoldImages()
    setHoldReplyError('')
  }

  const handleHoldReplySubmit = async (e) => {
    e.preventDefault()
    if (!selectedTicket) return

    const trimmed = holdReply.trim()
    if (!trimmed && holdImages.length === 0) {
      setHoldReplyError('Please enter a reply or attach at least one image.')
      return
    }

    setHoldReplyError('')
    setSubmittingHoldReply(true)
    try {
      const image_urls = await uploadTicketImages(
        API_BASE_URL,
        token,
        holdImages.map((item) => item.file)
      )

      const res = await fetch(
        `${API_BASE_URL}/tickets/my/${selectedTicket.ticket_id}/respond`,
        {
          method: 'PATCH',
          headers: {
            'Content-Type': 'application/json',
            Authorization: `Bearer ${token}`,
          },
          body: JSON.stringify({
            response: trimmed || (image_urls.length > 1 ? 'Attached images' : 'Attached image'),
            ...(image_urls.length > 0 ? { image_urls } : {}),
          }),
        }
      )
      const body = await res.json().catch(() => ({}))
      if (!res.ok) {
        throw new Error(body?.message || body?.detail || 'Failed to submit reply.')
      }

      const updated = body?.data
      if (updated) {
        setTickets((prev) =>
          prev.map((t) => (t.ticket_id === updated.ticket_id ? updated : t))
        )
      }
      closeTicketModal()
      showToast(
        `Reply submitted — Ticket #${selectedTicket.display_ticket_number ?? selectedTicket.ticket_id} moved back to In Progress.`,
        'success'
      )
    } catch (err) {
      setHoldReplyError(err.message || 'Failed to submit reply.')
    } finally {
      setSubmittingHoldReply(false)
    }
  }

  const openCount = tickets.filter((t) => t.status === 'Open').length
  const inProgressCount = tickets.filter((t) => t.status === 'In Progress').length
  const holdCount = tickets.filter((t) => t.status === 'Hold').length
  const resolvedCount = tickets.filter(
    (t) => t.status === 'Resolved' || t.status === 'Closed'
  ).length

  const currentStepIndex = selectedTicket
    ? selectedTicket.status === 'Hold'
      ? 1
      : Math.max(0, STATUS_STEPS.indexOf(selectedTicket.status))
    : 0

  return (
    <div className="flex min-h-screen flex-col bg-gradient-to-br from-[#07101F] via-[#0B1628] to-[#1B3A63] text-[#0B1628]">
      <Navbar variant="dark" />

      <main className="mx-auto w-full max-w-[1400px] flex-1 space-y-6 px-6 py-8">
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

        <section className="grid gap-4 sm:grid-cols-2 lg:grid-cols-5">
          <SummaryStatCard label="Total Tickets" value={tickets.length} hint="All raised by you" />
          <SummaryStatCard label="Open" value={openCount} hint="Awaiting IT support" />
          <SummaryStatCard label="In Progress" value={inProgressCount} hint="Being worked on" />
          <SummaryStatCard label="Hold" value={holdCount} hint="On hold / waiting" />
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
            onViewTicket={(ticket) => {
              setSelectedTicket(ticket)
              setActiveStatusTab(ticket.status)
            }}
          />
        )}
      </main>

      <CreateTicketModal
        isOpen={ticketModalOpen}
        onClose={() => setTicketModalOpen(false)}
        onSubmit={handleCreateTicket}
        submitting={submittingTicket}
        hidePriority
      />

      {selectedTicket && (() => {
        const {
          original,
          messages: parsedMessages,
          attachments: parsedAttachments,
        } = parseTicketThread(selectedTicket.description)
        const attachments = Array.from(
          new Set(
            [
              ...parseImageUrls(selectedTicket.image_url),
              ...parsedAttachments,
            ].filter(Boolean)
          )
        )
        const threadMessages = [...parsedMessages]

        if (
          selectedTicket.status === 'Hold' &&
          selectedTicket.resolution_notes?.trim()
        ) {
          const note = selectedTicket.resolution_notes.trim()
          const lastMsg = threadMessages[threadMessages.length - 1]
          if (!lastMsg || lastMsg.role !== 'admin' || lastMsg.text !== note) {
            threadMessages.push({ role: 'admin', text: note })
          }
        }

        const isOnHold = selectedTicket.status === 'Hold'
        const hasHoldThread = isOnHold || threadMessages.length > 0
        const viewingStep =
          activeStatusTab === 'Hold' && hasHoldThread
            ? 'Hold'
            : activeStatusTab && STATUS_STEPS.includes(activeStatusTab)
              ? activeStatusTab
              : isOnHold
                ? 'Hold'
                : selectedTicket.status

        return (
          <div
            className="fixed inset-0 z-50 flex items-center justify-center bg-[#07101F]/75 px-4 py-6 backdrop-blur-sm"
            role="dialog"
            aria-modal="true"
          >
            <div className="flex max-h-[90vh] w-full max-w-2xl flex-col overflow-hidden rounded-2xl border border-white/15 bg-white shadow-2xl">
              <div className="shrink-0 bg-gradient-to-r from-[#07101F] via-[#0B1628] to-[#1B3A63] px-6 py-5 text-white">
                <div className="flex items-start justify-between gap-4">
                  <div className="min-w-0">
                    <div className="flex flex-wrap items-center gap-2">
                      <span className="font-mono text-xs text-[#94A3B8]">
                        Ticket #{selectedTicket.display_ticket_number ?? selectedTicket.ticket_id}
                      </span>
                      <span
                        className={`inline-flex items-center gap-1 rounded-full px-2 py-0.5 text-[10px] font-semibold ${isOnHold
                          ? 'bg-purple-500/25 text-purple-200 ring-1 ring-purple-300/40'
                          : 'bg-white/10 text-[#E2E8F0]'
                          }`}
                      >
                        <span
                          className={`h-1.5 w-1.5 rounded-full ${STEP_COLORS[selectedTicket.status] || 'bg-white'
                            }`}
                        />
                        {selectedTicket.status}
                      </span>
                    </div>
                    <h3 className="mt-1.5 text-lg font-semibold leading-snug">
                      {selectedTicket.title}
                    </h3>
                  </div>
                  <button
                    type="button"
                    onClick={closeTicketModal}
                    aria-label="Close modal"
                    className="rounded-lg px-2 py-1 text-sm text-[#CBD5E1] transition hover:bg-white/10 hover:text-white"
                  >
                    ✕
                  </button>
                </div>
                <p className="mt-2 line-clamp-3 whitespace-pre-wrap text-xs leading-relaxed text-[#CBD5E1]">
                  {original}
                </p>
                {attachments.length > 0 && (
                  <div className="mt-2.5 flex flex-wrap gap-2">
                    {attachments.map((url, idx) => (
                      <a
                        key={idx}
                        href={url}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="group overflow-hidden rounded-lg border border-white/25 bg-white/10 transition hover:border-white/60"
                        title="Open full image"
                      >
                        <img
                          src={url}
                          alt={`Attachment ${idx + 1}`}
                          className="h-12 w-12 object-cover transition group-hover:scale-105"
                        />
                      </a>
                    ))}
                  </div>
                )}
              </div>

              <div className="flex-1 space-y-4 overflow-y-auto p-6">
                <div>
                  <div className="mb-2.5 flex items-center justify-between gap-2">
                    <p className="text-[11px] font-semibold tracking-wider text-[#64748B] uppercase">
                      Status Progress
                    </p>
                    {hasHoldThread && (
                      <button
                        type="button"
                        onClick={() => setActiveStatusTab('Hold')}
                        className={`inline-flex items-center gap-1.5 rounded-full border px-2.5 py-0.5 text-[10.5px] font-semibold transition ${viewingStep === 'Hold'
                          ? 'border-purple-600 bg-purple-600 text-white shadow-xs'
                          : 'border-purple-200 bg-purple-50 text-purple-700 hover:border-purple-400'
                          }`}
                      >
                        <span
                          className={`h-1.5 w-1.5 rounded-full ${viewingStep === 'Hold' ? 'bg-white' : 'bg-purple-500'
                            }`}
                        />
                        {isOnHold ? 'On Hold · Reply Needed' : 'Hold History'}
                      </button>
                    )}
                  </div>

                  <div className="grid grid-cols-4 gap-2">
                    {STATUS_STEPS.map((step, index) => {
                      const completed = index <= currentStepIndex
                      const isSelected = viewingStep === step
                      const barColor =
                        isOnHold && step === 'In Progress'
                          ? 'bg-purple-500'
                          : completed
                            ? STEP_COLORS[step] || 'bg-[#1B3A63]'
                            : 'bg-[#E2E7EE]'

                      return (
                        <button
                          key={step}
                          type="button"
                          disabled={!completed}
                          onClick={() => completed && setActiveStatusTab(step)}
                          className={`rounded-lg px-1 py-1.5 text-center transition ${completed
                            ? 'cursor-pointer hover:bg-[#F5F7FA]'
                            : 'cursor-not-allowed opacity-55'
                            } ${isSelected ? 'bg-[#F1F5F9] ring-1 ring-[#1B3A63]/25' : ''}`}
                        >
                          <div className={`mx-auto mb-1.5 h-2 rounded-full transition ${barColor}`} />
                          <span
                            className={`block text-[11px] leading-tight ${isSelected
                              ? 'font-bold text-[#0B1628]'
                              : completed
                                ? 'font-medium text-[#1B3A63]'
                                : 'text-[#94A3B8]'
                              }`}
                          >
                            {step}
                          </span>
                        </button>
                      )
                    })}
                  </div>

                  {viewingStep !== 'Hold' && (
                    <div className="mt-3 rounded-xl border border-[#E2E7EE] bg-[#F8FAFC] p-3 text-xs">
                      <div className="mb-1 flex items-center justify-between gap-2">
                        <span className="font-semibold text-[#0B1628]">{viewingStep}</span>
                        <span className="text-[10.5px] text-[#64748B]">
                          {viewingStep === 'Open'
                            ? formatDate(selectedTicket.created_at)
                            : formatDate(selectedTicket.updated_at)}
                        </span>
                      </div>

                      {viewingStep === 'Open' && (
                        <p className="whitespace-pre-wrap leading-relaxed text-[#475D7A]">
                          {original}
                        </p>
                      )}

                      {viewingStep === 'In Progress' && (
                        <p className="leading-relaxed text-[#475D7A]">
                          {isOnHold
                            ? 'Paused on Hold — reply in the support chat below to resume.'
                            : selectedTicket.status === 'In Progress'
                              ? 'IT Support is actively working on your ticket.'
                              : 'Reviewed and processed by IT Support.'}
                        </p>
                      )}

                      {viewingStep === 'Resolved' && (
                        <div className="space-y-2.5">
                          <p className="whitespace-pre-wrap leading-relaxed text-[#475D7A]">
                            {selectedTicket.resolution_notes || 'Marked as resolved by IT Support.'}
                          </p>
                          {selectedTicket.status === 'Resolved' && (
                            <p className="text-[11px] font-medium text-emerald-700">
                              {selectedTicket.resolved_at
                                ? `Resolved on ${formatDate(selectedTicket.resolved_at)} · `
                                : ''}
                              This ticket will automatically close after the resolution period.
                            </p>
                          )}
                          {selectedTicket.status === 'Resolved' && (
                            confirmedResolvedIds.includes(selectedTicket.ticket_id) ? (
                              <div className="flex items-center gap-2 rounded-lg border border-emerald-200 bg-emerald-50 px-3 py-2 text-[11.5px] font-medium text-emerald-800">
                                <span className="h-1.5 w-1.5 rounded-full bg-emerald-600" />
                                <span>Thanks for confirming! Your ticket will close automatically.</span>
                              </div>
                            ) : (
                              <div className="flex flex-wrap items-center justify-between gap-2.5 rounded-lg border border-emerald-200 bg-white px-3 py-2.5">
                                <p className="text-xs font-semibold text-[#0B1628]">
                                  Is your issue resolved?
                                </p>
                                <div className="flex items-center gap-2">
                                  <button
                                    type="button"
                                    onClick={() => {
                                      setConfirmedResolvedIds((prev) =>
                                        prev.includes(selectedTicket.ticket_id)
                                          ? prev
                                          : [...prev, selectedTicket.ticket_id]
                                      )
                                      showToast('Glad your issue is resolved! This ticket will close automatically.', 'success')
                                    }}
                                    className="rounded-lg bg-emerald-600 px-3.5 py-1.5 text-[11px] font-semibold text-white transition hover:bg-emerald-700"
                                  >
                                    Yes
                                  </button>
                                  <button
                                    type="button"
                                    onClick={() => setUnresolvedPopupOpen(true)}
                                    className="rounded-lg border border-red-300 bg-red-50 px-3.5 py-1.5 text-[11px] font-semibold text-red-700 transition hover:bg-red-100"
                                  >
                                    No
                                  </button>
                                </div>
                              </div>
                            )
                          )}
                        </div>
                      )}

                      {viewingStep === 'Closed' && (
                        <p className="whitespace-pre-wrap leading-relaxed text-[#475D7A]">
                          {selectedTicket.resolution_notes
                            ? `Closed — ${selectedTicket.resolution_notes}`
                            : 'This ticket has been closed.'}
                        </p>
                      )}
                    </div>
                  )}
                </div>

                {hasHoldThread && (
                  <div className="overflow-hidden rounded-2xl border border-[#E2E7EE] bg-[#F8FAFC]">
                    <div className="flex items-center justify-between border-b border-[#E2E7EE] bg-white px-3.5 py-2">
                      <div className="flex items-center gap-2">
                        <span className="flex h-5 w-5 items-center justify-center rounded-full bg-purple-100 text-[10px] font-bold text-purple-700">
                          IT
                        </span>
                        <span className="text-[11px] font-semibold text-[#0B1628]">
                          Hold Q&amp;A Thread
                        </span>
                      </div>
                      <span
                        className={`rounded-full px-2 py-0.5 text-[10px] font-semibold ${isOnHold
                          ? 'bg-purple-100 text-purple-700'
                          : 'bg-emerald-50 text-emerald-700'
                          }`}
                      >
                        {isOnHold ? 'Awaiting Your Reply' : 'Resumed'}
                      </span>
                    </div>

                    <div className="max-h-64 space-y-2.5 overflow-y-auto p-4">
                      {threadMessages.length === 0 ? (
                        <p className="py-2 text-center text-[11px] text-[#64748B]">
                          IT Support placed this ticket on hold and requested more details.
                        </p>
                      ) : (
                        threadMessages.map((msg, idx) => {
                          const isUserMsg = msg.role === 'user'
                          return (
                            <div
                              key={idx}
                              className={`flex items-end gap-2 ${isUserMsg ? 'justify-end' : 'justify-start'
                                }`}
                            >
                              {!isUserMsg && (
                                <span className="flex h-6 w-6 shrink-0 items-center justify-center rounded-full bg-purple-600 text-[9px] font-bold text-white">
                                  IT
                                </span>
                              )}
                              <div
                                className={`max-w-[82%] rounded-2xl px-3 py-2 text-xs leading-relaxed ${isUserMsg
                                  ? 'rounded-br-sm bg-gradient-to-br from-[#0B1628] to-[#1B3A63] text-white'
                                  : 'rounded-bl-sm border border-purple-200 bg-white text-[#1E293B] shadow-2xs'
                                  }`}
                              >
                                <p
                                  className={`mb-0.5 text-[9.5px] font-semibold ${isUserMsg ? 'text-white/70' : 'text-purple-700'
                                    }`}
                                >
                                  {isUserMsg ? 'You' : 'IT Support'}
                                </p>
                                <p className="whitespace-pre-wrap">{msg.text}</p>
                                {msg.image_urls?.length > 0 && (
                                  <div className="mt-1.5 flex flex-wrap gap-1.5">
                                    {msg.image_urls.map((url, imgIdx) => (
                                      <a
                                        key={url}
                                        href={url}
                                        target="_blank"
                                        rel="noopener noreferrer"
                                        className="block overflow-hidden rounded-lg border border-white/20"
                                        title="Open full image"
                                      >
                                        <img
                                          src={url}
                                          alt={`Reply attachment ${imgIdx + 1}`}
                                          className="h-20 w-20 rounded-lg object-cover"
                                        />
                                      </a>
                                    ))}
                                  </div>
                                )}
                              </div>
                            </div>
                          )
                        })
                      )}
                    </div>

                    {isOnHold && (
                      <form
                        onSubmit={handleHoldReplySubmit}
                        className="border-t border-[#E2E7EE] bg-white p-2.5"
                      >
                        {holdImages.length > 0 && (
                          <div className="mb-2 flex flex-wrap gap-1.5">
                            {holdImages.map((item, idx) => (
                              <div
                                key={`${item.file.name}-${idx}`}
                                className="relative overflow-hidden rounded-lg border border-purple-200 bg-purple-50"
                              >
                                <img
                                  src={item.preview}
                                  alt={item.file.name}
                                  className="h-10 w-10 object-cover"
                                />
                                <button
                                  type="button"
                                  onClick={() => removeHoldImage(idx)}
                                  disabled={submittingHoldReply}
                                  aria-label={`Remove ${item.file.name}`}
                                  className="absolute top-0.5 right-0.5 flex h-4 w-4 items-center justify-center rounded-full bg-[#0B1628]/80 text-[8px] text-white hover:bg-red-600"
                                >
                                  ✕
                                </button>
                              </div>
                            ))}
                          </div>
                        )}
                        <div className="flex items-center gap-1.5 rounded-xl border border-purple-200 bg-[#F8FAFC] p-1 pl-2 transition focus-within:border-purple-500 focus-within:bg-white focus-within:ring-2 focus-within:ring-purple-500/15">
                          <label
                            title="Attach images (≤ 1 MB each)"
                            className="flex h-8 w-8 shrink-0 cursor-pointer items-center justify-center rounded-lg text-[#64748B] transition hover:bg-purple-100 hover:text-purple-700"
                          >
                            <svg className="h-4 w-4" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
                              <rect x="3" y="3" width="18" height="18" rx="3" />
                              <circle cx="8.5" cy="8.5" r="1.5" />
                              <path d="m21 15-5-5L5 21" />
                            </svg>
                            <input
                              type="file"
                              multiple
                              accept="image/png,image/jpeg,image/webp"
                              disabled={submittingHoldReply}
                              onChange={handleHoldImageChange}
                              className="hidden"
                            />
                          </label>
                          <input
                            id="hold-reply"
                            type="text"
                            maxLength={1000}
                            disabled={submittingHoldReply}
                            value={holdReply}
                            onChange={(e) => setHoldReply(e.target.value)}
                            placeholder="Type your reply or attach images..."
                            className="flex-1 bg-transparent py-1.5 text-xs text-[#0B1628] placeholder-[#94A3B8] outline-none disabled:opacity-60"
                          />
                          <button
                            type="submit"
                            disabled={submittingHoldReply || (!holdReply.trim() && holdImages.length === 0)}
                            className="inline-flex h-8 shrink-0 items-center justify-center rounded-lg bg-purple-600 px-3.5 text-xs font-semibold text-white transition hover:bg-purple-700 disabled:cursor-not-allowed disabled:opacity-40"
                          >
                            {submittingHoldReply ? 'Sending...' : 'Send'}
                          </button>
                        </div>
                        {holdReplyError && (
                          <p className="mt-1 px-1 text-[11px] font-medium text-red-600">
                            {holdReplyError}
                          </p>
                        )}
                      </form>
                    )}
                  </div>
                )}

                <div className="grid grid-cols-2 gap-2.5 text-xs">
                  <div className="rounded-xl border border-[#E2E7EE] bg-[#F5F7FA] p-2.5">
                    <p className="text-[10.5px] font-medium text-[#64748B]">Category</p>
                    <p className="mt-0.5 font-semibold text-[#0B1628]">{selectedTicket.category}</p>
                  </div>
                  <div className="rounded-xl border border-[#E2E7EE] bg-[#F5F7FA] p-2.5">
                    <p className="text-[10.5px] font-medium text-[#64748B]">Priority</p>
                    <span
                      className={`mt-0.5 inline-flex rounded-full border px-2 py-0.5 text-[10.5px] font-semibold ${PRIORITY_STYLES[selectedTicket.priority] ||
                        'border-[#E2E7EE] bg-white text-[#475D7A]'
                        }`}
                    >
                      {selectedTicket.priority}
                    </span>
                  </div>
                  <div className="rounded-xl border border-[#E2E7EE] bg-[#F5F7FA] p-2.5">
                    <p className="text-[10.5px] font-medium text-[#64748B]">Created</p>
                    <p className="mt-0.5 font-semibold text-[#0B1628]">
                      {formatDate(selectedTicket.created_at)}
                    </p>
                  </div>
                  <div className="rounded-xl border border-[#E2E7EE] bg-[#F5F7FA] p-2.5">
                    <p className="text-[10.5px] font-medium text-[#64748B]">Last Updated</p>
                    <p className="mt-0.5 font-semibold text-[#0B1628]">
                      {formatDate(selectedTicket.updated_at)}
                    </p>
                  </div>
                </div>
              </div>

              <div className="flex shrink-0 justify-end border-t border-[#E2E7EE] bg-[#F8FAFC] px-5 py-3">
                <button
                  type="button"
                  onClick={closeTicketModal}
                  className="rounded-lg bg-[#0B1628] px-5 py-2 text-xs font-semibold text-white transition hover:bg-[#1B3A63]"
                >
                  Close
                </button>
              </div>
            </div>
          </div>
        )
      })()}

      {unresolvedPopupOpen && (
        <div
          className="fixed inset-0 z-[60] flex items-center justify-center bg-[#07101F]/70 px-4 backdrop-blur-xs"
          role="dialog"
          aria-modal="true"
          aria-labelledby="unresolved-popup-title"
          onClick={() => setUnresolvedPopupOpen(false)}
        >
          <div
            className="w-full max-w-md overflow-hidden rounded-2xl border border-[#E2E7EE] bg-white shadow-2xl"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="border-b border-[#E2E7EE] bg-gradient-to-r from-[#07101F] via-[#0B1628] to-[#1B3A63] px-5 py-4 text-white">
              <h3 id="unresolved-popup-title" className="text-sm font-semibold">
                Issue Still Not Resolved?
              </h3>
            </div>
            <div className="p-5 text-xs leading-relaxed text-[#334155]">
              Please contact your <strong className="text-[#0B1628]">IT Administrator</strong> for
              further assistance, or create a new support ticket so our team can follow up.
            </div>
            <div className="flex items-center justify-end gap-2 border-t border-[#E2E7EE] bg-[#F8FAFC] px-5 py-3">
              <button
                type="button"
                onClick={() => setUnresolvedPopupOpen(false)}
                className="rounded-lg border border-[#CBD5E1] bg-white px-4 py-1.5 text-xs font-medium text-[#475D7A] transition hover:bg-[#F1F5F9]"
              >
                Close
              </button>
              <button
                type="button"
                onClick={() => {
                  setUnresolvedPopupOpen(false)
                  closeTicketModal()
                  setTicketModalOpen(true)
                }}
                className="inline-flex items-center gap-1 rounded-lg bg-[#0B1628] px-4 py-1.5 text-xs font-semibold text-white transition hover:bg-[#1B3A63]"
              >
                <span aria-hidden="true">+</span>
                <span>Create Ticket</span>
              </button>
            </div>
          </div>
        </div>
      )}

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
