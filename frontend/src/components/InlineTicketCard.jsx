import { useState } from 'react'

const CATEGORIES = ['Hardware', 'Software', 'Network', 'Other']

export function InlineTicketCard({ proposal, onSend, onCancel, submitting = false }) {
  const [title, setTitle] = useState(proposal?.title || '')
  const [category, setCategory] = useState(
    CATEGORIES.includes(proposal?.category) ? proposal.category : 'Other'
  )
  const [description, setDescription] = useState(proposal?.description || '')
  const [error, setError] = useState('')

  const handleSubmit = async (e) => {
    e.preventDefault()
    setError('')

    const trimmedTitle = title.trim()
    const trimmedDescription = description.trim()
    if (trimmedTitle.length < 3) {
      setError('Title must be at least 3 characters.')
      return
    }
    if (trimmedDescription.length < 5) {
      setError('Description must be at least 5 characters.')
      return
    }

    try {
      await onSend({
        title: trimmedTitle,
        category,
        description: trimmedDescription,
      })
    } catch (err) {
      setError(err.message || 'Failed to create ticket.')
    }
  }

  return (
    <div className="flex justify-start">
      <div className="ml-9 w-full max-w-lg overflow-hidden rounded-2xl border border-[#CBD5E1] bg-white shadow-sm">
        <div className="flex items-center justify-between border-b border-[#E2E7EE] bg-gradient-to-r from-[#0B1628] to-[#1B3A63] px-4 py-2.5 text-white">
          <div className="flex items-center gap-2">
            <span className="h-2 w-2 rounded-full bg-amber-400" />
            <span className="text-xs font-semibold tracking-wide">Confirm Support Ticket</span>
          </div>
          <span className="rounded-full bg-white/15 px-2 py-0.5 text-[10px] font-medium">
            Review &amp; Send
          </span>
        </div>

        <form onSubmit={handleSubmit} className="space-y-3 p-4">
          {error && (
            <div className="rounded-lg border border-red-200 bg-red-50 px-3 py-1.5 text-xs font-medium text-red-700">
              {error}
            </div>
          )}

          <div className="grid gap-2.5 sm:grid-cols-3">
            <div className="sm:col-span-2">
              <label className="mb-1 block text-[11px] font-semibold text-[#334155]">
                Title
              </label>
              <input
                type="text"
                required
                minLength={3}
                maxLength={255}
                disabled={submitting}
                value={title}
                onChange={(e) => setTitle(e.target.value)}
                className="w-full rounded-lg border border-[#CBD5E1] bg-[#F8FAFC] px-2.5 py-1.5 text-xs text-[#0B1628] outline-none transition focus:border-[#1B3A63] focus:bg-white disabled:opacity-60"
              />
            </div>

            <div>
              <label className="mb-1 block text-[11px] font-semibold text-[#334155]">
                Category
              </label>
              <select
                disabled={submitting}
                value={category}
                onChange={(e) => setCategory(e.target.value)}
                className="w-full rounded-lg border border-[#CBD5E1] bg-[#F8FAFC] px-2.5 py-1.5 text-xs text-[#0B1628] outline-none transition focus:border-[#1B3A63] focus:bg-white disabled:opacity-60"
              >
                {CATEGORIES.map((item) => (
                  <option key={item} value={item}>
                    {item}
                  </option>
                ))}
              </select>
            </div>
          </div>

          <div>
            <label className="mb-1 block text-[11px] font-semibold text-[#334155]">
              Description
            </label>
            <textarea
              required
              minLength={5}
              maxLength={1000}
              rows={3}
              disabled={submitting}
              value={description}
              onChange={(e) => setDescription(e.target.value)}
              className="w-full rounded-lg border border-[#CBD5E1] bg-[#F8FAFC] px-2.5 py-1.5 text-xs text-[#0B1628] outline-none transition focus:border-[#1B3A63] focus:bg-white disabled:opacity-60"
            />
          </div>

          <div className="flex items-center justify-between gap-2 pt-0.5">
            <p className="text-[10.5px] text-[#64748B]">
              Priority is auto-assigned from company policy.
            </p>
            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={onCancel}
                disabled={submitting}
                className="rounded-lg border border-[#CBD5E1] bg-white px-3 py-1.5 text-xs font-medium text-[#475D7A] transition hover:bg-[#F1F5F9] disabled:opacity-60"
              >
                Cancel
              </button>
              <button
                type="submit"
                disabled={submitting}
                className="rounded-lg bg-gradient-to-br from-[#0B1628] to-[#1B3A63] px-4 py-1.5 text-xs font-semibold text-white transition hover:brightness-110 disabled:opacity-60"
              >
                {submitting ? 'Sending...' : 'Send'}
              </button>
            </div>
          </div>
        </form>
      </div>
    </div>
  )
}
