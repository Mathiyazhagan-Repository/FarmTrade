import { useCallback, useEffect, useState } from 'react'
import { Star } from 'lucide-react'
import DashboardSidebar from '../../Components/UI/DashboardSidebar'
import { EmptyState, ErrorState, LoadingSkeleton } from '../../Components/UI/Feedback'
import Pagination from '../../Components/UI/Pagination'
import VerifiedReviewCard from '../../Components/Marketplace/VerifiedReviewCard'
import { getMySellerReviews } from '../../Services/reviews'

const pageSize = 10

const reviewsErrorMessage = (error) => {
  if (error.response?.data?.message) return error.response.data.message
  if (error.response?.status === 404) {
    return 'The connected backend does not have the seller reviews endpoint yet. Deploy the latest backend update, then try again.'
  }
  if (!error.response) return 'FarmTrade could not reach the backend. Check the API connection and try again.'
  return `Buyer reviews could not be loaded (HTTP ${error.response.status}). Please try again.`
}

const SellerReviews = () => {
  const [reviewData, setReviewData] = useState(null)
  const [page, setPage] = useState(1)
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')

  const loadReviews = useCallback(async () => {
    try {
      setLoading(true)
      setError('')
      const response = await getMySellerReviews({ page, limit: pageSize })
      setReviewData(response.data.data)
    } catch (requestError) {
      console.error('Seller buyer reviews could not be loaded:', requestError)
      setError(reviewsErrorMessage(requestError))
    } finally {
      setLoading(false)
    }
  }, [page])

  useEffect(() => {
    loadReviews()
  }, [loadReviews])

  const reviews = reviewData?.reviews || []

  return (
    <div className="dashboard-shell seller-dashboard-shell seller-orders-shell">
      <DashboardSidebar role="seller" />
      <main className="dashboard-main seller-buyer-reviews-page">
        <header className="seller-buyer-reviews-header">
          <div>
            <p className="section-kicker">Seller workspace</p>
            <h1>Buyer reviews</h1>
            <p>Verified feedback buyers left for livestock from your completed transactions.</p>
          </div>
          {!loading && !error && reviewData && (
            <div className="seller-buyer-reviews-summary" aria-live="polite">
              <Star size={19} fill="currentColor" aria-hidden="true" />
              <strong>{reviewData.averageRating?.toFixed(1) || '—'}</strong>
              <span>{reviewData.reviewCount} {reviewData.reviewCount === 1 ? 'review' : 'reviews'}</span>
            </div>
          )}
        </header>

        {loading ? (
          <LoadingSkeleton count={2} />
        ) : error ? (
          <ErrorState title="Buyer reviews are unavailable" description={error} onRetry={loadReviews} />
        ) : reviews.length ? (
          <>
            <div className="seller-buyer-reviews-list">
              {reviews.map((review) => (
                <VerifiedReviewCard key={review.id} review={review} />
              ))}
            </div>
            <Pagination
              page={page}
              pageSize={pageSize}
              total={reviewData.total}
              onPageChange={setPage}
            />
          </>
        ) : (
          <EmptyState
            title="No buyer reviews yet"
            description="Reviews will appear here after a buyer reviews a transaction that both of you confirmed as complete."
          />
        )}
      </main>
    </div>
  )
}

export default SellerReviews
