import { useState } from 'react'

const STATUS_STYLES = {
  Open: 'border-[#1B3A63]/30 bg-white text-[#1B3A63]',
  'In Progress': 'border-[#1B3A63] bg-[#1B3A63] text-white',
  Resolved: 'border-[#0B1628] bg-[#0B1628] text-white',
}

const FILTER_OPTIONS = ['All', 'Open', 'In Progress', 'Resolved']

export function TicketListSection({ tickets, title = 'User Tickets' }) {
  const [statusFilter, setStatusFilter] = useState('All')

  const filteredTickets =
    statusFilter === 'All'
      ? tickets
      : tickets.filter((ticket) => ticket.status === statusFilter)

  return (
    <section className="rounded-2xl border border-[#E2E7EE] bg-white p-6 shadow-xs">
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
                <th className="px-4 py-3">Ticket ID</th>
                <th className="px-4 py-3">Subject</th>
                <th className="px-4 py-3">Category</th>
                <th className="px-4 py-3">Raised By</th>
                <th className="px-4 py-3">Status</th>
                <th className="px-4 py-3 text-right">Created</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[#E2E7EE] bg-white text-sm">
              {filteredTickets.map((ticket) => (
                <tr key={ticket.id} className="transition hover:bg-[#F5F7FA]/70">
                  <td className="px-4 py-3 font-mono text-xs font-semibold text-[#1B3A63]">
                    {ticket.id}
                  </td>
                  <td className="px-4 py-3 font-medium text-[#0B1628]">{ticket.subject}</td>
                  <td className="px-4 py-3 text-xs text-[#475D7A]">{ticket.category}</td>
                  <td className="px-4 py-3 text-xs text-[#475D7A]">{ticket.createdBy}</td>
                  <td className="px-4 py-3">
                    <span
                      className={`inline-flex rounded-full border px-2.5 py-0.5 text-xs font-medium ${
                        STATUS_STYLES[ticket.status] || 'border-[#E2E7EE] bg-[#F5F7FA] text-[#475D7A]'
                      }`}
                    >
                      {ticket.status}
                    </span>
                  </td>
                  <td className="px-4 py-3 text-right text-xs text-[#64748B]">
                    {ticket.createdAt}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </section>
  )
}
