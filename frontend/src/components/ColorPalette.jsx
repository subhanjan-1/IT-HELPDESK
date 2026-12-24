const palette = [
  { name: 'Navy Blue', hex: '#0B1628', usage: 'Hero bg & headings' },
  { name: 'Primary Blue', hex: '#1B3A63', usage: 'Buttons & brand badge' },
  { name: 'Hover Blue', hex: '#142D4F', usage: 'Hover & active state' },
  { name: 'Muted Blue', hex: '#475D7A', usage: 'Body & secondary text' },
  { name: 'Soft Border', hex: '#E2E7EE', usage: 'Dividers & borders' },
  { name: 'Pure White', hex: '#FFFFFF', usage: 'Page background & cards' },
]

export function ColorPalette() {
  return (
    <section id="palette" className="mt-14">
      <div className="mb-5">
        <h2 className="text-xl font-semibold text-[#0B1628]">Color Palette Reference</h2>
        <p className="mt-1 text-sm text-[#475D7A]">
          Pure white surfaces paired with matte navy blue accents.
        </p>
      </div>

      <div className="grid gap-4 sm:grid-cols-3">
        {palette.map((color) => (
          <div
            key={color.name}
            className="flex items-center gap-3.5 rounded-xl border border-[#E2E7EE] bg-white p-3.5"
          >
            <div
              className="h-11 w-11 shrink-0 rounded-lg border border-[#E2E7EE]"
              style={{ backgroundColor: color.hex }}
            />
            <div className="min-w-0">
              <p className="text-sm font-semibold text-[#0B1628]">{color.name}</p>
              <p className="font-mono text-xs text-[#1B3A63]">{color.hex}</p>
              <p className="text-xs text-[#475D7A]">{color.usage}</p>
            </div>
          </div>
        ))}
      </div>
    </section>
  )
}
