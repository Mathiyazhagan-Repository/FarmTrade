import { useCallback, useEffect, useMemo, useState } from 'react'
import { ArrowLeft, Banknote, Heart, MapPin, ShieldCheck, ShoppingBag, Share2, Tag, Truck } from 'lucide-react'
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
import { enquiryStatusLabels, formatEnquiryDate } from '../../Utils/enquiries'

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
  const [purchaseMode, setPurchaseMode] = useState('negotiation')
  const [fulfillmentMethod, setFulfillmentMethod] = useState('pickup')
  const [paymentMethod, setPaymentMethod] = useState('demo_online')
  const [addresses, setAddresses] = useState([])
  const [addressLoading, setAddressLoading] = useState(false)
  const [addressesLoaded, setAddressesLoaded] = useState(false)
  const [deliveryAddressId, setDeliveryAddressId] = useState('')
  const [reportOpen, setReportOpen] = useState(false)
  const [enquiryMessage, setEnquiryMessage] = useState('')
  const [purchaseQuantity, setPurchaseQuantity] = useState('')
  const [offeredAmount, setOfferedAmount] = useState('')
  const [existingEnquiryId, setExistingEnquiryId] = useState('')
  const [existingEnquiry, setExistingEnquiry] = useState(null)
  const [report, setReport] = useState({ reason: 'other', details: '' })
  const [submitting, setSubmitting] = useState(false)
  const [favoritePending, setFavoritePending] = useState(false)
  const [actionError, setActionError] = useState('')
  const [notice, setNotice] = useState('')
  const [toast, setToast] = useState(null)
  const dismissToast = useCallback(() => setToast(null), [])

  const openPurchaseRequest = (mode) => {
    setPurchaseMode(mode)
    setFulfillmentMethod('pickup')
    setPaymentMethod('demo_online')
    setDeliveryAddressId('')
    setPurchaseQuantity('')
    setOfferedAmount('')
    setEnquiryMessage('')
    setActionError('')
    setExistingEnquiryId('')
    setExistingEnquiry(null)
    setAddresses([])
    setAddressesLoaded(false)
    setEnquiryOpen(true)
  }

  const chooseDelivery = async () => {
    setFulfillmentMethod('delivery')
    if (addressesLoaded || addressLoading) return
    setAddressLoading(true)
    setActionError('')
    try {
      const response = await api.get('/api/users/me/addresses')
      setAddresses(response.data.data)
      setAddressesLoaded(true)
      const defaultAddress = response.data.data.find((address) => address.isDefault)
      if (defaultAddress) setDeliveryAddressId(defaultAddress.id)
    } catch (requestError) {
      setAddressesLoaded(true)
      setActionError(requestError.response?.data?.message || 'Your saved delivery addresses could not be loaded.')
    } finally {
      setAddressLoading(false)
    }
  }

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

  const resumePurchase = location.state?.resumePurchase

  useEffect(() => {
    if (!resumePurchase || resumePurchase.animalId !== id) return

    setPurchaseMode(resumePurchase.purchaseMode || 'direct_purchase')
    setFulfillmentMethod('delivery')
    setPaymentMethod(resumePurchase.paymentMethod || 'demo_online')
    setPurchaseQuantity(resumePurchase.purchaseQuantity || '')
    setOfferedAmount(resumePurchase.offeredAmount || '')
    setEnquiryMessage(resumePurchase.enquiryMessage || '')
    setDeliveryAddressId(resumePurchase.deliveryAddressId || '')
    setAddresses([])
    setAddressesLoaded(false)
    setAddressLoading(true)
    setActionError('')
    setEnquiryOpen(true)

    let active = true
    api.get('/api/users/me/addresses')
      .then((response) => {
        if (!active) return
        const savedAddresses = response.data.data
        setAddresses(savedAddresses)
        setAddressesLoaded(true)
        if (!savedAddresses.some((address) => address.id === resumePurchase.deliveryAddressId)) {
          const defaultAddress = savedAddresses.find((address) => address.isDefault)
          setDeliveryAddressId(defaultAddress?.id || '')
        }
      })
      .catch((requestError) => {
        if (!active) return
        setAddressesLoaded(true)
        setActionError(requestError.response?.data?.message || 'Your saved delivery addresses could not be loaded.')
      })
      .finally(() => {
        if (active) {
          setAddressLoading(false)
          navigate(`${location.pathname}${location.search}${location.hash}`, { replace: true, state: null })
        }
      })

    return () => {
      active = false
    }
  }, [id, location.hash, location.pathname, location.search, navigate, resumePurchase])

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
      setExistingEnquiry(null)
      const response = await createPurchaseRequest({
        animalId: animal._id,
        requestType: purchaseMode === 'negotiation' ? 'negotiation' : 'direct_purchase',
        message: enquiryMessage.trim(),
        requestedQuantity: Number(purchaseQuantity),
        fulfillmentMethod,
        paymentMethod,
        ...(fulfillmentMethod === 'delivery' ? { deliveryAddressId } : {}),
        ...(purchaseMode === 'negotiation' && offeredAmount ? { offeredAmount: Number(offeredAmount) } : {}),
      })
      const requestId = response.data.data.id || response.data.data._id
      setNotice('')
      setEnquiryMessage('')
      setPurchaseQuantity('')
      setOfferedAmount('')
      setEnquiryOpen(false)
      window.dispatchEvent(new Event('farmtrade:notifications-updated'))
      if (requestId) {
        navigate(`/purchase-requests/${requestId}`, {
          state: { orderCreated: purchaseMode === 'direct_purchase' }
        })
      }
    } catch (requestError) {
      setActionError(requestError.response?.data?.message || 'Your purchase request could not be submitted.')
      const existingRequest = requestError.response?.data?.existingEnquiry || null
      const existingId = requestError.response?.data?.existingEnquiryId || existingRequest?.id || ''
      setExistingEnquiryId(existingId)
      setExistingEnquiry(existingRequest)
      if (existingId) {
        const existingStatus = enquiryStatusLabels[existingRequest?.status] || 'open'
        const existingDate = existingRequest?.createdAt
          ? ` from ${formatEnquiryDate(existingRequest.createdAt, true)}`
          : ''
        setToast({
          title: 'No new request was created',
          message: `Your existing ${existingStatus.toLowerCase()} request${existingDate} is still open. Continue that request or resolve it before starting another.`,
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
  const selectedQuantity = Number(purchaseQuantity)
  const purchaseAmountEstimate = purchaseQuantity
    ? animal.priceUnit === 'kg'
      ? animal.weightKg > 0 ? animal.price * animal.weightKg * selectedQuantity : null
      : animal.priceUnit === 'lot'
        ? selectedQuantity === (animal.quantity || 1) ? animal.price : null
        : animal.priceUnit === 'pair'
          ? selectedQuantity % 2 === 0 ? animal.price * (selectedQuantity / 2) : null
          : animal.price * selectedQuantity
    : null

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
              <>
                <Button type="button" onClick={() => openPurchaseRequest('direct_purchase')}>
                  <ShoppingBag size={16} aria-hidden="true" /> Buy at listed price
                </Button>
                <Button type="button" variant="secondary" onClick={() => openPurchaseRequest('negotiation')}>
                  Negotiate with seller
                </Button>
              </>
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
      <Modal
        open={enquiryOpen}
        title={purchaseMode === 'direct_purchase' ? 'Place your order' : 'Negotiate with the seller'}
        description={purchaseMode === 'direct_purchase'
          ? 'Choose your handover and payment method. The seller confirms availability and the final total before fulfillment.'
          : 'Discuss the listed price with the seller. This request stays open for up to three days.'}
        onClose={() => setEnquiryOpen(false)}
      >
        <form className="enquiry-modal-form" onSubmit={submitEnquiry}>
          <div className="purchase-flow-listing">
            {animal.image && <img src={animal.image.startsWith('http') ? animal.image : `${import.meta.env.VITE_API_URL || ''}${animal.image}`} alt="" />}
            <div>
              <strong>{animal.title}</strong>
              <span>{animal.quantity || 1} available · {formatCurrency(animal.price)} {getAnimalPriceUnitLabel(animal.priceUnit)}</span>
            </div>
          </div>
          {(animal.pickupLocation || animal.location) && fulfillmentMethod === 'pickup' && (
            <p className="purchase-flow-pickup-location"><MapPin size={15} aria-hidden="true" /> Pickup at {animal.pickupLocation || animal.location}</p>
          )}
          <FormField id="purchase-quantity" label="Quantity" hint={`Choose from ${animal.quantity || 1} currently available.`}>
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
                required
              />
          </FormField>
          {purchaseQuantity && (
            <div className="purchase-flow-price-estimate" role="status">
              <span>Order estimate</span>
              <div><span>Livestock</span><strong>{purchaseAmountEstimate == null ? 'Seller quote needed' : formatCurrency(purchaseAmountEstimate)}</strong></div>
              <div>
                <span>{fulfillmentMethod === 'pickup' ? 'Pickup' : 'Delivery'}</span>
                <strong>{fulfillmentMethod === 'pickup' ? formatCurrency(0) : 'Seller will confirm'}</strong>
              </div>
              <div className="purchase-flow-price-total">
                <span>Estimated total</span>
                <strong>{purchaseAmountEstimate == null ? 'Pending seller quote' : formatCurrency(purchaseAmountEstimate)}</strong>
              </div>
              <small>{fulfillmentMethod === 'pickup' ? 'Pickup has no delivery charge.' : 'The seller confirms the delivery fee before you pay.'}</small>
            </div>
          )}
          <fieldset className="purchase-flow-choice">
            <legend>How would you like to receive it?</legend>
            <label className={fulfillmentMethod === 'pickup' ? 'is-selected' : ''}>
              <input type="radio" name="fulfillment-method" value="pickup" checked={fulfillmentMethod === 'pickup'} onChange={() => setFulfillmentMethod('pickup')} />
              <MapPin size={18} aria-hidden="true" />
              <span><strong>Collect at the seller’s farm</strong><small>Free pickup · ₹0 delivery charge</small></span>
            </label>
            <label className={fulfillmentMethod === 'delivery' ? 'is-selected' : ''}>
              <input type="radio" name="fulfillment-method" value="delivery" checked={fulfillmentMethod === 'delivery'} onChange={chooseDelivery} />
              <Truck size={18} aria-hidden="true" />
              <span><strong>Arrange delivery</strong><small>Seller will quote the delivery fee before accepting</small></span>
            </label>
          </fieldset>
          {fulfillmentMethod === 'delivery' && (
            <FormField id="purchase-delivery-address" label="Delivery address">
              <select id="purchase-delivery-address" className="form-control" value={deliveryAddressId} onChange={(event) => setDeliveryAddressId(event.target.value)} required disabled={addressLoading}>
                <option value="">{addressLoading ? 'Loading saved addresses…' : 'Choose a saved address'}</option>
                {addresses.map((address) => (
                  <option value={address.id} key={address.id}>
                    {address.fullName} · {address.addressLine}, {address.city}, {address.pinCode}
                  </option>
                ))}
              </select>
              {!addressLoading && addresses.length === 0 && (
                <Link
                  className="purchase-flow-address-link"
                  to="/account/addresses"
                  state={{
                    returnTo: `${location.pathname}${location.search}${location.hash}`,
                    resumePurchase: {
                      animalId: id,
                      purchaseMode,
                      paymentMethod,
                      purchaseQuantity,
                      offeredAmount,
                      enquiryMessage,
                      deliveryAddressId,
                    },
                  }}
                  onClick={() => setEnquiryOpen(false)}
                >
                  Add a delivery address
                </Link>
              )}
            </FormField>
          )}
          <fieldset className="purchase-flow-choice purchase-flow-payment">
            <legend>Payment method</legend>
            <label className={paymentMethod === 'demo_online' ? 'is-selected' : ''}>
              <input type="radio" name="payment-method" value="demo_online" checked={paymentMethod === 'demo_online'} onChange={() => setPaymentMethod('demo_online')} />
              <ShieldCheck size={18} aria-hidden="true" />
              <span><strong>Online payment (demo)</strong><small>Pay after the seller confirms the order total. Simulation only.</small></span>
            </label>
            <label className={paymentMethod === 'cash' ? 'is-selected' : ''}>
              <input type="radio" name="payment-method" value="cash" checked={paymentMethod === 'cash'} onChange={() => setPaymentMethod('cash')} />
              <Banknote size={18} aria-hidden="true" />
              <span><strong>{fulfillmentMethod === 'pickup' ? 'Cash at pickup' : 'Cash on delivery'}</strong><small>Pay the seller directly when the animal is handed over</small></span>
            </label>
          </fieldset>
          {purchaseMode === 'negotiation' && (
            <>
              <FormField id="purchase-offer" label="Your offer (₹)" hint="Optional total offer for the selected quantity.">
                <input id="purchase-offer" className="form-control" type="number" min="1" step="0.01" inputMode="decimal" value={offeredAmount} onChange={(event) => setOfferedAmount(event.target.value)} />
              </FormField>
              <FormField id="enquiry-message" label="Message to the seller" hint="Tell the seller your offer or ask about the animal. Negotiations close after three days.">
                <textarea id="enquiry-message" className="form-control" rows="4" minLength={10} maxLength={1000} value={enquiryMessage} onChange={(event) => setEnquiryMessage(event.target.value)} required />
              </FormField>
            </>
          )}
          <p className="purchase-flow-disclaimer">
            {fulfillmentMethod === 'pickup'
              ? 'Pickup has no delivery fee. Any future online payment integration will be separate; this demo never processes a charge.'
              : 'The seller will quote delivery before accepting. You can review the final total before demo checkout or pay cash at handover.'}
          </p>
          {actionError && (
            <p
              className={`${existingEnquiryId ? 'auth-notice' : 'form-error'} form-grid-full`}
              role={existingEnquiryId ? 'status' : 'alert'}
            >
              {actionError}
              {existingEnquiry && (
                <> Existing request: {enquiryStatusLabels[existingEnquiry.status] || 'Open'}. Created {formatEnquiryDate(existingEnquiry.createdAt, true)}.</>
              )}
            </p>
          )}
          <div className="enquiry-modal-actions">
            {existingEnquiryId ? (
              <Link
                to={`/purchase-requests/${existingEnquiryId}`}
                className="button button-secondary"
                onClick={() => setEnquiryOpen(false)}
              >
                Open existing request
              </Link>
            ) : (
              <Button
                type="submit"
                disabled={submitting || !purchaseQuantity ||
                  (fulfillmentMethod === 'delivery' && !deliveryAddressId) ||
                  (purchaseMode === 'direct_purchase' && purchaseAmountEstimate == null)}
              >
                {submitting ? 'Creating order…' : purchaseMode === 'direct_purchase' ? 'Confirm order' : 'Send negotiation request'}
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
