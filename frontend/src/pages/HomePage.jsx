import { useCallback, useEffect, useRef, useState } from 'react'
import { ChatHeader } from '../components/ChatHeader'
import { ChatInput } from '../components/ChatInput'
import { ChatMessage } from '../components/ChatMessage'
import { ChatSidebar } from '../components/ChatSidebar'
import { CreateTicketModal } from '../components/CreateTicketModal'
import { useAuth } from '../context/AuthContext'

const API_BASE_URL = (import.meta.env.VITE_API_BASE_URL || 'http://127.0.0.1:8081').replace(
  /\/+$/,
  ''
)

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
  const { token } = useAuth()
  const [conversations, setConversations] = useState(INITIAL_CONVERSATIONS)
  const [activeId, setActiveId] = useState(INITIAL_CONVERSATIONS[0].id)
  const [ticketModalOpen, setTicketModalOpen] = useState(false)
  const [submittingTicket, setSubmittingTicket] = useState(false)
  const [toast, setToast] = useState(null)
  const toastTimerRef = useRef(null)
  const bottomRef = useRef(null)

  const activeChat = conversations.find((chat) => chat.id === activeId) || conversations[0]

  const showToast = useCallback((message, type = 'success') => {
    setToast({ message, type })
    if (toastTimerRef.current) clearTimeout(toastTimerRef.current)
    toastTimerRef.current = setTimeout(() => setToast(null), 3000)
  }, [])

  useEffect(() => {
    return () => {
      if (toastTimerRef.current) clearTimeout(toastTimerRef.current)
    }
  }, [])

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
      text: 'Chat QA backend endpoint is not connected yet. Use Create Ticket in the top right to raise a real ticket.',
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

  const handleCreateTicket = async (payload) => {
    setSubmittingTicket(true)
    try {
      const res = await fetch(`${API_BASE_URL}/tickets`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${token}`,
        },
        body: JSON.stringify(payload),
      })
      const body = await res.json().catch(() => ({}))
      if (!res.ok) {
        throw new Error(body?.message || body?.detail || 'Failed to create ticket.')
      }
      const createdId = body?.data?.ticket_id
      showToast(
        createdId ? `Ticket #${createdId} created successfully.` : 'Ticket created successfully.',
        'success'
      )
    } finally {
      setSubmittingTicket(false)
    }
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
          <div className="flex-1 space-y-4 overflow-y-auto pr-1">
            {activeChat.messages.map((message) => (
              <ChatMessage key={message.id} message={message} />
            ))}
            <div ref={bottomRef} />
          </div>

          <div className="mt-4 pt-2">
            <ChatInput onSend={handleSend} />
            <p className="mt-2 text-center text-[11px] text-[#64748B]">
              IT Helpdesk Assistant
            </p>
          </div>
        </main>
      </div>

      <CreateTicketModal
        isOpen={ticketModalOpen}
        onClose={() => setTicketModalOpen(false)}
        onSubmit={handleCreateTicket}
        submitting={submittingTicket}
      />

      {toast && (
        <div
          role="status"
          className={`fixed right-5 bottom-5 z-50 flex items-center gap-3 rounded-xl border px-4 py-3 text-xs font-semibold shadow-xl ${
            toast.type === 'error'
              ? 'border-red-300 bg-red-50 text-red-800'
              : 'border-emerald-300 bg-emerald-50 text-emerald-800'
          }`}
        >
          <span
            className={`h-2 w-2 rounded-full ${
              toast.type === 'error' ? 'bg-red-600' : 'bg-emerald-600'
            }`}
          />
          <span>{toast.message}</span>
          <button
            type="button"
            onClick={() => setToast(null)}
            aria-label="Dismiss notification"
            className="ml-1 opacity-70 transition hover:opacity-100"
          >
            ✕
          </button>
        </div>
      )}
    </div>
  )
}
