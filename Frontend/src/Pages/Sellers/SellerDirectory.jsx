import { useCallback, useEffect, useState } from 'react'
import api from '../../Services/api'
import SellerCard from '../../Components/UI/SellerCard'
import Pagination from '../../Components/UI/Pagination'
import { EmptyState, ErrorState, LoadingSkeleton } from '../../Components/UI/Feedback'

const pageSize = 12

const SellerDirectory = () => {
  const [sellers, setSellers] = useState([])
  const [page, setPage] = useState(1)
  const [total, setTotal] = useState(0)
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')

  const loadSellers = useCallback(async () => {
    try {
      setLoading(true)
      setError('')
      const response = await api.get('/api/sellers', { params: { page, limit: pageSize } })
      setSellers(response.data.data)
      setTotal(response.data.total)
    } catch (requestError) {
      setError(requestError.response?.data?.message || 'Sellers could not be loaded.')
    } finally {
      setLoading(false)
    }
  }, [page])

  useEffect(() => {
    loadSellers()
  }, [loadSellers])

  return (
    <div className="page-shell seller-directory-page">
      <header className="page-heading">
        <div>
          <p className="section-kicker">FarmTrade community</p>
          <h1>Meet the sellers</h1>
          <p>Browse approved livestock sellers and their active listings.</p>
        </div>
      </header>
      {loading ? <LoadingSkeleton count={4} /> : error ? (
        <ErrorState description={error} onRetry={loadSellers} />
      ) : sellers.length === 0 ? (
        <EmptyState title="No sellers to show yet" description="Approved sellers will appear here when they join the marketplace." />
      ) : (
        <>
          <div className="seller-card-grid">
            {sellers.map((seller) => (
              <SellerCard
                key={seller._id}
                id={seller._id}
                name={seller.sellerApplication?.businessName || seller.name}
                image={seller.profileImage ? `${import.meta.env.VITE_API_URL}${seller.profileImage}` : ''}
                location={seller.sellerApplication?.location}
                rating={seller.rating}
                reviewCount={seller.reviewCount}
                listingCount={seller.listingCount}
                approved
              />
            ))}
          </div>
          <Pagination page={page} pageSize={pageSize} total={total} onPageChange={setPage} />
        </>
      )}
    </div>
  )
}

export default SellerDirectory
