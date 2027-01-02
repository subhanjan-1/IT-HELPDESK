import { useEffect, useRef, useState } from 'react'
import { TicketLogsModal } from './TicketActivityLog'

const STATUS_OPTIONS = ['Open', 'In Progress', 'Hold', 'Resolved', 'Closed']
const FILTER_OPTIONS = ['All', ...STATUS_OPTIONS]
const PRIORITY_OPTIONS = ['All', 'High', 'Medium', 'Low']
const CATEGORY_OPTIONS = ['All', 'Hardware', 'Software', 'Network', 'Other']

const STATUS_STYLES = {
  Open: 'border-blue-300 bg-blue-50 text-blue-700',
  'In Progress': 'border-amber-300 bg-amber-50 text-amber-800',
  Hold: 'border-purple-300 bg-purple-50 text-purple-700',
  Resolved: 'border-emerald-300 bg-emerald-50 text-emerald-700',
  Closed: 'border-slate-300 bg-slate-100 text-slate-700',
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

const PRIORITY_DOTS = {
  High: 'bg-red-500',
  Medium: 'bg-orange-500',
  Low: 'bg-emerald-500',
}

const STATUS_DOTS = {
  Open: 'bg-blue-500',
  'In Progress': 'bg-amber-500',
  Hold: 'bg-purple-500',
  Resolved: 'bg-emerald-500',
  Closed: 'bg-slate-400',
}

const PAGE_SIZE_OPTIONS = [5, 10, 20]

const STATUS_RANK = {
  Open: 1,
  'In Progress': 2,
  Hold: 3,
  Resolved: 4,
  Closed: 5,
}

const PRIORITY_RANK = {
  Low: 1,
  Medium: 2,
  High: 3,
}

function SortIndicator({ active, order }) {
  return (
    <span
      aria-hidden="true"
      className={`ml-1 inline-flex text-[10px] leading-none ${active ? 'text-[#0B1628]' : 'text-[#94A3B8]'
        }`}
    >
      {active ? (order === 'asc' ? '↑' : '↓') : '↕'}
    </span>
  )
}

export function TicketListSection({
  tickets,
  title = 'User Tickets',
  isAdmin = false,
  updatingId = null,
  sortBy: controlledSortBy,
  sortOrder: controlledSortOrder,
  onSortChange,
  raisedByFilter = 'All',
  raisedByOptions = [],
  onRaisedByChange,
  onEditStatus,
  onViewTicket,
}) {
  const [statusFilter, setStatusFilter] = useState('All')
  const [priorityFilter, setPriorityFilter] = useState('All')
  const [categoryFilter, setCategoryFilter] = useState('All')
  const [filterOpen, setFilterOpen] = useState(false)
  const [activeFilterTab, setActiveFilterTab] = useState('status')
  const [currentPage, setCurrentPage] = useState(1)
  const [pageSize, setPageSize] = useState(5)
  const [localSortBy, setLocalSortBy] = useState('created_at')
  const [localSortOrder, setLocalSortOrder] = useState('desc')
  const [logsTicket, setLogsTicket] = useState(null)
  const filterRef = useRef(null)
  const userTicketNumbers = buildUserTicketNumberMap(tickets)

  const sortBy = controlledSortBy ?? localSortBy
  const sortOrder = controlledSortOrder ?? localSortOrder

  const handleSort = (column) => {
    const nextOrder = sortBy === column ? (sortOrder === 'asc' ? 'desc' : 'asc') : 'asc'
    setCurrentPage(1)
    if (onSortChange) {
      onSortChange(column, nextOrder)
    } else {
      setLocalSortBy(column)
      setLocalSortOrder(nextOrder)
    }
  }

  useEffect(() => {
    if (!filterOpen) return
    const handleClickOutside = (e) => {
      if (filterRef.current && !filterRef.current.contains(e.target)) {
        setFilterOpen(false)
      }
    }
    const handleKeyDown = (e) => {
      if (e.key === 'Escape') setFilterOpen(false)
    }
    document.addEventListener('mousedown', handleClickOutside)
    document.addEventListener('keydown', handleKeyDown)
    return () => {
      document.removeEventListener('mousedown', handleClickOutside)
      document.removeEventListener('keydown', handleKeyDown)
    }
  }, [filterOpen])

  const selectedRaisedByLabel =
    raisedByOptions.find((u) => String(u.value) === String(raisedByFilter))?.label ||
    `User #${raisedByFilter}`

  const activeFilters = [
    statusFilter !== 'All' && { key: 'status', label: `Status: ${statusFilter}`, clear: () => { setStatusFilter('All'); setCurrentPage(1) } },
    priorityFilter !== 'All' && { key: 'priority', label: `Priority: ${priorityFilter}`, clear: () => { setPriorityFilter('All'); setCurrentPage(1) } },
    categoryFilter !== 'All' && { key: 'category', label: `Category: ${categoryFilter}`, clear: () => { setCategoryFilter('All'); setCurrentPage(1) } },
    isAdmin && raisedByFilter !== 'All' && {
      key: 'raised_by',
      label: `Raised By: ${selectedRaisedByLabel}`,
      clear: () => { onRaisedByChange?.('All'); setCurrentPage(1) },
    },
  ].filter(Boolean)

  const hasActiveFilters = activeFilters.length > 0

  const resetFilters = () => {
    setStatusFilter('All')
    setPriorityFilter('All')
    setCategoryFilter('All')
    if (isAdmin && onRaisedByChange) onRaisedByChange('All')
    setCurrentPage(1)
  }

  const filterGroups = [
    {
      key: 'status',
      label: 'Status',
      value: statusFilter,
      onChange: (val) => { setStatusFilter(val); setCurrentPage(1) },
      options: FILTER_OPTIONS,
      allLabel: 'All Statuses',
      dots: STATUS_DOTS,
    },
    {
      key: 'priority',
      label: 'Priority',
      value: priorityFilter,
      onChange: (val) => { setPriorityFilter(val); setCurrentPage(1) },
      options: PRIORITY_OPTIONS,
      allLabel: 'All Priorities',
      dots: PRIORITY_DOTS,
    },
    {
      key: 'category',
      label: 'Category',
      value: categoryFilter,
      onChange: (val) => { setCategoryFilter(val); setCurrentPage(1) },
      options: CATEGORY_OPTIONS,
      allLabel: 'All Categories',
      dots: null,
    },
    ...(isAdmin && raisedByOptions.length > 0
      ? [
        {
          key: 'raised_by',
          label: 'Raised By',
          value: String(raisedByFilter),
          onChange: (val) => { onRaisedByChange?.(val); setCurrentPage(1) },
          options: ['All', ...raisedByOptions.map((u) => String(u.value))],
          optionLabels: Object.fromEntries(
            raisedByOptions.map((u) => [String(u.value), u.label])
          ),
          allLabel: 'All Users',
          dots: null,
        },
      ]
      : []),
  ]

  const currentGroup = filterGroups.find((g) => g.key === activeFilterTab) || filterGroups[0]

  const filteredTickets = tickets.filter((ticket) => {
    const matchesStatus = statusFilter === 'All' || ticket.status === statusFilter
    const matchesPriority = priorityFilter === 'All' || ticket.priority === priorityFilter
    const matchesCategory = categoryFilter === 'All' || ticket.category === categoryFilter
    return matchesStatus && matchesPriority && matchesCategory
  })

  const sortedTickets = onSortChange
    ? filteredTickets
    : [...filteredTickets].sort((a, b) => {
      let cmp = 0
      if (sortBy === 'ticket_id') {
        cmp = a.ticket_id - b.ticket_id
      } else if (sortBy === 'status') {
        cmp = (STATUS_RANK[a.status] ?? 6) - (STATUS_RANK[b.status] ?? 6)
      } else if (sortBy === 'priority') {
        cmp = (PRIORITY_RANK[a.priority] ?? 4) - (PRIORITY_RANK[b.priority] ?? 4)
      } else {
        cmp = new Date(a.created_at) - new Date(b.created_at)
      }
      if (cmp === 0) cmp = a.ticket_id - b.ticket_id
      return sortOrder === 'asc' ? cmp : -cmp
    })

  const totalPages = Math.max(1, Math.ceil(sortedTickets.length / pageSize))
  const safePage = Math.min(currentPage, totalPages)
  const startIndex = (safePage - 1) * pageSize
  const paginatedTickets = sortedTickets.slice(startIndex, startIndex + pageSize)
  const rangeStart = sortedTickets.length === 0 ? 0 : startIndex + 1
  const rangeEnd = Math.min(startIndex + pageSize, sortedTickets.length)

  return (
    <section className="rounded-2xl border border-[#E2E7EE] bg-white p-6 shadow-sm">
      <div className="mb-4 flex flex-wrap items-start justify-between gap-3">
        <div>
          <div className="flex items-center gap-2.5">
            <h2 className="text-lg font-semibold text-[#0B1628]">{title}</h2>
            <span className="rounded-full border border-[#E2E7EE] bg-[#F8FAFC] px-2.5 py-0.5 text-[11px] font-semibold text-[#475D7A]">
              {filteredTickets.length} / {tickets.length}
            </span>
          </div>
          <p className="mt-0.5 text-xs text-[#475D7A]">
            Tickets submitted by users from the IT Helpdesk chat portal.
          </p>
        </div>

        <div className="flex flex-wrap items-center justify-end gap-2">
          {activeFilters.map((chip) => (
            <button
              key={chip.key}
              type="button"
              onClick={chip.clear}
              className="inline-flex items-center gap-1 rounded-full border border-[#C5D4E8] bg-[#F1F5F9] px-2.5 py-1 text-[11px] font-semibold text-[#1B3A63] transition hover:bg-[#E2E8F0]"
              title="Remove filter"
            >
              <span>{chip.label}</span>
              <span aria-hidden="true" className="text-[10px] opacity-70">
                ✕
              </span>
            </button>
          ))}

          <div className="relative" ref={filterRef}>
            <button
              type="button"
              onClick={() => setFilterOpen((prev) => !prev)}
              aria-expanded={filterOpen}
              className={`inline-flex items-center gap-2 rounded-xl border px-3.5 py-2 text-xs font-semibold transition ${filterOpen || hasActiveFilters
                ? 'border-[#1B3A63] bg-[#0B1628] text-white shadow-xs'
                : 'border-[#CBD5E1] bg-white text-[#0B1628] hover:border-[#94A3B8] hover:bg-[#F8FAFC]'
                }`}
            >
              <svg
                className="h-3.5 w-3.5"
                viewBox="0 0 24 24"
                fill="none"
                stroke="currentColor"
                strokeWidth="2.2"
                aria-hidden="true"
              >
                <path d="M3 5h18l-7 8v5l-4 2v-7L3 5Z" />
              </svg>
              <span>Filter</span>
              {hasActiveFilters && (
                <span className="inline-flex h-4 min-w-4 items-center justify-center rounded-full bg-white/20 px-1 text-[10px] font-bold text-white">
                  {activeFilters.length}
                </span>
              )}
            </button>

            {filterOpen && (
              <div className="absolute right-0 z-30 mt-2 w-80 overflow-hidden rounded-2xl border border-[#CBD5E1] bg-white shadow-xl">
                <div className="flex min-h-[210px]">
                  <div className="w-32 shrink-0 border-r border-[#E2E7EE] bg-[#F8FAFC] p-1.5">
                    {filterGroups.map((group) => {
                      const isActive = activeFilterTab === group.key
                      const hasValue = group.value !== 'All'
                      return (
                        <button
                          key={group.key}
                          type="button"
                          onClick={() => setActiveFilterTab(group.key)}
                          className={`flex w-full items-center justify-between rounded-lg px-2.5 py-2 text-left text-xs font-semibold transition ${isActive
                            ? 'bg-white text-[#0B1628] shadow-xs ring-1 ring-[#E2E7EE]'
                            : 'text-[#475D7A] hover:bg-white/60 hover:text-[#0B1628]'
                            }`}
                        >
                          <span>{group.label}</span>
                          {hasValue && (
                            <span className="h-1.5 w-1.5 rounded-full bg-[#1B3A63]" />
                          )}
                        </button>
                      )
                    })}
                  </div>

                  <div className="flex-1 p-2">
                    <p className="mb-1.5 px-2 text-[10px] font-semibold tracking-wider text-[#94A3B8] uppercase">
                      {currentGroup.label}
                    </p>
                    <div className="space-y-0.5">
                      {currentGroup.options.map((option) => {
                        const selected = currentGroup.value === option
                        const dot = currentGroup.dots?.[option]
                        return (
                          <button
                            key={option}
                            type="button"
                            onClick={() => currentGroup.onChange(option)}
                            className={`flex w-full items-center justify-between rounded-lg px-2.5 py-1.5 text-left text-xs transition ${selected
                              ? 'bg-[#0B1628]/5 font-semibold text-[#0B1628]'
                              : 'text-[#475D7A] hover:bg-[#F8FAFC] hover:text-[#0B1628]'
                              }`}
                          >
                            <span className="flex items-center gap-2">
                              {dot && <span className={`h-2 w-2 rounded-full ${dot}`} />}
                              <span>
                                {option === 'All'
                                  ? currentGroup.allLabel
                                  : currentGroup.optionLabels?.[option] || option}
                              </span>
                            </span>
                            {selected && (
                              <svg
                                className="h-3.5 w-3.5 text-[#1B3A63]"
                                viewBox="0 0 24 24"
                                fill="none"
                                stroke="currentColor"
                                strokeWidth="2.5"
                                aria-hidden="true"
                              >
                                <path d="m5 12 5 5L20 7" />
                              </svg>
                            )}
                          </button>
                        )
                      })}
                    </div>
                  </div>
                </div>

                <div className="flex items-center justify-between border-t border-[#E2E7EE] bg-[#F8FAFC] px-3 py-2">
                  <button
                    type="button"
                    disabled={!hasActiveFilters}
                    onClick={resetFilters}
                    className="text-xs font-medium text-[#475D7A] transition hover:text-[#0B1628] disabled:opacity-40"
                  >
                    Clear all
                  </button>
                  <button
                    type="button"
                    onClick={() => setFilterOpen(false)}
                    className="rounded-lg bg-[#0B1628] px-3 py-1 text-xs font-semibold text-white transition hover:bg-[#1B3A63]"
                  >
                    Done
                  </button>
                </div>
              </div>
            )}
          </div>
        </div>
      </div>

      {filteredTickets.length === 0 ? (
        <div className="rounded-xl border border-dashed border-[#C5D4E8] px-6 py-10 text-center">
          <p className="text-sm text-[#475D7A]">No tickets match the selected filters.</p>
          {hasActiveFilters && (
            <button
              type="button"
              onClick={resetFilters}
              className="mt-3 rounded-lg bg-[#0B1628] px-3.5 py-1.5 text-xs font-semibold text-white transition hover:bg-[#1B3A63]"
            >
              Clear Filters
            </button>
          )}
        </div>
      ) : (
        <div className="overflow-x-auto rounded-xl border border-[#E2E7EE]">
          <table className="min-w-full divide-y divide-[#E2E7EE] text-left">
            <thead className="bg-[#F5F7FA] text-[11px] font-semibold tracking-wider text-[#475D7A] uppercase">
              <tr className="whitespace-nowrap">
                <th className="px-4 py-3">
                  <button
                    type="button"
                    onClick={() => handleSort('ticket_id')}
                    className="inline-flex items-center whitespace-nowrap font-semibold uppercase tracking-wider transition hover:text-[#0B1628]"
                  >
                    ID
                    <SortIndicator active={sortBy === 'ticket_id'} order={sortOrder} />
                  </button>
                </th>
                <th className="px-4 py-3">Title</th>
                <th className="px-4 py-3">Category</th>
                <th className="px-4 py-3">
                  <button
                    type="button"
                    onClick={() => handleSort('priority')}
                    className="inline-flex items-center whitespace-nowrap font-semibold uppercase tracking-wider transition hover:text-[#0B1628]"
                  >
                    Priority
                    <SortIndicator active={sortBy === 'priority'} order={sortOrder} />
                  </button>
                </th>
                <th className="px-4 py-3">Raised By</th>
                <th className="px-4 py-3">
                  <button
                    type="button"
                    onClick={() => handleSort('status')}
                    className="inline-flex items-center whitespace-nowrap font-semibold uppercase tracking-wider transition hover:text-[#0B1628]"
                  >
                    Status
                    <SortIndicator active={sortBy === 'status'} order={sortOrder} />
                  </button>
                </th>
                <th className="px-4 py-3 text-right">
                  <button
                    type="button"
                    onClick={() => handleSort('created_at')}
                    className="inline-flex items-center whitespace-nowrap font-semibold uppercase tracking-wider transition hover:text-[#0B1628]"
                  >
                    Created
                    <SortIndicator active={sortBy === 'created_at'} order={sortOrder} />
                  </button>
                </th>
                <th className="px-4 py-3 text-center">Logs</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[#E2E7EE] bg-white text-sm">
              {paginatedTickets.map((ticket) => {
                const displayNumber = isAdmin
                  ? ticket.ticket_id
                  : (userTicketNumbers.get(ticket.ticket_id) ?? ticket.ticket_id)
                const cleanSummary = String(ticket.description || '')
                  .split(/\n\n\[(Admin Hold|User Reply|Image)\]:\s*/)[0]
                  ?.trim()
                return (
                  <tr
                    key={ticket.ticket_id}
                    onClick={() => onViewTicket?.({ ...ticket, display_ticket_number: displayNumber })}
                    className={`transition hover:bg-[#F5F7FA]/80 ${onViewTicket ? 'cursor-pointer' : ''
                      }`}
                  >
                    <td className="whitespace-nowrap px-4 py-3 font-mono text-xs font-semibold text-[#1B3A63]">
                      #{displayNumber}
                    </td>
                    <td className="max-w-[260px] px-4 py-3 lg:max-w-[340px]">
                      <p className="truncate font-medium text-[#0B1628]" title={ticket.title}>
                        {ticket.title}
                      </p>
                      <p className="truncate text-xs text-[#64748B]" title={cleanSummary}>
                        {cleanSummary}
                      </p>
                    </td>
                    <td className="whitespace-nowrap px-4 py-3 text-xs text-[#475D7A]">
                      {ticket.category}
                    </td>
                    <td className="whitespace-nowrap px-4 py-3 text-xs">
                      <span
                        className={`inline-flex whitespace-nowrap rounded-full border px-2.5 py-0.5 font-semibold ${PRIORITY_STYLES[ticket.priority] ||
                          'border-[#E2E7EE] bg-[#F5F7FA] text-[#475D7A]'
                          }`}
                      >
                        {ticket.priority}
                      </span>
                    </td>
                    <td className="whitespace-nowrap px-4 py-3 text-xs text-[#475D7A]">
                      {ticket.created_by_username}
                    </td>
                    <td
                      className="whitespace-nowrap px-4 py-3"
                      onClick={(e) => {
                        if (isAdmin) e.stopPropagation()
                      }}
                    >
                      {isAdmin && onEditStatus ? (
                        <button
                          type="button"
                          disabled={updatingId === ticket.ticket_id}
                          onClick={() => onEditStatus(ticket)}
                          aria-label={`Edit status for ticket #${ticket.ticket_id}`}
                          title={
                            ticket.status === 'Closed'
                              ? 'View closed ticket details'
                              : 'Click to edit status and add notes'
                          }
                          className={`inline-flex items-center gap-1.5 whitespace-nowrap rounded-full border px-3 py-0.5 text-xs font-semibold transition hover:opacity-85 disabled:opacity-60 ${STATUS_STYLES[ticket.status] ||
                            'border-[#E2E7EE] bg-[#F5F7FA] text-[#475D7A]'
                            }`}
                        >
                          <span>{ticket.status}</span>
                          {ticket.status !== 'Closed' && (
                            <span aria-hidden="true" className="text-[10px] opacity-75">
                              ✎
                            </span>
                          )}
                        </button>
                      ) : (
                        <span
                          className={`inline-flex whitespace-nowrap rounded-full border px-3 py-0.5 text-xs font-semibold ${STATUS_STYLES[ticket.status] ||
                            'border-[#E2E7EE] bg-[#F5F7FA] text-[#475D7A]'
                            }`}
                        >
                          {ticket.status}
                        </span>
                      )}
                    </td>
                  <td className="whitespace-nowrap px-4 py-3 text-right text-xs text-[#64748B]">
                    {formatDate(ticket.created_at)}
                  </td>
                  <td
                    className="whitespace-nowrap px-4 py-3 text-center"
                    onClick={(e) => e.stopPropagation()}
                  >
                    <button
                      type="button"
                      onClick={() =>
                        setLogsTicket({ ...ticket, display_ticket_number: displayNumber })
                      }
                      aria-label={`View logs for ticket #${displayNumber}`}
                      title="View status logs"
                      className="inline-flex items-center gap-1 rounded-lg border border-[#CBD5E1] bg-white px-2.5 py-1 text-[11px] font-semibold text-[#1B3A63] transition hover:border-[#1B3A63] hover:bg-[#0B1628] hover:text-white"
                    >
                      <svg
                        className="h-3.5 w-3.5"
                        viewBox="0 0 24 24"
                        fill="none"
                        stroke="currentColor"
                        strokeWidth="2"
                        aria-hidden="true"
                      >
                        <circle cx="12" cy="12" r="9" />
                        <path d="M12 7v5l3 2" />
                      </svg>
                      <span>Logs</span>
                    </button>
                  </td>
                </tr>
                )
              })}
            </tbody>
          </table>

          <div className="flex flex-wrap items-center justify-between gap-3 border-t border-[#E2E7EE] bg-[#F8FAFC] px-4 py-3 text-xs text-[#475D7A]">
            <div className="flex flex-wrap items-center gap-3">
              <span>
                Showing <strong className="text-[#0B1628]">{rangeStart}</strong>–
                <strong className="text-[#0B1628]">{rangeEnd}</strong> of{' '}
                <strong className="text-[#0B1628]">{filteredTickets.length}</strong>
              </span>
              <label className="inline-flex items-center gap-1.5">
                <span className="text-[#64748B]">Rows:</span>
                <select
                  aria-label="Rows per page"
                  value={pageSize}
                  onChange={(e) => {
                    setPageSize(Number(e.target.value))
                    setCurrentPage(1)
                  }}
                  className="rounded-lg border border-[#CBD5E1] bg-white px-2 py-1 text-xs font-semibold text-[#0B1628] outline-none focus:border-[#1B3A63]"
                >
                  {PAGE_SIZE_OPTIONS.map((size) => (
                    <option key={size} value={size}>
                      {size}
                    </option>
                  ))}
                </select>
              </label>
            </div>

            <div className="flex items-center gap-1.5">
              <button
                type="button"
                disabled={safePage === 1}
                onClick={() => setCurrentPage((p) => Math.max(1, p - 1))}
                className="rounded-lg border border-[#CBD5E1] bg-white px-2.5 py-1 text-xs font-semibold text-[#0B1628] transition hover:bg-[#F1F5F9] disabled:cursor-not-allowed disabled:opacity-40"
              >
                Prev
              </button>

              {Array.from({ length: totalPages }, (_, idx) => idx + 1).map((page) => {
                const active = page === safePage
                return (
                  <button
                    key={page}
                    type="button"
                    onClick={() => setCurrentPage(page)}
                    aria-current={active ? 'page' : undefined}
                    className={`h-7 min-w-7 rounded-lg px-2 text-xs font-semibold transition ${active
                      ? 'bg-[#0B1628] text-white shadow-xs'
                      : 'border border-[#E2E7EE] bg-white text-[#475D7A] hover:border-[#CBD5E1] hover:text-[#0B1628]'
                      }`}
                  >
                    {page}
                  </button>
                )
              })}

              <button
                type="button"
                disabled={safePage === totalPages}
                onClick={() => setCurrentPage((p) => Math.min(totalPages, p + 1))}
                className="rounded-lg border border-[#CBD5E1] bg-white px-2.5 py-1 text-xs font-semibold text-[#0B1628] transition hover:bg-[#F1F5F9] disabled:cursor-not-allowed disabled:opacity-40"
              >
                Next
              </button>
            </div>
          </div>
        </div>
      )}

      <TicketLogsModal ticket={logsTicket} onClose={() => setLogsTicket(null)} />
    </section>
  )
}
