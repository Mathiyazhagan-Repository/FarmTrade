import { useCallback, useEffect, useState } from 'react'
import { ArrowRight, Clock3, MessageCircle, Plus } from 'lucide-react'
import { Link } from 'react-router-dom'
import { EmptyState, ErrorState } from '../../Components/UI/Feedback'
import Pagination from '../../Components/UI/Pagination'
import { getMySupportRequests } from '../../Services/support'
import { formatEnquiryDate } from '../../Utils/enquiries'

const pageSize = 10
const categoryLabels = {
  account: 'Account',
  buying: 'Buying',
  listing: 'Listings',
  payment: 'Payments',
  safety: 'Safety',
  selling: 'Selling',
  other: 'Other',
}
const statusLabels = {
  open: 'Open',
  in_review: 'In review',
  answered: 'Answered',
  resolved: 'Resolved',
  closed: 'Closed',
}

const MySupportRequests = () => {
  const [requests, setRequests] = useState([])
  const [page, setPage] = useState(1)
  const [total, setTotal] = useState(0)
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')

  const loadRequests = useCallback(async () => {
    try {
      setLoading(true)
      setError('')
      const response = await getMySupportRequests({ page, limit: pageSize })
      setRequests(response.data.data.requests)
      setTotal(response.data.data.total)
    } catch (requestError) {
      console.error('Your support requests could not be loaded:', requestError)
      setError(requestError.response?.data?.message || 'Your support requests could not be loaded. Try again.')
    } finally {
      setLoading(false)
    }
  }, [page])

  useEffect(() => {
    loadRequests()
  }, [loadRequests])

  return (
    <div className="page-shell my-support-page">
      <header className="my-support-heading">
        <div>
          <p className="help-section-label">Your support history</p>
          <h1>My support requests</h1>
          <p>Check each request’s status and read replies from the FarmTrade team.</p>
        </div>
        <Link className="button button-primary" to="/support"><Plus size={17} aria-hidden="true" /> New request</Link>
      </header>

      {loading ? (
        <div className="support-loading" role="status" aria-busy="true">Loading your requests…</div>
      ) : error ? (
        <ErrorState title="Requests are unavailable" description={error} onRetry={loadRequests} />
      ) : requests.length === 0 ? (
        <EmptyState
          title="No support requests yet"
          description="If you need help with your account, a listing, or a transaction, send the FarmTrade team a private request."
          action={<Link className="button button-primary" to="/support">Contact support</Link>}
        />
      ) : (
        <div className="my-support-list">
          {requests.map((request, index) => (
            <Link
              className="my-support-request"
              to={`/support/requests/${request.id}`}
              key={request.id}
              style={{ '--support-order': index }}
            >
              <span className="my-support-request-icon"><MessageCircle size={19} aria-hidden="true" /></span>
              <span className="my-support-request-copy">
                <span className="my-support-request-meta">{categoryLabels[request.category] || request.category} · Sent {formatEnquiryDate(request.createdAt, true)}</span>
                <strong>{request.subject}</strong>
                <span className="my-support-preview">{request.description}</span>
              </span>
              <span className={`support-status support-status-${request.status}`}>{statusLabels[request.status] || request.status}</span>
              <span className="my-support-response-count">
                <MessageCircle size={15} aria-hidden="true" /> {request.responses.length}
              </span>
              <ArrowRight className="my-support-open-icon" size={18} aria-hidden="true" />
            </Link>
          ))}
        </div>
      )}
      {!loading && !error && total > 0 && (
        <Pagination page={page} pageSize={pageSize} total={total} onPageChange={setPage} />
      )}
      <p className="my-support-footnote"><Clock3 size={15} aria-hidden="true" /> Replies and status changes appear here when the support team updates your request.</p>
    </div>
  )
}

export default MySupportRequests
