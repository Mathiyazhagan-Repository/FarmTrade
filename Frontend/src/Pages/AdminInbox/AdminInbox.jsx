import { useCallback, useEffect, useState } from 'react'
import { useSearchParams } from 'react-router-dom'
import api from '../../Services/api'
import Button from '../../Components/UI/Button'
import { EmptyState, ErrorState } from '../../Components/UI/Feedback'
import { addAdminSupportResponse, getAdminSupportRequests, updateAdminSupportRequestStatus } from '../../Services/support'

const tabs = [
  { id: 'inquiries', label: 'Messages' },
  { id: 'purchaseRequests', label: 'Buyer enquiries' },
  { id: 'reports', label: 'Listing reports' },
  { id: 'supportRequests', label: 'Support requests' },
]

const statusOptions = {
  inquiries: ['new', 'in_review', 'closed'],
  purchaseRequests: ['new', 'in_review', 'closed'],
  reports: ['new', 'in_review', 'resolved', 'dismissed'],
  supportRequests: ['open', 'in_review', 'answered', 'resolved', 'closed'],
}

const itemTypes = {
  inquiries: 'inquiry',
  purchaseRequests: 'purchase',
  reports: 'report',
  supportRequests: 'support',
}

const AdminInbox = () => {
  const [searchParams] = useSearchParams()
  const requestedTab = searchParams.get('tab')
  const initialTab = tabs.some((tab) => tab.id === requestedTab) ? requestedTab : 'inquiries'
  const [inbox, setInbox] = useState({ inquiries: [], purchaseRequests: [], reports: [], supportRequests: [] })
  const [activeTab, setActiveTab] = useState(initialTab)
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')
  const [savingId, setSavingId] = useState('')
  const [notice, setNotice] = useState('')
  const [responseDrafts, setResponseDrafts] = useState({})

  const loadInbox = useCallback(async () => {
    try {
      setLoading(true)
      setError('')
      const [inquiryResponse, supportResponse] = await Promise.all([
        api.get('/api/inquiries/admin', { params: { limit: 50 } }),
        getAdminSupportRequests(),
      ])
      setInbox({ ...inquiryResponse.data.data, supportRequests: supportResponse.data.data })
    } catch (requestError) {
      setError(requestError.response?.data?.message || 'Marketplace messages could not be loaded.')
    } finally {
      setLoading(false)
    }
  }, [])

  useEffect(() => {
    loadInbox()
  }, [loadInbox])

  useEffect(() => {
    if (tabs.some((tab) => tab.id === requestedTab)) setActiveTab(requestedTab)
  }, [requestedTab])

  const updateStatus = async (item, status) => {
    const itemId = item.id || item._id
    try {
      setSavingId(itemId)
      setError('')
      setNotice('')
      if (activeTab === 'supportRequests') {
        const response = await updateAdminSupportRequestStatus(itemId, status)
        setInbox((current) => ({
          ...current,
          supportRequests: current.supportRequests.map((entry) => entry.id === itemId ? response.data.data.request : entry),
        }))
      } else {
        await api.patch(`/api/inquiries/admin/${itemTypes[activeTab]}/${itemId}`, { status })
        setInbox((current) => ({
          ...current,
          [activeTab]: current[activeTab].map((entry) => entry._id === itemId
            ? { ...entry, [activeTab === 'purchaseRequests' ? 'reviewStatus' : 'status']: status }
            : entry),
        }))
      }
      window.dispatchEvent(new Event('farmtrade:admin-inbox-updated'))
      setNotice(activeTab === 'supportRequests' ? 'Support request status updated.' : 'Review status updated.')
    } catch (requestError) {
      setError(requestError.response?.data?.message || (
        activeTab === 'supportRequests'
          ? 'Support request status could not be updated.'
          : 'Review status could not be updated.'
      ))
    } finally {
      setSavingId('')
    }
  }

  const sendSupportResponse = async (item) => {
    const itemId = item.id || item._id
    const message = (responseDrafts[itemId] || '').trim()
    if (message.length < 5) {
      setError('Write a response of at least 5 characters.')
      return
    }
    try {
      setSavingId(itemId)
      setError('')
      setNotice('')
      const response = await addAdminSupportResponse(itemId, message)
      setInbox((current) => ({
        ...current,
        supportRequests: current.supportRequests.map((entry) => (
          entry.id === itemId ? response.data.data.request : entry
        )),
      }))
      setResponseDrafts((current) => ({ ...current, [itemId]: '' }))
      window.dispatchEvent(new Event('farmtrade:admin-inbox-updated'))
      setNotice(response.data.message)
    } catch (requestError) {
      setError(requestError.response?.data?.message || 'Your response could not be added.')
    } finally {
      setSavingId('')
    }
  }

  const items = inbox[activeTab]

  return (
    <div className="page-shell admin-inbox-page">
      <header className="page-heading">
        <div>
          <p className="section-kicker">Administration</p>
          <h1>Marketplace inbox</h1>
          <p>Review marketplace messages and help requests from FarmTrade users.</p>
        </div>
      </header>

      <div className="admin-inbox-tabs" role="tablist" aria-label="Marketplace inbox">
        {tabs.map((tab) => (
          <button
            type="button"
            role="tab"
            key={tab.id}
            id={`inbox-tab-${tab.id}`}
            aria-selected={activeTab === tab.id}
            aria-controls="inbox-panel"
            className={activeTab === tab.id ? 'is-active' : ''}
            onClick={() => { setActiveTab(tab.id); setError(''); setNotice('') }}
          >
            {tab.label} <span>{inbox[tab.id].length}</span>
          </button>
        ))}
      </div>

      <section id="inbox-panel" className="admin-inbox-list" role="tabpanel" aria-labelledby={`inbox-tab-${activeTab}`} aria-busy={loading}>
        {notice && <p className="auth-notice" role="status">{notice}</p>}
        {loading ? <p role="status">Loading marketplace messages…</p> : error ? (
          <ErrorState description={error} onRetry={loadInbox} />
        ) : items.length === 0 ? (
          <EmptyState
            title={activeTab === 'supportRequests' ? 'No support requests yet' : 'Nothing to review'}
            description={activeTab === 'supportRequests'
              ? 'New customer support requests will appear here.'
              : 'New marketplace messages will appear here.'}
          />
        ) : (
          items.map((item) => {
            const reviewStatus = activeTab === 'purchaseRequests'
              ? item.reviewStatus || (['new', 'in_review', 'closed'].includes(item.status) ? item.status : 'new')
              : item.status
            const itemId = item.id || item._id
            const person = activeTab === 'inquiries'
              ? item.name
              : activeTab === 'purchaseRequests'
                ? item.buyer?.name
                : activeTab === 'reports'
                  ? item.reporter?.name
                  : item.requester?.name
            const listingTitle = item.animal?.title
            return (
              <article className={`admin-inbox-card${activeTab === 'supportRequests' ? ' admin-support-request-card' : ''}`} key={itemId}>
                <div className="admin-inbox-card-heading">
                  <div>
                    <p className="section-kicker">
                      {activeTab === 'supportRequests'
                        ? `${item.category} · ${new Date(item.createdAt).toLocaleDateString()}`
                        : `${activeTab === 'inquiries' ? item.type : item.reason || 'Request'} · ${new Date(item.createdAt).toLocaleDateString()}`}
                    </p>
                    <h2>{activeTab === 'supportRequests'
                      ? item.subject
                      : activeTab === 'inquiries' && item.type === 'support'
                        ? 'Support message'
                        : listingTitle || 'FarmTrade message'}</h2>
                    <p>
                      {person || 'Account unavailable'}
                      {item.email || item.buyer?.email || item.reporter?.email || item.requester?.email
                        ? ` · ${item.email || item.buyer?.email || item.reporter?.email || item.requester?.email}`
                        : ''}
                    </p>
                  </div>
                  <span className={`inbox-status inbox-status-${reviewStatus}`}>{reviewStatus.replace('_', ' ')}</span>
                </div>
                {activeTab === 'inquiries' && item.seller && <p>Seller: {item.seller.name}</p>}
                {activeTab === 'purchaseRequests' && item.buyer?.phone && <p>Buyer phone: {item.buyer.phone}</p>}
                {activeTab === 'reports' && item.details && <p>{item.details}</p>}
                {activeTab === 'inquiries' && item.message && <p className="admin-inbox-message">{item.message}</p>}
                {activeTab === 'purchaseRequests' && item.message && <p className="admin-inbox-message">{item.message}</p>}
                {activeTab === 'supportRequests' && <p className="admin-inbox-message">{item.description}</p>}
                <label className="inbox-status-control">
                  <span>{activeTab === 'supportRequests' ? 'Support status' : 'Review status'}</span>
                  <select value={reviewStatus} disabled={savingId === itemId} onChange={(event) => updateStatus(item, event.target.value)}>
                    {statusOptions[activeTab].map((status) => <option value={status} key={status}>{status.replace('_', ' ')}</option>)}
                  </select>
                </label>
                {activeTab === 'supportRequests' && (
                  <div className="admin-support-responses">
                    {item.responses.map((response, index) => (
                      <div className="admin-support-response" key={`${response.createdAt}-${index}`}>
                        <strong>FarmTrade support</strong>
                        <p>{response.message}</p>
                        <time dateTime={response.createdAt}>{new Date(response.createdAt).toLocaleString()}</time>
                      </div>
                    ))}
                    <label className="admin-support-reply">
                      <span>Reply to this request</span>
                      <textarea
                        rows="3"
                        maxLength={2000}
                        minLength={5}
                        value={responseDrafts[itemId] || ''}
                        onChange={(event) => setResponseDrafts((current) => ({ ...current, [itemId]: event.target.value }))}
                      />
                    </label>
                    <Button type="button" onClick={() => sendSupportResponse(item)} disabled={savingId === itemId}>
                      {savingId === itemId ? 'Sending reply…' : 'Send reply'}
                    </Button>
                  </div>
                )}
              </article>
            )
          })
        )}
        {error && !loading && items.length > 0 && <p className="form-error" role="alert">{error}</p>}
      </section>
      <Button type="button" variant="secondary" onClick={loadInbox} disabled={loading}>Refresh inbox</Button>
    </div>
  )
}

export default AdminInbox
