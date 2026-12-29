export function ChatMessage({ message }) {
  const isUser = message.sender === 'user'

  return (
    <div className={`flex ${isUser ? 'justify-end' : 'justify-start'}`}>
      <div className={`flex max-w-[82%] gap-3 sm:max-w-[70%] ${isUser ? 'flex-row-reverse' : ''}`}>
        <div
          className={`flex h-8 w-8 shrink-0 items-center justify-center rounded-full text-[11px] font-bold ${
            isUser
              ? 'bg-[#1B3A63] text-white'
              : 'border border-[#E2E7EE] bg-[#0B1628] text-white'
          }`}
        >
          {isUser ? 'You' : 'AI'}
        </div>

        <div className={isUser ? 'text-right' : 'text-left'}>
          <div
            className={`rounded-2xl px-4 py-3 text-sm leading-relaxed shadow-xs ${
              isUser
                ? 'rounded-tr-sm bg-[#1B3A63] text-white'
                : 'rounded-tl-sm border border-[#E2E7EE] bg-white text-[#0B1628]'
            }`}
          >
            {message.text}
          </div>
          {message.timestamp && (
            <p className="mt-1 px-1 text-[11px] text-[#64748B]">{message.timestamp}</p>
          )}
        </div>
      </div>
    </div>
  )
}
