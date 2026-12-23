import { useCallback, useEffect, useState } from 'react'
import { Archive, Eye, Pencil, Plus, RotateCcw, Search, Trash2 } from 'lucide-react'
import { Link, useLocation, useNavigate, useSearchParams } from 'react-router-dom'
import api from '../../Services/api'
import ConfirmationDialog from '../../Components/UI/ConfirmationDialog'
import DashboardHeader from '../../Components/UI/DashboardHeader'
import DashboardSidebar from '../../Components/UI/DashboardSidebar'
import { EmptyState, ErrorState, LoadingSkeleton } from '../../Components/UI/Feedback'
import Pagination from '../../Components/UI/Pagination'
import Toast from '../../Components/UI/Toast'
import formatCurrency from '../../Utils/formatCurrency'
import getAnimalPriceUnitLabel from '../../Utils/getAnimalPriceUnitLabel'

const pageSize = 20
const statusTabs = [
  { id: 'all', label: 'All listings', count: 'all' },
  { id: 'active', label: 'Active', count: 'active' },
  { id: 'draft', label: 'Drafts', count: 'draft' },
  { id: 'pending', label: 'Pending review', count: 'pending' },
  { id: 'rejected', label: 'Rejected', count: 'rejected' },
  { id: 'reserved', label: 'Reserved', count: 'reserved' },
  { id: 'sold', label: 'Sold', count: 'sold' },
  { id: 'inactive', label: 'Paused', count: 'inactive' },
  { id: 'archived', label: 'Archived', count: 'archived' },
]
const sortOptions = [
  { value: 'updated', label: 'Recently updated' },
  { value: 'newest', label: 'Newest first' },
  { value: 'oldest', label: 'Oldest first' },
  { value: 'price_asc', label: 'Price: low to high' },
  { value: 'price_desc', label: 'Price: high to low' },
  { value: 'title_asc', label: 'Title: A to Z' },
]

const statusLabel = (animal) => {
  if (animal.archivedAt) return 'Archived'
  if (animal.reviewStatus === 'draft') return 'Draft'
  if (animal.reviewStatus === 'pending') return 'Pending review'
  if (animal.reviewStatus === 'rejected') return 'Rejected'
  const labels = {
    available: 'Active',
    reserved: 'Reserved',
    sold: 'Sold',
    inactive: 'Paused',
  }
  return labels[animal.availability] || 'Active'
}

const statusClass = (animal) => {
  if (animal.archivedAt) return 'archived'
  if (animal.reviewStatus === 'draft') return 'draft'
  if (['pending', 'rejected'].includes(animal.reviewStatus)) return animal.reviewStatus
  return animal.availability || 'available'
}

const formatListingDate = (value) => {
  if (!value) return 'Date unavailable'
  const date = new Date(value)
  if (Number.isNaN(date.getTime())) return 'Date unavailable'
  return new Intl.DateTimeFormat(undefined, {
    day: 'numeric',
    month: 'short',
    year: 'numeric',
  }).format(date)
}

