import { useCallback, useEffect, useState } from 'react'
import { ArrowLeft, CheckCircle2, Clock3, MessageSquareText } from 'lucide-react'
import { Link, useParams } from 'react-router-dom'
import { ErrorState } from '../../Components/UI/Feedback'
import { getSupportRequest } from '../../Services/support'
import { formatEnquiryDate } from '../../Utils/enquiries'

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

const SupportRequestDetails = () => {
  const { id } = useParams()
  const [request, setRequest] = useState(null)
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')

  const loadRequest = useCallback(async () => {
    try {
      setLoading(true)
      setError('')
      const response = await getSupportRequest(id)
      const supportRequest = response.data?.data?.request
      if (!supportRequest) throw new Error('The support service returned an invalid request.')
      setRequest(supportRequest)
    } catch (requestError) {
      console.error('Support request details could not be loaded:', requestError)
      setError(requestError.response?.data?.message || 'Support request details could not be loaded.')
    } finally {
      setLoading(false)
    }
  }, [id])

  useEffect(() => {
    loadRequest()
  }, [loadRequest])

  if (loading) {
    return <div className="page-shell support-detail-loading" role="status" aria-busy="true">Opening your request…</div>
  }
  if (error) {
    return (
      <div className="page-shell support-detail-page">
        <Link className="support-back-link" to="/support/requests"><ArrowLeft size={16} aria-hidden="true" /> My support requests</Link>
        <ErrorState title="This request is unavailable" description={error} onRetry={loadRequest} />
      </div>
    )
  }
  if (!request) return null

  return (
    <div className="page-shell support-detail-page">
      <Link className="support-back-link" to="/support/requests"><ArrowLeft size={16} aria-hidden="true" /> My support requests</Link>
      <header className="support-detail-heading">
        <div>
          <p className="help-section-label">{categoryLabels[request.category] || request.category} · Sent {formatEnquiryDate(request.createdAt, true)}</p>
          <h1>{request.subject}</h1>
        </div>
        <span className={`support-status support-status-${request.status}`}>
          {statusLabels[request.status] || request.status}
        </span>
      </header>

      <div className="support-detail-layout">
        <section className="support-conversation" aria-labelledby="support-conversation-title">
          <div className="support-conversation-heading">
            <div className="support-conversation-icon"><MessageSquareText size={19} aria-hidden="true" /></div>
            <div>
              <h2 id="support-conversation-title">Request details</h2>
              <p>Sent {formatEnquiryDate(request.createdAt, true)}</p>
            </div>
          </div>
          <article className="support-message support-message-user">
            <span>You</span>
            <p>{request.description}</p>
            <time dateTime={request.createdAt}>{formatEnquiryDate(request.createdAt, true)}</time>
          </article>

          {request.responses.length === 0 ? (
            <div className="support-waiting-state" role="status">
              <span><Clock3 size={19} aria-hidden="true" /></span>
              <div>
                <strong>We haven’t replied yet</strong>
                <p>Check back here for updates. Your request stays saved in your account.</p>
              </div>
            </div>
          ) : (
            request.responses.map((response, index) => (
              <article className="support-message support-message-team" key={`${response.createdAt}-${index}`}>
                <span><CheckCircle2 size={15} aria-hidden="true" /> FarmTrade support</span>
                <p>{response.message}</p>
                <time dateTime={response.createdAt}>{formatEnquiryDate(response.createdAt, true)}</time>
              </article>
            ))
          )}
        </section>

        <aside className="support-detail-aside">
          <p className="help-section-label">Request status</p>
          <h2>{statusLabels[request.status] || request.status}</h2>
          <p>
            {request.status === 'answered'
              ? 'The support team has replied. Read the message in this request.'
              : request.status === 'resolved' || request.status === 'closed'
                ? 'This request has been marked as finished.'
                : 'The support team will add any response to this request.'}
          </p>
          <Link to="/help">Browse help topics</Link>
        </aside>
      </div>
    </div>
  )
}

export default SupportRequestDetails
