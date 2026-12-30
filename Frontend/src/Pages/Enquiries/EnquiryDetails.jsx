import { useCallback, useEffect, useState } from 'react'
import {
  ArrowLeft,
  ArrowRight,
  Check,
  Clock3,
  CreditCard,
  LockKeyhole,
  MapPin,
  MessageCircle,
  Send,
  Star,
  ShieldCheck,
  Truck,
} from 'lucide-react'
import { Link, useNavigate, useParams } from 'react-router-dom'
import api from '../../Services/api'
import {
  cancelPurchaseRequest,
  followUpPurchaseRequest,
  getPurchaseRequest,
  getSellerPurchaseRequest,
  updateSellerPurchaseRequest,
  confirmPurchaseRequestReceipt,
  simulatePurchaseRequestPayment,
} from '../../Services/purchaseRequests'
import Button from '../../Components/UI/Button'
import ConfirmationDialog from '../../Components/UI/ConfirmationDialog'
import FormField from '../../Components/UI/FormField'
import Modal from '../../Components/UI/Modal'
import Toast from '../../Components/UI/Toast'
import { ErrorState } from '../../Components/UI/Feedback'
import formatCurrency from '../../Utils/formatCurrency'
import getAnimalPriceUnitLabel from '../../Utils/getAnimalPriceUnitLabel'
import { enquiryStatusLabels, formatEnquiryDate } from '../../Utils/enquiries'
import {
  confirmPurchaseRequestCompletion,
  getPurchaseRequestReview,
  submitPurchaseRequestReview
} from '../../Services/reviews'

const sellerTransitions = {
  pending: ['responded', 'accepted', 'rejected'],
  responded: ['accepted', 'rejected', 'closed'],
  accepted: ['closed'],
}

const sellerPurchaseRequestTransitions = {
  pending: ['responded', 'accepted', 'rejected'],
  responded: ['accepted', 'rejected', 'closed'],
  accepted: ['awaiting_payment', 'closed', 'cancelled'],
  awaiting_payment: ['closed', 'cancelled'],
}

const legacySellerPurchaseRequestTransitions = {
  pending: ['responded', 'accepted', 'rejected'],
  responded: ['accepted', 'rejected', 'closed'],
  accepted: ['closed'],
}

const reviewRatingLabels = {
  1: 'Poor',
  2: 'Needs improvement',
  3: 'Fair',
  4: 'Good',
  5: 'Excellent',
}

