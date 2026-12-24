import { useCallback, useEffect, useState } from 'react'
import { Star } from 'lucide-react'
import { ErrorState, EmptyState } from '../UI/Feedback'
import Pagination from '../UI/Pagination'
import { getAnimalReviews } from '../../Services/reviews'
import { formatEnquiryDate } from '../../Utils/enquiries'

const reviewPageSize = 5

const ListingReviews = ({ animalId }) => {
  const [page, setPage] = useState(1)
  const [reviewData, setReviewData] = useState(null)
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')

  const loadReviews = useCallback(async () => {
    try {
      setLoading(true)
      setError('')
      const response = await getAnimalReviews(animalId, { page, limit: reviewPageSize })
      setReviewData(response.data.data)
    } catch (requestError) {
      console.error('Livestock reviews could not be loaded:', requestError)
      setError(requestError.response?.data?.message || 'Reviews for this livestock could not be loaded.')
    } finally {
      setLoading(false)
    }
  }, [animalId, page])

  useEffect(() => {
    loadReviews()
  }, [loadReviews])

  const reviews = reviewData?.reviews || []
  const reviewCount = reviewData?.reviewCount || 0

  return (
    <section className="listing-reviews-section" aria-labelledby="listing-reviews-heading">
      <div className="listing-reviews-heading">
        <div>
          <p className="section-kicker">Completed transactions</p>
          <h2 id="listing-reviews-heading">Buyer reviews for this livestock</h2>
        </div>
        {reviewCount > 0 && (
          <div className="listing-reviews-summary">
            <strong>{reviewData.averageRating?.toFixed(1) || '—'}</strong>
            <span>
              <Star size={15} fill="currentColor" aria-hidden="true" />
              {reviewCount} verified {reviewCount === 1 ? 'review' : 'reviews'}
            </span>
          </div>
        )}
      </div>

      {loading ? (
        <p className="listing-reviews-loading" role="status">Loading buyer reviews…</p>
      ) : error ? (
        <ErrorState title="Reviews are unavailable" description={error} onRetry={loadReviews} />
      ) : reviews.length > 0 ? (
        <>
          <div className="listing-reviews-list">
            {reviews.map((review) => (
              <article className="listing-review-card" key={review.id}>
                <div className="listing-review-card-heading">
                  <strong>{review.reviewerLabel}</strong>
                  <span className="seller-review-rating" aria-label={`${review.rating} out of 5 stars`}>
                    {Array.from({ length: 5 }, (_, index) => (
                      <Star
                        key={index}
                        size={14}
                        fill={index < review.rating ? 'currentColor' : 'none'}
                        aria-hidden="true"
                      />
                    ))}
                    <b>{review.rating}.0</b>
                  </span>
                </div>
                <blockquote>{review.text}</blockquote>
                <time dateTime={review.createdAt}>{formatEnquiryDate(review.createdAt, true)}</time>
              </article>
            ))}
          </div>
          <Pagination
            page={page}
            pageSize={reviewPageSize}
            total={reviewData.total}
            onPageChange={setPage}
          />
        </>
      ) : (
        <EmptyState
          title="No buyer reviews yet"
          description="Reviews appear here after both parties confirm a purchase request for this livestock is complete."
        />
      )}
    </section>
  )
}

export default ListingReviews
