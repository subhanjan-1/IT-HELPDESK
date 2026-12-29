import { useState } from 'react'

export function ChatInput({ onSend }) {
  const [text, setText] = useState('')

  const handleSubmit = (e) => {
    e.preventDefault()
    const trimmed = text.trim()
    if (!trimmed) return
    onSend(trimmed)
    setText('')
  }

  return (
    <form
      onSubmit={handleSubmit}
      className="flex items-center gap-2.5 rounded-2xl border border-[#E2E7EE] bg-white p-2 shadow-[0_8px_30px_-12px_rgba(11,22,40,0.12)] transition focus-within:border-[#1B3A63] focus-within:shadow-[0_0_0_3px_rgba(27,58,99,0.1)]"
    >
      <input
        type="text"
        value={text}
        onChange={(e) => setText(e.target.value)}
        placeholder="Ask an IT question (VPN, password reset, email setup)..."
        className="flex-1 bg-transparent px-3 py-2 text-sm text-[#0B1628] placeholder-[#64748B] outline-none"
      />
      <button
        type="submit"
        disabled={!text.trim()}
        className="rounded-xl bg-[#0B1628] px-5 py-2.5 text-xs font-semibold text-white transition hover:bg-[#1B3A63] disabled:cursor-not-allowed disabled:opacity-40"
      >
        Send
      </button>
    </form>
  )
}
