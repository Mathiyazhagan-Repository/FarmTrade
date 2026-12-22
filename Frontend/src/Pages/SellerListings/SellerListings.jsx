import { useCallback, useEffect, useState } from 'react'
import { Eye, Pencil, Pause, Play, Plus, Trash2 } from 'lucide-react'
import { Link, useLocation, useNavigate, useSearchParams } from 'react-router-dom'
import api from '../../Services/api'
import ConfirmationDialog from '../../Components/UI/ConfirmationDialog'
import DashboardHeader from '../../Components/UI/DashboardHeader'
import DashboardSidebar from '../../Components/UI/DashboardSidebar'
import { EmptyState, ErrorState, LoadingSkeleton } from '../../Components/UI/Feedback'
import Pagination from '../../Components/UI/Pagination'
import Toast from '../../Components/UI/Toast'
import formatCurrency from '../../Utils/formatCurrency'

const pageSize = 20
const statusTabs = [
  { id: 'all', label: 'All listings', count: 'all' },
  { id: 'active', label: 'Active', count: 'active' },
  { id: 'pending', label: 'Pending review', count: 'pending' },
  { id: 'rejected', label: 'Rejected', count: 'rejected' },
  { id: 'reserved', label: 'Reserved', count: 'reserved' },
  { id: 'sold', label: 'Sold', count: 'sold' },
  { id: 'inactive', label: 'Inactive', count: 'inactive' },
]

const statusLabel = (animal) => {
  if (animal.reviewStatus === 'pending') return 'Pending review'
  if (animal.reviewStatus === 'rejected') return 'Rejected'
  const labels = {
    available: 'Active',
    reserved: 'Reserved',
    sold: 'Sold',
    inactive: 'Inactive',
  }
  return labels[animal.availability] || 'Active'
}

