import { useCallback, useEffect, useState } from 'react'
import { Check, MapPin, X } from 'lucide-react'
import { Link, useSearchParams } from 'react-router-dom'
import api from '../../Services/api'
import Button from '../../Components/UI/Button'
import ConfirmationDialog from '../../Components/UI/ConfirmationDialog'
import DashboardHeader from '../../Components/UI/DashboardHeader'
import DashboardSidebar from '../../Components/UI/DashboardSidebar'
import { EmptyState, ErrorState, LoadingSkeleton } from '../../Components/UI/Feedback'
import Pagination from '../../Components/UI/Pagination'
import Toast from '../../Components/UI/Toast'
import formatCurrency from '../../Utils/formatCurrency'

const pageSize = 20

const ListingReviews = () => {
  const [searchParams, setSearchParams] = useSearchParams()
  const page = Math.max(1, Number(searchParams.get('page')) || 1)
  const [animals, setAnimals] = useState([])
  const [total, setTotal] = useState(0)
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')
  const [savingId, setSavingId] = useState('')
  const [rejectingAnimal, setRejectingAnimal] = useState(null)
  const [rejecting, setRejecting] = useState(false)
  const [toast, setToast] = useState(null)

  const loadReviews = useCallback(async () => {
    try {
      setLoading(true)
      setError('')
      const response = await api.get('/animals/admin/pending', {
        params: { page, limit: pageSize },
      })
      setAnimals(response.data.data)
      setTotal(response.data.total || 0)
    } catch (requestError) {
      setError(requestError.response?.data?.message || 'Listings awaiting review could not be loaded.')
    } finally {
      setLoading(false)
    }
  }, [page])

  useEffect(() => {
    loadReviews()
  }, [loadReviews])

  const dismissToast = useCallback(() => setToast(null), [])

  const changePage = (nextPage) => {
    const next = new URLSearchParams(searchParams)
    if (nextPage === 1) next.delete('page')
    else next.set('page', String(nextPage))
    setSearchParams(next)
  }

  const reviewListing = async (animal, status) => {
    try {
      setSavingId(animal._id)
      setToast(null)
      const response = await api.patch(`/animals/admin/${animal._id}/review`, { status })
      setRejectingAnimal(null)
      await loadReviews()
      setToast({ message: response.data.message, type: 'success' })
    } catch (requestError) {
      setToast({
        message: requestError.response?.data?.message || 'The listing review could not be saved.',
        type: 'error',
      })
    } finally {
      setSavingId('')
      setRejecting(false)
    }
  }

  const confirmReject = async () => {
    if (!rejectingAnimal) return
    setRejecting(true)
    await reviewListing(rejectingAnimal, 'rejected')
  }

  return (
    <div className="dashboard-shell">
      <DashboardSidebar role="admin" />
      <main className="dashboard-main listing-reviews-page">
        <DashboardHeader
          title="Listing reviews"
          description="Check seller listings before they appear in the marketplace."
          action={<Link to="/dashboard">Marketplace overview</Link>}
        />

        <p className="listing-review-note">Pending listings stay private until an administrator approves them.</p>
        {error && animals.length > 0 && <p className="form-error" role="alert">{error}</p>}
        {loading ? (
          <LoadingSkeleton count={3} />
        ) : error ? (
          <ErrorState description={error} onRetry={loadReviews} />
        ) : animals.length === 0 ? (
          <EmptyState title="No listings awaiting review" description="New seller submissions will appear here." />
        ) : (
          <div className="listing-review-list">
            {animals.map((animal) => {
              const image = animal.image || animal.images?.[0]
              const imageUrl = image?.startsWith('http')
                ? image
                : `${import.meta.env.VITE_API_URL || ''}${image || ''}`
              const seller = animal.seller?.sellerApplication?.businessName || animal.seller?.name || 'Seller'

              return (
                <article className="listing-review-row" key={animal._id}>
                  {imageUrl ? (
                    <img src={imageUrl} alt={animal.title} width="132" height="108" loading="lazy" />
                  ) : (
                    <div className="seller-listing-image-placeholder" role="img" aria-label={`${animal.title} photo unavailable`} />
                  )}
                  <div className="listing-review-content">
                    <span className="seller-listing-category">{animal.category}</span>
                    <h2>{animal.title}</h2>
                    <p className="listing-review-seller">Submitted by {seller}</p>
                    <p className="seller-preview-location"><MapPin size={15} aria-hidden="true" />{animal.location}</p>
                    <strong>{formatCurrency(animal.price)}</strong>
                    <details className="listing-review-details">
                      <summary>Review animal details</summary>
                      <p>{animal.description || 'No description added.'}</p>
                      <dl>
                        <div><dt>Breed</dt><dd>{animal.breed || 'Not specified'}</dd></div>
                        <div><dt>Age</dt><dd>{animal.age || 'Not specified'}</dd></div>
                        <div><dt>Gender</dt><dd>{animal.gender || 'Not specified'}</dd></div>
                        <div><dt>Weight</dt><dd>{animal.weightKg !== null && animal.weightKg !== undefined ? `${animal.weightKg} kg` : 'Not specified'}</dd></div>
                        <div><dt>Color</dt><dd>{animal.color || 'Not specified'}</dd></div>
                        {animal.healthDetails && <div><dt>Health</dt><dd>{animal.healthDetails}</dd></div>}
                        {animal.vaccinationDetails && <div><dt>Vaccinations</dt><dd>{animal.vaccinationDetails}</dd></div>}
                      </dl>
                    </details>
                  </div>
                  <div className="listing-review-actions">
                    <Button
                      type="button"
                      disabled={savingId === animal._id}
                      onClick={() => reviewListing(animal, 'approved')}
                    >
                      <Check size={17} aria-hidden="true" /> Approve
                    </Button>
                    <Button
                      type="button"
                      variant="secondary"
                      disabled={savingId === animal._id}
                      onClick={() => setRejectingAnimal(animal)}
                    >
                      <X size={17} aria-hidden="true" /> Reject
                    </Button>
                  </div>
                </article>
              )
            })}
          </div>
        )}
        {!loading && !error && total > 0 && (
          <Pagination page={page} pageSize={pageSize} total={total} onPageChange={changePage} />
        )}
      </main>

      <ConfirmationDialog
        open={Boolean(rejectingAnimal)}
        title="Reject this listing?"
        description={rejectingAnimal ? `“${rejectingAnimal.title}” will stay hidden from buyers.` : ''}
        confirmLabel="Reject listing"
        confirmingLabel="Rejecting…"
        isConfirming={rejecting}
        onCancel={() => !rejecting && setRejectingAnimal(null)}
        onConfirm={confirmReject}
      />
      <Toast message={toast?.message} type={toast?.type} onDismiss={dismissToast} />
    </div>
  )
}

export default ListingReviews
