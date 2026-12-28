import { Footer } from '../components/Footer'
import { Navbar } from '../components/Navbar'
import { SummaryStatCard } from '../components/SummaryStatCard'
import { TicketListSection } from '../components/TicketListSection'
import { useAuth } from '../context/AuthContext'

const SAMPLE_USER_TICKETS = [
  {
    id: 'TKT-1001',
    subject: 'Unable to connect to corporate VPN from home',
    category: 'VPN & Network',
    createdBy: 'you',
    status: 'Open',
    createdAt: '2026-12-28 09:10',
  },
  {
    id: 'TKT-1003',
    subject: 'Outlook mobile MFA prompt keeps looping',
    category: 'Email',
    createdBy: 'you',
    status: 'Resolved',
    createdAt: '2026-12-26 11:25',
  },
]

export function UserDashboard() {
  const { user } = useAuth()

  const tickets = SAMPLE_USER_TICKETS.map((ticket) => ({
    ...ticket,
    createdBy: user?.username || ticket.createdBy,
  }))
  const openCount = tickets.filter((t) => t.status === 'Open').length
  const resolvedCount = tickets.filter((t) => t.status === 'Resolved').length

  return (
    <div className="flex min-h-screen flex-col bg-gradient-to-br from-[#07101F] via-[#0B1628] to-[#1B3A63] text-[#0B1628]">
      <Navbar variant="dark" />

      <main className="mx-auto w-full max-w-6xl flex-1 space-y-6 px-5 py-8">
        <div className="flex flex-wrap items-end justify-between gap-3">
          <div>
            <h1 className="text-2xl font-bold tracking-tight text-white">My Dashboard</h1>
            <p className="mt-1 text-sm text-[#CBD5E1]">
              Signed in as <span className="font-semibold text-white">{user?.username}</span>.
              Track the status of your IT support tickets.
            </p>
          </div>
          <span className="rounded-full border border-white/20 bg-white/10 px-3 py-1 text-xs font-medium text-[#CBD5E1]">
            UI Preview Mode
          </span>
        </div>

        <section className="grid gap-4 sm:grid-cols-3">
          <SummaryStatCard label="My Tickets" value={tickets.length} hint="Total raised" />
          <SummaryStatCard label="Open" value={openCount} hint="Awaiting IT support" />
          <SummaryStatCard label="Resolved" value={resolvedCount} hint="Completed" />
        </section>

        <TicketListSection tickets={tickets} title="My Submitted Tickets" />
      </main>

      <Footer variant="dark" />
    </div>
  )
}