const SellerListings = () => {
  const location = useLocation()
  const navigate = useNavigate()
  const [searchParams, setSearchParams] = useSearchParams()
  const requestedStatus = searchParams.get('status') || 'all'
  const status = statusTabs.some((tab) => tab.id === requestedStatus) ? requestedStatus : 'all'
  const page = Math.max(1, Number(searchParams.get('page')) || 1)
  const [animals, setAnimals] = useState([])
  const [summary, setSummary] = useState({})
  const [total, setTotal] = useState(0)
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')
  const [savingId, setSavingId] = useState('')
  const [selectedAnimal, setSelectedAnimal] = useState(null)
  const [deleting, setDeleting] = useState(false)
  const [toast, setToast] = useState(null)

  const loadListings = useCallback(async () => {
    try {
      setLoading(true)
      setError('')
      const response = await api.get('/animals/seller/mine', {
        params: { status, page, limit: pageSize },
      })
      setAnimals(response.data.data)
      setSummary(response.data.summary || {})
      setTotal(response.data.total || 0)
    } catch (requestError) {
      setError(requestError.response?.data?.message || 'Your listings could not be loaded.')
    } finally {
      setLoading(false)
    }
  }, [page, status])

  useEffect(() => {
    loadListings()
  }, [loadListings])

  useEffect(() => {
    if (!location.state?.notice) return
    setToast({ message: location.state.notice, type: location.state.noticeType || 'success' })
    navigate(`${location.pathname}${location.search}`, { replace: true, state: null })
  }, [location, navigate])

  const dismissToast = useCallback(() => setToast(null), [])

  const changeFilter = (nextStatus) => {
    const next = new URLSearchParams(searchParams)
    if (nextStatus === 'all') next.delete('status')
    else next.set('status', nextStatus)
    next.delete('page')
    setSearchParams(next)
  }

  const changePage = (nextPage) => {
    const next = new URLSearchParams(searchParams)
    if (nextPage === 1) next.delete('page')
    else next.set('page', String(nextPage))
    setSearchParams(next)
  }

  const updateAvailability = async (animal, availability) => {
    try {
      setSavingId(animal._id)
      setToast(null)
      await api.patch(`/animals/seller/${animal._id}/availability`, { availability })
      await loadListings()
      setToast({ message: availability === 'inactive' ? 'Listing paused.' : 'Listing activated.', type: 'success' })
    } catch (requestError) {
      setToast({
        message: requestError.response?.data?.message || 'Listing availability could not be updated.',
        type: 'error',
      })
    } finally {
      setSavingId('')
    }
  }

  const deleteListing = async () => {
    if (!selectedAnimal) return
    try {
      setDeleting(true)
      const response = await api.delete(`/animals/seller/${selectedAnimal._id}`)
      setSelectedAnimal(null)
      await loadListings()
      setToast({
        message: response.data.message || 'Listing deleted.',
        type: response.data.cleanupWarning ? 'error' : 'success',
      })
    } catch (requestError) {
      setToast({
        message: requestError.response?.data?.message || 'The listing could not be deleted.',
        type: 'error',
      })
    } finally {
      setDeleting(false)
    }
  }

  return (
    <div className="dashboard-shell">
      <DashboardSidebar role="seller" />
      <main className="dashboard-main seller-listings-page">
        <DashboardHeader
          title="My listings"
          description="Keep your livestock details and availability up to date."
          action={<Link to="/seller/listings/new"><Plus size={17} aria-hidden="true" /> Add livestock</Link>}
        />

        <section className="seller-listing-management" aria-label="Seller listings">
          <div className="seller-listing-tabs" role="group" aria-label="Filter listings by status">
            {statusTabs.map((tab) => (
              <button
                key={tab.id}
                type="button"
                aria-pressed={status === tab.id}
                className={`seller-listing-tab${status === tab.id ? ' is-active' : ''}`}
                onClick={() => changeFilter(tab.id)}
              >
                {tab.label}<span>{summary[tab.count] ?? 0}</span>
              </button>
            ))}
          </div>

          {error && animals.length > 0 && <p className="form-error" role="alert">{error}</p>}
          {loading ? (
            <LoadingSkeleton count={3} />
          ) : error ? (
            <ErrorState description={error} onRetry={loadListings} />
          ) : animals.length === 0 ? (
            <EmptyState
              title={status === 'all' ? 'No livestock listed yet' : `No ${statusTabs.find((tab) => tab.id === status)?.label.toLowerCase()} listings`}
              description={status === 'all'
                ? 'Add your first listing to introduce your livestock to FarmTrade buyers.'
                : 'Listings with this status will appear here.'}
              action={status === 'all' ? <Link className="button button-primary" to="/seller/listings/new">Add livestock</Link> : null}
            />
          ) : (
            <div className="seller-listing-rows">
              {animals.map((animal) => {
                const image = animal.image || animal.images?.[0]
                const imageUrl = image?.startsWith('http')
                  ? image
                  : `${import.meta.env.VITE_API_URL || ''}${image || ''}`
                const label = statusLabel(animal)
                const canPause = animal.availability === 'available'
                const canActivate = animal.availability === 'inactive'

                return (
                  <article className="seller-listing-row" key={animal._id}>
                    {imageUrl ? (
                      <img src={imageUrl} alt={animal.title} width="112" height="92" loading="lazy" />
                    ) : (
                      <div className="seller-listing-image-placeholder" role="img" aria-label={`${animal.title} photo unavailable`} />
                    )}
                    <div className="seller-listing-row-content">
                      <span className="seller-listing-category">{animal.category}</span>
                      <h2>{animal.title}</h2>
                      <p>{animal.location}</p>
                    </div>
                    <div className="seller-listing-row-price">
                      <strong>{formatCurrency(animal.price)}</strong>
                      {animal.priceNegotiable && <small>Negotiable</small>}
                    </div>
                    <span className={`seller-status-badge seller-status-${animal.reviewStatus === 'pending' || animal.reviewStatus === 'rejected' ? animal.reviewStatus : animal.availability}`}>
                      {label}
                    </span>
                    <div className="seller-listing-row-actions">
                      <Link to={`/seller/listings/${animal._id}`} className="seller-action-link">
                        <Eye size={16} aria-hidden="true" /> View
                      </Link>
                      <Link to={`/seller/listings/${animal._id}/edit`} className="seller-action-link">
                        <Pencil size={16} aria-hidden="true" /> Edit
                      </Link>
                      {(canPause || canActivate) && (
                        <button
                          type="button"
                          className="seller-action-link"
                          onClick={() => updateAvailability(animal, canPause ? 'inactive' : 'available')}
                          disabled={savingId === animal._id}
                        >
                          {canPause ? <Pause size={16} aria-hidden="true" /> : <Play size={16} aria-hidden="true" />}
                          {canPause ? 'Pause' : 'Activate'}
                        </button>
                      )}
                      <button
                        type="button"
                        className="seller-action-link seller-delete-action"
                        onClick={() => setSelectedAnimal(animal)}
                        aria-label={`Delete ${animal.title}`}
                      >
                        <Trash2 size={16} aria-hidden="true" /> Delete
                      </button>
                    </div>
                  </article>
                )
              })}
            </div>
          )}
          {!loading && !error && total > 0 && (
            <Pagination page={page} pageSize={pageSize} total={total} onPageChange={changePage} />
          )}
        </section>
      </main>

      <ConfirmationDialog
        open={Boolean(selectedAnimal)}
        title="Delete this listing?"
        description={selectedAnimal ? `“${selectedAnimal.title}” will be removed from your listings.` : ''}
        confirmLabel="Delete listing"
        confirmingLabel="Deleting…"
        isConfirming={deleting}
        onCancel={() => !deleting && setSelectedAnimal(null)}
        onConfirm={deleteListing}
      />
      <Toast message={toast?.message} type={toast?.type} onDismiss={dismissToast} />
    </div>
  )
}

export default SellerListings
