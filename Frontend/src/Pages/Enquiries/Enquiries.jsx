import { useCallback, useEffect, useState } from 'react'
import { ArrowRight, Clock3, MessageCircle, Sprout } from 'lucide-react'
import { Link } from 'react-router-dom'
import api from '../../Services/api'
import { EmptyState, ErrorState } from '../../Components/UI/Feedback'
import { enquiryStatusLabels, formatEnquiryDate } from '../../Utils/enquiries'

const Enquiries = ({ mode = 'buyer' }) => {
  const isSeller = mode === 'seller'
  const [enquiries, setEnquiries] = useState([])
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')

  const loadEnquiries = useCallback(async () => {
    try {
      setLoading(true)
      setError('')
      const response = await api.get(isSeller ? '/api/enquiries/seller' : '/api/enquiries/my')
      if (!Array.isArray(response.data.data)) {
        throw new Error('The enquiries service returned an invalid response.')
      }
      setEnquiries(response.data.data)
    } catch (requestError) {
      console.error('Enquiries could not be loaded:', requestError)
      setError(requestError.response?.data?.message || requestError.message || 'Enquiries could not be loaded.')
    } finally {
      setLoading(false)
    }
  }, [isSeller])

  useEffect(() => {
    loadEnquiries()
  }, [loadEnquiries])

  const pendingCount = enquiries.filter((enquiry) => (
    enquiry.status === 'pending' || (!isSeller && enquiry.status === 'responded')
  )).length
  const detailBase = isSeller ? '/seller/enquiries' : '/enquiries'
  const listingImageUrl = (image) => (
    image?.startsWith('http') ? image : `${import.meta.env.VITE_API_URL || ''}${image || ''}`
  )

  return (
    <div className={`page-shell enquiry-page${isSeller ? ' enquiry-page-seller' : ''}`}>
      <header className="enquiry-page-header">
        <div>
          <p className="section-kicker">{isSeller ? 'Seller workspace' : 'Your marketplace activity'}</p>
          <h1>{isSeller ? 'Buyer enquiries' : 'My enquiries'}</h1>
          <p>
            {isSeller
              ? 'Keep buyer questions and decisions together, listing by listing.'
              : 'Follow each conversation from your first message to the seller’s decision.'}
          </p>
        </div>
        <div className="enquiry-page-summary" aria-label={`${enquiries.length} enquiries, ${pendingCount} awaiting an update`}>
          <span className="enquiry-summary-icon"><MessageCircle size={20} aria-hidden="true" /></span>
          <strong>{enquiries.length}</strong>
          <span>{enquiries.length === 1 ? 'enquiry' : 'enquiries'}</span>
          <small>{pendingCount} awaiting an update</small>
        </div>
      </header>

      <div className="enquiry-section-heading">
        <div>
          <h2>{isSeller ? 'Recent buyer activity' : 'Your messages'}</h2>
          <p>{isSeller ? 'Respond to buyers when you’re ready.' : 'Your latest update appears first.'}</p>
        </div>
        {!isSeller && (
          <Link to="/browse" className="enquiry-browse-link">
            Browse livestock <ArrowRight size={16} aria-hidden="true" />
          </Link>
        )}
      </div>

      {loading ? (
        <p className="enquiry-loading" role="status">Loading enquiries…</p>
      ) : error ? (
        <ErrorState description={error} onRetry={loadEnquiries} />
      ) : enquiries.length === 0 ? (
        <EmptyState
          title={isSeller ? 'No buyer enquiries yet' : 'No enquiries yet'}
          description={isSeller
            ? 'When a buyer contacts you about a listing, their message will appear here.'
            : 'Ask a seller about a listing to start a conversation. Your messages and updates will be saved here.'}
          action={isSeller
            ? undefined
            : <Link to="/browse" className="button button-primary"><Sprout size={17} aria-hidden="true" /> Find livestock</Link>}
        />
      ) : (
        <div className="enquiry-list">
          {enquiries.map((enquiry) => (
            <article className="enquiry-list-card" key={enquiry.id}>
              <div className="enquiry-list-card-top">
                <div className="enquiry-list-identity">
                  {enquiry.animal?.image ? (
                    <img
                      className="enquiry-list-image"
                      src={listingImageUrl(enquiry.animal.image)}
                      alt=""
                      loading="lazy"
                    />
                  ) : (
                    <span className="enquiry-list-image enquiry-list-image-empty" aria-hidden="true">
                      <Sprout size={22} />
                    </span>
                  )}
                  <div className="enquiry-list-title">
                    <p className="section-kicker">
                      {isSeller ? `From ${enquiry.buyer?.name || 'a buyer'}` : 'Your enquiry'}
                    </p>
                    <h3>{enquiry.animal?.title || 'Listing unavailable'}</h3>
                  </div>
                </div>
                <span className={`enquiry-status enquiry-status-${enquiry.status}`}>
                  {enquiryStatusLabels[enquiry.status] || 'Updated'}
                </span>
              </div>
              <div className="enquiry-list-meta">
                <span><Clock3 size={15} aria-hidden="true" /> Sent {formatEnquiryDate(enquiry.createdAt)}</span>
                <span>Updated {formatEnquiryDate(enquiry.updatedAt || enquiry.createdAt)}</span>
              </div>
              {enquiry.message && <p className="enquiry-list-message">{enquiry.message}</p>}
              {enquiry.sellerResponse && (
                <p className="enquiry-list-response">
                  <strong>Seller reply</strong>
                  <span>{enquiry.sellerResponse}</span>
                </p>
              )}
              <div className="enquiry-list-footer">
                <span>{enquiry.status === 'pending' ? 'Waiting for the seller' : 'Open the timeline for details'}</span>
                <Link to={`${detailBase}/${enquiry.id}`} aria-label={`View enquiry for ${enquiry.animal?.title || 'unavailable listing'}`}>
                  {isSeller && ['pending', 'responded', 'accepted'].includes(enquiry.status) ? 'Review enquiry' : 'View details'}
                  <ArrowRight size={16} aria-hidden="true" />
                </Link>
              </div>
            </article>
          ))}
        </div>
      )}
    </div>
  )
}

export default Enquiries
