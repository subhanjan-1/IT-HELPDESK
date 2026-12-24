export function FeatureCard({ title, description }) {
  return (
    <div className="rounded-xl border border-[#E2E7EE] bg-white p-6 shadow-xs transition hover:border-[#93B0D4]">
      <h2 className="text-base font-semibold text-[#0B1628]">{title}</h2>
      <p className="mt-2 text-sm leading-relaxed text-[#475D7A]">{description}</p>
    </div>
  )
}
