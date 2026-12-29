const QUICK_TOPICS = [
  'How do I connect to the company VPN?',
  'How can I reset my password?',
  'How do I set up Outlook on mobile?',
  'Request approved software installation',
]

export function ChatSidebar({
  conversations,
  activeConversationId,
  onSelectConversation,
  onDeleteConversation,
  onNewChat,
  onQuickPrompt,
  loading = false,
  disabled = false,
}) {
  return (
    <aside className="hidden w-72 shrink-0 flex-col border-r border-[#E2E7EE] bg-[#0B1628] text-white md:flex">
      <div className="p-4">
        <button
          type="button"
          onClick={onNewChat}
          disabled={disabled}
          className="flex w-full items-center justify-center gap-2 rounded-xl border border-white/15 bg-[#1B3A63] px-4 py-2.5 text-xs font-semibold text-white shadow-sm transition hover:bg-[#142D4F] disabled:cursor-not-allowed disabled:opacity-60"
        >
          <span aria-hidden="true" className="text-sm leading-none">
            +
          </span>
          New Chat
        </button>
      </div>

      <div className="flex-1 space-y-6 overflow-y-auto px-3 pb-4">
        <div>
          <p className="mb-2 px-2 text-[11px] font-semibold tracking-wider text-[#94A3B8] uppercase">
            Recent Chats
          </p>
          <div className="space-y-1">
            {loading ? (
              <p className="px-3 py-2 text-xs text-[#94A3B8]">Loading chats...</p>
            ) : conversations.length === 0 ? (
              <p className="px-3 py-2 text-xs text-[#94A3B8]">No conversations yet.</p>
            ) : (
              conversations.map((chat) => {
                const isActive = chat.id === activeConversationId
                return (
                  <div
                    key={chat.id}
                    className={`group flex items-center gap-1 rounded-lg px-2 py-1 transition ${
                      isActive
                        ? 'bg-white/15 font-semibold text-white'
                        : 'text-[#CBD5E1] hover:bg-white/10 hover:text-white'
                    }`}
                  >
                    <button
                      type="button"
                      onClick={() => onSelectConversation(chat.id)}
                      className="min-w-0 flex-1 truncate px-1 py-1 text-left text-xs"
                      title={chat.title}
                    >
                      {chat.title}
                    </button>
                    {onDeleteConversation && (
                      <button
                        type="button"
                        disabled={disabled}
                        onClick={(e) => {
                          e.stopPropagation()
                          onDeleteConversation(chat.id)
                        }}
                        aria-label={`Delete chat ${chat.title}`}
                        title="Delete chat"
                        className="shrink-0 rounded p-1 text-[#94A3B8] opacity-0 transition hover:bg-white/10 hover:text-red-300 group-hover:opacity-100 disabled:opacity-40"
                      >
                        <svg className="h-3.5 w-3.5" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
                          <path d="M3 6h18" />
                          <path d="M8 6V4h8v2" />
                          <path d="M19 6l-1 14H6L5 6" />
                        </svg>
                      </button>
                    )}
                  </div>
                )
              })
            )}
          </div>
        </div>

        <div>
          <p className="mb-2 px-2 text-[11px] font-semibold tracking-wider text-[#94A3B8] uppercase">
            Quick Topics
          </p>
          <div className="space-y-1.5">
            {QUICK_TOPICS.map((topic) => (
              <button
                key={topic}
                type="button"
                disabled={disabled}
                onClick={() => onQuickPrompt(topic)}
                className="w-full rounded-lg border border-white/10 bg-white/5 px-3 py-2 text-left text-xs text-[#CBD5E1] transition hover:border-white/25 hover:bg-white/10 hover:text-white disabled:cursor-not-allowed disabled:opacity-60"
              >
                {topic}
              </button>
            ))}
          </div>
        </div>
      </div>

      <div className="border-t border-white/10 p-4">
        <div className="rounded-xl bg-white/5 p-3">
          <p className="text-xs font-semibold text-white">Need escalation?</p>
          <p className="mt-1 text-[11px] leading-relaxed text-[#94A3B8]">
            Use the Create Ticket button in the top right to reach IT Support.
          </p>
        </div>
      </div>
    </aside>
  )
}
