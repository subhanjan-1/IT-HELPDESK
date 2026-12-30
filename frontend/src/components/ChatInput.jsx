import { useState } from 'react'

export function ChatInput({ onSend, disabled = false }) {
  const [text, setText] = useState('')

  const handleSubmit = (e) => {
    e.preventDefault()
    const trimmed = text.trim()
    if (!trimmed || disabled) return
    onSend(trimmed)
    setText('')
  }

  return (
    <form
      onSubmit={handleSubmit}
      className="flex items-center gap-2 rounded-2xl border border-[#CBD5E1]/90 bg-white p-1.5 pl-4 shadow-[0_10px_30px_-14px_rgba(11,22,40,0.18)] transition focus-within:border-[#1B3A63] focus-within:shadow-[0_0_0_3px_rgba(27,58,99,0.1),0_10px_30px_-14px_rgba(11,22,40,0.18)]"
    >
      <input
        type="text"
        value={text}
        disabled={disabled}
        onChange={(e) => setText(e.target.value)}
        placeholder={
          disabled
            ? 'ResolveIQ is preparing your answer...'
            : 'Ask an IT question (VPN, password reset, Wi-Fi, software)...'
        }
        className="flex-1 bg-transparent py-2 text-[13.5px] text-[#0B1628] placeholder-[#94A3B8] outline-none disabled:opacity-60"
      />
      <button
        type="submit"
        disabled={disabled || !text.trim()}
        aria-label="Send message"
        className="inline-flex h-9 shrink-0 items-center justify-center gap-1.5 rounded-xl bg-gradient-to-br from-[#0B1628] to-[#1B3A63] px-4 text-xs font-semibold text-white shadow-xs transition hover:brightness-110 disabled:cursor-not-allowed disabled:opacity-35"
      >
        <span>{disabled ? 'Wait' : 'Send'}</span>
        {!disabled && (
          <svg className="h-3.5 w-3.5" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2">
            <path d="M5 12h14" />
            <path d="m13 6 6 6-6 6" />
          </svg>
        )}
      </button>
    </form>
  )
}
