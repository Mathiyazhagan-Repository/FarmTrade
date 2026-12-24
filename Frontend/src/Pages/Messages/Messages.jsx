import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import { ArrowLeft, CheckCheck, MessageCircle, Search, Send, Sprout } from 'lucide-react'
import { useNavigate, useParams } from 'react-router-dom'
import api from '../../Services/api'
import { EmptyState, ErrorState } from '../../Components/UI/Feedback'
import formatCurrency from '../../Utils/formatCurrency'

const listingImageUrl = (image) => (
  image?.startsWith('http') ? image : `${import.meta.env.VITE_API_URL || ''}${image || ''}`
)

const formatMessageTime = (value) => {
  if (!value || !Number.isFinite(new Date(value).getTime())) return ''
  return new Intl.DateTimeFormat('en-IN', {
    hour: 'numeric',
    minute: '2-digit',
  }).format(new Date(value))
}

const formatConversationDate = (value) => {
  if (!value || !Number.isFinite(new Date(value).getTime())) return ''
  const date = new Date(value)
  const today = new Date()
  if (date.toLocaleDateString() === today.toLocaleDateString()) return 'Today'
  return new Intl.DateTimeFormat('en-IN', { day: 'numeric', month: 'short' }).format(date)
}

const Messages = ({ mode = 'buyer' }) => {
  const isSeller = mode === 'seller'
  const { id } = useParams()
  const navigate = useNavigate()
  const [conversations, setConversations] = useState([])
  const [conversation, setConversation] = useState(null)
  const [messages, setMessages] = useState([])
  const [search, setSearch] = useState('')
  const [loadingList, setLoadingList] = useState(true)
  const [loadingConversation, setLoadingConversation] = useState(false)
  const [sending, setSending] = useState(false)
  const [error, setError] = useState('')
  const [composerError, setComposerError] = useState('')
  const [draft, setDraft] = useState('')
  const messageEndRef = useRef(null)

  const loadList = useCallback(async (silent = false) => {
    try {
      if (!silent) setLoadingList(true)
      setError('')
      const response = await api.get('/api/messages/conversations')
      if (!Array.isArray(response.data.data)) throw new Error('Invalid conversation response.')
      setConversations(response.data.data)
    } catch (requestError) {
      setError(requestError.response?.data?.message || 'Conversations could not be loaded.')
    } finally {
      if (!silent) setLoadingList(false)
    }
  }, [])

  const loadConversation = useCallback(async (conversationId) => {
    if (!conversationId) return
    try {
      setLoadingConversation(true)
      setComposerError('')
      const response = await api.get(`/api/messages/conversations/${conversationId}`)
      setConversation(response.data.data)
      setMessages(response.data.messages || [])
    } catch (requestError) {
      setComposerError(requestError.response?.data?.message || 'Conversation could not be loaded.')
    } finally {
      setLoadingConversation(false)
    }
  }, [])

  useEffect(() => {
    loadList()
  }, [loadList])

  useEffect(() => {
    if (id) loadConversation(id)
  }, [id, loadConversation])

  useEffect(() => {
    const interval = window.setInterval(() => {
      loadList(true)
      if (id) loadConversation(id)
    }, 20_000)
    return () => window.clearInterval(interval)
  }, [id, loadConversation, loadList])

  useEffect(() => {
    messageEndRef.current?.scrollIntoView({ block: 'end', behavior: 'smooth' })
  }, [messages])

  const filteredConversations = useMemo(() => {
    const term = search.trim().toLowerCase()
    if (!term) return conversations
    return conversations.filter((item) => (
      item.animal?.title?.toLowerCase().includes(term) ||
      item.otherParticipant?.name?.toLowerCase().includes(term)
    ))
  }, [conversations, search])

  const openConversation = (conversationId) => {
    navigate(isSeller ? `/seller/messages/${conversationId}` : `/messages/${conversationId}`)
  }

  const sendMessage = async (event) => {
    event.preventDefault()
    const body = draft.trim()
    if (!body || body.length > 2000 || sending || !id) return
    try {
      setSending(true)
      setComposerError('')
      const response = await api.post(`/api/messages/conversations/${id}/messages`, { body })
      setMessages((current) => [...current, response.data.data])
      setDraft('')
      await loadList(true)
    } catch (requestError) {
      setComposerError(requestError.response?.data?.message || 'Message could not be sent.')
    } finally {
      setSending(false)
    }
  }

  const selectedConversation = conversation
  const animalImage = selectedConversation?.animal?.image || selectedConversation?.animal?.images?.[0]

  return (
    <div className={`page-shell marketplace-messages${id ? ' has-open-conversation' : ''}`}>
      <aside className="marketplace-conversation-sidebar">
        <header className="marketplace-conversation-heading">
          <div>
            <p className="section-kicker">{isSeller ? 'Seller inbox' : 'Marketplace inbox'}</p>
            <h1>Messages</h1>
          </div>
          <span className="marketplace-message-count">
            {conversations.reduce((total, item) => total + (item.unreadCount || 0), 0)}
          </span>
        </header>
        <label className="marketplace-conversation-search">
          <Search size={16} aria-hidden="true" />
          <span className="sr-only">Search conversations</span>
          <input
            type="search"
            value={search}
            onChange={(event) => setSearch(event.target.value)}
            placeholder="Search messages"
          />
        </label>
        {loadingList ? (
          <p className="marketplace-message-loading" role="status">Loading conversations…</p>
        ) : error ? (
          <ErrorState description={error} onRetry={() => loadList()} />
        ) : filteredConversations.length === 0 ? (
          <div className="marketplace-conversation-empty">
            <MessageCircle size={22} aria-hidden="true" />
            <strong>No conversations</strong>
            <span>{isSeller ? 'Buyer messages will appear here.' : 'Enquire about a listing to start a conversation.'}</span>
          </div>
        ) : (
          <div className="marketplace-conversation-list">
            {filteredConversations.map((item) => {
              const image = item.animal?.image || item.animal?.images?.[0]
              return (
                <button
                  type="button"
                  key={item.id}
                  className={`marketplace-conversation-item${id === item.id ? ' is-active' : ''}`}
                  onClick={() => openConversation(item.id)}
                >
                  {image ? (
                    <img src={listingImageUrl(image)} alt="" />
                  ) : (
                    <span className="marketplace-conversation-avatar"><Sprout size={20} aria-hidden="true" /></span>
                  )}
                  <span className="marketplace-conversation-copy">
                    <strong>{item.otherParticipant?.name || (isSeller ? 'Buyer' : 'Seller')}</strong>
                    <span>{item.animal?.title || 'Listing unavailable'}</span>
                    <small>{item.lastMessage || 'Start the conversation'}</small>
                  </span>
                  <span className="marketplace-conversation-meta">
                    <small>{formatConversationDate(item.lastMessageAt)}</small>
                    {item.unreadCount > 0 && <b aria-label={`${item.unreadCount} unread`}>{item.unreadCount}</b>}
                  </span>
                </button>
              )
            })}
          </div>
        )}
      </aside>

      <main className="marketplace-message-panel">
        {!id ? (
          <EmptyState
            title="Choose a conversation"
            description="Select a buyer or seller conversation to read and send messages."
            action={null}
          />
        ) : loadingConversation ? (
          <p className="marketplace-message-loading" role="status">Loading conversation…</p>
        ) : (
          <>
            <header className="marketplace-message-header">
              <button
                type="button"
                className="marketplace-message-back"
                aria-label="Back to conversations"
                onClick={() => navigate(isSeller ? '/seller/messages' : '/messages')}
              >
                <ArrowLeft size={18} aria-hidden="true" />
              </button>
              {animalImage ? (
                <img src={listingImageUrl(animalImage)} alt="" />
              ) : (
                <span className="marketplace-message-header-avatar"><Sprout size={18} aria-hidden="true" /></span>
              )}
              <div>
                <strong>{selectedConversation?.otherParticipant?.name || (isSeller ? 'Buyer' : 'Seller')}</strong>
                <span>{selectedConversation?.animal?.title || 'Listing unavailable'}</span>
              </div>
              {selectedConversation?.animal?.price !== undefined && (
                <small>{formatCurrency(selectedConversation.animal.price)}</small>
              )}
            </header>

            {composerError && <p className="marketplace-message-error" role="alert">{composerError}</p>}
            <section className="marketplace-message-history" aria-label="Message history">
              {messages.length === 0 ? (
                <div className="marketplace-message-empty-history">
                  <MessageCircle size={24} aria-hidden="true" />
                  <p>There are no messages in this conversation yet.</p>
                </div>
              ) : (
                messages.map((message) => (
                  <article
                    className={`marketplace-message-bubble${message.isMine ? ' is-mine' : ' is-theirs'}`}
                    key={message.id}
                  >
                    <p>{message.body}</p>
                    <span>
                      {formatMessageTime(message.createdAt)}
                      {message.isMine && <CheckCheck size={13} aria-hidden="true" />}
                    </span>
                  </article>
                ))
              )}
              <div ref={messageEndRef} />
            </section>

            <form className="marketplace-message-composer" onSubmit={sendMessage}>
              <label className="sr-only" htmlFor="marketplace-message-draft">Write a message</label>
              <textarea
                id="marketplace-message-draft"
                value={draft}
                maxLength={2000}
                rows="1"
                placeholder="Write a message…"
                onChange={(event) => setDraft(event.target.value)}
                onKeyDown={(event) => {
                  if (event.key === 'Enter' && !event.shiftKey) {
                    event.preventDefault()
                    event.currentTarget.form?.requestSubmit()
                  }
                }}
                disabled={sending}
              />
              <button type="submit" disabled={sending || !draft.trim()} aria-label="Send message">
                {sending ? <span className="marketplace-message-spinner" aria-hidden="true" /> : <Send size={18} aria-hidden="true" />}
              </button>
            </form>
          </>
        )}
      </main>
    </div>
  )
}

export default Messages
