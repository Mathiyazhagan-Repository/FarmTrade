import { useCallback, useEffect, useState } from 'react'
import { Star } from 'lucide-react'
import api from '../../Services/api'
import SellerCard from '../../Components/UI/SellerCard'
import Button from '../../Components/UI/Button'
import { EmptyState, ErrorState, LoadingSkeleton } from '../../Components/UI/Feedback'

const SellerManagement = () => {
  const [sellers, setSellers] = useState([])
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')
  const [savingId, setSavingId] = useState('')

  const loadSellers = useCallback(async () => {
    try {
      setLoading(true)
      setError('')
      const response = await api.get('/api/sellers', { params: { limit: 50 } })
      setSellers(response.data.data)
    } catch (requestError) {
      setError(requestError.response?.data?.message || 'Sellers could not be loaded.')
    } finally {
      setLoading(false)
    }
  }, [])

  useEffect(() => {
    loadSellers()
  }, [loadSellers])

  const toggleFeatured = async (seller) => {
    try {
      setSavingId(seller._id)
      setError('')
      const response = await api.patch(`/api/sellers/${seller._id}/featured`, {
        featured: !seller.isFeaturedSeller,
      })
      setSellers((current) => current.map((item) => item._id === seller._id
        ? { ...item, isFeaturedSeller: response.data.data.isFeaturedSeller }
        : item))
    } catch (requestError) {
      setError(requestError.response?.data?.message || 'Featured seller status could not be updated.')
    } finally {
      setSavingId('')
    }
  }

  return (
    <div className="page-shell seller-management-page">
      <header className="page-heading">
        <div>
          <p className="section-kicker">Administration</p>
          <h1>Seller directory</h1>
          <p>Review approved sellers and choose who appears on the marketplace home page.</p>
        </div>
      </header>
      {error && sellers.length > 0 && <p className="form-error" role="alert">{error}</p>}
      {loading ? <LoadingSkeleton count={4} /> : error && sellers.length === 0 ? (
        <ErrorState description={error} onRetry={loadSellers} />
      ) : sellers.length === 0 ? (
        <EmptyState title="No approved sellers yet" description="Approved seller accounts will appear here." />
      ) : (
        <div className="seller-management-list">
          {sellers.map((seller) => (
            <article className="seller-management-row" key={seller._id}>
              <SellerCard
                id={seller._id}
                name={seller.sellerApplication?.businessName || seller.name}
                image={seller.profileImage ? `${import.meta.env.VITE_API_URL}${seller.profileImage}` : ''}
                location={seller.sellerApplication?.location}
                rating={seller.rating}
                reviewCount={seller.reviewCount}
                listingCount={seller.listingCount}
                approved
              />
              <Button
                type="button"
                variant={seller.isFeaturedSeller ? 'secondary' : 'ghost'}
                disabled={savingId === seller._id}
                aria-pressed={Boolean(seller.isFeaturedSeller)}
                onClick={() => toggleFeatured(seller)}
              >
                <Star size={17} aria-hidden="true" />
                {seller.isFeaturedSeller ? 'Remove feature' : 'Feature seller'}
              </Button>
            </article>
          ))}
        </div>
      )}
    </div>
  )
}

export default SellerManagement