const SellerListings = () => {
  const location = useLocation()
  const navigate = useNavigate()
  const [searchParams, setSearchParams] = useSearchParams()
  const requestedStatus = searchParams.get('status') || 'all'
  const status = statusTabs.some((tab) => tab.id === requestedStatus) ? requestedStatus : 'all'
  const page = Math.max(1, Number(searchParams.get('page')) || 1)
  const search = (searchParams.get('search') || '').trim()
  const requestedSort = searchParams.get('sort') || 'updated'
  const sort = sortOptions.some((option) => option.value === requestedSort) ? requestedSort : 'updated'
  const queryString = searchParams.toString()
  const [searchInput, setSearchInput] = useState(search)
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
      const response = await api.get('/api/seller/listings', {
        params: { status, page, limit: pageSize, search, sort },
      })
      setAnimals(response.data.data)
      setSummary(response.data.summary || {})
      setTotal(response.data.total ?? 0)
    } catch (requestError) {
      setError(requestError.response?.data?.message || 'Your listings could not be loaded.')
    } finally {
      setLoading(false)
    }
  }, [page, search, sort, status])

  useEffect(() => {
    loadListings()
  }, [loadListings])

  useEffect(() => {
    setSearchInput(search)
  }, [search])

  useEffect(() => {
    const timer = window.setTimeout(() => {
      const next = new URLSearchParams(queryString)
      const nextSearch = searchInput.trim()
      if (nextSearch) next.set('search', nextSearch)
      else next.delete('search')
      if (next.toString() !== queryString) {
        next.delete('page')
        setSearchParams(next, { replace: true })
      }
    }, 250)
    return () => window.clearTimeout(timer)
  }, [queryString, searchInput, setSearchParams])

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

  const changeSort = (nextSort) => {
    const next = new URLSearchParams(searchParams)
    if (nextSort === 'updated') next.delete('sort')
    else next.set('sort', nextSort)
    next.delete('page')
    setSearchParams(next)
  }

  const changePage = (nextPage) => {
    const next = new URLSearchParams(searchParams)
    if (nextPage === 1) next.delete('page')
    else next.set('page', String(nextPage))
    setSearchParams(next)
  }

  const updateStatus = async (animal, nextStatus) => {
    try {
      setSavingId(animal._id)
      setToast(null)
      const response = await api.patch(`/api/seller/listings/${animal._id}/status`, { status: nextStatus })
      await loadListings()
      setToast({ message: response.data.message || 'Listing status updated.', type: 'success' })
    } catch (requestError) {
      setToast({
        message: requestError.response?.data?.message || 'Listing status could not be updated.',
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
      const response = await api.delete(`/api/seller/listings/${selectedAnimal._id}`)
      setSelectedAnimal(null)
      await loadListings()
      setToast({
        message: response.data.message || 'Listing deleted.',
        type: response.data.cleanupWarning ? 'error' : 'success',
      })
    } catch (requestError) {
      if (requestError.response?.status === 409) setSelectedAnimal(null)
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
          <div className="seller-listing-toolbar">
            <label className="seller-listing-search">
              <Search size={18} aria-hidden="true" />
              <span className="sr-only">Search your listings</span>
              <input
                type="search"
                value={searchInput}
                onChange={(event) => setSearchInput(event.target.value)}
                placeholder="Search title, breed, category or location"
                maxLength={100}
              />
            </label>
            <label className="seller-listing-sort">
              <span>Sort by</span>
              <select value={sort} onChange={(event) => changeSort(event.target.value)}>
                {sortOptions.map((option) => (
                  <option value={option.value} key={option.value}>{option.label}</option>
                ))}
              </select>
            </label>
          </div>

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
              title={search
                ? 'No matching listings'
                : status === 'all' ? 'No livestock listed yet' : `No ${statusTabs.find((tab) => tab.id === status)?.label.toLowerCase()} listings`}
              description={search
                ? 'Try another title, breed, category or location.'
                : status === 'all'
                  ? 'Add your first listing to introduce your livestock to FarmTrade buyers.'
                  : 'Listings with this status will appear here.'}
              action={status === 'all' && !search
                ? <Link className="button button-primary" to="/seller/listings/new">Add livestock</Link>
                : null}
            />
          ) : (
            <div className="seller-listing-rows">
              {animals.map((animal) => {
                const image = animal.image || animal.images?.[0]
                const imageUrl = image?.startsWith('http')
                  ? image
                  : `${import.meta.env.VITE_API_URL || ''}${image || ''}`
                const label = statusLabel(animal)
                const archived = Boolean(animal.archivedAt)
                const canChangeAvailability = !archived
                  && !['draft', 'pending', 'rejected'].includes(animal.reviewStatus)
                const enquiryCount = animal.enquiryCount ?? 0
                const canDelete = animal.canDelete !== false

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
                      <div className="seller-listing-row-meta">
                        <span>Added {formatListingDate(animal.createdAt)}</span>
                        <span>{enquiryCount} {enquiryCount === 1 ? 'enquiry' : 'enquiries'}</span>
                      </div>
                    </div>
                    <div className="seller-listing-row-price">
                      <strong>{formatCurrency(animal.price)}</strong>
                      <small>{getAnimalPriceUnitLabel(animal.priceUnit)}</small>
                      {animal.priceNegotiable && <small>Negotiable</small>}
                    </div>
                    <span className={`seller-status-badge seller-status-${statusClass(animal)}`}>
                      {label}
                    </span>
                    <div className="seller-listing-row-actions">
                      <Link to={`/seller/listings/${animal._id}`} className="seller-action-link">
                        <Eye size={16} aria-hidden="true" /> View
                      </Link>
                      <Link to={`/seller/listings/${animal._id}/edit`} className="seller-action-link">
                        <Pencil size={16} aria-hidden="true" /> Edit
                      </Link>
                      {archived ? (
                        <button
                          type="button"
                          className="seller-action-link"
                          onClick={() => updateStatus(animal, 'restore')}
                          disabled={savingId === animal._id}
                        >
                          <RotateCcw size={16} aria-hidden="true" /> Restore
                        </button>
                      ) : (
                        <>
                          {canChangeAvailability && (
                            <label className="seller-status-control">
                              <span className="sr-only">Change status for {animal.title}</span>
                              <select
                                aria-label={`Change status for ${animal.title}`}
                                value={animal.availability || 'available'}
                                onChange={(event) => updateStatus(animal, event.target.value)}
                                disabled={savingId === animal._id}
                              >
                                <option value="available">Active</option>
                                <option value="reserved">Reserved</option>
                                <option value="sold">Sold</option>
                                <option value="inactive">Paused</option>
                              </select>
                            </label>
                          )}
                          <button
                            type="button"
                            className="seller-action-link"
                            onClick={() => updateStatus(animal, 'archived')}
                            disabled={savingId === animal._id}
                          >
                            <Archive size={16} aria-hidden="true" /> Archive
                          </button>
                        </>
                      )}
                      <button
                        type="button"
                        className="seller-action-link seller-delete-action"
                        onClick={() => setSelectedAnimal(animal)}
                        aria-label={`Delete ${animal.title}`}
                        title={!canDelete ? 'Listings with buyer activity or reports cannot be deleted. Archive this listing instead.' : undefined}
                        disabled={!canDelete}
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
        description={selectedAnimal ? `${selectedAnimal.title} will be permanently removed from your listings.` : ''}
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
