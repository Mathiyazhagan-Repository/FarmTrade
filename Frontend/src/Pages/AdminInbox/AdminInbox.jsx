import { useCallback, useEffect, useState } from 'react'
import api from '../../Services/api'
import Button from '../../Components/UI/Button'
import { EmptyState, ErrorState } from '../../Components/UI/Feedback'

const tabs = [
  { id: 'inquiries', label: 'Messages' },
  { id: 'purchaseRequests', label: 'Buyer enquiries' },
  { id: 'reports', label: 'Listing reports' },
]

const statusOptions = {
  inquiries: ['new', 'in_review', 'closed'],
  purchaseRequests: ['new', 'in_review', 'closed'],
  reports: ['new', 'in_review', 'resolved', 'dismissed'],
}

const itemTypes = {
  inquiries: 'inquiry',
  purchaseRequests: 'purchase',
  reports: 'report',
}

const AdminInbox = () => {
  const [inbox, setInbox] = useState({ inquiries: [], purchaseRequests: [], reports: [] })
  const [activeTab, setActiveTab] = useState('inquiries')
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')
  const [savingId, setSavingId] = useState('')
  const [notice, setNotice] = useState('')

  const loadInbox = useCallback(async () => {
    try {
      setLoading(true)
      setError('')
      const response = await api.get('/api/inquiries/admin', { params: { limit: 50 } })
      setInbox(response.data.data)
    } catch (requestError) {
      setError(requestError.response?.data?.message || 'Marketplace messages could not be loaded.')
    } finally {
      setLoading(false)
    }
  }, [])

  useEffect(() => {
    loadInbox()
  }, [loadInbox])

  const updateStatus = async (item, status) => {
    try {
      setSavingId(item._id)
      setError('')
      setNotice('')
      await api.patch(`/api/inquiries/admin/${itemTypes[activeTab]}/${item._id}`, { status })
      setInbox((current) => ({
        ...current,
        [activeTab]: current[activeTab].map((entry) => entry._id === item._id
          ? { ...entry, [activeTab === 'purchaseRequests' ? 'reviewStatus' : 'status']: status }
          : entry),
      }))
      window.dispatchEvent(new Event('farmtrade:admin-inbox-updated'))
      setNotice('Review status updated.')
    } catch (requestError) {
      setError(requestError.response?.data?.message || 'Review status could not be updated.')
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
          <p>Review buyer messages, purchase requests, and listing reports.</p>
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
          <EmptyState title="Nothing to review" description="New marketplace messages will appear here." />
        ) : (
          items.map((item) => {
            const reviewStatus = activeTab === 'purchaseRequests'
              ? item.reviewStatus || (['new', 'in_review', 'closed'].includes(item.status) ? item.status : 'new')
              : item.status
            const person = activeTab === 'inquiries'
              ? item.name
              : activeTab === 'purchaseRequests'
                ? item.buyer?.name
                : item.reporter?.name
            const listingTitle = item.animal?.title
            return (
              <article className="admin-inbox-card" key={item._id}>
                <div className="admin-inbox-card-heading">
                  <div>
                    <p className="section-kicker">{activeTab === 'inquiries' ? item.type : item.reason || 'Request'} · {new Date(item.createdAt).toLocaleDateString()}</p>
                    <h2>{activeTab === 'inquiries' && item.type === 'support' ? 'Support message' : listingTitle || 'FarmTrade message'}</h2>
                    <p>{person || 'Account unavailable'}{item.email || item.buyer?.email || item.reporter?.email ? ` · ${item.email || item.buyer?.email || item.reporter?.email}` : ''}</p>
                  </div>
                  <span className={`inbox-status inbox-status-${reviewStatus}`}>{reviewStatus.replace('_', ' ')}</span>
                </div>
                {activeTab === 'inquiries' && item.seller && <p>Seller: {item.seller.name}</p>}
                {activeTab === 'purchaseRequests' && item.buyer?.phone && <p>Buyer phone: {item.buyer.phone}</p>}
                {activeTab === 'reports' && item.details && <p>{item.details}</p>}
                {activeTab === 'inquiries' && item.message && <p className="admin-inbox-message">{item.message}</p>}
                {activeTab === 'purchaseRequests' && item.message && <p className="admin-inbox-message">{item.message}</p>}
                <label className="inbox-status-control">
                  <span>Review status</span>
                  <select value={reviewStatus} disabled={savingId === item._id} onChange={(event) => updateStatus(item, event.target.value)}>
                    {statusOptions[activeTab].map((status) => <option value={status} key={status}>{status.replace('_', ' ')}</option>)}
                  </select>
                </label>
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
