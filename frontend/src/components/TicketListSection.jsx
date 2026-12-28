import { useState } from 'react'

const STATUS_OPTIONS = ['Open', 'In Progress', 'Resolved', 'Closed']
const FILTER_OPTIONS = ['All', ...STATUS_OPTIONS]

const STATUS_STYLES = {
  Open: 'border-[#1B3A63]/30 bg-white text-[#1B3A63]',
  'In Progress': 'border-[#1B3A63] bg-[#1B3A63] text-white',
  Resolved: 'border-[#0B1628] bg-[#0B1628] text-white',
  Closed: 'border-[#64748B]/40 bg-[#F5F7FA] text-[#475D7A]',
}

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

function buildUserTicketNumberMap(tickets) {
  const byUser = new Map()
  for (const ticket of tickets) {
    const key = ticket.created_by ?? ticket.created_by_username ?? 'unknown'
    if (!byUser.has(key)) byUser.set(key, [])
    byUser.get(key).push(ticket)
  }

  const numberMap = new Map()
  for (const list of byUser.values()) {
    const sorted = [...list].sort((a, b) => {
      const timeDiff = new Date(a.created_at) - new Date(b.created_at)
      return timeDiff !== 0 ? timeDiff : a.ticket_id - b.ticket_id
    })
    sorted.forEach((ticket, index) => {
      numberMap.set(ticket.ticket_id, index + 1)
    })
  }
  return numberMap
}

export function TicketListSection({
  tickets,
  title = 'User Tickets',
  isAdmin = false,
  updatingId = null,
  onUpdateStatus,
  onViewTicket,
}) {
  const [statusFilter, setStatusFilter] = useState('All')
  const userTicketNumbers = buildUserTicketNumberMap(tickets)

  const filteredTickets =
    statusFilter === 'All'
      ? tickets
      : tickets.filter((ticket) => ticket.status === statusFilter)

  return (
    <section className="rounded-2xl border border-[#E2E7EE] bg-white p-6 shadow-sm">
      <div className="mb-5 flex flex-wrap items-center justify-between gap-3">
        <div>
          <h2 className="text-lg font-semibold text-[#0B1628]">{title}</h2>
          <p className="text-xs text-[#475D7A]">
            Tickets submitted by users from the IT Helpdesk chat portal.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-1.5">
          {FILTER_OPTIONS.map((option) => {
            const active = statusFilter === option
            return (
              <button
                key={option}
                type="button"
                onClick={() => setStatusFilter(option)}
                className={`rounded-lg px-3 py-1.5 text-xs font-medium transition ${
                  active
                    ? 'bg-[#0B1628] text-white'
                    : 'border border-[#E2E7EE] bg-white text-[#475D7A] hover:border-[#C5D4E8] hover:text-[#0B1628]'
                }`}
              >
                {option}
              </button>
            )
          })}
        </div>
      </div>

      {filteredTickets.length === 0 ? (
        <div className="rounded-xl border border-dashed border-[#C5D4E8] px-6 py-10 text-center text-sm text-[#475D7A]">
          No tickets found for this status.
        </div>
      ) : (
        <div className="overflow-x-auto rounded-xl border border-[#E2E7EE]">
          <table className="min-w-full divide-y divide-[#E2E7EE] text-left">
            <thead className="bg-[#F5F7FA] text-[11px] font-semibold tracking-wider text-[#475D7A] uppercase">
              <tr>
                <th className="px-4 py-3">ID</th>
                <th className="px-4 py-3">Title</th>
                <th className="px-4 py-3">Category</th>
                <th className="px-4 py-3">Priority</th>
                <th className="px-4 py-3">Raised By</th>
                <th className="px-4 py-3">Status</th>
                <th className="px-4 py-3 text-right">Created</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[#E2E7EE] bg-white text-sm">
              {filteredTickets.map((ticket) => {
                const displayNumber = isAdmin
                  ? ticket.ticket_id
                  : (userTicketNumbers.get(ticket.ticket_id) ?? ticket.ticket_id)
                return (
                <tr
                  key={ticket.ticket_id}
                  onClick={() => onViewTicket?.({ ...ticket, display_ticket_number: displayNumber })}
                  className={`transition hover:bg-[#F5F7FA]/80 ${
                    onViewTicket ? 'cursor-pointer' : ''
                  }`}
                >
                  <td className="px-4 py-3 font-mono text-xs font-semibold text-[#1B3A63]">
                    #{displayNumber}
                  </td>
                  <td className="max-w-xs px-4 py-3">
                    <p className="truncate font-medium text-[#0B1628]" title={ticket.title}>
                      {ticket.title}
                    </p>
                    <p className="truncate text-xs text-[#64748B]" title={ticket.description}>
                      {ticket.description}
                    </p>
                  </td>
                  <td className="px-4 py-3 text-xs text-[#475D7A]">{ticket.category}</td>
                  <td className="px-4 py-3 text-xs">
                    <span
                      className={`inline-flex rounded-full border px-2.5 py-0.5 font-semibold ${
                        PRIORITY_STYLES[ticket.priority] ||
                        'border-[#E2E7EE] bg-[#F5F7FA] text-[#475D7A]'
                      }`}
                    >
                      {ticket.priority}
                    </span>
                  </td>
                  <td className="px-4 py-3 text-xs text-[#475D7A]">
                    {ticket.created_by_username}
                  </td>
                  <td
                    className="px-4 py-3"
                    onClick={(e) => {
                      if (isAdmin) e.stopPropagation()
                    }}
                  >
                    {isAdmin && onUpdateStatus ? (
                      <select
                        aria-label={`Update status for ticket #${ticket.ticket_id}`}
                        disabled={updatingId === ticket.ticket_id}
                        value={ticket.status}
                        onChange={(e) => onUpdateStatus(ticket.ticket_id, e.target.value)}
                        className="rounded-lg border border-[#C5D4E8] bg-white px-2.5 py-1 text-xs font-medium text-[#0B1628] outline-none transition focus:border-[#1B3A63] disabled:opacity-60"
                      >
                        {STATUS_OPTIONS.map((status) => (
                          <option key={status} value={status}>
                            {status}
                          </option>
                        ))}
                      </select>
                    ) : (
                      <span
                        className={`inline-flex rounded-full border px-2.5 py-0.5 text-xs font-medium ${
                          STATUS_STYLES[ticket.status] ||
                          'border-[#E2E7EE] bg-[#F5F7FA] text-[#475D7A]'
                        }`}
                      >
                        {ticket.status}
                      </span>
                    )}
                  </td>
                  <td className="px-4 py-3 text-right text-xs text-[#64748B]">
                    {formatDate(ticket.created_at)}
                  </td>
                </tr>
                )
              })}
            </tbody>
          </table>
        </div>
      )}
    </section>
  )
}
