import { useCallback, useEffect, useRef, useState } from 'react'
import { Navbar } from '../components/Navbar'
import { ChatInput } from '../components/ChatInput'
import { ChatMessage } from '../components/ChatMessage'
import { ChatSidebar } from '../components/ChatSidebar'
import { CreateTicketModal } from '../components/CreateTicketModal'
import { InlineTicketCard } from '../components/InlineTicketCard'
import { useAuth } from '../context/AuthContext'
import { uploadTicketImages } from '../utils/ticketImages'

const API_BASE_URL = (import.meta.env.VITE_API_BASE_URL || 'http://127.0.0.1:8081').replace(
  /\/+$/,
  ''
)

const QUICK_TOPICS = [
  'Connect to VPN',
  'Fix Wi-Fi issue',
  'Request software license',
  'Enroll phone in MDM',
]

const WELCOME_MESSAGE = {
  id: 'welcome',
  sender: 'assistant',
  text: 'Hello! I am ResolveIQ, your IT Helpdesk Assistant. Ask me anything about VPN, password resets, email setup, or software access. If needed, I can also create a support ticket for you.',
  sources: [],
  timestamp: '',
}

function formatTime() {
  return new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })
}

function mapBackendChat(chat) {
  return {
    id: chat.id,
    sender: chat.role === 'user' ? 'user' : 'assistant',
    text: chat.chat_content,
    sources: Array.isArray(chat.sources) ? chat.sources : [],
    ticket_offered: Boolean(chat.ticket_offered),
    timestamp: '',
  }
}

const DRAFT_STORAGE_PREFIX = 'resolveiq_draft_'

function loadStoredDraft(sessionId) {
  if (!sessionId) return null
  try {
    const raw = sessionStorage.getItem(`${DRAFT_STORAGE_PREFIX}${sessionId}`)
    if (!raw) return null
    const parsed = JSON.parse(raw)
    if (parsed && typeof parsed.title === 'string' && typeof parsed.description === 'string') {
      return { ...parsed, sessionId }
    }
  } catch {
    return null
  }
  return null
}

function saveStoredDraft(sessionId, draft) {
  if (!sessionId) return
  try {
    if (draft) {
      sessionStorage.setItem(
        `${DRAFT_STORAGE_PREFIX}${sessionId}`,
        JSON.stringify({
          title: draft.title,
          description: draft.description,
          category: draft.category,
        })
      )
    } else {
      sessionStorage.removeItem(`${DRAFT_STORAGE_PREFIX}${sessionId}`)
    }
  } catch {
    // Ignore storage quota errors
  }
}

