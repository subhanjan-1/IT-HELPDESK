import { useEffect, useState } from 'react'
import { parseImageUrls } from '../utils/ticketImages'

const STATUS_OPTIONS = ['Open', 'In Progress', 'Hold', 'Resolved', 'Closed']

const STATUS_BUTTON_STYLES = {
  Open: {
    active: 'border-blue-600 bg-blue-600 text-white shadow-xs',
    idle: 'border-blue-200 bg-blue-50 text-blue-700 hover:border-blue-400',
  },
  'In Progress': {
    active: 'border-amber-500 bg-amber-500 text-white shadow-xs',
    idle: 'border-amber-200 bg-amber-50 text-amber-800 hover:border-amber-400',
  },
  Hold: {
    active: 'border-purple-600 bg-purple-600 text-white shadow-xs',
    idle: 'border-purple-200 bg-purple-50 text-purple-700 hover:border-purple-400',
  },
  Resolved: {
    active: 'border-emerald-600 bg-emerald-600 text-white shadow-xs',
    idle: 'border-emerald-200 bg-emerald-50 text-emerald-700 hover:border-emerald-400',
  },
  Closed: {
    active: 'border-slate-600 bg-slate-600 text-white shadow-xs',
    idle: 'border-slate-300 bg-slate-100 text-slate-700 hover:border-slate-400',
  },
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

export function UpdateTicketStatusModal({ ticket, onClose, onSave, submitting = false }) {
  const [status, setStatus] = useState(ticket?.status || 'Open')
  const [resolutionNotes, setResolutionNotes] = useState(ticket?.resolution_notes || '')
  const [showRefFiles, setShowRefFiles] = useState(false)
  const [error, setError] = useState('')

  useEffect(() => {
    if (!ticket) return
    setStatus(ticket.status || 'Open')
    setResolutionNotes(ticket.resolution_notes || '')
    setShowRefFiles(false)
    setError('')
  }, [ticket])

  if (!ticket) return null

  const {
    original: originalDescription,
    messages: parsedMessages,
    attachments: parsedAttachments,
  } = parseTicketThread(ticket.description)
  const referenceImages = Array.from(
    new Set(
      [
        ...parseImageUrls(ticket.image_url),
        ...parsedAttachments,
        ...parsedMessages.flatMap((m) => m.image_urls || []),
      ].filter(Boolean)
    )
  )
  const threadMessages = [...parsedMessages]
  if (ticket.status === 'Hold' && ticket.resolution_notes?.trim()) {
    const note = ticket.resolution_notes.trim()
    const lastMsg = threadMessages[threadMessages.length - 1]
    if (!lastMsg || lastMsg.role !== 'admin' || lastMsg.text !== note) {
      threadMessages.push({ role: 'admin', text: note })
    }
  }
  const hasHoldThread = ticket.status === 'Hold' || threadMessages.length > 0
  const isClosed = ticket.status === 'Closed'

  const handleSubmit = async (e) => {
    e.preventDefault()
    if (isClosed) {
      onClose()
      return
    }
    setError('')
    try {
      await onSave(ticket.ticket_id, status, resolutionNotes.trim() || null)
      onClose()
    } catch (err) {
      setError(err.message || 'Failed to update ticket.')
    }
  }

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-[#07101F]/70 px-4 py-6 backdrop-blur-xs"
      role="dialog"
      aria-modal="true"
      aria-labelledby="update-status-title"
    >
      <div className="flex max-h-[94vh] w-full max-w-2xl flex-col overflow-hidden rounded-2xl border border-[#E2E7EE] bg-white shadow-2xl">
        <div className="flex shrink-0 items-start justify-between gap-4 border-b border-[#E2E7EE] px-5 py-3">
          <div className="min-w-0">
            <div className="flex items-center gap-2">
              <span className="font-mono text-[11px] font-semibold text-[#1B3A63]">
                Ticket #{ticket.ticket_id}
              </span>
              <span className="text-[#CBD5E1]">·</span>
              <h2
                id="update-status-title"
                className="truncate text-sm font-semibold text-[#0B1628]"
                title={ticket.title}
              >
                Update Ticket Status
              </h2>
            </div>
            <p className="mt-0.5 truncate text-[11.5px] text-[#475D7A]" title={ticket.title}>
              {ticket.title}
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            disabled={submitting}
            aria-label="Close modal"
            className="rounded-lg px-2 py-0.5 text-sm text-[#475D7A] transition hover:bg-[#F5F7FA] hover:text-[#0B1628] disabled:opacity-60"
          >
            ✕
          </button>
        </div>

        <div className="flex-1 overflow-y-auto px-5 py-3">
          <div className="mb-2.5 flex flex-wrap items-center gap-2 rounded-lg border border-[#E2E7EE] bg-[#F5F7FA] px-3 py-1.5 text-[11.5px] text-[#475D7A]">
            <span>
              <strong className="text-[#0B1628]">Category:</strong> {ticket.category}
            </span>
            <span>•</span>
            <span>
              <strong className="text-[#0B1628]">Priority:</strong> {ticket.priority}
            </span>
            <span>•</span>
            <span>
              <strong className="text-[#0B1628]">By:</strong> {ticket.created_by_username}
            </span>
          </div>

          {ticket.status === 'Resolved' && ticket.resolved_at && (
            <div className="mb-2.5 flex items-center gap-2 rounded-lg border border-emerald-200 bg-emerald-50 px-3 py-1.5 text-[11px] font-medium text-emerald-800">
              <span className="h-1.5 w-1.5 rounded-full bg-emerald-600" />
              <span>
                Resolved on {new Date(ticket.resolved_at).toLocaleString()} · Will auto-close automatically.
              </span>
            </div>
          )}

          <div className="mb-2.5 rounded-lg border border-[#E2E7EE] bg-[#F8FAFC] px-3 py-2">
            <div className="mb-1 flex items-center justify-between gap-2">
              <p className="text-[10px] font-semibold tracking-wider text-[#64748B] uppercase">
                Issue Description
              </p>
              {referenceImages.length > 0 && (
                <button
                  type="button"
                  onClick={() => setShowRefFiles((prev) => !prev)}
                  className="inline-flex items-center gap-1 rounded-md border border-[#C5D4E8] bg-white px-2 py-0.5 text-[10.5px] font-semibold text-[#1B3A63] transition hover:border-[#1B3A63] hover:bg-[#F1F5F9]"
                >
                  <svg
                    className="h-3 w-3"
                    viewBox="0 0 24 24"
                    fill="none"
                    stroke="currentColor"
                    strokeWidth="2"
                    aria-hidden="true"
                  >
                    <rect x="3" y="3" width="18" height="18" rx="3" />
                    <circle cx="8.5" cy="8.5" r="1.5" />
                    <path d="m21 15-5-5L5 21" />
                  </svg>
                  <span>Reference Files ({referenceImages.length})</span>
                  <span aria-hidden="true" className="text-[9px]">
                    {showRefFiles ? '▲' : '▼'}
                  </span>
                </button>
              )}
            </div>
            <p className="max-h-20 overflow-y-auto whitespace-pre-wrap text-[11.5px] leading-snug text-[#1E293B]">
              {originalDescription}
            </p>
            {showRefFiles && referenceImages.length > 0 && (
              <div className="mt-2.5 space-y-2 border-t border-[#E2E7EE] pt-2.5">
                {referenceImages.map((url, idx) => (
                  <div
                    key={url}
                    className="flex items-center gap-2.5 rounded-lg border border-[#E2E7EE] bg-white p-2"
                  >
                    <a
                      href={url}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="shrink-0 overflow-hidden rounded-md border border-[#E2E7EE]"
                    >
                      <img
                        src={url}
                        alt={`Reference file ${idx + 1}`}
                        className="h-14 w-14 object-cover"
                      />
                    </a>
                    <div className="min-w-0 flex-1">
                      <p className="text-[11px] font-semibold text-[#0B1628]">
                        Reference Image {idx + 1}
                      </p>
                      <a
                        href={url}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="block truncate text-[10.5px] font-medium text-[#1B3A63] underline decoration-[#1B3A63]/30 underline-offset-2 hover:decoration-[#1B3A63]"
                      >
                        Open full image ↗
                      </a>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>

          {hasHoldThread && (
            <div className="mb-4 overflow-hidden rounded-2xl border border-[#E2E7EE] bg-[#F8FAFC]">
              <div className="flex items-center justify-between border-b border-[#E2E7EE] bg-white px-3.5 py-2">
                <div className="flex items-center gap-2">
                  <span className="flex h-5 w-5 items-center justify-center rounded-full bg-purple-100 text-[10px] font-bold text-purple-700">
                    Q
                  </span>
                  <span className="text-[11px] font-semibold text-[#0B1628]">
                    Hold Q&amp;A Thread
                  </span>
                </div>
                <span
                  className={`rounded-full px-2 py-0.5 text-[10px] font-semibold ${ticket.status === 'Hold'
                    ? 'bg-purple-100 text-purple-700'
                    : 'bg-emerald-50 text-emerald-700'
                    }`}
                >
                  {ticket.status === 'Hold' ? 'Awaiting User Reply' : 'Resumed'}
                </span>
              </div>

              <div className="max-h-40 space-y-2 overflow-y-auto p-2.5">
                {threadMessages.length === 0 ? (
                  <p className="py-1 text-center text-[11px] text-[#64748B]">
                    No hold messages yet.
                  </p>
                ) : (
                  threadMessages.map((msg, idx) => {
                    const isAdminMsg = msg.role === 'admin'
                    return (
                      <div
                        key={idx}
                        className={`flex items-end gap-2 ${isAdminMsg ? 'justify-end' : 'justify-start'
                          }`}
                      >
                        {!isAdminMsg && (
                          <span className="flex h-6 w-6 shrink-0 items-center justify-center rounded-full bg-[#1B3A63] text-[9px] font-bold text-white">
                            U
                          </span>
                        )}
                        <div
                          className={`max-w-[82%] rounded-2xl px-3 py-2 text-xs leading-relaxed ${isAdminMsg
                            ? 'rounded-br-sm bg-purple-600 text-white'
                            : 'rounded-bl-sm border border-[#CBD5E1] bg-white text-[#1E293B] shadow-2xs'
                            }`}
                        >
                          <p
                            className={`mb-0.5 text-[9.5px] font-semibold ${isAdminMsg ? 'text-white/80' : 'text-[#1B3A63]'
                              }`}
                          >
                            {isAdminMsg ? 'IT Support (Admin)' : ticket.created_by_username || 'User'}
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
                                  className="block overflow-hidden rounded-lg border border-[#CBD5E1]"
                                  title="Open full image"
                                >
                                  <img
                                    src={url}
                                    alt={`User attachment ${imgIdx + 1}`}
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
            </div>
          )}

          <form id="update-ticket-form" onSubmit={handleSubmit} className="space-y-2.5">
            {error && (
              <div className="rounded-lg border border-red-200 bg-red-50 px-3 py-2 text-xs font-medium text-red-700">
                {error}
              </div>
            )}

            <div>
              <p className="mb-2 text-xs font-semibold text-[#0B1628]">Select Status</p>
              {isClosed && (
                <div className="mb-2 rounded-lg border border-slate-300 bg-slate-100 px-3 py-1.5 text-[11px] font-medium text-slate-700">
                  This ticket is closed and cannot be moved back to a previous stage.
                </div>
              )}
              <div className="grid grid-cols-2 gap-1.5 sm:grid-cols-5">
                {STATUS_OPTIONS.map((option) => {
                  const isSelected = status === option
                  const styles = STATUS_BUTTON_STYLES[option]
                  const locked = isClosed && option !== 'Closed'
                  return (
                    <button
                      key={option}
                      type="button"
                      disabled={submitting || isClosed}
                      onClick={() => {
                        if (!isClosed) setStatus(option)
                      }}
                      className={`whitespace-nowrap rounded-lg border px-2 py-1.5 text-[11px] font-semibold transition disabled:cursor-not-allowed ${
                        locked ? 'opacity-40' : 'disabled:opacity-60'
                      } ${isSelected ? styles.active : styles.idle}`}
                    >
                      {option}
                    </button>
                  )
                })}
              </div>
            </div>

            <div>
              <label
                htmlFor="resolution-notes"
                className="mb-1 block text-xs font-semibold text-[#0B1628]"
              >
                Description / Resolution Notes <span className="font-normal text-[#64748B]">(optional)</span>
              </label>
              <textarea
                id="resolution-notes"
                rows={2}
                maxLength={1000}
                disabled={submitting || isClosed}
                value={resolutionNotes}
                onChange={(e) => setResolutionNotes(e.target.value)}
                placeholder={isClosed ? 'No further edits allowed on closed tickets.' : 'Add an update, action taken, or resolution note...'}
                className="w-full rounded-lg border border-[#E2E7EE] bg-white px-3 py-1.5 text-xs text-[#0B1628] outline-none transition focus:border-[#1B3A63] disabled:cursor-not-allowed disabled:bg-slate-50 disabled:opacity-70"
              />
              <p className="mt-0.5 text-right text-[10px] text-[#64748B]">
                {resolutionNotes.length}/1000
              </p>
            </div>

          </form>
        </div>

        <div className="flex shrink-0 items-center justify-end gap-2 border-t border-[#E2E7EE] bg-[#F8FAFC] px-5 py-2.5">
          <button
            type="button"
            onClick={onClose}
            disabled={submitting}
            className={`rounded-lg px-4 py-2 text-xs font-semibold transition disabled:opacity-60 ${
              isClosed
                ? 'bg-[#0B1628] text-white hover:bg-[#1B3A63]'
                : 'border border-[#E2E7EE] bg-white font-medium text-[#475D7A] hover:bg-[#F5F7FA] hover:text-[#0B1628]'
            }`}
          >
            {isClosed ? 'Close' : 'Cancel'}
          </button>
          {!isClosed && (
            <button
              type="submit"
              form="update-ticket-form"
              disabled={submitting}
              className="rounded-lg bg-[#1B3A63] px-5 py-2 text-xs font-semibold text-white transition hover:bg-[#142D4F] disabled:opacity-60"
            >
              {submitting ? 'Saving...' : 'Done'}
            </button>
          )}
        </div>
      </div>
    </div>
  )
}
