import { useCallback, useEffect, useState } from 'react'
import { ArrowUpRight, Check, Pencil, Star, Trash2 } from 'lucide-react'
import { Link } from 'react-router-dom'
import Button from '../../Components/UI/Button'
import ConfirmationDialog from '../../Components/UI/ConfirmationDialog'
import { EmptyState, ErrorState, LoadingSkeleton } from '../../Components/UI/Feedback'
import Pagination from '../../Components/UI/Pagination'
import Toast from '../../Components/UI/Toast'
import { deleteReview, getMyReviews, updateReview } from '../../Services/reviews'
import { formatEnquiryDate } from '../../Utils/enquiries'

const pageSize = 10
const ratingOptions = [
  { value: 5, label: '5 stars — Excellent' },
  { value: 4, label: '4 stars — Good' },
  { value: 3, label: '3 stars — Fair' },
  { value: 2, label: '2 stars — Needs improvement' },
  { value: 1, label: '1 star — Poor' }
]

const MyReviews = () => {
  const [reviews, setReviews] = useState([])
  const [page, setPage] = useState(1)
  const [total, setTotal] = useState(0)
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')
  const [editingId, setEditingId] = useState('')
  const [rating, setRating] = useState('5')
  const [text, setText] = useState('')
  const [saving, setSaving] = useState(false)
  const [deletingReview, setDeletingReview] = useState(null)
  const [deleting, setDeleting] = useState(false)
  const [toast, setToast] = useState(null)

  const loadReviews = useCallback(async () => {
    try {
      setLoading(true)
      setError('')
      const response = await getMyReviews({ page, limit: pageSize })
      setReviews(response.data.data.reviews)
      setTotal(response.data.data.total)
    } catch (requestError) {
      console.error('Your reviews could not be loaded:', requestError)
      setError(requestError.response?.data?.message || 'Your reviews could not be loaded. Try again.')
    } finally {
      setLoading(false)
    }
  }, [page])

  useEffect(() => {
    loadReviews()
  }, [loadReviews])

  const startEditing = (review) => {
    setEditingId(review.id)
    setRating(String(review.rating))
    setText(review.text)
    setToast(null)
  }

  const saveReview = async (event, review) => {
    event.preventDefault()
    try {
      setSaving(true)
      const response = await updateReview(review.id, { rating: Number(rating), text: text.trim() })
      setEditingId('')
      setToast({ message: response.data.message, type: 'success' })
      await loadReviews()
    } catch (requestError) {
      setToast({
        message: requestError.response?.data?.message || 'Your review could not be updated.',
        type: 'error'
      })
    } finally {
      setSaving(false)
    }
  }

  const removeReview = async () => {
    if (!deletingReview) return
    try {
      setDeleting(true)
      const response = await deleteReview(deletingReview.id)
      setDeletingReview(null)
      setToast({ message: response.data.message, type: 'success' })
      if (reviews.length === 1 && page > 1) setPage((current) => current - 1)
      else await loadReviews()
    } catch (requestError) {
      setToast({
        message: requestError.response?.data?.message || 'Your review could not be deleted.',
        type: 'error'
      })
    } finally {
      setDeleting(false)
    }
  }

  return (
    <div className="page-shell my-reviews-page">
      <header className="my-reviews-header">
        <div>
          <p className="section-kicker">Your marketplace feedback</p>
          <h1>My reviews</h1>
          <p>Reviews are available only for transactions both parties confirmed as complete.</p>
        </div>
        <div className="my-reviews-count" aria-live="polite">
          <Star size={18} aria-hidden="true" />
          <strong>{total}</strong>
          <span>{total === 1 ? 'review' : 'reviews'}</span>
        </div>
      </header>

      {loading ? (
        <LoadingSkeleton count={2} />
      ) : error ? (
        <ErrorState title="Reviews are unavailable" description={error} onRetry={loadReviews} />
      ) : reviews.length === 0 ? (
        <EmptyState
          title="No reviews yet"
          description="Once you and a seller confirm a transaction is complete, you can share your experience from its purchase-request page."
          action={<Link className="button button-secondary" to="/purchase-requests">View purchase requests</Link>}
        />
      ) : (
        <div className="my-reviews-list">
          {reviews.map((review) => (
            <article className="my-review-card" key={review.id}>
              <div className="my-review-top">
                <div>
                  <p className="section-kicker">Verified transaction</p>
                  <h2>
                    <Link to={review.animal.id ? `/details/${review.animal.id}` : `/purchase-requests/${review.purchaseRequestId}`}>
                      {review.animal.title}
                    </Link>
                  </h2>
                  <p className="my-review-seller">
                    Seller: <Link to={`/sellers/${review.seller.id}`}>{review.seller.name}</Link>
                  </p>
                </div>
                <span className="my-review-rating" aria-label={`${review.rating} out of 5 stars`}>
                  {Array.from({ length: 5 }, (_, index) => (
                    <Star
                      key={index}
                      size={15}
                      fill={index < review.rating ? 'currentColor' : 'none'}
                      aria-hidden="true"
                    />
                  ))}
                  <strong>{review.rating}.0</strong>
                </span>
              </div>

              {editingId === review.id ? (
                <form className="my-review-edit-form" onSubmit={(event) => saveReview(event, review)}>
                  <label htmlFor={`review-rating-${review.id}`}>Rating</label>
                  <select
                    id={`review-rating-${review.id}`}
                    className="form-control"
                    value={rating}
                    onChange={(event) => setRating(event.target.value)}
                  >
                    {ratingOptions.map((option) => (
                      <option value={option.value} key={option.value}>{option.label}</option>
                    ))}
                  </select>
                  <label htmlFor={`review-text-${review.id}`}>Review</label>
                  <textarea
                    id={`review-text-${review.id}`}
                    className="form-control"
                    rows="4"
                    minLength={10}
                    maxLength={1500}
                    required
                    value={text}
                    onChange={(event) => setText(event.target.value)}
                  />
                  <div className="my-review-edit-actions">
                    <Button type="button" variant="secondary" onClick={() => setEditingId('')} disabled={saving}>
                      Cancel
                    </Button>
                    <Button type="submit" disabled={saving || text.trim().length < 10}>
                      <Check size={16} aria-hidden="true" /> {saving ? 'Saving…' : 'Save review'}
                    </Button>
                  </div>
                </form>
              ) : (
                <>
                  <blockquote className="my-review-text">{review.text}</blockquote>
                  <div className="my-review-footer">
                    <time dateTime={review.updatedAt || review.createdAt}>
                      {review.updatedAt && review.updatedAt !== review.createdAt ? 'Updated' : 'Reviewed'} {formatEnquiryDate(review.updatedAt || review.createdAt, true)}
                    </time>
                    <div className="my-review-actions">
                      <Link className="my-review-request-link" to={`/purchase-requests/${review.purchaseRequestId}`}>
                        View request <ArrowUpRight size={15} aria-hidden="true" />
                      </Link>
                      <button type="button" onClick={() => startEditing(review)}>
                        <Pencil size={15} aria-hidden="true" /> Edit
                      </button>
                      <button type="button" className="is-danger" onClick={() => setDeletingReview(review)}>
                        <Trash2 size={15} aria-hidden="true" /> Delete
                      </button>
                    </div>
                  </div>
                </>
              )}
            </article>
          ))}
        </div>
      )}

      {!loading && !error && total > 0 && (
        <Pagination page={page} pageSize={pageSize} total={total} onPageChange={setPage} />
      )}
      <ConfirmationDialog
        open={Boolean(deletingReview)}
        title="Delete this review?"
        description="This removes your review from the seller’s profile. It does not change the completed transaction."
        confirmLabel="Delete review"
        confirmingLabel="Deleting…"
        isConfirming={deleting}
        onCancel={() => !deleting && setDeletingReview(null)}
        onConfirm={removeReview}
      />
      <Toast message={toast?.message} type={toast?.type} onDismiss={() => setToast(null)} />
    </div>
  )
}

export default MyReviews
