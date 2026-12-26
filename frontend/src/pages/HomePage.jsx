import { useEffect, useRef, useState } from 'react'
import { ChatHeader } from '../components/ChatHeader'
import { ChatInput } from '../components/ChatInput'
import { ChatMessage } from '../components/ChatMessage'
import { ChatSidebar } from '../components/ChatSidebar'
import { CreateTicketModal } from '../components/CreateTicketModal'

const WELCOME_MESSAGE = {
  id: 'welcome',
  sender: 'assistant',
  text: 'Hello! I am your IT Helpdesk Assistant. Ask me anything about VPN, password resets, email setup, or software access. If you need further help, click Create Ticket in the top right.',
  timestamp: 'Just now',
}

const INITIAL_CONVERSATIONS = [
  { id: 'c-1', title: 'VPN & Access Help', messages: [WELCOME_MESSAGE] },
]

function formatTime() {
  return new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })
}

export function HomePage() {
  const [conversations, setConversations] = useState(INITIAL_CONVERSATIONS)
  const [activeId, setActiveId] = useState(INITIAL_CONVERSATIONS[0].id)
  const [ticketModalOpen, setTicketModalOpen] = useState(false)
  const [notice, setNotice] = useState('')
  const bottomRef = useRef(null)

  const activeChat = conversations.find((chat) => chat.id === activeId) || conversations[0]

  useEffect(() => {
    bottomRef.current?.scrollIntoView({ behavior: 'smooth' })
  }, [activeChat?.messages.length])

  const handleNewChat = () => {
    const newId = `c-${Date.now()}`
    const newChat = {
      id: newId,
      title: 'New Conversation',
      messages: [WELCOME_MESSAGE],
    }
    setConversations((prev) => [newChat, ...prev])
    setActiveId(newId)
  }

  const handleSend = (text) => {
    const userMessage = {
      id: `u-${Date.now()}`,
      sender: 'user',
      text,
      timestamp: formatTime(),
    }
    const placeholderReply = {
      id: `a-${Date.now() + 1}`,
      sender: 'assistant',
      text: 'This is a UI preview. Backend chat integration will be connected shortly.',
      timestamp: formatTime(),
    }

    setConversations((prev) =>
      prev.map((chat) => {
        if (chat.id !== activeId) return chat
        const isFirstUserMessage = chat.messages.length === 1
        return {
          ...chat,
          title: isFirstUserMessage ? text.slice(0, 28) : chat.title,
          messages: [...chat.messages, userMessage, placeholderReply],
        }
      })
    )
  }

  const handleTicketCreated = (ticket) => {
    setNotice(
      `Ticket "${ticket.subject}" drafted (${ticket.category}). Backend submission will be connected soon.`
    )
    setTimeout(() => setNotice(''), 5000)
  }

  return (
    <div className="flex h-screen flex-col bg-[#F5F7FA] text-[#0B1628]">
      <ChatHeader onCreateTicket={() => setTicketModalOpen(true)} />

      <div className="flex flex-1 overflow-hidden">
        <ChatSidebar
          conversations={conversations}
          activeConversationId={activeId}
          onSelectConversation={setActiveId}
          onNewChat={handleNewChat}
          onQuickPrompt={handleSend}
        />

        <main className="mx-auto flex w-full max-w-4xl flex-1 flex-col overflow-hidden px-4 py-6 sm:px-6">
          {notice && (
            <div className="mb-4 flex items-center justify-between gap-3 rounded-xl border border-[#C5D4E8] bg-white px-4 py-2.5 text-xs font-medium text-[#0B1628] shadow-xs">
              <span>{notice}</span>
              <button
                type="button"
                onClick={() => setNotice('')}
                className="text-[#475D7A] hover:text-[#0B1628]"
              >
                ✕
              </button>
            </div>
          )}

          <div className="flex-1 space-y-4 overflow-y-auto pr-1">
            {activeChat.messages.map((message) => (
              <ChatMessage key={message.id} message={message} />
            ))}
            <div ref={bottomRef} />
          </div>

          <div className="mt-4 pt-2">
            <ChatInput onSend={handleSend} />
            <p className="mt-2 text-center text-[11px] text-[#64748B]">
              IT Helpdesk Assistant · UI preview mode
            </p>
          </div>
        </main>
      </div>

      <CreateTicketModal
        isOpen={ticketModalOpen}
        onClose={() => setTicketModalOpen(false)}
        onCreated={handleTicketCreated}
      />
    </div>
  )
}
