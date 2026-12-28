export function AzureDocsSection({ documents, onView, onDelete }) {
  return (
    <section className="rounded-2xl border border-[#E2E7EE] bg-white p-6 shadow-sm">
      <div className="mb-5 flex flex-wrap items-center justify-between gap-2">
        <div>
          <h2 className="text-lg font-semibold text-[#0B1628]">Listed Documents</h2>
          <p className="text-xs text-[#475D7A]">Hover over any card to view or delete.</p>
        </div>
        <span className="rounded-full border border-[#E2E7EE] bg-[#F5F7FA] px-3 py-1 text-xs font-medium text-[#1B3A63]">
          {documents.length} hosted
        </span>
      </div>

      {documents.length === 0 ? (
        <div className="rounded-xl border border-dashed border-[#C5D4E8] px-6 py-10 text-center text-sm text-[#475D7A]">
          No documents hosted yet. Upload one below.
        </div>
      ) : (
        <div className="grid gap-4 sm:grid-cols-2 md:grid-cols-3 lg:grid-cols-4">
          {documents.map((doc) => {
            const extension = doc.document_name.split('.').pop().toUpperCase()
            return (
              <div key={doc.document_id} className="group h-32 [perspective:1000px]">
                <div className="relative h-full w-full transition-transform duration-500 [transform-style:preserve-3d] group-hover:[transform:rotateY(180deg)]">
                  {/* Front face: PDF/TXT badge + filename only */}
                  <article className="absolute inset-0 flex flex-col items-center justify-center gap-2.5 rounded-xl border border-[#E2E7EE] bg-white px-4 text-center shadow-xs [backface-visibility:hidden]">
                    <span className="inline-flex h-10 w-12 items-center justify-center rounded-lg bg-gradient-to-br from-[#0B1628] to-[#1B3A63] text-[11px] font-bold tracking-wider text-white">
                      {extension}
                    </span>
                    <h3
                      className="w-full truncate text-xs font-semibold text-[#0B1628]"
                      title={doc.document_name}
                    >
                      {doc.document_name}
                    </h3>
                  </article>

                  {/* Back face: View & Delete only */}
                  <div className="absolute inset-0 flex items-center justify-center gap-2.5 rounded-xl border border-[#3B6EA5]/40 bg-gradient-to-br from-[#07101F] via-[#0B1628] to-[#1B3A63] px-4 shadow-lg [backface-visibility:hidden] [transform:rotateY(180deg)]">
                    <button
                      type="button"
                      onClick={() => onView?.(doc)}
                      className="rounded-lg bg-white px-4 py-1.5 text-xs font-semibold text-[#0B1628] shadow-sm transition-all duration-200 hover:-translate-y-0.5 hover:scale-105 hover:shadow-[0_6px_16px_-4px_rgba(255,255,255,0.45)] active:translate-y-0 active:scale-100"
                    >
                      View
                    </button>
                    <button
                      type="button"
                      onClick={() => onDelete?.(doc.document_id)}
                      className="rounded-lg bg-red-600 px-4 py-1.5 text-xs font-semibold text-white shadow-sm transition-all duration-200 hover:-translate-y-0.5 hover:scale-105 hover:bg-red-500 hover:shadow-[0_6px_16px_-4px_rgba(239,68,68,0.55)] active:translate-y-0 active:scale-100"
                    >
                      Delete
                    </button>
                  </div>
                </div>
              </div>
            )
          })}
        </div>
      )}
    </section>
  )
}
