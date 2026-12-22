import { useCallback, useEffect, useMemo, useState } from 'react'
import { ArrowLeft, Heart, MapPin, Tag } from 'lucide-react'
import { Link, useParams } from 'react-router-dom'
import api from '../../Services/api'
import { getSession } from '../../Services/authSession'
import ContactInquiryForm from '../../Components/Marketplace/ContactInquiryForm'
import ListingCard from '../../Components/ListingCard/ListingCard'
import Button from '../../Components/UI/Button'
import FormField from '../../Components/UI/FormField'
import ImageGallery from '../../Components/UI/ImageGallery'
import Modal from '../../Components/UI/Modal'
import { ErrorState, LoadingSkeleton } from '../../Components/UI/Feedback'
import formatCurrency from '../../Utils/formatCurrency'

const AnimalDetails = ({ favorites = [], setFavorites }) => {
  const { id } = useParams()
  const [animal, setAnimal] = useState(null)
  const [similarListings, setSimilarListings] = useState([])
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')
  const [similarError, setSimilarError] = useState('')
  const [session, setSession] = useState(getSession)
  const [contactOpen, setContactOpen] = useState(false)
  const [purchaseOpen, setPurchaseOpen] = useState(false)
  const [reportOpen, setReportOpen] = useState(false)
  const [purchaseMessage, setPurchaseMessage] = useState('')
  const [report, setReport] = useState({ reason: 'other', details: '' })
  const [submitting, setSubmitting] = useState(false)
  const [actionError, setActionError] = useState('')
  const [notice, setNotice] = useState('')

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

  const toggleFavorite = () => {
    if (!setFavorites) return
    setFavorites((current) => current.includes(animal._id)
      ? current.filter((favoriteId) => favoriteId !== animal._id)
      : [...current, animal._id])
  }

  const submitPurchaseRequest = async (event) => {
    event.preventDefault()
    try {
      setSubmitting(true)
      setActionError('')
      const response = await api.post(`/api/inquiries/animals/${animal._id}/purchase-requests`, {
        message: purchaseMessage.trim(),
      })
      setNotice(response.data.message)
      setPurchaseMessage('')
      setPurchaseOpen(false)
    } catch (requestError) {
      setActionError(requestError.response?.data?.message || 'Your purchase request could not be submitted.')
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
  const isAvailable = !animal.availability || animal.availability === 'available'
  const canRequest = session && ['user', 'seller'].includes(session.role)

  return (
    <div className="page-shell details-page">
      <Link to="/browse" className="back-link"><ArrowLeft size={17} aria-hidden="true" /> Back to listings</Link>
      {notice && <p className="auth-notice details-notice" role="status">{notice}</p>}
      {actionError && <p className="form-error details-notice" role="alert">{actionError}</p>}
      <div className="details-layout">
        <ImageGallery title={animal.title} images={images} />
        <article className="details-panel">
          <div className="details-heading-row">
            <span className="listing-category details-category"><Tag size={14} aria-hidden="true" />{animal.category}</span>
            {setFavorites && (
              <button
                type="button"
                className={`favorite-toggle details-favorite-toggle${favorites.includes(animal._id) ? ' is-favorite' : ''}`}
                onClick={toggleFavorite}
                aria-pressed={favorites.includes(animal._id)}
                aria-label={favorites.includes(animal._id) ? 'Remove listing from favorites' : 'Add listing to favorites'}
              >
                <Heart size={19} aria-hidden="true" />
              </button>
            )}
          </div>
          <h1>{animal.title}</h1>
          <p className="details-price">{formatCurrency(animal.price)}</p>
          {animal.priceNegotiable && <p className="details-negotiable">Price negotiable</p>}
          <p className="details-location"><MapPin size={17} aria-hidden="true" />{animal.location}</p>
          {!isAvailable && (
            <p className={`listing-availability details-availability listing-availability-${animal.availability}`}>
              {animal.availability === 'reserved' ? 'Reserved' : 'Sold'}
            </p>
          )}
          <div className="details-facts">
            <div><span>Category</span><strong>{animal.category}</strong></div>
            {animal.breed && <div><span>Breed</span><strong>{animal.breed}</strong></div>}
            <div><span>Age</span><strong>{animal.ageMonths !== null && animal.ageMonths !== undefined ? `${animal.ageMonths} months` : animal.age}</strong></div>
            {animal.gender && animal.gender !== 'unspecified' && <div><span>Gender</span><strong>{animal.gender}</strong></div>}
            {animal.weightKg !== null && animal.weightKg !== undefined && <div><span>Weight</span><strong>{animal.weightKg} kg</strong></div>}
            {animal.color && <div><span>Color</span><strong>{animal.color}</strong></div>}
            {animal.pickupLocation && <div><span>Pickup location</span><strong>{animal.pickupLocation}</strong></div>}
            <div><span>Location</span><strong>{animal.location}</strong></div>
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
          {seller && (
            <section className="details-seller">
              <h2>Seller</h2>
              {seller.profileImage && (
                <img className="details-seller-avatar" src={`${import.meta.env.VITE_API_URL}${seller.profileImage}`} alt="" />
              )}
              {sellerName && <Link to={`/sellers/${seller._id}`}>{sellerName}</Link>}
              {seller.sellerApplication?.location && <p><MapPin size={15} aria-hidden="true" />{seller.sellerApplication.location}</p>}
              {seller.sellerApplication?.description && <p>{seller.sellerApplication.description}</p>}
              <p className="details-rating">Seller rating: No ratings yet</p>
            </section>
          )}
          <div className="details-actions">
            {canRequest && isAvailable && (
              <Button type="button" onClick={() => { setActionError(''); setPurchaseOpen(true) }}>Request to buy</Button>
            )}
            {!session && isAvailable && (
              <Link to="/login" className="button button-primary">Sign in to request</Link>
            )}
            {seller && <Button type="button" variant="secondary" onClick={() => { setActionError(''); setContactOpen(true) }}>Contact seller</Button>}
            {canRequest && <Button type="button" variant="ghost" onClick={() => { setActionError(''); setReportOpen(true) }}>Report listing</Button>}
            <Link to="/browse" className="details-continue-link">Continue browsing</Link>
          </div>
          <p className="details-disclaimer">Listing information is provided by the listing owner. Confirm animal details directly before making a decision.</p>
        </article>
      </div>

      <section className="similar-listings-section" aria-labelledby="similar-listings-heading">
        <div className="section-heading">
          <div><p className="section-kicker">More to explore</p><h2 id="similar-listings-heading">Similar listings</h2></div>
        </div>
        {similarError ? <p className="form-hint" role="status">{similarError}</p> : similarListings.length > 0 ? (
          <div className="listing-grid browse-listing-grid">
            {similarListings.map((listing) => <ListingCard key={listing._id} animal={listing} favorites={favorites} setFavorites={setFavorites} />)}
          </div>
        ) : <p className="form-hint">No similar listings are available right now.</p>}
      </section>

      {seller && (
        <Modal open={contactOpen} title={`Contact ${sellerName || 'seller'}`} description="Your message will be saved for review by the FarmTrade team." onClose={() => setContactOpen(false)}>
          <ContactInquiryForm type="seller" sellerId={seller._id} animalId={animal._id} />
        </Modal>
      )}
      <Modal open={purchaseOpen} title="Request to buy" description="This sends a purchase request for review. It does not place an order or take payment." onClose={() => setPurchaseOpen(false)}>
        <form className="form-grid" onSubmit={submitPurchaseRequest}>
          <FormField id="purchase-message" label="Message to the review team" hint="Optional. Do not include payment details.">
            <textarea id="purchase-message" className="form-control" rows="4" maxLength={1000} value={purchaseMessage} onChange={(event) => setPurchaseMessage(event.target.value)} />
          </FormField>
          {actionError && <p className="form-error form-grid-full" role="alert">{actionError}</p>}
          <div className="form-grid-full"><Button type="submit" disabled={submitting}>{submitting ? 'Sending request…' : 'Send purchase request'}</Button></div>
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
    </div>
  )
}

export default AnimalDetails