const orderStatusLabels = {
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

const EnquiryDetails = ({ mode = 'buyer', purchaseRequests = false }) => {
  const { id } = useParams()
  const navigate = useNavigate()
  const isSeller = mode === 'seller'
  const isPurchaseRequest = purchaseRequests
  const apiBase = isSeller
    ? isPurchaseRequest ? '/api/seller/purchase-requests' : '/api/seller/enquiries'
    : isPurchaseRequest ? '/api/purchase-requests' : '/api/enquiries'
  const [enquiry, setEnquiry] = useState(null)
  const isDirectOrder = isPurchaseRequest && enquiry?.requestType === 'direct_purchase'
  const [viewer, setViewer] = useState('')
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')
  const [legacyPurchaseApi, setLegacyPurchaseApi] = useState(false)
  const [actionError, setActionError] = useState('')
  const [toast, setToast] = useState(null)
  const [responseMessage, setResponseMessage] = useState('')
  const [followUpMessage, setFollowUpMessage] = useState('')
  const [saving, setSaving] = useState(false)
  const [sellerAgreedAmount, setSellerAgreedAmount] = useState('')
  const [sellerDeliveryFee, setSellerDeliveryFee] = useState('')
  const [cancelOpen, setCancelOpen] = useState(false)
  const [paymentPreviewOpen, setPaymentPreviewOpen] = useState(false)
  const [paymentPreviewStep, setPaymentPreviewStep] = useState('offer')
  const [offerConfirmed, setOfferConfirmed] = useState(false)
  const [completionDialogOpen, setCompletionDialogOpen] = useState(false)
  const [confirmingCompletion, setConfirmingCompletion] = useState(false)
  const [confirmingReceipt, setConfirmingReceipt] = useState(false)
  const [reviewData, setReviewData] = useState(null)
  const [reviewError, setReviewError] = useState('')
  const [reviewRating, setReviewRating] = useState('')
  const [reviewText, setReviewText] = useState('')
  const [savingReview, setSavingReview] = useState(false)
  const dismissToast = useCallback(() => setToast(null), [])

  const openPaymentPreview = () => {
    setPaymentPreviewStep('offer')
    setOfferConfirmed(false)
    setPaymentPreviewOpen(true)
  }

  const continuePaymentPreview = (event) => {
    event.preventDefault()
    setPaymentPreviewStep('unavailable')
  }

  const loadEnquiry = useCallback(async () => {
    try {
      setLoading(true)
      setError('')
      const response = isSeller && isPurchaseRequest
        ? await getSellerPurchaseRequest(id)
        : isPurchaseRequest
          ? await getPurchaseRequest(id)
          : await api.get(`${apiBase}/${id}`)
      setEnquiry(response.data.data)
      setViewer(response.data.viewer)
      setSellerAgreedAmount(response.data.data.agreedAmount == null ? '' : String(response.data.data.agreedAmount))
      setSellerDeliveryFee(response.data.data.deliveryFee == null ? '' : String(response.data.data.deliveryFee))
      setLegacyPurchaseApi(response.legacyPurchaseApi === true || response.legacySellerApi === true)
      setReviewData(null)
      setReviewError('')
      if (
        isPurchaseRequest &&
        response.legacyPurchaseApi !== true &&
        response.legacySellerApi !== true &&
        response.data.viewer === 'buyer' &&
        response.data.data.status === 'completed'
      ) {
        try {
          const reviewResponse = await getPurchaseRequestReview(id)
          setReviewData(reviewResponse.data.data)
          if (reviewResponse.data.data.review) {
            setReviewRating(String(reviewResponse.data.data.review.rating))
            setReviewText(reviewResponse.data.data.review.text)
          }
        } catch (reviewRequestError) {
          console.error('Purchase request review could not be loaded:', reviewRequestError)
          setReviewError(reviewRequestError.response?.data?.message || 'Your review status could not be loaded.')
        }
      }
    } catch (requestError) {
      console.error('Enquiry details could not be loaded:', requestError)
      setError(
        requestError.response?.data?.message ||
        requestError.message ||
        'Enquiry details could not be loaded.'
      )
    } finally {
      setLoading(false)
    }
  }, [apiBase, id, isPurchaseRequest, isSeller])

  useEffect(() => {
    loadEnquiry()
  }, [loadEnquiry])

  const animal = enquiry?.animal || enquiry?.animalDetailsSnapshot
  const animalImage = animal?.image || animal?.images?.[0]
  const imageUrl = animalImage
    ? animalImage.startsWith('http') ? animalImage : `${import.meta.env.VITE_API_URL || ''}${animalImage}`
    : ''
  const availableTransitions = (
    isPurchaseRequest
      ? legacyPurchaseApi ? legacySellerPurchaseRequestTransitions : sellerPurchaseRequestTransitions
      : sellerTransitions
  )[enquiry?.status] || []
  const history = [
    ...(enquiry?.statusHistory || []),
    ...(isDirectOrder ? enquiry?.fulfillmentHistory || [] : [])
  ].sort((first, second) => new Date(first.createdAt || 0) - new Date(second.createdAt || 0))
  if (!history.length && enquiry) {
    history.push({ status: enquiry.status, actorRole: 'buyer', message: '', createdAt: enquiry.createdAt })
  }
  const isCompletedPurchase = isPurchaseRequest && viewer === 'buyer' && enquiry?.status === 'completed'
  const completionDate = [...history].reverse().find((entry) => entry.status === 'completed')?.createdAt
    || enquiry?.updatedAt
    || enquiry?.createdAt
  const timelineEntries = history.map((entry, index) => (
    <li key={`${entry.status}-${entry.createdAt || index}`}>
      <span className={`enquiry-timeline-dot enquiry-status-${entry.status}`} aria-hidden="true">
        {index === history.length - 1 && <Check size={13} />}
      </span>
      <div>
        <div className="enquiry-timeline-event">
          <strong>
            {entry.actorRole === 'buyer' && entry.status === 'pending' && entry.message
              ? 'Buyer follow-up'
              : orderStatusLabels[({
                new: 'confirmed',
                processing: 'preparing',
                in_transit: 'out_for_delivery',
              })[entry.status] || entry.status] || enquiryStatusLabels[entry.status] || 'Updated'}
          </strong>
          <time dateTime={entry.createdAt}>{formatEnquiryDate(entry.createdAt, true)}</time>
        </div>
        <p>{entry.actorRole === 'seller' ? 'Seller update' : 'Buyer update'}</p>
        {entry.message && <blockquote>{entry.message}</blockquote>}
      </div>
    </li>
  ))

  const updateSellerStatus = async (status, event) => {
    event?.preventDefault()
    try {
      setSaving(true)
      setActionError('')
      const update = {
        status,
        message: responseMessage.trim(),
        ...(isPurchaseRequest ? { sellerTerms: responseMessage.trim() } : {}),
        ...(isPurchaseRequest && sellerAgreedAmount !== ''
          ? { agreedAmount: Number(sellerAgreedAmount) }
          : {}),
        ...(isPurchaseRequest && sellerDeliveryFee !== ''
          ? { deliveryFee: Number(sellerDeliveryFee) }
          : {}),
      }
      const response = isSeller && isPurchaseRequest
        ? await updateSellerPurchaseRequest(id, update)
        : await api.post(`${apiBase}/${id}/respond`, update)
      setEnquiry(response.data.data)
      setLegacyPurchaseApi(response.legacySellerApi === true || response.legacyPurchaseApi === true)
      setResponseMessage('')
      setToast({
        title: status === 'responded' ? 'Response sent' : isPurchaseRequest ? 'Purchase request updated' : 'Enquiry updated',
        message: status === 'responded'
          ? 'The buyer has been notified of your response.'
          : `This enquiry is now ${enquiryStatusLabels[status].toLowerCase()}.`,
        type: 'success',
        placement: 'center',
      })
    } catch (requestError) {
      setActionError(requestError.response?.data?.message || 'The enquiry could not be updated.')
    } finally {
      setSaving(false)
    }
  }

  const cancelEnquiry = async () => {
    try {
      setSaving(true)
      setActionError('')
      const response = isPurchaseRequest
        ? await cancelPurchaseRequest(id)
        : await api.put(`${apiBase}/${id}/cancel`)
      setEnquiry(response.data.data)
      setCancelOpen(false)
      setToast({
        title: isPurchaseRequest ? 'Purchase request cancelled' : 'Enquiry cancelled',
        message: 'The seller has been notified.',
        type: 'success',
        placement: 'center',
      })
    } catch (requestError) {
      setActionError(requestError.response?.data?.message || 'The enquiry could not be cancelled.')
    } finally {
      setSaving(false)
    }
  }

  const confirmCompletion = async () => {
    try {
      setConfirmingCompletion(true)
      setActionError('')
      const response = await confirmPurchaseRequestCompletion(id)
      setEnquiry(response.data.data)
      setCompletionDialogOpen(false)
      setToast({
        title: response.data.data.status === 'completed' ? 'Transaction confirmed complete' : 'Confirmation saved',
        message: response.data.message,
        type: 'success',
        placement: 'center',
      })
      if (response.data.data.status === 'completed' && viewer === 'buyer') {
        try {
          const reviewResponse = await getPurchaseRequestReview(id)
          setReviewData(reviewResponse.data.data)
          setReviewError('')
        } catch (reviewRequestError) {
          console.error('Purchase request review could not be loaded:', reviewRequestError)
          setReviewError(reviewRequestError.response?.data?.message || 'Your review status could not be loaded.')
        }
      }
    } catch (requestError) {
      setActionError(requestError.response?.data?.message || 'Your completion confirmation could not be saved.')
    } finally {
      setConfirmingCompletion(false)
    }
  }

  const confirmReceipt = async () => {
    try {
      setConfirmingReceipt(true)
      setActionError('')
      const response = await confirmPurchaseRequestReceipt(id)
      setEnquiry(response.data.data)
      setToast({
        title: response.data.data.orderStatus === 'completed' ? 'Order completed' : 'Receipt confirmed',
        message: response.data.message,
        type: 'success',
        placement: 'center',
      })
    } catch (requestError) {
      setActionError(requestError.response?.data?.message || 'Livestock receipt could not be confirmed.')
    } finally {
      setConfirmingReceipt(false)
    }
  }

  const submitReview = async (event) => {
    event.preventDefault()
    try {
      setSavingReview(true)
      setReviewError('')
      const response = await submitPurchaseRequestReview(id, {
        rating: Number(reviewRating),
        text: reviewText.trim()
      })
      setReviewData({ eligible: true, review: response.data.data.review })
      setToast({
        title: 'Review published',
        message: 'Your feedback is now visible on the seller’s profile.',
        type: 'success',
        placement: 'center',
      })
    } catch (requestError) {
      setReviewError(requestError.response?.data?.message || 'Your review could not be published.')
    } finally {
      setSavingReview(false)
    }
  }

  const sendFollowUp = async (event) => {
    event.preventDefault()
    try {
      setSaving(true)
      setActionError('')
      const data = { message: followUpMessage.trim() }
      const response = isPurchaseRequest
        ? await followUpPurchaseRequest(id, data)
        : await api.put(`${apiBase}/${id}/follow-up`, data)
      setEnquiry(response.data.data)
      setFollowUpMessage('')
      setToast({
        title: 'Follow-up sent',
        message: 'Your message has been added to this conversation.',
        type: 'success',
        placement: 'center',
      })
    } catch (requestError) {
      setActionError(requestError.response?.data?.message || 'Your follow-up could not be sent.')
    } finally {
      setSaving(false)
    }
  }

  const runDemoPayment = async () => {
      try {
        setSaving(true)
        setActionError('')
        const response = await simulatePurchaseRequestPayment(id)
        setEnquiry(response.data.data)
        setPaymentPreviewOpen(false)
        setToast({
          title: 'Demo checkout complete',
          message: 'This was a payment simulation. No money was charged.',
          type: 'success',
          placement: 'center',
        })
      } catch (requestError) {
        setActionError(requestError.response?.data?.message || 'The demo checkout could not be completed.')
      } finally {
        setSaving(false)
      }
  }

  if (loading) return <div className="page-shell enquiry-loading" role="status">Loading enquiry…</div>
  if (error || !enquiry) {
    return (
      <div className="page-shell enquiry-detail-page">
        <ErrorState title="Enquiry unavailable" description={error || 'This enquiry could not be found.'} onRetry={loadEnquiry} />
        <Link
          to={isSeller ? (isPurchaseRequest ? '/seller/purchase-requests' : '/seller/enquiries') : isPurchaseRequest ? '/purchase-requests' : '/enquiries'}
          className="enquiry-back-link"
        >
          <ArrowLeft size={16} aria-hidden="true" /> Back to enquiries
        </Link>
      </div>
    )
  }

  const canCancel = viewer === 'buyer' && enquiry.status === 'pending'
  const canFollowUp = viewer === 'buyer' &&
    ['responded', 'accepted'].includes(enquiry.status) &&
    !(isPurchaseRequest && enquiry.requestType === 'direct_purchase' && enquiry.status === 'accepted')
  const canSellerUpdate = viewer === 'seller' && availableTransitions.length > 0
  const backPath = isSeller ? (isPurchaseRequest ? '/seller/purchase-requests' : '/seller/enquiries') : isPurchaseRequest ? '/purchase-requests' : '/enquiries'
  const askingPrice = isPurchaseRequest ? enquiry.askingPrice ?? animal?.price : animal?.price
  const askingPriceUnit = isPurchaseRequest ? enquiry.askingPriceUnit || animal?.priceUnit : animal?.priceUnit
  const askingPriceNegotiable = isPurchaseRequest
    ? enquiry.askingPriceNegotiable ?? animal?.priceNegotiable
    : animal?.priceNegotiable
  const orderTotal = enquiry.totalAmount ?? (
    Number(enquiry.agreedAmount || 0) + Number(enquiry.deliveryFee || 0)
  )
  const buyerStatusGuidance = {
    awaiting_payment: {
      title: 'Payment is arranged directly with the seller',
      message: 'FarmTrade has not processed a payment. Confirm the final amount and pickup details with the seller before paying.',
    },
    confirmed: {
      title: 'This request is marked confirmed',
      message: 'FarmTrade has not processed or verified a payment. Keep the seller’s confirmation and pickup details for your records.',
    },
  }[enquiry.status]

  return (
    <div className={`page-shell enquiry-detail-page${isCompletedPurchase ? ' is-completed-purchase' : ''}`}>
      <Link to={backPath} className="enquiry-back-link"><ArrowLeft size={16} aria-hidden="true" /> Back to enquiries</Link>
      {actionError && <p className="form-error enquiry-notice" role="alert">{actionError}</p>}
      {isPurchaseRequest && legacyPurchaseApi && (
        <p className="purchase-request-compat-notice" role="status">
          The connected server is using the older enquiry API. Existing request details remain available, but completion confirmations and transaction reviews require a backend redeploy.
        </p>
      )}

      <header className="enquiry-detail-header">
        <div>
          <p className="section-kicker">{viewer === 'seller'
            ? isPurchaseRequest ? 'Purchase request from buyer' : 'Buyer enquiry'
            : isPurchaseRequest ? 'Purchase request' : 'Your enquiry'}</p>
          <h1>{animal?.title || (isPurchaseRequest ? 'Purchase request' : 'Listing unavailable')}</h1>
          <p>{isPurchaseRequest ? 'Requested' : 'Sent'} {formatEnquiryDate(enquiry.createdAt, true)}</p>
          {isPurchaseRequest && (
            <p className="enquiry-detail-reference">
              Request reference <span>{String(enquiry.id || id).slice(-8).toUpperCase()}</span>
            </p>
          )}
        </div>
        <span className={`enquiry-status enquiry-status-${enquiry.status}`}>
          {enquiryStatusLabels[enquiry.status] || 'Updated'}
        </span>
      </header>

      {isPurchaseRequest && viewer === 'buyer' && !['completed', 'rejected', 'cancelled', 'closed'].includes(enquiry.status) && (
        <section className="purchase-history-status-note" role="note">
          <span className="purchase-history-status-note-icon" aria-hidden="true">
            <ShieldCheck size={18} />
          </span>
          <div>
            <h2>This request is still open</h2>
            <p>
              Created {formatEnquiryDate(enquiry.createdAt, true)}. Only one open request is allowed per listing. Resolve this request before starting another, and confirm completion only after the livestock handover and direct payment.
            </p>
          </div>
        </section>
      )}

      {isCompletedPurchase && (
        <section className="purchase-completed-banner" aria-labelledby="purchase-completed-heading">
          <span className="purchase-completed-icon" aria-hidden="true"><Check size={21} /></span>
          <div className="purchase-completed-copy">
            <p className="section-kicker">Transaction complete</p>
            <h2 id="purchase-completed-heading">Both you and the seller confirmed completion</h2>
            <p>The livestock handover and payment were confirmed directly. FarmTrade did not process or verify payment.</p>
            {animal?._id && animal.availability === 'available' ? (
              <Link className="text-link" to={`/details/${animal._id}`}>Request this listing again</Link>
            ) : (
              <p>This listing is no longer available. Contact the seller to ask whether more livestock is available.</p>
            )}
          </div>
          <p className="purchase-completed-date">Completed {formatEnquiryDate(completionDate, true)}</p>
        </section>
      )}

      {isCompletedPurchase && !legacyPurchaseApi && (
        <section className="transaction-review-panel" aria-labelledby="transaction-review-heading">
          <div className="transaction-review-heading">
            <span className="transaction-review-icon" aria-hidden="true"><Star size={20} /></span>
            <div>
              <p className="section-kicker">{reviewData?.review ? 'Your feedback' : 'Help other buyers'}</p>
              <h2 id="transaction-review-heading">
                {reviewData?.review ? 'Your review is published' : 'Share your experience'}
              </h2>
            </div>
          </div>
          {reviewError && <p className="form-error" role="alert">{reviewError}</p>}
          {reviewData?.review ? (
            <div className="transaction-review-saved">
              <p className="transaction-review-saved-rating">
                {Array.from({ length: 5 }, (_, index) => (
                  <Star
                    key={index}
                    size={18}
                    fill={index < reviewData.review.rating ? 'currentColor' : 'none'}
                    aria-hidden="true"
                  />
                ))}
                <span>{reviewData.review.rating} out of 5</span>
              </p>
              <blockquote>{reviewData.review.text}</blockquote>
              <Link to="/my-reviews" className="text-link">Edit or remove your review</Link>
            </div>
          ) : reviewData?.eligible ? (
            <form className="transaction-review-form" onSubmit={submitReview}>
              <p className="transaction-review-intro">Your feedback helps other buyers know what to expect.</p>
              <fieldset className="transaction-review-rating">
                <legend>Your rating</legend>
                <div className="transaction-review-stars">
                  {[1, 2, 3, 4, 5].map((rating) => (
                    <label
                      className={`transaction-review-star${Number(reviewRating) >= rating ? ' is-filled' : ''}`}
                      key={rating}
                    >
                      <input
                        type="radio"
                        name="transaction-review-rating"
                        value={rating}
                        checked={reviewRating === String(rating)}
                        onChange={(event) => setReviewRating(event.target.value)}
                        required={rating === 1}
                        aria-label={`${rating} ${rating === 1 ? 'star' : 'stars'}, ${reviewRatingLabels[rating]}`}
                      />
                      <span className="transaction-review-star-icon">
                        <Star size={24} fill={Number(reviewRating) >= rating ? 'currentColor' : 'none'} aria-hidden="true" />
                      </span>
                    </label>
                  ))}
                </div>
                <p className="transaction-review-rating-label" aria-live="polite">
                  {reviewRating
                    ? `${reviewRating} ${reviewRating === '1' ? 'star' : 'stars'}, ${reviewRatingLabels[reviewRating]}`
                    : 'Choose a rating from 1 to 5 stars'}
                </p>
              </fieldset>
              <label htmlFor="transaction-review-text">Your review</label>
              <textarea
                id="transaction-review-text"
                name="review"
                className="form-control"
                rows="4"
                minLength={10}
                maxLength={1500}
                required
                value={reviewText}
                onChange={(event) => setReviewText(event.target.value)}
                placeholder="What should other buyers know about your experience?…"
              />
              <div className="transaction-review-form-footer">
                <small>{reviewText.trim().length} of 1,500 characters. Minimum 10.</small>
                <Button type="submit" disabled={savingReview}>
                  <Star size={16} aria-hidden="true" /> {savingReview ? 'Publishing…' : 'Publish review'}
                </Button>
              </div>
            </form>
          ) : reviewData ? (
            <p className="transaction-review-loading" role="status">
              You can review this request after both parties confirm completion.
            </p>
          ) : reviewError ? null : (
            <p className="transaction-review-loading" role="status">Checking whether you can review this request…</p>
          )}
        </section>
      )}

      <div className="enquiry-detail-layout">
        <main className="enquiry-detail-main">
          <section className="enquiry-detail-panel">
            <div className="enquiry-detail-panel-heading">
              <span className="enquiry-detail-icon"><MessageCircle size={19} aria-hidden="true" /></span>
              <div>
                <h2>{viewer === 'seller' ? 'Message from the buyer' : 'Your message'}</h2>
                <p>Sent {formatEnquiryDate(enquiry.createdAt, true)}</p>
              </div>
            </div>
            <p className="enquiry-detail-message">{enquiry.message || 'No message was included.'}</p>
          </section>

          {viewer === 'buyer' && enquiry.sellerResponse && (
            <section className="enquiry-reply-panel">
              <p className="section-kicker">From the seller</p>
              <h2>Seller response</h2>
              <p>{enquiry.sellerResponse}</p>
            </section>
          )}

          {isPurchaseRequest && viewer === 'buyer' && buyerStatusGuidance && !isCompletedPurchase && (
            <section className="purchase-history-status-note" role="note">
              <span className="purchase-history-status-note-icon" aria-hidden="true">
                <ShieldCheck size={18} />
              </span>
              <div>
                <h2>{buyerStatusGuidance.title}</h2>
                <p>{buyerStatusGuidance.message}</p>
              </div>
            </section>
          )}

              {isPurchaseRequest && (enquiry.requestedQuantity || enquiry.offeredAmount || enquiry.sellerTerms) && (
                <section className="purchase-request-terms" aria-labelledby="purchase-request-terms-heading">
                  <p className="section-kicker">{viewer === 'seller' ? 'Buyer request' : 'Request details'}</p>
                  <h2 id="purchase-request-terms-heading">Quantity & offer</h2>
                  <dl>
                    {enquiry.requestedQuantity && (
                      <div><dt>Quantity requested</dt><dd>{enquiry.requestedQuantity}</dd></div>
                    )}
                    {enquiry.offeredAmount && (
                      <div><dt>Buyer’s offer</dt><dd>{formatCurrency(enquiry.offeredAmount)}</dd></div>
                    )}
                    {enquiry.sellerTerms && (
                      <div className="purchase-request-seller-terms">
                        <dt>Seller’s terms</dt>
                        <dd>{enquiry.sellerTerms}</dd>
                      </div>
                    )}
                  </dl>
                </section>
              )}

          {isPurchaseRequest && enquiry.fulfillmentMethod && (
            <section className="purchase-order-method-panel" aria-labelledby="purchase-order-method-heading">
              <div className="purchase-order-method-heading">
                {enquiry.fulfillmentMethod === 'delivery'
                  ? <Truck size={19} aria-hidden="true" />
                  : <MapPin size={19} aria-hidden="true" />}
                <div>
                  <p className="section-kicker">Handover and payment</p>
                  <h2 id="purchase-order-method-heading">
                    {enquiry.fulfillmentMethod === 'pickup' ? 'Collect at the seller’s farm' : 'Seller-arranged delivery'}
                  </h2>
                </div>
              </div>
              <dl>
                <div><dt>Payment choice</dt><dd>{enquiry.paymentMethod === 'demo_online' ? 'Online payment (demo)' : ['cash', 'cash_on_delivery'].includes(enquiry.paymentMethod) ? enquiry.fulfillmentMethod === 'pickup' ? 'Cash at pickup' : 'Cash on delivery' : 'Not selected'}</dd></div>
                <div><dt>Animal amount</dt><dd>{enquiry.agreedAmount ? formatCurrency(enquiry.agreedAmount) : 'Seller confirmation needed'}</dd></div>
                <div><dt>Delivery fee</dt><dd>{enquiry.fulfillmentMethod === 'pickup' ? '₹0 · free pickup' : enquiry.deliveryFee == null ? 'Waiting for seller quote' : formatCurrency(enquiry.deliveryFee)}</dd></div>
                {enquiry.agreedAmount > 0 && (enquiry.fulfillmentMethod === 'pickup' || enquiry.deliveryFee != null) && (
                  <div className="purchase-order-total"><dt>Order total</dt><dd>{formatCurrency(orderTotal)}</dd></div>
                )}
              </dl>
              {enquiry.fulfillmentMethod === 'pickup' && enquiry.pickupAddress && (
                <address className="purchase-order-address">
                  <strong>Pickup location</strong>
                  <span>{enquiry.pickupAddress}</span>
                  {enquiry.pickupInstructions && <span>Instructions: {enquiry.pickupInstructions}</span>}
                </address>
              )}
              {enquiry.deliveryAddress && (
                <address className="purchase-order-address">
                  <strong>{enquiry.deliveryAddress.fullName}</strong>
                  <span>{enquiry.deliveryAddress.addressLine}, {enquiry.deliveryAddress.locality}, {enquiry.deliveryAddress.city}, {enquiry.deliveryAddress.district}, {enquiry.deliveryAddress.state} {enquiry.deliveryAddress.pinCode}</span>
                  {enquiry.deliveryAddress.landmark && <span>Landmark: {enquiry.deliveryAddress.landmark}</span>}
                  <span>{enquiry.deliveryAddress.phone}</span>
                </address>
              )}
              {isPurchaseRequest &&
                viewer === 'seller' &&
                canSellerUpdate &&
                enquiry.fulfillmentMethod === 'delivery' &&
                ['pending', 'responded'].includes(enquiry.status) && (
                  <div className="purchase-delivery-quote">
                    <div>
                      <h3>Quote the delivery fee</h3>
                      <p>This amount will be shown to the buyer before they continue. Enter 0 if delivery is free.</p>
                    </div>
                    <FormField
                      id="purchase-seller-delivery-fee"
                      label="Delivery fee (₹)"
                      hint="Required before you can accept this delivery request."
                    >
                      <input
                        id="purchase-seller-delivery-fee"
                        className="form-control"
                        type="number"
                        min="0"
                        step="0.01"
                        inputMode="decimal"
                        value={sellerDeliveryFee}
                        onChange={(event) => setSellerDeliveryFee(event.target.value)}
                        disabled={saving}
                      />
                    </FormField>
                  </div>
                )}
              {enquiry.requestType === 'negotiation' && enquiry.negotiationExpiresAt && ['pending', 'responded'].includes(enquiry.status) && (
                <p className="purchase-negotiation-deadline">Negotiation closes {formatEnquiryDate(enquiry.negotiationExpiresAt, true)}.</p>
              )}
              {enquiry.requestType === 'direct_purchase' && enquiry.negotiationExpiresAt && ['pending', 'responded'].includes(enquiry.status) && (
                <p className="purchase-negotiation-deadline">The seller response period ends {formatEnquiryDate(enquiry.negotiationExpiresAt, true)}.</p>
              )}
              {enquiry.status === 'accepted' && enquiry.paymentMethod === 'demo_online' && enquiry.negotiationExpiresAt && (
                <p className="purchase-negotiation-deadline">Complete demo checkout by {formatEnquiryDate(enquiry.negotiationExpiresAt, true)} to keep this quantity reserved.</p>
              )}
              {enquiry.demoPaymentStatus === 'simulated_success' && (
                <p className="purchase-demo-status" role="status">Paid (demo). No real money was collected or verified.</p>
              )}
              {enquiry.demoPaymentStatus === 'simulated_failure' && (
                <p className="purchase-demo-status" role="status">The demo attempt failed. No money was collected; you can retry.</p>
              )}
              {['cash', 'cash_on_delivery'].includes(enquiry.paymentMethod) && (
                <p className="purchase-demo-status">
                  {enquiry.status === 'accepted'
                    ? 'Pay cash directly to the seller at handover. The seller confirms receipt; FarmTrade does not collect cash.'
                    : 'Cash is your selected method. Pay the seller only at handover after the order is accepted.'}
                </p>
              )}
            </section>
          )}

          {isDirectOrder && viewer === 'buyer' && ['accepted', 'awaiting_payment', 'confirmed'].includes(enquiry.status) && (
            <section className="purchase-next-step" aria-labelledby="purchase-next-step-heading">
              <span className="purchase-next-step-icon" aria-hidden="true">
                <CreditCard size={21} />
              </span>
              <div className="purchase-next-step-copy">
                <p className="section-kicker">Seller accepted</p>
                <h2 id="purchase-next-step-heading">
                  {enquiry.paymentMethod === 'demo_online' ? 'Review your demo checkout' : 'Your order is ready to arrange'}
                </h2>
                <p>
                  {enquiry.fulfillmentMethod === 'delivery'
                    ? 'The seller confirmed the delivery fee. Review the saved address and full total before continuing.'
                    : `Pickup is free. Your confirmed order total is ${formatCurrency(orderTotal)}.`}
                </p>
              </div>
              {enquiry.paymentMethod === 'demo_online' && enquiry.paymentStatus !== 'paid_demo' ? (
                <Button
                  type="button"
                  onClick={() => navigate(`/purchase-requests/${id}/checkout`)}
                  disabled={enquiry.agreedAmount == null || (enquiry.fulfillmentMethod === 'delivery' && enquiry.deliveryFee == null)}
                >
                  {enquiry.paymentStatus === 'failed_demo' ? 'Retry demo payment' : 'Continue to demo checkout'}
                  <ArrowRight size={16} aria-hidden="true" />
                </Button>
              ) : null}
              {!enquiry.paymentMethod && !isDirectOrder && (
                <Button type="button" onClick={openPaymentPreview}>
                  Preview payment steps <ArrowRight size={16} aria-hidden="true" />
                </Button>
              )}
              {['cash', 'cash_on_delivery'].includes(enquiry.paymentMethod) && (
                <p className="purchase-next-step-note"><ShieldCheck size={15} aria-hidden="true" />Pay the seller directly when the livestock is handed over.</p>
              )}
              <p className="purchase-next-step-note">
                <ShieldCheck size={15} aria-hidden="true" />
                {enquiry.paymentMethod === 'demo_online' && enquiry.paymentStatus === 'paid_demo'
                  ? 'Payment successful (demo). No money was collected or verified.'
                  : 'Demo only. No payment will be taken.'}
              </p>
            </section>
          )}

          {isDirectOrder && viewer === 'buyer' && ['accepted', 'awaiting_payment', 'confirmed', 'completed'].includes(enquiry.status) && (
            <section className="purchase-completion-panel" aria-labelledby="purchase-receipt-heading">
              <div className="purchase-completion-heading">
                <span className="purchase-completion-icon"><ShieldCheck size={20} aria-hidden="true" /></span>
                <div>
                  <p className="section-kicker">Order handover</p>
                  <h2 id="purchase-receipt-heading">{orderStatusLabels[enquiry.orderStatus] || 'Order in progress'}</h2>
                </div>
              </div>
              <p>
                {enquiry.fulfillmentStatus === 'delivered'
                  ? 'Confirm only after the livestock has arrived or you have collected it.'
                  : enquiry.fulfillmentStatus === 'completed'
                    ? 'Receipt and required payment confirmations are complete.'
                    : 'Confirm receipt after the seller marks the livestock delivered, and only after handover has happened.'}
              </p>
              <div className="purchase-completion-parties" aria-label="Order confirmations">
                <span className={enquiry.buyerReceiptConfirmation ? 'is-confirmed' : ''}>
                  <Check size={15} aria-hidden="true" /> Buyer
                  {enquiry.buyerReceiptConfirmation ? ' confirmed receipt' : ' receipt pending'}
                </span>
                <span className={enquiry.paymentStatus === 'paid_demo' || enquiry.sellerPaymentConfirmation ? 'is-confirmed' : ''}>
                  <Check size={15} aria-hidden="true" /> Payment
                  {enquiry.paymentStatus === 'paid_demo'
                    ? ' paid (demo)'
                    : enquiry.sellerPaymentConfirmation ? ' cash received' : ' confirmation pending'}
                </span>
              </div>
              {enquiry.buyerReceiptConfirmation ? (
                <p className="purchase-completion-waiting" role="status">
                  {enquiry.orderStatus === 'completed'
                    ? 'The order is complete.'
                    : 'Your receipt confirmation is saved. The seller still needs to confirm cash if this is a cash order.'}
                </p>
              ) : (
                <Button
                  type="button"
                  onClick={confirmReceipt}
                  disabled={confirmingReceipt || enquiry.fulfillmentStatus !== 'delivered'}
                >
                  <Check size={16} aria-hidden="true" />
                  {confirmingReceipt ? 'Confirming receipt…' : 'Confirm livestock received'}
                </Button>
              )}
            </section>
          )}

          {isPurchaseRequest && !isDirectOrder && !legacyPurchaseApi && ['accepted', 'awaiting_payment', 'confirmed'].includes(enquiry.status) && (
            <section className="purchase-completion-panel" aria-labelledby="purchase-completion-heading">
              <div className="purchase-completion-heading">
                <span className="purchase-completion-icon"><ShieldCheck size={20} aria-hidden="true" /></span>
                <div>
                  <p className="section-kicker">After pickup</p>
                  <h2 id="purchase-completion-heading">Confirm the transaction is complete</h2>
                </div>
              </div>
              <p>
                Confirm only after the livestock has been handed over and payment has been handled directly with the seller. FarmTrade does not process or verify payment.
              </p>
              <div className="purchase-completion-parties" aria-label="Completion confirmations">
                <span className={enquiry.completionConfirmations?.buyerConfirmedAt ? 'is-confirmed' : ''}>
                  <Check size={15} aria-hidden="true" /> Buyer
                  {enquiry.completionConfirmations?.buyerConfirmedAt ? ' confirmed' : ' confirmation needed'}
                </span>
                <span className={enquiry.completionConfirmations?.sellerConfirmedAt ? 'is-confirmed' : ''}>
                  <Check size={15} aria-hidden="true" /> Seller
                  {enquiry.completionConfirmations?.sellerConfirmedAt ? ' confirmed' : ' confirmation needed'}
                </span>
              </div>
              {enquiry.completionConfirmations?.[viewer === 'seller' ? 'sellerConfirmedAt' : 'buyerConfirmedAt'] ? (
                <p className="purchase-completion-waiting" role="status">
                  Your confirmation is saved. The request will be completed after the other party confirms.
                </p>
              ) : (
                <Button type="button" onClick={() => setCompletionDialogOpen(true)} disabled={confirmingCompletion}>
                  <Check size={16} aria-hidden="true" /> Confirm transaction complete
                </Button>
              )}
            </section>
          )}

          {isSeller && viewer === 'seller' && enquiry.buyer && (
            <section className="enquiry-buyer-contact" aria-labelledby="enquiry-buyer-contact-heading">
              <p className="section-kicker">Buyer contact</p>
              <h2 id="enquiry-buyer-contact-heading">{enquiry.buyer.name || 'Buyer'}</h2>
              <div className="enquiry-buyer-contact-links">
                {enquiry.buyer.email && <a href={`mailto:${enquiry.buyer.email}`}>{enquiry.buyer.email}</a>}
                {enquiry.buyer.phone && <a href={`tel:${enquiry.buyer.phone}`}>{enquiry.buyer.phone}</a>}
              </div>
            </section>
          )}

          {canFollowUp && (
            <form className="enquiry-seller-actions" onSubmit={sendFollowUp}>
              <p className="section-kicker">{enquiry.status === 'accepted' ? 'Your next step' : 'Continue the conversation'}</p>
              <h2>{enquiry.status === 'accepted' ? 'Reply to the seller' : 'Send a follow-up'}</h2>
              <FormField
                id="enquiry-buyer-follow-up"
                label="Your message to the seller"
                hint={enquiry.status === 'accepted'
                  ? 'Confirm the terms or ask a question. Your message reopens the conversation for the seller.'
                  : '10–1,000 characters. Your follow-up will stay in this enquiry.'}
              >
                <textarea
                  id="enquiry-buyer-follow-up"
                  className="form-control"
                  rows="4"
                  minLength={10}
                  maxLength={1000}
                  required
                  value={followUpMessage}
                  onChange={(event) => setFollowUpMessage(event.target.value)}
                />
              </FormField>
              <div className="enquiry-action-buttons">
                <Button type="submit" disabled={saving || followUpMessage.trim().length < 10}>
                  <Send size={16} aria-hidden="true" /> {saving ? 'Sending…' : 'Send follow-up'}
                </Button>
              </div>
            </form>
          )}

          {isCompletedPurchase ? (
            <details className="enquiry-timeline enquiry-timeline-disclosure">
              <summary>
                <span>
                  <span className="section-kicker">Request history</span>
                  <strong>View all updates</strong>
                </span>
                <span className="enquiry-timeline-disclosure-count">
                  {history.length} {history.length === 1 ? 'update' : 'updates'}
                  <span>Updated {formatEnquiryDate(enquiry.updatedAt || enquiry.createdAt, true)}</span>
                </span>
              </summary>
              <ol>{timelineEntries}</ol>
            </details>
          ) : (
            <section className="enquiry-timeline" aria-labelledby="enquiry-timeline-heading">
              <div className="enquiry-timeline-heading">
                <div>
                  <p className="section-kicker">{isPurchaseRequest ? 'Request timeline' : 'The conversation'}</p>
                  <h2 id="enquiry-timeline-heading">{isPurchaseRequest ? 'Request history' : 'Conversation history'}</h2>
                </div>
                <span><Clock3 size={15} aria-hidden="true" /> Updated {formatEnquiryDate(enquiry.updatedAt || enquiry.createdAt, true)}</span>
              </div>
              <ol>{timelineEntries}</ol>
            </section>
          )}

          {canSellerUpdate && (
            <section className="enquiry-seller-actions" aria-labelledby="enquiry-seller-actions-heading">
              <p className="section-kicker">Your next step</p>
              <h2 id="enquiry-seller-actions-heading">Reply or update the buyer</h2>
              <FormField
                id="enquiry-seller-response"
                label={isPurchaseRequest ? 'Response or terms for the buyer' : 'Message to the buyer'}
                hint={isPurchaseRequest
                  ? availableTransitions.includes('responded')
                    ? 'Write at least 10 characters. Add availability or proposed terms for the buyer.'
                    : availableTransitions.includes('awaiting_payment')
                      ? 'Add the agreed terms before marking the request as awaiting payment. This does not confirm payment.'
                      : 'Optional. Add terms to the buyer update.'
                  : enquiry.status === 'pending'
                    ? 'Required to mark this enquiry Responded. Up to 1,000 characters.'
                    : 'Optional note to include with your decision.'}
              >
                <textarea
                  id="enquiry-seller-response"
                  className="form-control"
                  rows="4"
                  minLength={enquiry.status === 'pending' ? 10 : undefined}
                  maxLength={isPurchaseRequest ? 2000 : 1000}
                  required={isPurchaseRequest
                    ? availableTransitions.includes('responded') || availableTransitions.includes('awaiting_payment')
                    : enquiry.status === 'pending'}
                  value={responseMessage}
                  onChange={(event) => setResponseMessage(event.target.value)}
                />
              </FormField>
              {isPurchaseRequest && (
                <div className="purchase-seller-quote-fields">
                  <FormField
                    id="purchase-seller-agreed-amount"
                    label="Final animal amount (₹)"
                    hint={enquiry.requestType === 'direct_purchase'
                      ? 'The listed-price order amount is fixed.'
                      : 'Set the final amount for the requested quantity.'}
                  >
                    <input
                      id="purchase-seller-agreed-amount"
                      className="form-control"
                      type="number"
                      min="1"
                      step="0.01"
                      value={sellerAgreedAmount}
                      onChange={(event) => setSellerAgreedAmount(event.target.value)}
                      disabled={enquiry.requestType === 'direct_purchase' || saving}
                    />
                  </FormField>
                </div>
              )}
              <div className="enquiry-action-buttons">
                {availableTransitions.includes('responded') && (
                  <Button type="button" onClick={() => updateSellerStatus('responded')} disabled={saving || responseMessage.trim().length < 10}>
                    <Send size={16} aria-hidden="true" /> {saving ? 'Sending…' : isPurchaseRequest ? 'Send terms' : 'Send response'}
                  </Button>
                )}
                {availableTransitions.includes('accepted') && (
                  <Button
                    type="button"
                    variant="secondary"
                    onClick={() => updateSellerStatus('accepted')}
                    disabled={saving || (
                      isPurchaseRequest &&
                      ((enquiry.requestType !== 'direct_purchase' && !sellerAgreedAmount) ||
                        (enquiry.fulfillmentMethod === 'delivery' && sellerDeliveryFee === ''))
                    )}
                  >
                    {isPurchaseRequest ? 'Accept request' : 'Accept enquiry'}
                  </Button>
                )}
                {availableTransitions.includes('rejected') && (
                  <Button type="button" variant="ghost" onClick={() => updateSellerStatus('rejected')} disabled={saving}>
                    {isPurchaseRequest ? 'Reject request' : 'Decline enquiry'}
                  </Button>
                )}
                {availableTransitions.includes('closed') && (
                  <Button type="button" variant="secondary" onClick={() => updateSellerStatus('closed')} disabled={saving}>
                    {isPurchaseRequest ? 'Close request' : 'Close enquiry'}
                  </Button>
                )}
                {availableTransitions.includes('awaiting_payment') && (
                  <Button type="button" onClick={() => updateSellerStatus('awaiting_payment')} disabled={saving || responseMessage.trim().length < 10}>
                    {saving ? 'Updating…' : 'Set awaiting payment'}
                  </Button>
                )}
                {availableTransitions.includes('cancelled') && (
                  <Button type="button" variant="ghost" onClick={() => updateSellerStatus('cancelled')} disabled={saving}>
                    Cancel request
                  </Button>
                )}
              </div>
            </section>
          )}
        </main>

        <aside className="enquiry-listing-summary">
          {imageUrl
            ? <img src={imageUrl} alt={animal?.title || 'Livestock listing'} />
            : <div className="enquiry-listing-placeholder" role="img" aria-label="Listing photo unavailable" />}
          <div className="enquiry-listing-summary-content">
            <p className="section-kicker">{isPurchaseRequest ? 'Listing details' : 'Listing'}</p>
            <h2>{animal?.title || 'Listing no longer available'}</h2>
            {!animal && isPurchaseRequest && (
              <p className="purchase-request-listing-unavailable">
                The listing details are unavailable, but your request and conversation are still saved.
              </p>
            )}
            {animal && (
              <>
                <p className="enquiry-listing-price">
                  {formatCurrency(askingPrice)}
                  <span>{isPurchaseRequest ? 'Asking price at request time' : getAnimalPriceUnitLabel(animal.priceUnit)}</span>
                </p>
                {isPurchaseRequest && <p className="purchase-request-price-unit">{getAnimalPriceUnitLabel(askingPriceUnit)}</p>}
                {isPurchaseRequest && askingPriceNegotiable && (
                  <p className="purchase-request-negotiable">Price can be discussed with the seller.</p>
                )}
                {animal.category && <span className="enquiry-listing-category">{animal.category}</span>}
                {animal.location && <p className="enquiry-listing-location"><MapPin size={15} aria-hidden="true" /> {animal.location}</p>}
                {isPurchaseRequest && animal.pickupLocation && (
                  <p className="enquiry-listing-location purchase-request-pickup">
                    <MapPin size={15} aria-hidden="true" />
                    Pickup: {animal.pickupLocation}
                  </p>
                )}
                {isPurchaseRequest && !isCompletedPurchase && (
                  <p className="purchase-request-disclaimer">
                    This request is not a confirmed sale. FarmTrade has not processed a payment. Confirm the final amount and pickup directly with the seller.
                  </p>
                )}
                {animal._id && <Link to={`/details/${animal._id}`} className="enquiry-listing-link">View listing</Link>}
              </>
            )}
          </div>
        </aside>
      </div>

      {canCancel && (
        <div className="enquiry-cancel-row">
          <p>You can cancel while the seller hasn’t responded.</p>
          <Button type="button" variant="ghost" onClick={() => setCancelOpen(true)} disabled={saving}>
            {isPurchaseRequest ? 'Cancel request' : 'Cancel enquiry'}
          </Button>
        </div>
      )}
      <ConfirmationDialog
        open={cancelOpen}
        title={isPurchaseRequest ? 'Cancel this purchase request?' : 'Cancel this enquiry?'}
        description="The seller will no longer be able to respond to this enquiry."
        confirmLabel={isPurchaseRequest ? 'Cancel request' : 'Cancel enquiry'}
        confirmingLabel={isPurchaseRequest ? 'Cancelling request…' : 'Cancelling…'}
        isConfirming={saving}
        onCancel={() => !saving && setCancelOpen(false)}
        onConfirm={cancelEnquiry}
      />
      <ConfirmationDialog
        open={completionDialogOpen}
        title="Confirm this transaction is complete?"
        description="Only confirm if the livestock has been handed over and payment has been completed directly. The other party must also confirm before the buyer can review."
        confirmLabel="Confirm completion"
        confirmingLabel="Saving confirmation…"
        isConfirming={confirmingCompletion}
        onCancel={() => !confirmingCompletion && setCompletionDialogOpen(false)}
        onConfirm={confirmCompletion}
      />
      <Modal
        open={paymentPreviewOpen}
        title={isPurchaseRequest && enquiry.paymentMethod ? 'Demo checkout' : 'Payment flow preview'}
        description={isPurchaseRequest && enquiry.paymentMethod
          ? 'Review the seller-confirmed order total. This checkout is simulated and will not charge you.'
          : 'Review the steps after the seller accepts your request.'}
        centered
        onClose={() => setPaymentPreviewOpen(false)}
      >
        <div className="payment-preview">
          <div className="payment-preview-banner">
            <LockKeyhole size={16} aria-hidden="true" />
            <span>Demo environment</span>
            <strong>No money is collected</strong>
          </div>
          {isPurchaseRequest && enquiry.paymentMethod ? (
            <div className="payment-preview-step payment-preview-checkout">
              <div className="payment-preview-order-row"><span>Livestock</span><strong>{animal?.title || 'Purchase request'}</strong></div>
              <div className="payment-preview-order-row"><span>Quantity</span><strong>{enquiry.requestedQuantity || 1}</strong></div>
              <div className="payment-preview-order-row"><span>Handover</span><strong>{enquiry.fulfillmentMethod === 'pickup' ? 'Seller pickup · Free' : 'Seller-arranged delivery'}</strong></div>
              <div className="payment-preview-order-row"><span>Animal amount</span><strong>{formatCurrency(enquiry.agreedAmount || 0)}</strong></div>
              <div className="payment-preview-order-row"><span>Delivery fee</span><strong>{formatCurrency(enquiry.fulfillmentMethod === 'pickup' ? 0 : enquiry.deliveryFee || 0)}</strong></div>
              <div className="payment-preview-order-total"><span>Total</span><strong>{formatCurrency(orderTotal)}</strong></div>
              {enquiry.paymentMethod === 'cash_on_delivery' ? (
                <p className="payment-preview-instruction">Cash is paid directly to the seller at handover. This demo only records your selected method; it does not collect cash.</p>
              ) : (
                <>
                  <p className="payment-preview-instruction">In a live marketplace this step would open a secure payment provider. This demo only records a simulated success for testing; no charge, receipt, or verified payment is created.</p>
                  <Button type="button" onClick={runDemoPayment} disabled={saving}>
                    <CreditCard size={16} aria-hidden="true" /> {saving ? 'Simulating…' : 'Simulate online payment'}
                  </Button>
                </>
              )}
              {enquiry.paymentMethod === 'cash_on_delivery' && <Button type="button" variant="secondary" onClick={() => setPaymentPreviewOpen(false)}>Back to order</Button>}
            </div>
          ) : paymentPreviewStep === 'offer' ? (
            <form className="payment-preview-step" onSubmit={continuePaymentPreview}>
              <div className="payment-preview-offer">
                <span>Seller’s accepted reply</span>
                <blockquote>{enquiry.sellerResponse || 'The seller accepted your request.'}</blockquote>
              </div>
              <p className="payment-preview-instruction">
                Check the final price and pickup plan with the seller. This preview will not save your agreement or start a payment.
              </p>
              <label className="payment-preview-confirm">
                <input
                  type="checkbox"
                  checked={offerConfirmed}
                  onChange={(event) => setOfferConfirmed(event.target.checked)}
                />
                <span>I agree with the seller’s latest reply and want to preview the next step.</span>
              </label>
              <div className="payment-preview-actions">
                <Button type="button" variant="secondary" onClick={() => setPaymentPreviewOpen(false)}>
                  Back to request
                </Button>
                <Button type="submit" disabled={!offerConfirmed}>
                  View payment preview <ArrowRight size={16} aria-hidden="true" />
                </Button>
              </div>
            </form>
          ) : (
            <div className="payment-preview-step payment-preview-unavailable" role="status" aria-live="polite">
              <ol className="payment-preview-progress" aria-label="Payment preview steps">
                <li className="is-complete">
                  <span><Check size={14} aria-hidden="true" /></span>
                  <small>Seller accepted</small>
                </li>
                <li className="is-complete">
                  <span><Check size={14} aria-hidden="true" /></span>
                  <small>Offer reviewed</small>
                </li>
                <li className="is-locked">
                  <span><LockKeyhole size={13} aria-hidden="true" /></span>
                  <small>Payment</small>
                </li>
              </ol>
              <span className="payment-preview-unavailable-icon" aria-hidden="true">
                <CreditCard size={23} />
              </span>
              <h3>Payments aren’t active yet</h3>
              <p>
                No payment was started and nothing was charged. Your request remains Accepted; this preview doesn’t record your agreement.
              </p>
              <Button type="button" onClick={() => setPaymentPreviewOpen(false)}>
                Return to request
              </Button>
            </div>
          )}
        </div>
      </Modal>
      <Toast
        message={toast?.message}
        title={toast?.title}
        type={toast?.type}
        placement={toast?.placement}
        onDismiss={dismissToast}
      />
    </div>
  )
}

export default EnquiryDetails
