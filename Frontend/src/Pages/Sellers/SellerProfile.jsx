import { useCallback, useEffect, useState } from 'react'
import { ArrowLeft, MapPin, Star } from 'lucide-react'
import { Link, useParams } from 'react-router-dom'
import api from '../../Services/api'
import ContactInquiryForm from '../../Components/Marketplace/ContactInquiryForm'
import ListingCard from '../../Components/ListingCard/ListingCard'
import Modal from '../../Components/UI/Modal'
import Pagination from '../../Components/UI/Pagination'
import Button from '../../Components/UI/Button'
import { EmptyState, ErrorState, LoadingSkeleton } from '../../Components/UI/Feedback'

const pageSize = 12

const SellerProfile = ({ favorites, onToggleFavorite }) => {
  const { id } = useParams()
  const [profile, setProfile] = useState(null)
  const [page, setPage] = useState(1)
  const [contactOpen, setContactOpen] = useState(false)
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')

  const loadProfile = useCallback(async () => {
    try {
      setLoading(true)
      setError('')
      const response = await api.get(`/api/sellers/${id}`, { params: { page, limit: pageSize } })
      setProfile(response.data.data)
    } catch (requestError) {
      setError(requestError.response?.data?.message || 'Seller profile could not be loaded.')
    } finally {
      setLoading(false)
    }
  }, [id, page])

  useEffect(() => {
    loadProfile()
  }, [loadProfile])

  if (loading) return <div className="page-shell"><LoadingSkeleton count={3} /></div>
  if (error || !profile) {
    return <div className="page-shell"><ErrorState title="Seller unavailable" description={error || 'This seller profile is not available.'} onRetry={loadProfile} /></div>
  }

  const { seller, listings, pagination } = profile
  const business = seller.sellerApplication || {}
  const sellerName = business.businessName || seller.name

  return (
    <div className="page-shell seller-profile-page">
      <Link to="/sellers" className="back-link"><ArrowLeft size={17} aria-hidden="true" /> All sellers</Link>
      <section className="seller-profile-header">
        {seller.profileImage ? (
          <img className="seller-profile-photo" src={`${import.meta.env.VITE_API_URL}${seller.profileImage}`} alt="" />
        ) : (
          <span className="seller-profile-photo seller-profile-fallback" aria-hidden="true">{sellerName.slice(0, 1).toUpperCase()}</span>
        )}
        <div className="seller-profile-copy">
          <p className="section-kicker">FarmTrade seller</p>
          <h1>{sellerName}</h1>
          {business.location && <p className="seller-profile-location"><MapPin size={17} aria-hidden="true" />{business.location}</p>}
          <p className="seller-profile-rating"><Star size={16} aria-hidden="true" /> No ratings yet</p>
          {business.description && <p className="seller-profile-description">{business.description}</p>}
          <Button type="button" onClick={() => setContactOpen(true)}>Contact seller</Button>
        </div>
      </section>

      <section className="seller-active-listings" aria-labelledby="seller-listings-heading">
        <div className="section-heading">
          <div>
            <p className="section-kicker">Available now</p>
            <h2 id="seller-listings-heading">Active listings</h2>
          </div>
          <p>{pagination.total} {pagination.total === 1 ? 'listing' : 'listings'}</p>
        </div>
        {listings.length === 0 ? (
          <EmptyState title="No active listings" description="This seller does not have any available livestock listings right now." />
        ) : (
          <>
            <div className="listing-grid browse-listing-grid">
              {listings.map((animal) => (
                <ListingCard key={animal._id} animal={animal} favorites={favorites} onToggleFavorite={onToggleFavorite} />
              ))}
            </div>
            <Pagination page={page} pageSize={pageSize} total={pagination.total} onPageChange={setPage} />
          </>
        )}
      </section>

      <Modal
        open={contactOpen}
        title={`Contact ${sellerName}`}
        description="Your message will be saved for review by the FarmTrade team."
        onClose={() => setContactOpen(false)}
      >
        <ContactInquiryForm type="seller" sellerId={seller._id} />
      </Modal>
    </div>
  )
}

export default SellerProfile
