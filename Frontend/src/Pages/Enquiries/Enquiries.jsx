import { useCallback, useEffect, useMemo, useState } from 'react'
import { ArrowRight, Clock3, MessageCircle, Search, SlidersHorizontal, Sprout } from 'lucide-react'
import { Link } from 'react-router-dom'
import api from '../../Services/api'
import { getMyPurchaseRequests, getSellerPurchaseRequests } from '../../Services/purchaseRequests'
import { EmptyState, ErrorState } from '../../Components/UI/Feedback'
import { enquiryStatusLabels, formatEnquiryDate } from '../../Utils/enquiries'
import formatCurrency from '../../Utils/formatCurrency'
import getAnimalPriceUnitLabel from '../../Utils/getAnimalPriceUnitLabel'

const orderDisplayStatusLabels = {
  pending: 'Pending seller confirmation',
  confirmed: 'Confirmed',
  rejected: 'Rejected',
  preparing: 'Preparing',
  ready_for_pickup: 'Ready for pickup',
  out_for_delivery: 'Out for delivery',
  delivered: 'Delivered',
  completed: 'Completed',
  cancelled: 'Cancelled',
}

const Enquiries = ({ mode = 'buyer', purchaseRequests = false }) => {
  const isSeller = mode === 'seller'
  const isSellerPurchaseRequests = isSeller && purchaseRequests
  const isPurchaseRequestList = purchaseRequests && !isSeller
  const [enquiries, setEnquiries] = useState([])
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')
  const [status, setStatus] = useState('all')
  const [search, setSearch] = useState('')
  const [legacySellerApi, setLegacySellerApi] = useState(null)
  const [sortOrder, setSortOrder] = useState('newest')
  const [meta, setMeta] = useState({ page: 1, limit: 20, total: 0, totalPages: 1 })

  const loadEnquiries = useCallback(async () => {
    try {
      setLoading(true)
      setError('')
      const requestConfig = {
        params: isSeller ? { status, search, page: meta.page, limit: meta.limit } : undefined,
      }
      const response = isSellerPurchaseRequests
        ? await getSellerPurchaseRequests(requestConfig)
        : isPurchaseRequestList
          ? await getMyPurchaseRequests()
          : await api.get(isSeller ? '/api/seller/enquiries' : '/api/enquiries/my', requestConfig)
      if (!Array.isArray(response.data.data)) {
        throw new Error('The enquiries service returned an invalid response.')
      }
      setLegacySellerApi(response.legacySellerApi === true)
      setEnquiries(response.data.data)
      if (response.data.meta) setMeta(response.data.meta)
    } catch (requestError) {
      console.error('Enquiries could not be loaded:', requestError)
      setError(requestError.response?.data?.message || requestError.message || 'Enquiries could not be loaded.')
    } finally {
      setLoading(false)
    }
  }, [isPurchaseRequestList, isSeller, isSellerPurchaseRequests, status, search, meta.page, meta.limit])

  useEffect(() => {
    loadEnquiries()
  }, [loadEnquiries])

  const pendingCount = enquiries.filter((enquiry) => (
    enquiry.status === 'pending' || (!isSeller && enquiry.status === 'responded')
  )).length
  const activePurchaseRequestCount = enquiries.filter((enquiry) => (
    ['pending', 'responded', 'accepted', 'awaiting_payment'].includes(enquiry.status)
  )).length
  const detailBase = isSeller
    ? isSellerPurchaseRequests ? '/seller/purchase-requests' : '/seller/enquiries'
    : isPurchaseRequestList ? '/purchase-requests' : '/enquiries'
  const requestCountLabel = isPurchaseRequestList || isSellerPurchaseRequests
    ? enquiries.length === 1 ? 'purchase request' : 'purchase requests'
    : enquiries.length === 1 ? 'enquiry' : 'enquiries'
  const requestCountSingular = isPurchaseRequestList || isSellerPurchaseRequests ? 'purchase request' : 'enquiry'
  const summaryCount = isSeller ? meta.total : enquiries.length
  const summaryDetail = isSeller
    ? status === 'all' ? 'in your inbox' : 'matching this filter'
    : isPurchaseRequestList ? `${activePurchaseRequestCount} active` : `${pendingCount} awaiting an update`
  const listingImageUrl = (image) => (
    image?.startsWith('http') ? image : `${import.meta.env.VITE_API_URL || ''}${image || ''}`
  )
  const visibleEnquiries = useMemo(() => {
    if (!isPurchaseRequestList) return enquiries
    const query = search.trim().toLocaleLowerCase()
    return enquiries
      .filter((enquiry) => {
        const displayStatus = enquiry.requestType === 'direct_purchase'
          ? enquiry.orderStatus || enquiry.status
          : enquiry.status
        return status === 'all' || displayStatus === status
      })
      .filter((enquiry) => {
        if (!query) return true
        const searchableText = [
          enquiry.id,
          enquiry.animal?.title,
          enquiry.message,
          enquiry.sellerResponse,
          enquiry.sellerTerms,
          enquiry.offeredAmount,
        ].filter(Boolean).join(' ').toLocaleLowerCase()
        return searchableText.includes(query)
      })
      .sort((first, second) => {
        const firstDate = new Date(first.createdAt || first.updatedAt || 0).getTime()
        const secondDate = new Date(second.createdAt || second.updatedAt || 0).getTime()
        return sortOrder === 'newest' ? secondDate - firstDate : firstDate - secondDate
      })
  }, [enquiries, isPurchaseRequestList, search, sortOrder, status])

  return (
    <div className={`page-shell enquiry-page${isSeller ? ' enquiry-page-seller' : ''}`}>
      <header className="enquiry-page-header">
        <div>
          <p className="section-kicker">{isSeller ? 'Seller workspace' : 'Your marketplace activity'}</p>
          <h1>{isSellerPurchaseRequests ? 'Purchase requests' : isSeller ? 'Buyer enquiries' : isPurchaseRequestList ? 'Orders and requests' : 'My enquiries'}</h1>
          <p>
            {isSellerPurchaseRequests
              ? 'Review buyer quantities and offers, then set clear terms for the next step.'
              : isSeller
              ? 'Keep buyer questions and decisions together, listing by listing.'
              : isPurchaseRequestList
                ? 'Follow each order from seller confirmation through pickup or delivery, and keep negotiation requests in one place.'
                : 'Follow each conversation from your first message to the seller’s decision.'}
          </p>
        </div>
        <div className="enquiry-page-summary" aria-label={`${summaryCount} ${requestCountLabel} ${summaryDetail}`}>
          <span className="enquiry-summary-icon"><MessageCircle size={20} aria-hidden="true" /></span>
          <strong>{summaryCount}</strong>
        <span>{requestCountLabel}</span>
          <small>{summaryDetail}</small>
        </div>
      </header>

      {isSellerPurchaseRequests && legacySellerApi && (
        <p className="purchase-request-compat-notice" role="status">
          The connected server has not been updated with the full purchase-request API. You can still review and respond using the existing enquiry service; quantity, offer, and payment-status features will be available after the backend is redeployed.
        </p>
      )}

      {isPurchaseRequestList && enquiries.length > 0 && (
        <section className="purchase-history-toolbar" aria-label="Search and filter purchase requests">
          <label className="purchase-history-search">
            <Search size={17} aria-hidden="true" />
            <span className="sr-only">Search requests</span>
            <input
              type="search"
              name="purchase-request-search"
              autoComplete="off"
              value={search}
              onChange={(event) => setSearch(event.target.value)}
              placeholder="Search listing, message or reference"
            />
          </label>
          <label className="purchase-history-select">
            <span>Status</span>
            <select value={status} onChange={(event) => setStatus(event.target.value)}>
              <option value="all">All requests</option>
              {Object.entries({ ...enquiryStatusLabels, ...orderDisplayStatusLabels }).map(([value, label]) => (
                <option key={value} value={value}>{label}</option>
              ))}
            </select>
          </label>
          <label className="purchase-history-select">
            <span>Date</span>
            <select value={sortOrder} onChange={(event) => setSortOrder(event.target.value)}>
              <option value="newest">Newest first</option>
              <option value="oldest">Oldest first</option>
            </select>
          </label>
          <p className="purchase-history-result-count" aria-live="polite">
            <SlidersHorizontal size={15} aria-hidden="true" />
            {visibleEnquiries.length} of {enquiries.length} {enquiries.length === 1 ? 'request' : 'requests'}
          </p>
        </section>
      )}

      {isSeller && (
        <div className="enquiry-toolbar" aria-label={`Filter ${isSellerPurchaseRequests ? 'purchase requests' : 'buyer enquiries'}`}>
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
              placeholder="Search buyer or listing…"
            />
          </label>
          <div className="enquiry-status-tabs" role="tablist" aria-label="Enquiry status">
            {[
              ['all', 'All'],
              ['pending', 'Pending'],
              ['responded', 'Responded'],
              ['accepted', 'Accepted'],
              ['rejected', 'Rejected'],
              ...(isSellerPurchaseRequests && legacySellerApi === false ? [
                ['awaiting_payment', 'Awaiting payment'],
                ['confirmed', 'Confirmed'],
                ['completed', 'Completed'],
              ] : []),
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
            {meta.total} {meta.total === 1 ? requestCountSingular : isSellerPurchaseRequests ? 'purchase requests' : 'enquiries'}
          </span>
        </div>
      )}

      <div className="enquiry-section-heading">
        <div>
          <h2>{isSellerPurchaseRequests ? 'Buyer requests' : isSeller ? 'Recent buyer activity' : isPurchaseRequestList ? 'Order and request history' : 'Your messages'}</h2>
          <p>{isSeller ? 'Review each request and choose the next permitted step.' : 'Your latest update appears first.'}</p>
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
          title={isSellerPurchaseRequests ? 'No purchase requests yet' : isSeller ? 'No buyer enquiries yet' : isPurchaseRequestList ? 'No purchase requests yet' : 'No enquiries yet'}
          description={isSellerPurchaseRequests
            ? 'When a buyer requests one of your listings, the request and any offer will appear here.'
            : isSeller
            ? 'When a buyer contacts you about a listing, their message will appear here.'
            : isPurchaseRequestList
              ? 'Send a request from an available listing to start a conversation with its seller.'
              : 'Ask a seller about a listing to start a conversation. Your messages and updates will be saved here.'}
          action={isSeller
            ? undefined
            : <Link to="/browse" className="button button-primary"><Sprout size={17} aria-hidden="true" /> Find livestock</Link>}
        />
      ) : visibleEnquiries.length === 0 ? (
        <EmptyState
          title="No matching requests"
          description="Try another search or status, or clear the filters to see all your requests."
          action={(
            <button
              type="button"
              className="purchase-history-clear"
              onClick={() => {
                setSearch('')
                setStatus('all')
              }}
            >
              Clear filters
            </button>
          )}
        />
      ) : (
        <>
        <div className="enquiry-list">
          {visibleEnquiries.map((enquiry) => (
            <article className="enquiry-list-card" key={enquiry.id}>
              <div className="enquiry-list-card-top">
                <div className="enquiry-list-identity">
                  {enquiry.animal?.image ? (
                    <img
                      className="enquiry-list-image"
                      src={listingImageUrl(enquiry.animal.image)}
                      alt=""
                      width="68"
                      height="62"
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
                <span className={`enquiry-status enquiry-status-${enquiry.requestType === 'direct_purchase' ? enquiry.orderStatus || enquiry.status : enquiry.status}`}>
                  {(enquiry.requestType === 'direct_purchase'
                    ? orderDisplayStatusLabels[enquiry.orderStatus || enquiry.status]
                    : enquiryStatusLabels[enquiry.status]) || 'Updated'}
                </span>
              </div>
              <div className="enquiry-list-meta">
                <span><Clock3 size={15} aria-hidden="true" /> Requested {formatEnquiryDate(enquiry.createdAt)}</span>
                <span>Updated {formatEnquiryDate(enquiry.updatedAt || enquiry.createdAt)}</span>
                {isPurchaseRequestList && enquiry.askingPrice != null && (
                  <span className="purchase-history-asking-price">
                    Asking price {formatCurrency(enquiry.askingPrice)} {getAnimalPriceUnitLabel(enquiry.askingPriceUnit).toLowerCase()}
                  </span>
                )}
              </div>
              {isPurchaseRequestList && (
                <p className="purchase-history-reference">
                  Request ref. <span>{(enquiry.id || '').slice(-8).toUpperCase()}</span>
                </p>
              )}
              {isPurchaseRequestList && enquiry.requestType === 'direct_purchase' && (
                <p className="purchase-history-payment-note">
                  {enquiry.paymentStatus === 'paid_demo'
                    ? 'Payment successful (demo). No money was collected.'
                    : enquiry.paymentStatus === 'failed_demo'
                      ? 'Demo payment failed. Retry is available in order details.'
                      : ['cash', 'cash_on_delivery'].includes(enquiry.paymentMethod)
                        ? enquiry.paymentStatus === 'cash_received'
                          ? 'Seller confirmed receiving cash at handover.'
                          : 'Pay the seller directly at handover.'
                        : 'Demo payment is available after the seller confirms the order total.'}
                </p>
              )}
              {isPurchaseRequestList && enquiry.requestType !== 'direct_purchase' && ['awaiting_payment', 'confirmed', 'completed'].includes(enquiry.status) && (
                <p className="purchase-history-payment-note">
                  {enquiry.status === 'awaiting_payment'
                    ? 'Payment is arranged directly with the seller. FarmTrade has not processed it.'
                    : enquiry.status === 'confirmed'
                      ? 'This request is marked confirmed. FarmTrade has not processed a payment.'
                      : 'Both parties confirmed completion. FarmTrade did not process or verify payment.'}
                </p>
              )}
              {enquiry.message && <p className="enquiry-list-message">{enquiry.message}</p>}
              {isSellerPurchaseRequests && (
                <div className="purchase-request-list-facts">
                  {enquiry.requestedQuantity && <span>{enquiry.requestedQuantity} requested</span>}
                  {enquiry.offeredAmount && <span>Offer {formatCurrency(enquiry.offeredAmount)}</span>}
                </div>
              )}
              {enquiry.sellerResponse && (
                <p className="enquiry-list-response">
                  <strong>Seller reply</strong>
                  <span>{enquiry.sellerResponse}</span>
                </p>
              )}
              <div className="enquiry-list-footer">
                <span>{isPurchaseRequestList
                  ? enquiry.requestType === 'direct_purchase'
                    ? orderDisplayStatusLabels[enquiry.orderStatus || enquiry.status] || 'Open order details'
                    : ({
                    pending: 'Waiting for the seller',
                    responded: 'Seller replied',
                    accepted: 'Seller accepted this request',
                    awaiting_payment: 'Payment is handled outside FarmTrade',
                    confirmed: 'Request marked confirmed',
                    completed: 'Both parties confirmed this transaction',
                    rejected: 'Seller declined this request',
                    cancelled: 'Request cancelled',
                    closed: 'Request closed',
                  }[enquiry.status] || 'Open request details')
                  : enquiry.status === 'pending' ? 'Waiting for the seller' : 'Open the timeline for details'}</span>
                <Link to={`${detailBase}/${enquiry.id}`} aria-label={`View ${isPurchaseRequestList ? 'purchase request' : 'enquiry'} for ${enquiry.animal?.title || 'unavailable listing'}`}>
                  {isSeller && ['pending', 'responded', 'accepted', 'awaiting_payment'].includes(enquiry.status)
                    ? isSellerPurchaseRequests ? 'Review request' : 'Review enquiry'
                    : isPurchaseRequestList && (enquiry.orderStatus || enquiry.status) === 'completed'
                      ? 'Review your experience'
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
