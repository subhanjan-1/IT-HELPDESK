import { useState } from 'react'

function renderInline(text, keyPrefix) {
  const parts = text.split(
    /(\[[^\]]+\]\([^)]+\)|\*\*\*[^*]+\*\*\*|\*\*[^*]+\*\*|`[^`]+`|\*[^*]+\*|_[^_]+_)/g
  )
  return parts.map((part, i) => {
    const key = `${keyPrefix}-${i}`
    const linkMatch = part.match(/^\[([^\]]+)\]\(([^)]+)\)$/)
    if (linkMatch) {
      const [, label, href] = linkMatch
      return (
        <a
          key={key}
          href={href}
          target="_blank"
          rel="noopener noreferrer"
          className="font-medium text-[#1B3A63] underline decoration-[#1B3A63]/40 underline-offset-2 hover:decoration-[#1B3A63]"
        >
          {label}
        </a>
      )
    }
    if (part.startsWith('***') && part.endsWith('***') && part.length > 6) {
      return (
        <strong key={key} className="font-semibold italic text-[#0B1628]">
          {part.slice(3, -3)}
        </strong>
      )
    }
    if (part.startsWith('**') && part.endsWith('**') && part.length > 4) {
      return (
        <strong key={key} className="font-semibold text-[#0B1628]">
          {part.slice(2, -2)}
        </strong>
      )
    }
    if (part.startsWith('`') && part.endsWith('`') && part.length > 2) {
      return (
        <code
          key={key}
          className="rounded-md border border-[#E2E7EE] bg-[#F1F5F9] px-1.5 py-0.5 font-mono text-[12px] font-medium text-[#1B3A63]"
        >
          {part.slice(1, -1)}
        </code>
      )
    }
    if (
      ((part.startsWith('*') && part.endsWith('*')) ||
        (part.startsWith('_') && part.endsWith('_'))) &&
      part.length > 2
    ) {
      return (
        <em key={key} className="italic font-medium text-[#1B3A63]">
          {part.slice(1, -1)}
        </em>
      )
    }
    return part
  })
}

function FormattedText({ text }) {
  const lines = String(text || '').split('\n')
  const blocks = []
  let i = 0

  while (i < lines.length) {
    const line = lines[i].trim()
    if (!line) {
      i += 1
      continue
    }

    if (/^\d+\.\s+/.test(line)) {
      const items = []
      while (i < lines.length && /^\d+\.\s+/.test(lines[i].trim())) {
        items.push(lines[i].trim().replace(/^\d+\.\s+/, ''))
        i += 1
      }
      blocks.push(
        <ol key={`ol-${i}`} className="my-1.5 list-decimal space-y-1 pl-5 marker:text-[#64748B]">
          {items.map((item, idx) => (
            <li key={idx} className="pl-0.5">
              {renderInline(item, `ol-${i}-${idx}`)}
            </li>
          ))}
        </ol>
      )
      continue
    }

    if (/^[-*•]\s+/.test(line)) {
      const items = []
      while (i < lines.length && /^[-*•]\s+/.test(lines[i].trim())) {
        items.push(lines[i].trim().replace(/^[-*•]\s+/, ''))
        i += 1
      }
      blocks.push(
        <ul key={`ul-${i}`} className="my-1.5 list-disc space-y-1 pl-5 marker:text-[#64748B]">
          {items.map((item, idx) => (
            <li key={idx} className="pl-0.5">
              {renderInline(item, `ul-${i}-${idx}`)}
            </li>
          ))}
        </ul>
      )
      continue
    }

    blocks.push(
      <p key={`p-${i}`} className="my-1 first:mt-0 last:mb-0">
        {renderInline(line, `p-${i}`)}
      </p>
    )
    i += 1
  }

  return <div className="space-y-1">{blocks}</div>
}

export function ChatMessage({ message, isLatest = false, onCreateTicket }) {
  const [showSources, setShowSources] = useState(false)
  const [copied, setCopied] = useState(false)
  const isUser = message.sender === 'user'
  const isTyping = message.id === 'typing-indicator'
  const sources = Array.isArray(message.sources) ? message.sources : []
  const offersTicket =
    isLatest &&
    !isUser &&
    !isTyping &&
    typeof message.text === 'string' &&
    message.text.trim().endsWith('Would you like me to create a support ticket?')

  const handleCopy = async () => {
    try {
      await navigator.clipboard.writeText(message.text || '')
      setCopied(true)
      setTimeout(() => setCopied(false), 1500)
    } catch {
      setCopied(false)
    }
  }

  return (
    <div className={`group flex ${isUser ? 'justify-end' : 'justify-start'}`}>
      <div
        className={`flex max-w-[88%] items-start gap-2.5 sm:max-w-[78%] ${
          isUser ? 'flex-row-reverse' : ''
        }`}
      >
        <div
          className={`mt-0.5 flex h-7 w-7 shrink-0 items-center justify-center rounded-full shadow-xs ${
            isUser
              ? 'bg-[#1B3A63] text-white'
              : 'bg-gradient-to-br from-[#0B1628] to-[#1B3A63] text-white ring-1 ring-white/20'
          }`}
          aria-hidden="true"
        >
          {isUser ? (
            <svg className="h-3.5 w-3.5" viewBox="0 0 24 24" fill="currentColor">
              <path d="M12 12a4.5 4.5 0 1 0-4.5-4.5A4.5 4.5 0 0 0 12 12Zm0 2c-4.14 0-7.5 2.02-7.5 4.5V20h15v-1.5c0-2.48-3.36-4.5-7.5-4.5Z" />
            </svg>
          ) : (
            <svg className="h-3.5 w-3.5" viewBox="0 0 24 24" fill="currentColor">
              <path d="M12 2 14.4 9.6 22 12l-7.6 2.4L12 22l-2.4-7.6L2 12l7.6-2.4L12 2Z" />
            </svg>
          )}
        </div>

        <div className={`min-w-0 ${isUser ? 'text-right' : 'text-left'}`}>
          <div
            className={`mb-1 flex items-center gap-2 px-0.5 text-[11px] font-medium text-[#64748B] ${
              isUser ? 'justify-end' : 'justify-start'
            }`}
          >
            <span>{isUser ? 'You' : 'ResolveIQ'}</span>
            {message.timestamp && (
              <span className="font-normal text-[#94A3B8]">{message.timestamp}</span>
            )}
          </div>

          <div
            className={`rounded-2xl px-3.5 py-2.5 text-[13.5px] leading-relaxed ${
              isUser
                ? 'rounded-tr-sm bg-gradient-to-br from-[#0B1628] to-[#1B3A63] text-white shadow-sm'
                : 'rounded-tl-sm border border-[#E2E7EE] bg-white text-[#1E293B] shadow-[0_1px_2px_rgba(11,22,40,0.04)]'
            }`}
          >
            {isTyping ? (
              <span className="inline-flex items-center gap-1.5 py-0.5 text-xs font-medium text-[#64748B]">
                <span>Thinking</span>
                <span className="inline-flex gap-1">
                  <span className="h-1.5 w-1.5 animate-bounce rounded-full bg-[#64748B] [animation-delay:-0.3s]" />
                  <span className="h-1.5 w-1.5 animate-bounce rounded-full bg-[#64748B] [animation-delay:-0.15s]" />
                  <span className="h-1.5 w-1.5 animate-bounce rounded-full bg-[#64748B]" />
                </span>
              </span>
            ) : isUser ? (
              <span className="whitespace-pre-wrap">{message.text}</span>
            ) : (
              <FormattedText text={message.text} />
            )}
          </div>

          {!isUser && !isTyping && (
            <div className="mt-1.5 flex flex-wrap items-center gap-1.5 px-0.5">
              {offersTicket && onCreateTicket && (
                <button
                  type="button"
                  onClick={() => onCreateTicket(message)}
                  className="inline-flex items-center gap-1 rounded-full bg-gradient-to-br from-[#0B1628] to-[#1B3A63] px-2.5 py-0.5 text-[10px] font-semibold text-white shadow-2xs transition hover:brightness-110"
                >
                  <span>+ Create Ticket</span>
                </button>
              )}

              {sources.length > 0 && (
                <button
                  type="button"
                  onClick={() => setShowSources((prev) => !prev)}
                  className="inline-flex items-center gap-1 rounded-full border border-[#CBD5E1]/80 bg-white px-2 py-0.5 text-[10px] font-semibold text-[#1B3A63] shadow-2xs transition hover:border-[#94A3B8] hover:bg-[#F8FAFC]"
                >
                  <svg className="h-2.5 w-2.5 text-[#64748B]" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
                    <path d="M14 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8Z" />
                    <path d="M14 2v6h6" />
                  </svg>
                  <span>Sources ({sources.length})</span>
                  <svg
                    className={`h-2.5 w-2.5 text-[#64748B] transition-transform ${
                      showSources ? 'rotate-180' : ''
                    }`}
                    viewBox="0 0 24 24"
                    fill="none"
                    stroke="currentColor"
                    strokeWidth="2.5"
                  >
                    <path d="m6 9 6 6 6-6" />
                  </svg>
                </button>
              )}

              <button
                type="button"
                onClick={handleCopy}
                className="inline-flex items-center gap-1 rounded-full px-1.5 py-0.5 text-[10px] font-medium text-[#94A3B8] opacity-0 transition hover:bg-white hover:text-[#1B3A63] group-hover:opacity-100"
                title="Copy response"
              >
                {copied ? 'Copied' : 'Copy'}
              </button>
            </div>
          )}

          {!isUser && showSources && sources.length > 0 && (
            <ul className="mt-1.5 max-w-md divide-y divide-[#F1F5F9] rounded-xl border border-[#E2E7EE] bg-white px-2.5 py-1 text-[11px] text-[#475D7A] shadow-sm">
              {sources.map((source, index) => (
                <li
                  key={`${source.document_id ?? source.filename}-${source.page ?? index}`}
                  className="flex items-center justify-between gap-3 py-1"
                >
                  <span className="flex min-w-0 items-center gap-1.5">
                    <span className="h-1.5 w-1.5 shrink-0 rounded-full bg-[#1B3A63]/50" />
                    <span className="truncate font-medium text-[#1B3A63]" title={source.filename}>
                      {source.filename}
                    </span>
                  </span>
                  {source.page != null && (
                    <span className="shrink-0 rounded bg-[#F1F5F9] px-1.5 py-0.5 font-mono text-[10px] text-[#64748B]">
                      p.{source.page}
                    </span>
                  )}
                </li>
              ))}
            </ul>
          )}
        </div>
      </div>
    </div>
  )
}
