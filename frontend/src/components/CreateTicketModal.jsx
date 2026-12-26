import { useState } from 'react'

const CATEGORIES = ['VPN & Network', 'Password & Access', 'Email', 'Software', 'Hardware', 'Other']

export function CreateTicketModal({ isOpen, onClose, onCreated }) {
  const [subject, setSubject] = useState('')
  const [category, setCategory] = useState(CATEGORIES[0])
  const [description, setDescription] = useState('')

  if (!isOpen) return null

  const handleSubmit = (e) => {
    e.preventDefault()
    if (!subject.trim() || !description.trim()) return

    onCreated({
      subject: subject.trim(),
      category,
      description: description.trim(),
    })

    setSubject('')
    setCategory(CATEGORIES[0])
    setDescription('')
    onClose()
  }

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-[#0B1628]/50 px-4 backdrop-blur-xs"
      role="dialog"
      aria-modal="true"
      aria-labelledby="create-ticket-title"
    >
      <div className="w-full max-w-md rounded-2xl border border-[#E2E7EE] bg-white p-6 shadow-2xl">
        <div className="mb-5 flex items-start justify-between gap-4">
          <div>
            <h2 id="create-ticket-title" className="text-lg font-semibold text-[#0B1628]">
              Create Support Ticket
            </h2>
            <p className="mt-0.5 text-xs text-[#475D7A]">
              Describe your issue and our IT team will follow up.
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
          <div>
            <label htmlFor="ticket-subject" className="mb-1 block text-xs font-semibold text-[#0B1628]">
              Subject
            </label>
            <input
              id="ticket-subject"
              type="text"
              required
              value={subject}
              onChange={(e) => setSubject(e.target.value)}
              placeholder="Brief summary of the issue"
              className="w-full rounded-lg border border-[#E2E7EE] bg-white px-3 py-2 text-sm text-[#0B1628] outline-none transition focus:border-[#1B3A63]"
            />
          </div>

          <div>
            <label htmlFor="ticket-category" className="mb-1 block text-xs font-semibold text-[#0B1628]">
              Category
            </label>
            <select
              id="ticket-category"
              value={category}
              onChange={(e) => setCategory(e.target.value)}
              className="w-full rounded-lg border border-[#E2E7EE] bg-white px-3 py-2 text-sm text-[#0B1628] outline-none transition focus:border-[#1B3A63]"
            >
              {CATEGORIES.map((item) => (
                <option key={item} value={item}>
                  {item}
                </option>
              ))}
            </select>
          </div>

          <div>
            <label htmlFor="ticket-description" className="mb-1 block text-xs font-semibold text-[#0B1628]">
              Description
            </label>
            <textarea
              id="ticket-description"
              required
              rows={4}
              value={description}
              onChange={(e) => setDescription(e.target.value)}
              placeholder="Share details, error messages, or steps already tried"
              className="w-full rounded-lg border border-[#E2E7EE] bg-white px-3 py-2 text-sm text-[#0B1628] outline-none transition focus:border-[#1B3A63]"
            />
          </div>

          <div className="flex items-center justify-end gap-2 pt-2">
            <button
              type="button"
              onClick={onClose}
              className="rounded-lg border border-[#E2E7EE] bg-white px-4 py-2 text-xs font-medium text-[#475D7A] transition hover:bg-[#F5F7FA] hover:text-[#0B1628]"
            >
              Cancel
            </button>
            <button
              type="submit"
              className="rounded-lg bg-[#1B3A63] px-4 py-2 text-xs font-semibold text-white transition hover:bg-[#142D4F]"
            >
              Submit Ticket
            </button>
          </div>
        </form>
      </div>
    </div>
  )
}
