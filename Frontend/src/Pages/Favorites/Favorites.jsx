import { useState } from 'react'
import { ArrowRight, Heart, Trash2 } from 'lucide-react'
import { Link } from 'react-router-dom'
import ListingCard from '../../Components/ListingCard/ListingCard'
import { ErrorState, LoadingSkeleton } from '../../Components/UI/Feedback'

const UnavailableFavorite = ({ entry, onRemove }) => {
  const [removing, setRemoving] = useState(false)
  const [error, setError] = useState('')

  const removeFavorite = async () => {
    setRemoving(true)
    setError('')
    try {
      await onRemove(entry.animalId)
    } catch (requestError) {
      console.error('Unavailable favorite could not be removed:', requestError)
      setError(requestError.response?.data?.message || 'This favorite could not be removed. Please try again.')
    } finally {
      setRemoving(false)
    }
  }

  return (
    <article className="favorite-unavailable-card">
      <span className="favorite-unavailable-icon"><Heart size={20} aria-hidden="true" /></span>
      <p className="favorite-unavailable-label">Listing unavailable</p>
      <h2>This livestock listing is no longer available</h2>
      <p className="favorite-unavailable-copy">
        It may have been removed, archived, or taken out of the marketplace. You can remove it from your saved list.
      </p>
      {error && <p className="favorite-unavailable-error" role="alert">{error}</p>}
      <button type="button" className="button button-secondary" onClick={removeFavorite} disabled={removing}>
        <Trash2 size={16} aria-hidden="true" />
        {removing ? 'Removing…' : 'Remove from favorites'}
      </button>
    </article>
  )
}

const Favorites = ({
  favoriteEntries = [],
  favorites = [],
  loading,
  error,
  onRetry,
  onToggleFavorite
}) => (
  <div className="page-shell favorites-page">
    <header className="favorites-page-header">
      <div className="favorites-page-copy">
        <p className="section-kicker">Your shortlist</p>
        <h1>Favorites</h1>
        <p>Keep the livestock you’re considering together, ready for another look.</p>
      </div>
      <div className="favorites-summary" aria-label={`${favoriteEntries.length} saved listings`}>
        <span className="favorites-summary-icon"><Heart size={20} aria-hidden="true" /></span>
        <span className="favorites-summary-count">{favoriteEntries.length}</span>
        <span className="favorites-summary-label">
          {favoriteEntries.length === 1 ? 'listing saved' : 'listings saved'}
        </span>
      </div>
    </header>

    <div className="favorites-toolbar">
      <div>
        <h2>Saved listings</h2>
        <p>Only you can see what you’ve saved.</p>
      </div>
      <Link to="/browse" className="favorites-browse-link">
        Find more livestock <ArrowRight size={16} aria-hidden="true" />
      </Link>
    </div>

    {loading ? (
      <LoadingSkeleton count={4} />
    ) : error ? (
      <ErrorState description={error} onRetry={onRetry} />
    ) : favoriteEntries.length ? (
      <div className="listing-grid favorites-grid">
        {favoriteEntries.map((entry) => (
          entry.animal ? (
            <ListingCard
              key={entry.id}
              animal={entry.animal}
              favorites={favorites}
              onToggleFavorite={onToggleFavorite}
            />
          ) : (
            <UnavailableFavorite
              key={entry.id}
              entry={entry}
              onRemove={(animalId) => onToggleFavorite(animalId, false)}
            />
          )
        ))}
      </div>
    ) : (
      <section className="favorites-empty-state">
        <span className="favorites-empty-icon"><Heart size={26} aria-hidden="true" /></span>
        <p className="section-kicker">A place for your next find</p>
        <h2>Your shortlist is ready</h2>
        <p>Tap the heart on any livestock listing to save it here and compare it later.</p>
        <Link className="button button-primary" to="/browse">Explore livestock</Link>
      </section>
    )}
  </div>
)

export default Favorites
