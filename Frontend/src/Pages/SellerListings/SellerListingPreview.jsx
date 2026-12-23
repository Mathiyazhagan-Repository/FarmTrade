import { useCallback, useEffect, useState } from 'react'
import { ArrowLeft, MapPin, Pencil } from 'lucide-react'
import { Link, useParams } from 'react-router-dom'
import api from '../../Services/api'
import DashboardHeader from '../../Components/UI/DashboardHeader'
import DashboardSidebar from '../../Components/UI/DashboardSidebar'
import ImageGallery from '../../Components/UI/ImageGallery'
import { ErrorState } from '../../Components/UI/Feedback'
import formatCurrency from '../../Utils/formatCurrency'
import getAnimalPriceUnitLabel from '../../Utils/getAnimalPriceUnitLabel'

const imageSource = (image) => image?.startsWith('http')
  ? image
  : `${import.meta.env.VITE_API_URL || ''}${image || ''}`

const reviewLabel = (animal) => {
  if (animal.archivedAt) return 'Archived'
  if (animal.reviewStatus === 'draft') return 'Draft'
  if (animal.reviewStatus === 'pending') return 'Pending review'
  if (animal.reviewStatus === 'rejected') return 'Rejected'
  return {
    available: 'Active',
    reserved: 'Reserved',
    sold: 'Sold',
    inactive: 'Paused',
  }[animal.availability] || 'Active'
}

const reviewStatusClass = (animal) => {
  if (animal.archivedAt) return 'archived'
  if (animal.reviewStatus === 'draft') return 'draft'
  if (['pending', 'rejected'].includes(animal.reviewStatus)) return animal.reviewStatus
  return animal.availability || 'available'
}

const SellerListingPreview = () => {
  const { id } = useParams()
  const [animal, setAnimal] = useState(null)
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')

  const loadListing = useCallback(async () => {
    try {
      setLoading(true)
      setError('')
      const response = await api.get(`/api/seller/listings/${id}`)
      setAnimal(response.data.data)
    } catch (requestError) {
      setError(requestError.response?.data?.message || 'This listing could not be loaded.')
    } finally {
      setLoading(false)
    }
  }, [id])

  useEffect(() => {
    loadListing()
  }, [loadListing])

  if (loading) return <div className="page-shell"><p role="status">Loading listing…</p></div>
  if (error || !animal) {
    return <div className="page-shell"><ErrorState title="Listing unavailable" description={error} onRetry={loadListing} /></div>
  }

  const images = [...new Set([...(animal.images || []), animal.image].filter(Boolean))].map(imageSource)
  const location = [animal.cityOrVillage, animal.district, animal.state].filter(Boolean).join(', ') || animal.location

  return (
    <div className="dashboard-shell">
      <DashboardSidebar role="seller" />
      <main className="dashboard-main seller-listing-preview-page">
        <DashboardHeader
          title="Listing preview"
          description="Review the details saved to this listing."
          action={<Link to="/seller/listings"><ArrowLeft size={17} aria-hidden="true" /> My listings</Link>}
        />

        <div className="seller-listing-preview-layout">
          <div className="seller-preview-gallery"><ImageGallery images={images} title={animal.title} /></div>
          <article className="seller-preview-details">
            <div className="seller-preview-title">
              <div>
                <span className="seller-listing-category">{animal.category}</span>
                <h2>{animal.title}</h2>
              </div>
              <span className={`seller-status-badge seller-status-${reviewStatusClass(animal)}`}>
                {reviewLabel(animal)}
              </span>
            </div>
            <p className="seller-preview-price">
              {formatCurrency(animal.price)}
              <small>{getAnimalPriceUnitLabel(animal.priceUnit)}</small>
              {animal.priceNegotiable && <small>Price negotiable</small>}
            </p>
            <p className="seller-preview-location"><MapPin size={17} aria-hidden="true" />{location}</p>

            <dl className="seller-preview-facts">
              <div><dt>Breed</dt><dd>{animal.breed || 'Not specified'}</dd></div>
              {animal.subcategory && <div><dt>Subcategory</dt><dd>{animal.subcategory}</dd></div>}
              <div><dt>Quantity</dt><dd>{animal.quantity ?? 1} {(animal.quantity ?? 1) === 1 ? 'animal' : 'animals'}</dd></div>
              <div><dt>Age</dt><dd>{animal.age || 'Not specified'}</dd></div>
              <div><dt>Gender</dt><dd>{animal.gender || 'Not specified'}</dd></div>
              <div><dt>Weight</dt><dd>{animal.weightKg !== null && animal.weightKg !== undefined ? `${animal.weightKg} kg` : 'Not specified'}</dd></div>
              {animal.color && <div><dt>Color</dt><dd>{animal.color}</dd></div>}
              {animal.pinCode && <div><dt>PIN code</dt><dd>{animal.pinCode}</dd></div>}
              {animal.pickupLocation && <div><dt>Pickup</dt><dd>{animal.pickupLocation}</dd></div>}
              <div><dt>Buyer enquiries</dt><dd>{animal.enquiryCount ?? 0}</dd></div>
              {animal.createdAt && (
                <div>
                  <dt>Listed on</dt>
                  <dd>{new Intl.DateTimeFormat(undefined, { day: 'numeric', month: 'short', year: 'numeric' }).format(new Date(animal.createdAt))}</dd>
                </div>
              )}
            </dl>

            {animal.description && <section><h3>Description</h3><p>{animal.description}</p></section>}
            {animal.healthDetails && <section><h3>Health information</h3><p>{animal.healthDetails}</p></section>}
            {animal.vaccinationDetails && <section><h3>Vaccination details</h3><p>{animal.vaccinationDetails}</p></section>}
            {animal.feedingDetails && <section><h3>Feeding information</h3><p>{animal.feedingDetails}</p></section>}
            {animal.additionalDetails && <section><h3>Additional animal details</h3><p>{animal.additionalDetails}</p></section>}

            <Link className="button button-primary" to={`/seller/listings/${animal._id}/edit`}>
              <Pencil size={17} aria-hidden="true" /> Edit listing
            </Link>
          </article>
        </div>
      </main>
    </div>
  )
}

export default SellerListingPreview
