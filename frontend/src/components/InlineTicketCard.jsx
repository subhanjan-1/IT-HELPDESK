import { useState } from 'react'
import { ALLOWED_IMAGE_TYPES, MAX_IMAGE_BYTES } from '../utils/ticketImages'

const CATEGORIES = ['Hardware', 'Software', 'Network', 'Other']

export function InlineTicketCard({ proposal, onSend, onChange, onImagesChange, onCancel, submitting = false }) {
  const [title, setTitle] = useState(proposal?.title || '')
  const [category, setCategory] = useState(
    CATEGORIES.includes(proposal?.category) ? proposal.category : 'Other'
  )
  const [description, setDescription] = useState(proposal?.description || '')
  const [images, setImages] = useState([])
  const [error, setError] = useState('')

  const handleImageChange = (e) => {
    const selected = Array.from(e.target.files || [])
    e.target.value = ''
    if (selected.length === 0) return

    const valid = []
    for (const file of selected) {
      if (!ALLOWED_IMAGE_TYPES.includes(file.type)) {
        setError('Only PNG, JPEG, and WEBP images are supported.')
        continue
      }
      if (file.size > MAX_IMAGE_BYTES) {
        setError(`"${file.name}" exceeds 1 MB and was skipped.`)
        continue
      }
      valid.push({ file, preview: URL.createObjectURL(file) })
    }

    if (valid.length > 0) {
      if (valid.length === selected.length) setError('')
      setImages((prev) => {
        const next = [...prev, ...valid]
        onImagesChange?.(next.map((item) => item.file))
        return next
      })
    }
  }

  const removeImage = (index) => {
    setImages((prev) => {
      const target = prev[index]
      if (target) URL.revokeObjectURL(target.preview)
      const next = prev.filter((_, idx) => idx !== index)
      onImagesChange?.(next.map((item) => item.file))
      return next
    })
  }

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
        imageFiles: images.map((item) => item.file),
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
                onChange={(e) => {
                  const next = e.target.value
                  setTitle(next)
                  onChange?.({ title: next, description, category })
                }}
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
                onChange={(e) => {
                  const next = e.target.value
                  setCategory(next)
                  onChange?.({ title, description, category: next })
                }}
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
              onChange={(e) => {
                const next = e.target.value
                setDescription(next)
                onChange?.({ title, description: next, category })
              }}
              className="w-full rounded-lg border border-[#CBD5E1] bg-[#F8FAFC] px-2.5 py-1.5 text-xs text-[#0B1628] outline-none transition focus:border-[#1B3A63] focus:bg-white disabled:opacity-60"
            />
          </div>

          <div>
            <div className="mb-1 flex items-center justify-between">
              <span className="text-[11px] font-semibold text-[#334155]">
                Reference Images <span className="font-normal text-[#64748B]">(optional, max 1 MB each)</span>
              </span>
              {images.length > 0 && (
                <span className="text-[10.5px] font-medium text-[#1B3A63]">
                  {images.length} selected
                </span>
              )}
            </div>
            {images.length > 0 && (
              <div className="mb-2 flex flex-wrap gap-1.5">
                {images.map((item, idx) => (
                  <div
                    key={`${item.file.name}-${idx}`}
                    className="relative overflow-hidden rounded-lg border border-[#CBD5E1] bg-[#F8FAFC]"
                  >
                    <img
                      src={item.preview}
                      alt={item.file.name}
                      className="h-12 w-12 object-cover"
                    />
                    <button
                      type="button"
                      onClick={() => removeImage(idx)}
                      disabled={submitting}
                      aria-label={`Remove ${item.file.name}`}
                      className="absolute top-0.5 right-0.5 flex h-4 w-4 items-center justify-center rounded-full bg-[#0B1628]/80 text-[9px] text-white hover:bg-red-600"
                    >
                      ✕
                    </button>
                  </div>
                ))}
              </div>
            )}
            <label className="flex cursor-pointer items-center justify-center gap-1.5 rounded-lg border border-dashed border-[#CBD5E1] bg-[#F8FAFC] px-3 py-1.5 text-[11px] font-medium text-[#475D7A] transition hover:border-[#1B3A63] hover:bg-[#F1F5F9] hover:text-[#0B1628]">
              <svg className="h-3.5 w-3.5" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
                <rect x="3" y="3" width="18" height="18" rx="3" />
                <circle cx="8.5" cy="8.5" r="1.5" />
                <path d="m21 15-5-5L5 21" />
              </svg>
              <span>{images.length > 0 ? 'Add more images (≤ 1 MB each)' : 'Attach PNG, JPEG, or WEBP (≤ 1 MB each)'}</span>
              <input
                type="file"
                multiple
                accept="image/png,image/jpeg,image/webp"
                disabled={submitting}
                onChange={handleImageChange}
                className="hidden"
              />
            </label>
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
