export function SummaryStatCard({ label, value, hint }) {
  return (
    <div className="rounded-xl border border-[#E2E7EE] bg-white p-5 shadow-xs transition hover:border-[#C5D4E8]">
      <p className="text-xs font-medium text-[#475D7A]">{label}</p>
      <p className="mt-2 text-2xl font-bold tracking-tight text-[#0B1628]">{value}</p>
      {hint && <p className="mt-1 text-[11px] text-[#64748B]">{hint}</p>}
    </div>
  )
}
