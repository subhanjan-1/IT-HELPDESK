import { useEffect, useState } from 'react'
import { ALLOWED_IMAGE_TYPES, MAX_IMAGE_BYTES } from '../utils/ticketImages'

const CATEGORIES = ['Hardware', 'Software', 'Network', 'Other']
const PRIORITIES = ['Low', 'Medium', 'High']

export function CreateTicketModal({
  isOpen,
  onClose,
  onSubmit,
  submitting = false,
  initialValues = null,
  modalTitle = 'Create Support Ticket',
  modalSubtitle = 'Describe your issue and our IT team will follow up.',
  submitLabel = 'Submit Ticket',
  hidePriority = true,
}) {
  const [title, setTitle] = useState('')
  const [category, setCategory] = useState(CATEGORIES[0])
  const [priority, setPriority] = useState('Medium')
  const [description, setDescription] = useState('')
  const [images, setImages] = useState([])
  const [error, setError] = useState('')

  useEffect(() => {
    if (!isOpen) return
    setTitle(initialValues?.title || '')
    setCategory(
      CATEGORIES.includes(initialValues?.category) ? initialValues.category : CATEGORIES[0]
    )
    setPriority(
      PRIORITIES.includes(initialValues?.priority) ? initialValues.priority : 'Medium'
    )
    setDescription(initialValues?.description || '')
    setImages((prev) => {
      prev.forEach((item) => URL.revokeObjectURL(item.preview))
      return []
    })
    setError('')
  }, [isOpen, initialValues])

  if (!isOpen) return null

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
      setImages((prev) => [...prev, ...valid])
    }
  }

  const removeImage = (index) => {
    setImages((prev) => {
      const target = prev[index]
      if (target) URL.revokeObjectURL(target.preview)
      return prev.filter((_, idx) => idx !== index)
    })
  }

  const clearImages = () => {
    setImages((prev) => {
      prev.forEach((item) => URL.revokeObjectURL(item.preview))
      return []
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
      await onSubmit({
        title: trimmedTitle,
        category,
        ...(hidePriority ? {} : { priority }),
        description: trimmedDescription,
        imageFiles: images.map((item) => item.file),
      })
      setTitle('')
      setCategory(CATEGORIES[0])
      setPriority('Medium')
      setDescription('')
      clearImages()
      setError('')
      onClose()
    } catch (err) {
      setError(err.message || 'Failed to create ticket.')
    }
  }

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-[#07101F]/70 px-4 backdrop-blur-xs"
      role="dialog"
      aria-modal="true"
      aria-labelledby="create-ticket-title"
    >
      <div className="w-full max-w-xl rounded-2xl border border-[#E2E7EE] bg-white p-6 shadow-2xl">
        <div className="mb-5 flex items-start justify-between gap-4">
          <div>
            <h2 id="create-ticket-title" className="text-lg font-semibold text-[#0B1628]">
              {modalTitle}
            </h2>
            <p className="mt-0.5 text-xs text-[#475D7A]">
              {modalSubtitle}
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close modal"
            className="rounded-lg px-2 py-1 text-sm text-[#475D7A] transition hover:bg-[#F5F7FA] hover:text-[#0B1628]"
          >
            ✕
          </button>
        </div>

        <form onSubmit={handleSubmit} className="space-y-4">
          {error && (
            <div className="rounded-lg border border-red-200 bg-red-50 px-3 py-2 text-xs font-medium text-red-700">
              {error}
            </div>
          )}

          <div>
            <label htmlFor="ticket-title" className="mb-1 block text-xs font-semibold text-[#0B1628]">
              Title
            </label>
            <input
              id="ticket-title"
              type="text"
              required
              minLength={3}
              maxLength={255}
              disabled={submitting}
              value={title}
              onChange={(e) => setTitle(e.target.value)}
              placeholder="Brief summary of the issue"
              className="w-full rounded-lg border border-[#E2E7EE] bg-white px-3 py-2 text-sm text-[#0B1628] outline-none transition focus:border-[#1B3A63] disabled:opacity-60"
            />
          </div>

          <div className={hidePriority ? 'grid grid-cols-1 gap-3' : 'grid grid-cols-2 gap-3'}>
            <div>
              <label htmlFor="ticket-category" className="mb-1 block text-xs font-semibold text-[#0B1628]">
                Category
              </label>
              <select
                id="ticket-category"
                disabled={submitting}
                value={category}
                onChange={(e) => setCategory(e.target.value)}
                className="w-full rounded-lg border border-[#E2E7EE] bg-white px-3 py-2 text-sm text-[#0B1628] outline-none transition focus:border-[#1B3A63] disabled:opacity-60"
              >
                {CATEGORIES.map((item) => (
                  <option key={item} value={item}>
                    {item}
                  </option>
                ))}
              </select>
            </div>

            {!hidePriority && (
              <div>
                <label htmlFor="ticket-priority" className="mb-1 block text-xs font-semibold text-[#0B1628]">
                  Priority
                </label>
                <select
                  id="ticket-priority"
                  disabled={submitting}
                  value={priority}
                  onChange={(e) => setPriority(e.target.value)}
                  className="w-full rounded-lg border border-[#E2E7EE] bg-white px-3 py-2 text-sm text-[#0B1628] outline-none transition focus:border-[#1B3A63] disabled:opacity-60"
                >
                  {PRIORITIES.map((item) => (
                    <option key={item} value={item}>
                      {item}
                    </option>
                  ))}
                </select>
              </div>
            )}
          </div>
          {hidePriority && (
            <p className="-mt-2 text-[11px] text-[#64748B]">
              Priority will be assigned automatically from company policy when sent.
            </p>
          )}

          <div>
            <label htmlFor="ticket-description" className="mb-1 block text-xs font-semibold text-[#0B1628]">
              Description
            </label>
            <textarea
              id="ticket-description"
              required
              minLength={5}
              maxLength={1000}
              rows={4}
              disabled={submitting}
              value={description}
              onChange={(e) => setDescription(e.target.value)}
              placeholder="Share details, error messages, or steps already tried"
              className="w-full rounded-lg border border-[#E2E7EE] bg-white px-3 py-2 text-sm text-[#0B1628] outline-none transition focus:border-[#1B3A63] disabled:opacity-60"
            />
          </div>

          <div>
            <div className="mb-1 flex items-center justify-between">
              <span className="text-xs font-semibold text-[#0B1628]">
                Reference Images <span className="font-normal text-[#64748B]">(optional, max 1 MB each)</span>
              </span>
              {images.length > 0 && (
                <span className="text-[11px] font-medium text-[#1B3A63]">
                  {images.length} selected
                </span>
              )}
            </div>

            {images.length > 0 && (
              <div className="mb-2 space-y-1.5 max-h-32 overflow-y-auto pr-0.5">
                {images.map((item, idx) => (
                  <div
                    key={`${item.file.name}-${idx}`}
                    className="flex items-center gap-2.5 rounded-xl border border-[#CBD5E1] bg-[#F8FAFC] p-1.5"
                  >
                    <img
                      src={item.preview}
                      alt={item.file.name}
                      className="h-10 w-10 rounded-lg border border-[#E2E7EE] object-cover"
                    />
                    <div className="min-w-0 flex-1">
                      <p className="truncate text-xs font-medium text-[#0B1628]">
                        {item.file.name}
                      </p>
                      <p className="text-[10.5px] text-[#64748B]">
                        {(item.file.size / 1024).toFixed(0)} KB
                      </p>
                    </div>
                    <button
                      type="button"
                      onClick={() => removeImage(idx)}
                      disabled={submitting}
                      className="rounded-lg px-2 py-1 text-xs font-medium text-red-600 transition hover:bg-red-50 disabled:opacity-60"
                    >
                      Remove
                    </button>
                  </div>
                ))}
              </div>
            )}

            <label className="flex cursor-pointer items-center justify-center gap-2 rounded-xl border border-dashed border-[#CBD5E1] bg-[#F8FAFC] px-3 py-2 text-xs font-medium text-[#475D7A] transition hover:border-[#1B3A63] hover:bg-[#F1F5F9] hover:text-[#0B1628]">
              <svg className="h-4 w-4" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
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

          <div className="flex items-center justify-end gap-2 pt-2">
            <button
              type="button"
              onClick={onClose}
              disabled={submitting}
              className="rounded-lg border border-[#E2E7EE] bg-white px-4 py-2 text-xs font-medium text-[#475D7A] transition hover:bg-[#F5F7FA] hover:text-[#0B1628] disabled:opacity-60"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={submitting}
              className="rounded-lg bg-[#1B3A63] px-4 py-2 text-xs font-semibold text-white transition hover:bg-[#142D4F] disabled:opacity-60"
            >
              {submitting ? 'Sending...' : submitLabel}
            </button>
          </div>
        </form>
      </div>
    </div>
  )
}
