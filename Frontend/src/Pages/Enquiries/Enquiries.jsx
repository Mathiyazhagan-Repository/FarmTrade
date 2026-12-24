import { useCallback, useEffect, useState } from 'react'
import { ArrowRight, Clock3, MessageCircle, Search, SlidersHorizontal, Sprout } from 'lucide-react'
import { Link } from 'react-router-dom'
import api from '../../Services/api'
import { getMyPurchaseRequests } from '../../Services/purchaseRequests'
import { EmptyState, ErrorState } from '../../Components/UI/Feedback'
import { enquiryStatusLabels, formatEnquiryDate } from '../../Utils/enquiries'

const Enquiries = ({ mode = 'buyer', purchaseRequests = false }) => {
  const isSeller = mode === 'seller'
  const isPurchaseRequestList = purchaseRequests && !isSeller
  const [enquiries, setEnquiries] = useState([])
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')
  const [status, setStatus] = useState('all')
  const [search, setSearch] = useState('')
  const [meta, setMeta] = useState({ page: 1, limit: 20, total: 0, totalPages: 1 })

  const loadEnquiries = useCallback(async () => {
    try {
      setLoading(true)
      setError('')
      const endpoint = isSeller
        ? '/api/seller/enquiries'
        : isPurchaseRequestList ? '/api/purchase-requests/my' : '/api/enquiries/my'
      const requestConfig = {
        params: isSeller ? { status, search, page: meta.page, limit: meta.limit } : undefined,
      }
      const response = isPurchaseRequestList
        ? await getMyPurchaseRequests()
        : await api.get(endpoint, requestConfig)
      if (!Array.isArray(response.data.data)) {
        throw new Error('The enquiries service returned an invalid response.')
      }
      setEnquiries(response.data.data)
      if (response.data.meta) setMeta(response.data.meta)
    } catch (requestError) {
      console.error('Enquiries could not be loaded:', requestError)
      setError(requestError.response?.data?.message || requestError.message || 'Enquiries could not be loaded.')
    } finally {
      setLoading(false)
    }
  }, [isPurchaseRequestList, isSeller, status, search, meta.page, meta.limit])

  useEffect(() => {
    loadEnquiries()
  }, [loadEnquiries])

  const pendingCount = enquiries.filter((enquiry) => (
    enquiry.status === 'pending' || (!isSeller && enquiry.status === 'responded')
  )).length
  const detailBase = isSeller ? '/seller/enquiries' : isPurchaseRequestList ? '/purchase-requests' : '/enquiries'
  const requestCountLabel = isPurchaseRequestList
    ? enquiries.length === 1 ? 'purchase request' : 'purchase requests'
    : enquiries.length === 1 ? 'enquiry' : 'enquiries'
  const listingImageUrl = (image) => (
    image?.startsWith('http') ? image : `${import.meta.env.VITE_API_URL || ''}${image || ''}`
  )

  return (
    <div className={`page-shell enquiry-page${isSeller ? ' enquiry-page-seller' : ''}`}>
      <header className="enquiry-page-header">
        <div>
          <p className="section-kicker">{isSeller ? 'Seller workspace' : 'Your marketplace activity'}</p>
          <h1>{isSeller ? 'Buyer enquiries' : isPurchaseRequestList ? 'My purchase requests' : 'My enquiries'}</h1>
          <p>
            {isSeller
              ? 'Keep buyer questions and decisions together, listing by listing.'
              : isPurchaseRequestList
                ? 'Track seller replies and request decisions. A request is not a confirmed sale or payment.'
                : 'Follow each conversation from your first message to the seller’s decision.'}
          </p>
        </div>
        <div className="enquiry-page-summary" aria-label={`${enquiries.length} ${requestCountLabel}, ${pendingCount} awaiting an update`}>
          <span className="enquiry-summary-icon"><MessageCircle size={20} aria-hidden="true" /></span>
          <strong>{enquiries.length}</strong>
        <span>{requestCountLabel}</span>
          <small>{pendingCount} awaiting an update</small>
        </div>
      </header>

      {isSeller && (
        <div className="enquiry-toolbar" aria-label="Filter buyer enquiries">
          <label className="enquiry-search">
            <Search size={17} aria-hidden="true" />
            <span className="sr-only">Search enquiries</span>
            <input
              type="search"
              value={search}
              onChange={(event) => {
                setMeta((current) => ({ ...current, page: 1 }))
                setSearch(event.target.value)
              }}
              placeholder="Search buyer or listing"
            />
          </label>
          <div className="enquiry-status-tabs" role="tablist" aria-label="Enquiry status">
            {[
              ['all', 'All'],
              ['pending', 'Pending'],
              ['responded', 'Responded'],
              ['accepted', 'Accepted'],
              ['rejected', 'Rejected'],
              ['closed', 'Closed'],
              ['cancelled', 'Cancelled'],
            ].map(([value, label]) => (
              <button
                type="button"
                role="tab"
                aria-selected={status === value}
                className={status === value ? 'is-active' : ''}
                key={value}
                onClick={() => {
                  setMeta((current) => ({ ...current, page: 1 }))
                  setStatus(value)
                }}
              >
                {label}
              </button>
            ))}
          </div>
          <span className="enquiry-filter-count">
            <SlidersHorizontal size={14} aria-hidden="true" />
            {meta.total} {meta.total === 1 ? 'enquiry' : 'enquiries'}
          </span>
        </div>
      )}

      <div className="enquiry-section-heading">
        <div>
          <h2>{isSeller ? 'Recent buyer activity' : isPurchaseRequestList ? 'Request activity' : 'Your messages'}</h2>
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
          title={isSeller ? 'No buyer enquiries yet' : isPurchaseRequestList ? 'No purchase requests yet' : 'No enquiries yet'}
          description={isSeller
            ? 'When a buyer contacts you about a listing, their message will appear here.'
            : isPurchaseRequestList
              ? 'Send a request from an available listing to start a conversation with its seller.'
              : 'Ask a seller about a listing to start a conversation. Your messages and updates will be saved here.'}
          action={isSeller
            ? undefined
            : <Link to="/browse" className="button button-primary"><Sprout size={17} aria-hidden="true" /> Find livestock</Link>}
        />
      ) : (
        <>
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
                    <p className="section-kicker">{isSeller
                      ? `From ${enquiry.buyer?.name || 'a buyer'}`
                      : isPurchaseRequestList ? 'Purchase request' : 'Your enquiry'}</p>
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
                <Link to={`${detailBase}/${enquiry.id}`} aria-label={`View ${isPurchaseRequestList ? 'purchase request' : 'enquiry'} for ${enquiry.animal?.title || 'unavailable listing'}`}>
                  {isSeller && ['pending', 'responded', 'accepted'].includes(enquiry.status)
                    ? 'Review enquiry'
                    : isPurchaseRequestList ? 'View request' : 'View details'}
                  <ArrowRight size={16} aria-hidden="true" />
                </Link>
              </div>
            </article>
          ))}
        </div>
        {isSeller && meta.totalPages > 1 && (
          <nav className="enquiry-pagination" aria-label="Enquiry pages">
            <button
              type="button"
              disabled={meta.page <= 1}
              onClick={() => setMeta((current) => ({ ...current, page: Math.max(1, current.page - 1) }))}
            >
              Previous
            </button>
            <span>Page {meta.page} of {meta.totalPages}</span>
            <button
              type="button"
              disabled={meta.page >= meta.totalPages}
              onClick={() => setMeta((current) => ({ ...current, page: Math.min(current.totalPages, current.page + 1) }))}
            >
              Next
            </button>
          </nav>
        )}
        </>
      )}
    </div>
  )
}

export default Enquiries
