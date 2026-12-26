import { useCallback, useEffect, useMemo, useState } from 'react'
import { ArrowLeft, Heart, MapPin, Share2, Tag } from 'lucide-react'
import { Link, useLocation, useNavigate, useParams } from 'react-router-dom'
import api from '../../Services/api'
import { createPurchaseRequest } from '../../Services/purchaseRequests'
import { getSession } from '../../Services/authSession'
import ContactInquiryForm from '../../Components/Marketplace/ContactInquiryForm'
import ListingReviews from '../../Components/Marketplace/ListingReviews'
import ListingCard from '../../Components/ListingCard/ListingCard'
import Button from '../../Components/UI/Button'
import FormField from '../../Components/UI/FormField'
import ImageGallery from '../../Components/UI/ImageGallery'
import Modal from '../../Components/UI/Modal'
import Toast from '../../Components/UI/Toast'
import { ErrorState, LoadingSkeleton } from '../../Components/UI/Feedback'
import formatCurrency from '../../Utils/formatCurrency'
import getAnimalPriceUnitLabel from '../../Utils/getAnimalPriceUnitLabel'

const AnimalDetails = ({ favorites = [], onToggleFavorite }) => {
  const { id } = useParams()
  const navigate = useNavigate()
  const location = useLocation()
  const [animal, setAnimal] = useState(null)
  const [similarListings, setSimilarListings] = useState([])
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')
  const [similarError, setSimilarError] = useState('')
  const [session, setSession] = useState(getSession)
  const [contactOpen, setContactOpen] = useState(false)
  const [enquiryOpen, setEnquiryOpen] = useState(false)
  const [reportOpen, setReportOpen] = useState(false)
  const [enquiryMessage, setEnquiryMessage] = useState('')
  const [purchaseQuantity, setPurchaseQuantity] = useState('')
  const [offeredAmount, setOfferedAmount] = useState('')
  const [existingEnquiryId, setExistingEnquiryId] = useState('')
  const [report, setReport] = useState({ reason: 'other', details: '' })
  const [submitting, setSubmitting] = useState(false)
  const [favoritePending, setFavoritePending] = useState(false)
  const [actionError, setActionError] = useState('')
  const [notice, setNotice] = useState('')
  const [toast, setToast] = useState(null)
  const dismissToast = useCallback(() => setToast(null), [])

  const fetchAnimal = useCallback(async () => {
    try {
      setLoading(true)
      setError('')
      const response = await api.get(`/animals/${id}`)
      setAnimal(response.data.data)
    } catch (requestError) {
      setError(requestError.response?.data?.message || 'This listing could not be found or loaded.')
    } finally {
      setLoading(false)
    }
  }, [id])

  const fetchSimilar = useCallback(async () => {
    try {
      setSimilarError('')
      const response = await api.get(`/animals/${id}/similar`)
      setSimilarListings(response.data.data)
    } catch (requestError) {
      setSimilarListings([])
      setSimilarError(requestError.response?.data?.message || 'Similar listings could not be loaded.')
    }
  }, [id])

  useEffect(() => {
    fetchAnimal()
    fetchSimilar()
  }, [fetchAnimal, fetchSimilar])

  useEffect(() => {
    const refreshSession = () => setSession(getSession())
    window.addEventListener('farmtrade:session-changed', refreshSession)
    window.addEventListener('storage', refreshSession)
    return () => {
      window.removeEventListener('farmtrade:session-changed', refreshSession)
      window.removeEventListener('storage', refreshSession)
    }
  }, [])

  const images = useMemo(() => [...new Set([animal?.image, ...(animal?.images || [])].filter(Boolean))]
    .map((image) => image.startsWith('http') ? image : `${import.meta.env.VITE_API_URL}${image}`), [animal?.image, animal?.images])

  const toggleFavorite = async () => {
    if (!getSession()) {
      navigate('/login', {
        state: {
          message: 'Sign in to save listings to your favorites.',
          from: `${location.pathname}${location.search}${location.hash}`
        }
      })
      return
    }

    const shouldSave = !favorites.includes(animal._id)
    setFavoritePending(true)
    setActionError('')
    setNotice('')
    try {
      await onToggleFavorite(animal._id, shouldSave, animal)
      setNotice(shouldSave ? 'Added to your favorites.' : 'Removed from your favorites.')
    } catch (requestError) {
      console.error('Favorite could not be updated:', requestError)
      setActionError(requestError.response?.data?.message || 'Favorite could not be updated. Please try again.')
    } finally {
      setFavoritePending(false)
    }
  }

  const shareListing = async () => {
    setActionError('')
    setNotice('')
    const shareData = {
      title: animal.title,
      text: `${animal.title} on FarmTrade`,
      url: window.location.href,
    }

    try {
      if (navigator.share) {
        await navigator.share(shareData)
      } else if (navigator.clipboard?.writeText) {
        await navigator.clipboard.writeText(shareData.url)
        setNotice('Listing link copied to clipboard.')
      } else {
        setActionError('Sharing is not available in this browser. Copy the listing URL from the address bar.')
      }
    } catch (shareError) {
      if (shareError.name !== 'AbortError') {
        setActionError('The listing link could not be shared. Try copying the URL from the address bar.')
      }
    }
  }

  const submitEnquiry = async (event) => {
    event.preventDefault()
    try {
      setSubmitting(true)
      setActionError('')
      setExistingEnquiryId('')
      const response = await createPurchaseRequest({
        animalId: animal._id,
        message: enquiryMessage.trim(),
        ...(purchaseQuantity ? { requestedQuantity: Number(purchaseQuantity) } : {}),
        ...(offeredAmount ? { offeredAmount: Number(offeredAmount) } : {}),
      })
      const requestId = response.data.data.id || response.data.data._id
      const notificationWarning = response.data.notificationWarning
      setNotice('')
      setToast({
        title: 'Purchase request sent',
        message: notificationWarning
          ? response.data.message
          : 'The seller has been notified. Track the response in My purchase requests.',
        action: requestId ? (
          <Link className="toast-action" to={`/purchase-requests/${requestId}`}>
            View request
          </Link>
        ) : undefined,
        type: notificationWarning ? 'info' : 'success',
        placement: 'center',
      })
      setEnquiryMessage('')
      setPurchaseQuantity('')
      setOfferedAmount('')
      setEnquiryOpen(false)
      window.dispatchEvent(new Event('farmtrade:notifications-updated'))
    } catch (requestError) {
      setActionError(requestError.response?.data?.message || 'Your purchase request could not be submitted.')
      const existingId = requestError.response?.data?.existingEnquiryId || ''
      setExistingEnquiryId(existingId)
      if (existingId) {
        setToast({
          title: 'You already have a purchase request',
          message: 'Continue the conversation already open for this listing.',
          action: (
            <Link
              className="toast-action"
              to={`/purchase-requests/${existingId}`}
              onClick={() => setEnquiryOpen(false)}
            >
              View existing request
            </Link>
          ),
          type: 'info',
          placement: 'center',
        })
      }
    } finally {
      setSubmitting(false)
    }
  }

  const submitReport = async (event) => {
    event.preventDefault()
    try {
      setSubmitting(true)
      setActionError('')
      const response = await api.post(`/api/inquiries/animals/${animal._id}/reports`, {
        reason: report.reason,
        details: report.details.trim(),
      })
      setNotice(response.data.message)
      setReport({ reason: 'other', details: '' })
      setReportOpen(false)
    } catch (requestError) {
      setActionError(requestError.response?.data?.message || 'This listing could not be reported.')
    } finally {
      setSubmitting(false)
    }
  }

  if (loading) {
    return <div className="page-shell details-loading"><LoadingSkeleton count={1} /></div>
  }

  if (error || !animal) {
    return (
      <div className="page-shell details-error">
        <ErrorState title="Listing unavailable" description={error || 'This listing could not be found.'} onRetry={fetchAnimal} />
        <Link to="/browse" className="button button-secondary"><ArrowLeft size={17} aria-hidden="true" /> Back to listings</Link>
      </div>
    )
  }

  const seller = animal.seller
  const sellerName = seller?.sellerApplication?.businessName || seller?.name
  const availability = animal.availability || 'available'
  const isAvailable = availability === 'available'
  const canRequest = session && ['user', 'seller'].includes(session.role)
  const listingDate = animal.createdAt && Number.isFinite(new Date(animal.createdAt).getTime())
    ? new Intl.DateTimeFormat('en-IN', { dateStyle: 'medium' }).format(new Date(animal.createdAt))
    : ''

  return (
    <div className="page-shell details-page">
      <Link to="/browse" className="back-link"><ArrowLeft size={17} aria-hidden="true" /> Back to listings</Link>
      {notice && (
        <p className="auth-notice details-notice" role="status">
          {notice}
        </p>
      )}
      {actionError && <p className="form-error details-notice" role="alert">{actionError}</p>}
      <div className="details-layout">
        <ImageGallery title={animal.title} images={images} />
        <article className="details-panel">
          <div className="details-heading-row">
            <span className="listing-category details-category"><Tag size={14} aria-hidden="true" />{animal.category}</span>
            {onToggleFavorite && (
              <button
                type="button"
                className={`favorite-toggle details-favorite-toggle${favorites.includes(animal._id) ? ' is-favorite' : ''}`}
                onClick={toggleFavorite}
                disabled={favoritePending}
                aria-pressed={favorites.includes(animal._id)}
                aria-label={favorites.includes(animal._id) ? 'Remove listing from favorites' : 'Add listing to favorites'}
                aria-busy={favoritePending}
              >
                <Heart size={19} aria-hidden="true" />
              </button>
            )}
          </div>
          <h1>{animal.title}</h1>
          <p className="details-price">{formatCurrency(animal.price)}</p>
          <p className="details-price-unit">{getAnimalPriceUnitLabel(animal.priceUnit)}</p>
          {animal.priceNegotiable && <p className="details-negotiable">Price negotiable</p>}
          <p className="details-location"><MapPin size={17} aria-hidden="true" />{animal.location}</p>
          <p className={`listing-availability details-availability listing-availability-${availability}`}>
            {availability.charAt(0).toUpperCase() + availability.slice(1)}
          </p>
          <div className="details-facts">
            <div><span>Category</span><strong>{animal.category}</strong></div>
            {animal.subcategory && <div><span>Subcategory</span><strong>{animal.subcategory}</strong></div>}
            {animal.breed && <div><span>Breed</span><strong>{animal.breed}</strong></div>}
            {animal.quantity > 1 && <div><span>Quantity</span><strong>{animal.quantity} animals</strong></div>}
            <div><span>Age</span><strong>{animal.ageMonths !== null && animal.ageMonths !== undefined ? `${animal.ageMonths} months` : animal.age}</strong></div>
            {animal.gender && animal.gender !== 'unspecified' && <div><span>Gender</span><strong>{animal.gender}</strong></div>}
            {animal.weightKg !== null && animal.weightKg !== undefined && <div><span>Weight</span><strong>{animal.weightKg} kg</strong></div>}
            {animal.color && <div><span>Color</span><strong>{animal.color}</strong></div>}
            {animal.pickupLocation && <div><span>Pickup location</span><strong>{animal.pickupLocation}</strong></div>}
            {animal.pinCode && <div><span>PIN code</span><strong>{animal.pinCode}</strong></div>}
            <div><span>Location</span><strong>{animal.location}</strong></div>
            {listingDate && <div><span>Listed</span><strong><time dateTime={animal.createdAt}>{listingDate}</time></strong></div>}
          </div>
          <section className="details-description">
            <h2>About this listing</h2>
            <p>{animal.description || 'The seller has not added a description yet.'}</p>
          </section>
          {animal.healthDetails && (
            <section className="details-description">
              <h2>Health details</h2>
              <p>{animal.healthDetails}</p>
            </section>
          )}
          {animal.vaccinationDetails && (
            <section className="details-description">
              <h2>Vaccination details</h2>
              <p>{animal.vaccinationDetails}</p>
            </section>
          )}
          {animal.feedingDetails && (
            <section className="details-description">
              <h2>Feeding information</h2>
              <p>{animal.feedingDetails}</p>
            </section>
          )}
          {animal.additionalDetails && (
            <section className="details-description">
              <h2>Additional animal details</h2>
              <p>{animal.additionalDetails}</p>
            </section>
          )}
          {seller && (
            <section className="details-seller">
              <h2>Seller</h2>
              {seller.profileImage && (
                <img className="details-seller-avatar" src={`${import.meta.env.VITE_API_URL}${seller.profileImage}`} alt="" />
              )}
              {sellerName && <Link to={`/sellers/${seller._id}`}>{sellerName}</Link>}
              {seller.sellerApplication?.location && <p><MapPin size={15} aria-hidden="true" />{seller.sellerApplication.location}</p>}
              {seller.sellerApplication?.description && <p>{seller.sellerApplication.description}</p>}
            </section>
          )}
          <div className="details-actions">
            {canRequest && isAvailable && seller && (
              <Button type="button" onClick={() => { setActionError(''); setEnquiryOpen(true) }}>Request to purchase</Button>
            )}
            {!session && isAvailable && seller && (
              <Link to="/login" className="button button-primary">Sign in to request</Link>
            )}
            {seller && isAvailable && <Button type="button" variant="secondary" onClick={() => { setActionError(''); setContactOpen(true) }}>Contact FarmTrade</Button>}
            <Button type="button" variant="secondary" onClick={shareListing}><Share2 size={17} aria-hidden="true" />Share listing</Button>
            {canRequest && <Button type="button" variant="ghost" onClick={() => { setActionError(''); setReportOpen(true) }}>Report listing</Button>}
            <Link to="/browse" className="details-continue-link">Continue browsing</Link>
          </div>
          <p className="details-disclaimer">Listing information is provided by the listing owner. Confirm animal details directly before making a decision.</p>
        </article>
      </div>

      {seller && <ListingReviews key={animal._id} animalId={animal._id} animal={animal} />}

      <section className="similar-listings-section" aria-labelledby="similar-listings-heading">
        <div className="section-heading">
          <div><p className="section-kicker">More to explore</p><h2 id="similar-listings-heading">Similar listings</h2></div>
        </div>
        {similarError ? <p className="form-hint" role="status">{similarError}</p> : similarListings.length > 0 ? (
          <div className="listing-grid browse-listing-grid">
            {similarListings.map((listing) => <ListingCard key={listing._id} animal={listing} favorites={favorites} onToggleFavorite={onToggleFavorite} />)}
          </div>
        ) : <p className="form-hint">No similar listings are available right now.</p>}
      </section>

      {seller && (
        <Modal open={contactOpen} title="Ask FarmTrade about this seller" description="Your message will be saved for review by the FarmTrade team." onClose={() => setContactOpen(false)}>
          <ContactInquiryForm type="seller" sellerId={seller._id} animalId={animal._id} />
        </Modal>
      )}
      <Modal open={enquiryOpen} title="Request to purchase" description="This sends your interest to the seller. It is not a confirmed sale and does not take payment." onClose={() => setEnquiryOpen(false)}>
        <form className="enquiry-modal-form" onSubmit={submitEnquiry}>
          <div className="enquiry-request-fields">
            <FormField id="purchase-quantity" label="Quantity requested" hint={`Optional. Up to ${animal.quantity || 1} ${animal.quantity === 1 ? 'animal' : 'animals'} available.`}>
              <input
                id="purchase-quantity"
                className="form-control"
                type="number"
                min="1"
                max={animal.quantity || 1}
                step="1"
                inputMode="numeric"
                value={purchaseQuantity}
                onChange={(event) => setPurchaseQuantity(event.target.value)}
              />
            </FormField>
            <FormField id="purchase-offer" label="Your offer (₹)" hint="Optional. Enter the total amount you are offering.">
              <input
                id="purchase-offer"
                className="form-control"
                type="number"
                min="1"
                step="0.01"
                inputMode="decimal"
                value={offeredAmount}
                onChange={(event) => setOfferedAmount(event.target.value)}
              />
            </FormField>
          </div>
          <FormField id="enquiry-message" label="Your message to the seller" hint="10–1,000 characters. Do not include payment details.">
            <textarea id="enquiry-message" className="form-control" rows="4" minLength={10} maxLength={1000} value={enquiryMessage} onChange={(event) => setEnquiryMessage(event.target.value)} required />
          </FormField>
          {actionError && (
            <p
              className={`${existingEnquiryId ? 'auth-notice' : 'form-error'} form-grid-full`}
              role={existingEnquiryId ? 'status' : 'alert'}
            >
              {actionError}
            </p>
          )}
          <div className="enquiry-modal-actions">
            {existingEnquiryId ? (
              <Link
                to={`/purchase-requests/${existingEnquiryId}`}
                className="button button-secondary"
                onClick={() => setEnquiryOpen(false)}
              >
                View existing request
              </Link>
            ) : (
              <Button type="submit" disabled={submitting}>
                {submitting ? 'Sending request…' : 'Send purchase request'}
              </Button>
            )}
          </div>
        </form>
      </Modal>
      <Modal open={reportOpen} title="Report this listing" description="Tell the FarmTrade review team what needs attention." onClose={() => setReportOpen(false)}>
        <form className="form-grid" onSubmit={submitReport}>
          <FormField id="report-reason" label="Reason">
            <select id="report-reason" className="form-control" value={report.reason} onChange={(event) => setReport((current) => ({ ...current, reason: event.target.value }))}>
              <option value="misleading">Misleading information</option>
              <option value="sold">Already sold or unavailable</option>
              <option value="inappropriate">Inappropriate content</option>
              <option value="duplicate">Duplicate listing</option>
              <option value="other">Other</option>
            </select>
          </FormField>
          <FormField id="report-details" label="Details" hint="Optional">
            <textarea id="report-details" className="form-control" rows="4" maxLength={1000} value={report.details} onChange={(event) => setReport((current) => ({ ...current, details: event.target.value }))} />
          </FormField>
          {actionError && <p className="form-error form-grid-full" role="alert">{actionError}</p>}
          <div className="form-grid-full"><Button type="submit" disabled={submitting}>{submitting ? 'Sending report…' : 'Send report'}</Button></div>
        </form>
      </Modal>
      <Toast
        message={toast?.message}
        title={toast?.title}
        action={toast?.action}
        type={toast?.type}
        placement={toast?.placement}
        onDismiss={dismissToast}
      />
    </div>
  )
}

export default AnimalDetails
