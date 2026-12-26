import { useCallback, useEffect, useState } from 'react'
import { Heart, Package, Pencil, Plus, Trash2 } from 'lucide-react'
import { Link, useNavigate } from 'react-router-dom'
import api from '../../Services/api'
import DashboardHeader from '../../Components/UI/DashboardHeader'
import DashboardSidebar from '../../Components/UI/DashboardSidebar'
import ConfirmationDialog from '../../Components/UI/ConfirmationDialog'
import Toast from '../../Components/UI/Toast'
import { EmptyState, ErrorState, LoadingSkeleton } from '../../Components/UI/Feedback'
import formatCurrency from '../../Utils/formatCurrency'
import SellerDashboard from './SellerDashboard'
import UserDashboard from './UserDashboard'

const MarketplaceDashboard = ({ favorites, favoritesCount = favorites.length }) => {
  const navigate = useNavigate()
  const role = localStorage.getItem('role') || 'user'
  const [animals, setAnimals] = useState([])
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')
  const [selectedAnimal, setSelectedAnimal] = useState(null)
  const [isDeleting, setIsDeleting] = useState(false)
  const [toast, setToast] = useState(null)

  const fetchAnimals = useCallback(async () => {
    try {
      setLoading(true)
      setError('')
      const response = await api.get('/animals')
      setAnimals(response.data.data)
    } catch (requestError) {
      console.error(requestError)
      setError('Marketplace listings could not be loaded.')
    } finally {
      setLoading(false)
    }
  }, [])

  useEffect(() => {
    fetchAnimals()
  }, [fetchAnimals])

  const dismissToast = useCallback(() => setToast(null), [])

  const handleDelete = async () => {
    if (!selectedAnimal) return

    try {
      setIsDeleting(true)
      await api.delete(`/animals/${selectedAnimal._id}`)
      setAnimals((currentAnimals) => currentAnimals.filter((animal) => animal._id !== selectedAnimal._id))
      setToast({ message: 'Listing deleted.', type: 'success' })
      setSelectedAnimal(null)
    } catch (requestError) {
      console.error(requestError)
      setToast({ message: requestError.response?.data?.message || 'The listing could not be deleted.', type: 'error' })
    } finally {
      setIsDeleting(false)
    }
  }

  return (
    <div className="dashboard-shell">
      <DashboardSidebar role={role} />
      <section className="dashboard-main">
        <DashboardHeader
          title={role === 'admin' ? 'Marketplace overview' : 'Your dashboard'}
          description="Keep an eye on listings and the activity you care about."
          action={role === 'admin' ? (
            <Link to="/list-animal" className="button button-primary"><Plus size={17} aria-hidden="true" /> Add listing</Link>
          ) : null}
        />

        <div className="dashboard-stat-grid">
          <article className="dashboard-stat">
            <span className="stat-icon stat-icon-green"><Package size={20} aria-hidden="true" /></span>
            <p>Marketplace listings</p>
            <strong>{loading ? '—' : animals.length}</strong>
          </article>
          <article className="dashboard-stat">
            <span className="stat-icon stat-icon-gold"><Heart size={20} aria-hidden="true" /></span>
            <p>Saved favorites</p>
            <strong>{favoritesCount}</strong>
          </article>
        </div>

        <section className="dashboard-listings" aria-labelledby="dashboard-listings-heading">
          <div className="dashboard-section-heading">
            <div>
              <p className="section-kicker">Browse and manage</p>
              <h2 id="dashboard-listings-heading">Marketplace listings</h2>
            </div>
            <Link to="/browse" className="text-link">Browse marketplace</Link>
          </div>

          {loading ? (
            <LoadingSkeleton count={3} />
          ) : error ? (
            <ErrorState description={error} onRetry={fetchAnimals} />
          ) : animals.length === 0 ? (
            <EmptyState title="No listings yet" description="Listings will appear here when they are available." />
          ) : (
            <div className="dashboard-listing-grid">
              {animals.map((animal) => (
                <article className="dashboard-listing" key={animal._id}>
                  <img src={`${import.meta.env.VITE_API_URL}${animal.image}`} alt={animal.title} loading="lazy" />
                  <div className="dashboard-listing-body">
                    <span className="listing-category">{animal.category}</span>
                    <h3>{animal.title}</h3>
                    <p>{animal.location}</p>
                    <strong>{formatCurrency(animal.price)}</strong>
                    <div className="dashboard-listing-actions">
                      <Link to={`/details/${animal._id}`} className="text-link">View listing</Link>
                      {role === 'admin' && (
                        <>
                          <button
                            type="button"
                            className="icon-button"
                            onClick={() => navigate(`/editAnimal/${animal._id}`)}
                            aria-label={`Edit ${animal.title}`}
                          >
                            <Pencil size={17} aria-hidden="true" />
                          </button>
                          <button
                            type="button"
                            className="icon-button danger-icon"
                            onClick={() => setSelectedAnimal(animal)}
                            aria-label={`Delete ${animal.title}`}
                          >
                            <Trash2 size={17} aria-hidden="true" />
                          </button>
                        </>
                      )}
                    </div>
                  </div>
                </article>
              ))}
            </div>
          )}
        </section>
      </section>

      <ConfirmationDialog
        open={Boolean(selectedAnimal)}
        title="Delete this listing?"
        description={selectedAnimal ? `“${selectedAnimal.title}” will be removed from the marketplace.` : ''}
        confirmLabel="Delete listing"
        confirmingLabel="Deleting…"
        isConfirming={isDeleting}
        onCancel={() => !isDeleting && setSelectedAnimal(null)}
        onConfirm={handleDelete}
      />
      <Toast message={toast?.message} type={toast?.type} onDismiss={dismissToast} />
    </div>
  )
}

const Dashboard = (props) => (
  localStorage.getItem('role') === 'seller'
    ? <SellerDashboard />
    : localStorage.getItem('role') === 'user'
      ? <UserDashboard />
    : <MarketplaceDashboard {...props} />
)

export default Dashboard