export function HomePage() {
  const { token } = useAuth()
  const [conversations, setConversations] = useState([])
  const [activeId, setActiveId] = useState(null)
  const [loadingSessions, setLoadingSessions] = useState(true)
  const [loadingMessages, setLoadingMessages] = useState(false)
  const [sending, setSending] = useState(false)
  const [ticketModalOpen, setTicketModalOpen] = useState(false)
  const [ticketInitialValues, setTicketInitialValues] = useState(null)
  const [submittingTicket, setSubmittingTicket] = useState(false)
  const [pendingTicket, setPendingTicket] = useState(null)
  const [draftVersion, setDraftVersion] = useState(0)
  const draftImageFilesRef = useRef([])
  const [toast, setToast] = useState(null)
  const toastTimerRef = useRef(null)
  const bottomRef = useRef(null)

  const activeChat = conversations.find((chat) => chat.id === activeId) || null
  const displayedMessages = [WELCOME_MESSAGE, ...(activeChat?.messages || [])]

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
  }, [displayedMessages.length, sending, pendingTicket])

  const loadSessionMessages = useCallback(
    async (sessionId) => {
      setLoadingMessages(true)
      try {
        const res = await fetch(`${API_BASE_URL}/chat/sessions/${sessionId}`, {
          headers: { Authorization: `Bearer ${token}` },
        })
        const body = await res.json().catch(() => ({}))
        if (!res.ok) {
          throw new Error(body?.detail || body?.message || 'Failed to load chat session.')
        }
        const mapped = Array.isArray(body?.chats) ? body.chats.map(mapBackendChat) : []
        setConversations((prev) =>
          prev.map((chat) =>
            chat.id === sessionId ? { ...chat, messages: mapped, loaded: true } : chat
          )
        )
      } catch (err) {
        showToast(err.message || 'Failed to load chat session.', 'error')
      } finally {
        setLoadingMessages(false)
      }
    },
    [token, showToast]
  )

  useEffect(() => {
    if (!token) return
    let cancelled = false

    const fetchSessions = async () => {
      setLoadingSessions(true)
      try {
        const res = await fetch(`${API_BASE_URL}/chat/sessions`, {
          headers: { Authorization: `Bearer ${token}` },
        })
        const body = await res.json().catch(() => ({}))
        if (!res.ok) {
          throw new Error(body?.detail || body?.message || 'Failed to load chat sessions.')
        }
        if (cancelled) return
        const list = Array.isArray(body)
          ? body.map((session) => ({ ...session, messages: [], loaded: false }))
          : []
        setConversations(list)
        if (list.length > 0) {
          setActiveId(list[0].id)
          setPendingTicket(loadStoredDraft(list[0].id))
          loadSessionMessages(list[0].id)
        }
      } catch (err) {
        if (!cancelled) showToast(err.message || 'Failed to load chat sessions.', 'error')
      } finally {
        if (!cancelled) setLoadingSessions(false)
      }
    }

    fetchSessions()
    return () => {
      cancelled = true
    }
  }, [token, loadSessionMessages, showToast])

  const createSession = async (title = 'New Conversation') => {
    const res = await fetch(`${API_BASE_URL}/chat/sessions`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${token}`,
      },
      body: JSON.stringify({ title }),
    })
    const body = await res.json().catch(() => ({}))
    if (!res.ok) {
      throw new Error(body?.detail || body?.message || 'Failed to create chat session.')
    }
    const newChat = { ...body, messages: [], loaded: true }
    setConversations((prev) => [newChat, ...prev])
    setActiveId(newChat.id)
    return newChat
  }

  const handleSelectConversation = (sessionId) => {
    setActiveId(sessionId)
    setPendingTicket(loadStoredDraft(sessionId))
    draftImageFilesRef.current = []
    const target = conversations.find((chat) => chat.id === sessionId)
    if (target && !target.loaded) {
      loadSessionMessages(sessionId)
    }
  }

  const handleNewChat = async () => {
    try {
      setPendingTicket(null)
      await createSession('New Conversation')
    } catch (err) {
      showToast(err.message || 'Failed to create new chat.', 'error')
    }
  }

  const handleDeleteConversation = async (sessionId) => {
    try {
      const res = await fetch(`${API_BASE_URL}/chat/sessions/${sessionId}`, {
        method: 'DELETE',
        headers: { Authorization: `Bearer ${token}` },
      })
      const body = await res.json().catch(() => ({}))
      if (!res.ok) {
        throw new Error(body?.detail || body?.message || 'Failed to delete chat session.')
      }

      const remaining = conversations.filter((chat) => chat.id !== sessionId)
      setConversations(remaining)

      if (pendingTicket?.sessionId === sessionId) {
        setPendingTicket(null)
        saveStoredDraft(sessionId, null)
      }

      if (activeId === sessionId) {
        if (remaining.length > 0) {
          const nextChat = remaining[0]
          setActiveId(nextChat.id)
          if (!nextChat.loaded) loadSessionMessages(nextChat.id)
        } else {
          setActiveId(null)
        }
      }

      showToast('Chat session deleted.', 'success')
    } catch (err) {
      showToast(err.message || 'Failed to delete chat session.', 'error')
    }
  }

  const handleDraftChange = (updatedDraft) => {
    if (!activeId) return
    const next = { ...updatedDraft, sessionId: activeId }
    setPendingTicket(next)
    saveStoredDraft(activeId, next)
  }

  const handleSend = async (text) => {
    if (sending) return
    const activeDraft =
      pendingTicket && pendingTicket.sessionId === activeId ? pendingTicket : null
    setSending(true)

    let sessionId = activeId
    const optimisticId = `temp-${Date.now()}`
    const optimisticUserMessage = {
      id: optimisticId,
      sender: 'user',
      text,
      sources: [],
      timestamp: formatTime(),
    }

    try {
      if (!sessionId) {
        const created = await createSession(text.slice(0, 40))
        sessionId = created.id
      }

      setConversations((prev) =>
        prev.map((chat) => {
          if (chat.id !== sessionId) return chat
          const isDefaultTitle = ['new conversation', 'new chat', ''].includes(
            (chat.title || '').trim().toLowerCase()
          )
          const hasMessages = (chat.messages || []).length > 0
          const nextTitle =
            isDefaultTitle && !hasMessages
              ? text.length > 50
                ? `${text.slice(0, 47).trimEnd()}...`
                : text
              : chat.title
          return {
            ...chat,
            title: nextTitle,
            messages: [...(chat.messages || []), optimisticUserMessage],
          }
        })
      )

      const formData = new FormData()
      formData.append('chat_content', text)
      if (activeDraft) {
        formData.append(
          'current_draft',
          JSON.stringify({
            title: activeDraft.title,
            description: activeDraft.description,
            category: activeDraft.category,
          })
        )
      }

      const controller = new AbortController()
      const timeoutId = setTimeout(() => controller.abort(), 45000)

      let res
      try {
        res = await fetch(`${API_BASE_URL}/chat/sessions/${sessionId}/messages`, {
          method: 'POST',
          headers: {
            Authorization: `Bearer ${token}`,
          },
          body: formData,
          signal: controller.signal,
        })
      } catch (fetchErr) {
        if (fetchErr?.name === 'AbortError') {
          throw new Error('Request timed out. Please try again.')
        }
        throw fetchErr
      } finally {
        clearTimeout(timeoutId)
      }
      const body = await res.json().catch(() => ({}))
      if (!res.ok) {
        throw new Error(body?.detail || body?.message || 'Failed to send message.')
      }

      const savedUserMessage = mapBackendChat(body.user_message)
      const aiMessage = {
        ...mapBackendChat(body.ai_message),
        ticket_offered: Boolean(body.ticket_offered),
        sources: Array.isArray(body.sources)
          ? body.sources
          : Array.isArray(body.ai_message?.sources)
            ? body.ai_message.sources
            : [],
      }

      const isDraftSubmit = body.draft_action === 'submit' && Boolean(activeDraft)

      setConversations((prev) =>
        prev.map((chat) => {
          if (chat.id !== sessionId) return chat
          const withoutOptimistic = (chat.messages || []).filter((m) => m.id !== optimisticId)
          return {
            ...chat,
            messages: isDraftSubmit
              ? [...withoutOptimistic, savedUserMessage]
              : [...withoutOptimistic, savedUserMessage, aiMessage],
            loaded: true,
          }
        })
      )

      if (isDraftSubmit) {
        await handleCreateTicket({
          title: activeDraft.title,
          description: activeDraft.description,
          category: activeDraft.category,
          imageFiles: draftImageFilesRef.current,
        })
      } else if (body.draft_action === 'cancel') {
        setPendingTicket(null)
        draftImageFilesRef.current = []
        saveStoredDraft(sessionId, null)
      } else if (body.pending_ticket) {
        const nextDraft = { ...body.pending_ticket, sessionId }
        setPendingTicket(nextDraft)
        setDraftVersion((v) => v + 1)
        saveStoredDraft(sessionId, nextDraft)
      }
    } catch (err) {
      if (sessionId) {
        setConversations((prev) =>
          prev.map((chat) =>
            chat.id === sessionId
              ? {
                  ...chat,
                  messages: (chat.messages || []).filter((m) => m.id !== optimisticId),
                }
              : chat
          )
        )
      }
      showToast(err.message || 'Failed to send message.', 'error')
    } finally {
      setSending(false)
    }
  }

  const handleCreateTicket = async (payload) => {
    setSubmittingTicket(true)
    try {
      let sessionId = activeId
      if (!sessionId) {
        const created = await createSession(payload.title.slice(0, 40) || 'Support Ticket')
        sessionId = created.id
      }

      const image_urls = await uploadTicketImages(API_BASE_URL, token, payload.imageFiles || [])

      const res = await fetch(`${API_BASE_URL}/chat/sessions/${sessionId}/confirm-ticket`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${token}`,
        },
        body: JSON.stringify({
          title: payload.title,
          description: payload.description,
          category: payload.category,
          ...(image_urls.length > 0 ? { image_urls } : {}),
        }),
      })
      const body = await res.json().catch(() => ({}))
      if (!res.ok) {
        throw new Error(body?.detail || body?.message || 'Failed to create ticket.')
      }

      if (body.ai_message) {
        const confirmationMessage = mapBackendChat(body.ai_message)
        setConversations((prev) =>
          prev.map((chat) =>
            chat.id === sessionId
              ? {
                  ...chat,
                  messages: [...(chat.messages || []), confirmationMessage],
                  loaded: true,
                }
              : chat
          )
        )
      }

      const createdId = body?.ticket?.ticket_id
      setPendingTicket(null)
      draftImageFilesRef.current = []
      saveStoredDraft(sessionId, null)
      showToast(
        createdId
          ? `Ticket #${createdId} created — visible in My Tickets.`
          : 'Ticket created — visible in My Tickets.',
        'success'
      )
    } finally {
      setSubmittingTicket(false)
    }
  }

  return (
    <div className="flex h-screen flex-col bg-[#F5F7FA] text-[#0B1628]">
      <Navbar
        variant="dark"
        onCreateTicket={() => {
          setTicketInitialValues(null)
          setTicketModalOpen(true)
        }}
      />

      <div className="flex flex-1 overflow-hidden">
        <ChatSidebar
          conversations={conversations}
          activeConversationId={activeId}
          onSelectConversation={handleSelectConversation}
          onDeleteConversation={handleDeleteConversation}
          onNewChat={handleNewChat}
          loading={loadingSessions}
          disabled={sending}
        />

        <main className="flex flex-1 flex-col overflow-hidden bg-gradient-to-b from-[#F8FAFC] to-[#F1F5F9]">
          <div className="flex-1 overflow-y-auto">
            <div className="mx-auto w-full max-w-5xl space-y-3.5 px-4 py-4 sm:px-6">
              {loadingMessages ? (
                <p className="py-10 text-center text-sm text-[#475D7A]">Loading conversation...</p>
              ) : (
                displayedMessages.map((message, index) => (
                  <ChatMessage
                    key={message.id}
                    message={message}
                    isLatest={index === displayedMessages.length - 1}
                    onCreateTicket={() => handleSend('Yes, please create a support ticket.')}
                  />
                ))
              )}
              {!sending && pendingTicket && pendingTicket.sessionId === activeId && (
                <InlineTicketCard
                  key={`${pendingTicket.sessionId}-${draftVersion}`}
                  proposal={pendingTicket}
                  onSend={handleCreateTicket}
                  onChange={handleDraftChange}
                  onImagesChange={(files) => {
                    draftImageFilesRef.current = files
                  }}
                  onCancel={() => {
                    setPendingTicket(null)
                    draftImageFilesRef.current = []
                    saveStoredDraft(activeId, null)
                  }}
                  submitting={submittingTicket}
                />
              )}
              {sending && (
                <ChatMessage
                  message={{
                    id: 'typing-indicator',
                    sender: 'assistant',
                    text: 'Thinking...',
                    sources: [],
                  }}
                />
              )}
              <div ref={bottomRef} />
            </div>
          </div>

          <div className="border-t border-[#E2E7EE]/80 bg-white/70 px-4 py-2.5 backdrop-blur-xs sm:px-6">
            <div className="mx-auto w-full max-w-5xl">
              {!loadingMessages && !sending && !(activeChat?.messages?.length > 0) && (
                <div className="mb-2.5 flex flex-nowrap items-center justify-center gap-2 overflow-x-auto">
                  {QUICK_TOPICS.map((topic) => (
                    <button
                      key={topic}
                      type="button"
                      onClick={() => handleSend(topic)}
                      className="shrink-0 whitespace-nowrap rounded-full border border-[#CBD5E1] bg-white px-3.5 py-1.5 text-xs font-medium text-[#1B3A63] shadow-2xs transition hover:border-[#1B3A63] hover:bg-[#0B1628] hover:text-white"
                    >
                      {topic}
                    </button>
                  ))}
                </div>
              )}
              <ChatInput onSend={handleSend} disabled={sending || loadingMessages} />
              <p className="mt-1.5 text-center text-[10.5px] tracking-wide text-[#94A3B8]">
                ResolveIQ · Grounded in approved IT policy documents
              </p>
            </div>
          </div>
        </main>
      </div>

      <CreateTicketModal
        isOpen={ticketModalOpen}
        onClose={() => {
          setTicketModalOpen(false)
          setTicketInitialValues(null)
        }}
        onSubmit={handleCreateTicket}
        submitting={submittingTicket}
        initialValues={ticketInitialValues}
        modalTitle="Confirm Support Ticket"
        modalSubtitle="Review the details below and click Send to create the ticket via ResolveIQ."
        submitLabel="Send"
        hidePriority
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
