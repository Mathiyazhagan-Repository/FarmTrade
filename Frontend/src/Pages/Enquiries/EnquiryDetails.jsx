import { useCallback, useEffect, useState } from 'react'
import { ArrowLeft, Check, Clock3, MapPin, MessageCircle, Send } from 'lucide-react'
import { Link, useParams } from 'react-router-dom'
import api from '../../Services/api'
import {
  cancelPurchaseRequest,
  followUpPurchaseRequest,
  getPurchaseRequest,
} from '../../Services/purchaseRequests'
import Button from '../../Components/UI/Button'
import ConfirmationDialog from '../../Components/UI/ConfirmationDialog'
import FormField from '../../Components/UI/FormField'
import Toast from '../../Components/UI/Toast'
import { ErrorState } from '../../Components/UI/Feedback'
import formatCurrency from '../../Utils/formatCurrency'
import getAnimalPriceUnitLabel from '../../Utils/getAnimalPriceUnitLabel'
import { enquiryStatusLabels, formatEnquiryDate } from '../../Utils/enquiries'

const sellerTransitions = {
  pending: ['responded', 'accepted', 'rejected'],
  responded: ['accepted', 'rejected', 'closed'],
  accepted: ['closed'],
}

const EnquiryDetails = ({ mode = 'buyer', purchaseRequests = false }) => {
  const { id } = useParams()
  const isSeller = mode === 'seller'
  const isPurchaseRequest = purchaseRequests && !isSeller
  const apiBase = isSeller
    ? '/api/seller/enquiries'
    : isPurchaseRequest ? '/api/purchase-requests' : '/api/enquiries'
  const [enquiry, setEnquiry] = useState(null)
  const [viewer, setViewer] = useState('')
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')
  const [actionError, setActionError] = useState('')
  const [toast, setToast] = useState(null)
  const [responseMessage, setResponseMessage] = useState('')
  const [followUpMessage, setFollowUpMessage] = useState('')
  const [saving, setSaving] = useState(false)
  const [cancelOpen, setCancelOpen] = useState(false)
  const dismissToast = useCallback(() => setToast(null), [])

  const loadEnquiry = useCallback(async () => {
    try {
      setLoading(true)
      setError('')
      const response = isPurchaseRequest
        ? await getPurchaseRequest(id)
        : await api.get(`${apiBase}/${id}`)
      setEnquiry(response.data.data)
      setViewer(response.data.viewer)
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
  }, [apiBase, id, isPurchaseRequest])

  useEffect(() => {
    loadEnquiry()
  }, [loadEnquiry])

  const animal = enquiry?.animal
  const animalImage = animal?.image || animal?.images?.[0]
  const imageUrl = animalImage
    ? animalImage.startsWith('http') ? animalImage : `${import.meta.env.VITE_API_URL || ''}${animalImage}`
    : ''
  const availableTransitions = sellerTransitions[enquiry?.status] || []
  const history = enquiry?.statusHistory?.length
    ? enquiry.statusHistory
    : enquiry ? [{ status: enquiry.status, actorRole: 'buyer', message: '', createdAt: enquiry.createdAt }] : []

  const updateSellerStatus = async (status, event) => {
    event?.preventDefault()
    try {
      setSaving(true)
      setActionError('')
      const response = await api.post(`/api/seller/enquiries/${id}/respond`, {
        status,
        message: responseMessage.trim(),
      })
      setEnquiry(response.data.data)
      setResponseMessage('')
      setToast({
        title: status === 'responded' ? 'Reply sent' : 'Enquiry updated',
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

  if (loading) return <div className="page-shell enquiry-loading" role="status">Loading enquiry…</div>
  if (error || !enquiry) {
    return (
      <div className="page-shell enquiry-detail-page">
        <ErrorState title="Enquiry unavailable" description={error || 'This enquiry could not be found.'} onRetry={loadEnquiry} />
        <Link to={isSeller ? '/seller/enquiries' : '/enquiries'} className="enquiry-back-link">
          <ArrowLeft size={16} aria-hidden="true" /> Back to enquiries
        </Link>
      </div>
    )
  }

  const canCancel = viewer === 'buyer' && enquiry.status === 'pending'
  const canFollowUp = viewer === 'buyer' && enquiry.status === 'responded'
  const canSellerUpdate = viewer === 'seller' && availableTransitions.length > 0
  const backPath = isSeller ? '/seller/enquiries' : isPurchaseRequest ? '/purchase-requests' : '/enquiries'
  const askingPrice = isPurchaseRequest ? enquiry.askingPrice ?? animal?.price : animal?.price
  const askingPriceUnit = isPurchaseRequest ? enquiry.askingPriceUnit || animal?.priceUnit : animal?.priceUnit
  const askingPriceNegotiable = isPurchaseRequest
    ? enquiry.askingPriceNegotiable ?? animal?.priceNegotiable
    : animal?.priceNegotiable

  return (
    <div className="page-shell enquiry-detail-page">
      <Link to={backPath} className="enquiry-back-link"><ArrowLeft size={16} aria-hidden="true" /> Back to enquiries</Link>
      {actionError && <p className="form-error enquiry-notice" role="alert">{actionError}</p>}

      <header className="enquiry-detail-header">
        <div>
          <p className="section-kicker">{viewer === 'seller'
            ? 'Buyer enquiry'
            : isPurchaseRequest ? 'Purchase request' : 'Your enquiry'}</p>
          <h1>{animal?.title || 'Listing unavailable'}</h1>
          <p>Sent {formatEnquiryDate(enquiry.createdAt, true)}</p>
        </div>
        <span className={`enquiry-status enquiry-status-${enquiry.status}`}>
          {enquiryStatusLabels[enquiry.status] || 'Updated'}
        </span>
      </header>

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
              <p className="section-kicker">Continue the conversation</p>
              <h2>Send a follow-up</h2>
              <FormField
                id="enquiry-buyer-follow-up"
                label="Your message to the seller"
                hint="10–1,000 characters. Your follow-up will stay in this enquiry."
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

          <section className="enquiry-timeline" aria-labelledby="enquiry-timeline-heading">
            <div className="enquiry-timeline-heading">
              <div>
                <p className="section-kicker">{isPurchaseRequest ? 'Request timeline' : 'The conversation'}</p>
                <h2 id="enquiry-timeline-heading">{isPurchaseRequest ? 'Request history' : 'Conversation history'}</h2>
              </div>
              <span><Clock3 size={15} aria-hidden="true" /> Updated {formatEnquiryDate(enquiry.updatedAt || enquiry.createdAt, true)}</span>
            </div>
            <ol>
              {history.map((entry, index) => (
                <li key={`${entry.status}-${entry.createdAt || index}`}>
                  <span className={`enquiry-timeline-dot enquiry-status-${entry.status}`} aria-hidden="true">
                    {index === history.length - 1 && <Check size={13} />}
                  </span>
                  <div>
                    <div className="enquiry-timeline-event">
                      <strong>
                        {entry.actorRole === 'buyer' && entry.status === 'pending' && entry.message
                          ? 'Buyer follow-up'
                          : enquiryStatusLabels[entry.status] || 'Updated'}
                      </strong>
                      <time dateTime={entry.createdAt}>{formatEnquiryDate(entry.createdAt, true)}</time>
                    </div>
                    <p>{entry.actorRole === 'seller' ? 'Seller update' : 'Buyer update'}</p>
                    {entry.message && <blockquote>{entry.message}</blockquote>}
                  </div>
                </li>
              ))}
            </ol>
          </section>

          {canSellerUpdate && (
            <section className="enquiry-seller-actions" aria-labelledby="enquiry-seller-actions-heading">
              <p className="section-kicker">Your next step</p>
              <h2 id="enquiry-seller-actions-heading">Reply or update the buyer</h2>
              <FormField
                id="enquiry-seller-response"
                label="Message to the buyer"
                hint={enquiry.status === 'pending'
                  ? 'Required to mark this enquiry Responded. Up to 1,000 characters.'
                  : 'Optional note to include with your decision.'}
              >
                <textarea
                  id="enquiry-seller-response"
                  className="form-control"
                  rows="4"
                  minLength={enquiry.status === 'pending' ? 10 : undefined}
                  maxLength={1000}
                  required={enquiry.status === 'pending'}
                  value={responseMessage}
                  onChange={(event) => setResponseMessage(event.target.value)}
                />
              </FormField>
              <div className="enquiry-action-buttons">
                {availableTransitions.includes('responded') && (
                  <Button type="button" onClick={() => updateSellerStatus('responded')} disabled={saving || responseMessage.trim().length < 10}>
                    <Send size={16} aria-hidden="true" /> {saving ? 'Sending…' : 'Send response'}
                  </Button>
                )}
                {availableTransitions.includes('accepted') && (
                  <Button type="button" variant="secondary" onClick={() => updateSellerStatus('accepted')} disabled={saving}>
                    Accept enquiry
                  </Button>
                )}
                {availableTransitions.includes('rejected') && (
                  <Button type="button" variant="ghost" onClick={() => updateSellerStatus('rejected')} disabled={saving}>
                    Decline enquiry
                  </Button>
                )}
                {availableTransitions.includes('closed') && (
                  <Button type="button" variant="secondary" onClick={() => updateSellerStatus('closed')} disabled={saving}>
                    Close enquiry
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
            <h2>{animal?.title || 'This listing is no longer available'}</h2>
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
                {isPurchaseRequest && (
                  <p className="purchase-request-disclaimer">
                    This request is not a confirmed sale. Agree the final amount and pickup directly with the seller.
                  </p>
                )}
                <Link to={`/details/${animal._id}`} className="enquiry-listing-link">View listing</Link>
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
