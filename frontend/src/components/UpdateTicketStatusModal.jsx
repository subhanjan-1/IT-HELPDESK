import { useEffect, useState } from 'react'

const STATUS_OPTIONS = ['Open', 'In Progress', 'Resolved', 'Closed']

const STATUS_BUTTON_STYLES = {
  Open: {
    active: 'border-blue-600 bg-blue-600 text-white shadow-xs',
    idle: 'border-blue-200 bg-blue-50 text-blue-700 hover:border-blue-400',
  },
  'In Progress': {
    active: 'border-amber-500 bg-amber-500 text-white shadow-xs',
    idle: 'border-amber-200 bg-amber-50 text-amber-800 hover:border-amber-400',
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

export function UpdateTicketStatusModal({ ticket, onClose, onSave, submitting = false }) {
  const [status, setStatus] = useState(ticket?.status || 'Open')
  const [resolutionNotes, setResolutionNotes] = useState(ticket?.resolution_notes || '')
  const [error, setError] = useState('')

  useEffect(() => {
    if (!ticket) return
    setStatus(ticket.status || 'Open')
    setResolutionNotes(ticket.resolution_notes || '')
    setError('')
  }, [ticket])

  if (!ticket) return null

  const handleSubmit = async (e) => {
    e.preventDefault()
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
      className="fixed inset-0 z-50 flex items-center justify-center bg-[#07101F]/70 px-4 backdrop-blur-xs"
      role="dialog"
      aria-modal="true"
      aria-labelledby="update-status-title"
    >
      <div className="w-full max-w-md rounded-2xl border border-[#E2E7EE] bg-white p-6 shadow-2xl">
        <div className="mb-4 flex items-start justify-between gap-4">
          <div className="min-w-0">
            <p className="font-mono text-xs font-semibold text-[#1B3A63]">
              Ticket #{ticket.ticket_id}
            </p>
            <h2
              id="update-status-title"
              className="mt-0.5 truncate text-lg font-semibold text-[#0B1628]"
              title={ticket.title}
            >
              Update Ticket Status
            </h2>
            <p className="mt-0.5 truncate text-xs text-[#475D7A]" title={ticket.title}>
              {ticket.title}
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            disabled={submitting}
            aria-label="Close modal"
            className="rounded-lg px-2 py-1 text-sm text-[#475D7A] transition hover:bg-[#F5F7FA] hover:text-[#0B1628] disabled:opacity-60"
          >
            ✕
          </button>
        </div>

        <div className="mb-3 flex flex-wrap items-center gap-2 rounded-xl border border-[#E2E7EE] bg-[#F5F7FA] px-3 py-2 text-xs text-[#475D7A]">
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

        <div className="mb-4 rounded-xl border border-[#E2E7EE] bg-[#F8FAFC] px-3 py-2.5">
          <p className="mb-1 text-[10px] font-semibold tracking-wider text-[#64748B] uppercase">
            Issue Description
          </p>
          <p className="max-h-28 overflow-y-auto whitespace-pre-wrap text-xs leading-relaxed text-[#1E293B]">
            {ticket.description || 'No description provided.'}
          </p>
        </div>

        <form onSubmit={handleSubmit} className="space-y-4">
          {error && (
            <div className="rounded-lg border border-red-200 bg-red-50 px-3 py-2 text-xs font-medium text-red-700">
              {error}
            </div>
          )}

          <div>
            <p className="mb-2 text-xs font-semibold text-[#0B1628]">Select Status</p>
            <div className="grid grid-cols-2 gap-2">
              {STATUS_OPTIONS.map((option) => {
                const isSelected = status === option
                const styles = STATUS_BUTTON_STYLES[option]
                return (
                  <button
                    key={option}
                    type="button"
                    disabled={submitting}
                    onClick={() => setStatus(option)}
                    className={`rounded-xl border px-3 py-2 text-xs font-semibold transition disabled:opacity-60 ${
                      isSelected ? styles.active : styles.idle
                    }`}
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
              rows={4}
              maxLength={1000}
              disabled={submitting}
              value={resolutionNotes}
              onChange={(e) => setResolutionNotes(e.target.value)}
              placeholder="Add an update, action taken, or resolution note..."
              className="w-full rounded-lg border border-[#E2E7EE] bg-white px-3 py-2 text-sm text-[#0B1628] outline-none transition focus:border-[#1B3A63] disabled:opacity-60"
            />
            <p className="mt-1 text-right text-[11px] text-[#64748B]">
              {resolutionNotes.length}/1000
            </p>
          </div>

          <div className="flex items-center justify-end gap-2 pt-1">
            <button
              type="button"
              onClick={onClose}
              disabled={submitting}
              className="rounded-lg border border-[#E2E7EE] bg-white px-4 py-2 text-xs font-medium text-[#475D7A] transition hover:bg-[#F5F7FA] hover:text-[#0B1628] disabled:opacity-60"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={submitting}
              className="rounded-lg bg-[#1B3A63] px-5 py-2 text-xs font-semibold text-white transition hover:bg-[#142D4F] disabled:opacity-60"
            >
              {submitting ? 'Saving...' : 'Done'}
            </button>
          </div>
        </form>
      </div>
    </div>
  )
}
