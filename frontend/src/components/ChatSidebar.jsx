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
  onNewChat,
  onQuickPrompt,
}) {
  return (
    <aside className="hidden w-72 shrink-0 flex-col border-r border-[#E2E7EE] bg-[#0B1628] text-white md:flex">
      <div className="p-4">
        <button
          type="button"
          onClick={onNewChat}
          className="flex w-full items-center justify-center gap-2 rounded-xl border border-white/15 bg-[#1B3A63] px-4 py-2.5 text-xs font-semibold text-white shadow-sm transition hover:bg-[#142D4F]"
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
            {conversations.map((chat) => {
              const isActive = chat.id === activeConversationId
              return (
                <button
                  key={chat.id}
                  type="button"
                  onClick={() => onSelectConversation(chat.id)}
                  className={`w-full truncate rounded-lg px-3 py-2 text-left text-xs transition ${
                    isActive
                      ? 'bg-white/15 font-semibold text-white'
                      : 'text-[#CBD5E1] hover:bg-white/10 hover:text-white'
                  }`}
                >
                  {chat.title}
                </button>
              )
            })}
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
                onClick={() => onQuickPrompt(topic)}
                className="w-full rounded-lg border border-white/10 bg-white/5 px-3 py-2 text-left text-xs text-[#CBD5E1] transition hover:border-white/25 hover:bg-white/10 hover:text-white"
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
