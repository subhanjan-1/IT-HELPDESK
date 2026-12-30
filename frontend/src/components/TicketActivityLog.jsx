import { useEffect, useState } from 'react'
import { useAuth } from '../context/AuthContext'

const API_BASE_URL = (import.meta.env.VITE_API_BASE_URL || 'http://127.0.0.1:8081').replace(
  /\/+$/,
  ''
)

const DOT_COLORS = {
  Open: 'bg-blue-600',
  'In Progress': 'bg-amber-500',
  Hold: 'bg-purple-600',
  Resolved: 'bg-emerald-600',
  Closed: 'bg-slate-600',
}

const BADGE_COLORS = {
  Open: 'border-blue-200 bg-blue-50 text-blue-700',
  'In Progress': 'border-amber-200 bg-amber-50 text-amber-800',
  Hold: 'border-purple-200 bg-purple-50 text-purple-700',
  Resolved: 'border-emerald-200 bg-emerald-50 text-emerald-700',
  Closed: 'border-slate-300 bg-slate-100 text-slate-700',
}

function formatLogTime(value) {
  if (!value) return ''
  const date = new Date(value)
  return Number.isNaN(date.getTime()) ? String(value) : date.toLocaleString()
}

export function TicketLogsModal({ ticket, onClose }) {
  const { token } = useAuth()
  const [logs, setLogs] = useState([])
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')

  useEffect(() => {
    if (!ticket?.ticket_id || !token) return
    let cancelled = false

    const fetchLogs = async () => {
      setLoading(true)
      setError('')
      try {
        const res = await fetch(`${API_BASE_URL}/tickets/${ticket.ticket_id}/logs`, {
          headers: { Authorization: `Bearer ${token}` },
        })
        const body = await res.json().catch(() => ({}))
        if (!res.ok) {
          throw new Error(body?.detail || body?.message || 'Failed to load logs.')
        }
        if (cancelled) return
        const rows = Array.isArray(body?.data) ? body.data : []
        setLogs(
          rows.map((log) => ({
            id: log.log_id,
            from: log.from_status,
            to: log.to_status,
            actor: log.changed_by_username || 'System',
            note: log.note,
            timestamp: log.created_at,
          }))
        )
      } catch (err) {
        if (!cancelled) setError(err.message || 'Failed to load logs.')
      } finally {
        if (!cancelled) setLoading(false)
      }
    }

    fetchLogs()
    return () => {
      cancelled = true
    }
  }, [ticket?.ticket_id, token])

  useEffect(() => {
    if (!ticket) return
    const handleKey = (e) => {
      if (e.key === 'Escape') onClose()
    }
    document.addEventListener('keydown', handleKey)
    return () => document.removeEventListener('keydown', handleKey)
  }, [ticket, onClose])

  if (!ticket) return null

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-[#07101F]/75 px-4 py-6 backdrop-blur-sm"
      role="dialog"
      aria-modal="true"
      aria-labelledby="ticket-logs-title"
      onClick={onClose}
    >
      <div
        className="flex max-h-[90vh] w-full max-w-2xl flex-col overflow-hidden rounded-2xl border border-white/15 bg-white shadow-2xl"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex shrink-0 items-start justify-between gap-4 bg-gradient-to-r from-[#07101F] via-[#0B1628] to-[#1B3A63] px-5 py-4 text-white">
          <div className="min-w-0">
            <p className="font-mono text-xs text-[#94A3B8]">
              Ticket #{ticket.display_ticket_number ?? ticket.ticket_id}
            </p>
            <h3 id="ticket-logs-title" className="mt-0.5 text-base font-semibold leading-snug">
              Status Activity Logs
            </h3>
            <p className="mt-0.5 truncate text-xs text-[#CBD5E1]" title={ticket.title}>
              {ticket.title}
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close logs popup"
            className="rounded-lg px-2 py-1 text-sm text-[#CBD5E1] transition hover:bg-white/10 hover:text-white"
          >
            ✕
          </button>
        </div>

        <div className="flex-1 overflow-y-auto bg-[#F8FAFC] p-5">
          {loading ? (
            <p className="py-8 text-center text-xs text-[#64748B]">Loading status logs...</p>
          ) : error ? (
            <p className="rounded-xl border border-red-200 bg-red-50 px-3 py-2 text-xs text-red-700">
              {error}
            </p>
          ) : logs.length === 0 ? (
            <div className="rounded-xl border border-dashed border-[#CBD5E1] bg-white px-4 py-8 text-center">
              <p className="text-xs font-medium text-[#475D7A]">No status logs recorded yet.</p>
              <p className="mt-1 text-[11px] text-[#94A3B8]">
                Future status updates will appear here step by step.
              </p>
            </div>
          ) : (
            <ol className="space-y-3">
              {logs.map((log, index) => (
                <li key={log.id || index} className="relative flex gap-3 text-xs">
                  <div className="flex flex-col items-center">
                    <span
                      className={`mt-2 h-3 w-3 shrink-0 rounded-full ring-4 ring-white ${DOT_COLORS[log.to] || 'bg-[#1B3A63]'
                        }`}
                    />
                    {index < logs.length - 1 && (
                      <span className="mt-1 w-0.5 flex-1 rounded-full bg-[#CBD5E1]" />
                    )}
                  </div>

                  <div className="min-w-0 flex-1 rounded-xl border border-[#E2E7EE] bg-white p-3 shadow-2xs">
                    <div className="flex flex-wrap items-center gap-1.5">
                      {log.from ? (
                        <>
                          <span
                            className={`inline-flex rounded-full border px-2 py-0.5 text-[10px] font-semibold ${BADGE_COLORS[log.from] || 'border-[#E2E7EE] bg-white text-[#475D7A]'
                              }`}
                          >
                            {log.from}
                          </span>
                          <span className="text-[11px] font-semibold text-[#64748B]">→</span>
                        </>
                      ) : (
                        <span className="text-[10.5px] font-medium text-[#64748B]">Created as</span>
                      )}
                      <span
                        className={`inline-flex rounded-full border px-2 py-0.5 text-[10px] font-semibold ${BADGE_COLORS[log.to] || 'border-[#E2E7EE] bg-white text-[#475D7A]'
                          }`}
                      >
                        {log.to}
                      </span>
                    </div>

                    {log.note && (
                      <p className="mt-1.5 whitespace-pre-wrap text-[11.5px] leading-relaxed text-[#334155]">
                        {log.note}
                      </p>
                    )}

                    <p className="mt-1.5 text-[10.5px] text-[#64748B]">
                      {log.actor} · {formatLogTime(log.timestamp)}
                    </p>
                  </div>
                </li>
              ))}
            </ol>
          )}
        </div>

        <div className="flex shrink-0 items-center justify-between border-t border-[#E2E7EE] bg-white px-5 py-3">
          <span className="text-[11px] text-[#64748B]">
            {loading ? '' : `${logs.length} ${logs.length === 1 ? 'entry' : 'entries'}`}
          </span>
          <button
            type="button"
            onClick={onClose}
            className="rounded-lg bg-[#0B1628] px-4 py-1.5 text-xs font-semibold text-white transition hover:bg-[#1B3A63]"
          >
            Close
          </button>
        </div>
      </div>
    </div>
  )
}
