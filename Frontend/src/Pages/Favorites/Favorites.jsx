import { useCallback, useEffect, useState } from 'react'
import { Link } from 'react-router-dom'
import ListingCard from '../../Components/ListingCard/ListingCard'
import api from '../../Services/api'
import { EmptyState, ErrorState, LoadingSkeleton } from '../../Components/UI/Feedback'

const Favorites = ({ favorites, setFavorites }) => {
  const [animals, setAnimals] = useState([])
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')

  const fetchAnimals = useCallback(async () => {
    try {
      setLoading(true)
      setError('')
      const response = await api.get('/animals')
      setAnimals(response.data.data)
    } catch (requestError) {
      console.error(requestError)
      setError('Favorites could not be loaded. Please try again.')
    } finally {
      setLoading(false)
    }
  }, [])

  useEffect(() => {
    fetchAnimals()
  }, [fetchAnimals])

  const favoriteAnimals = animals.filter((animal) => favorites.includes(animal._id))

  return (
    <div className="page-shell favorites-page">
      <header className="page-heading">
        <p className="section-kicker">Your shortlist</p>
        <h1>Favorites</h1>
        <p>Listings you have saved to come back to.</p>
      </header>
      {loading ? (
        <LoadingSkeleton count={4} />
      ) : error ? (
        <ErrorState description={error} onRetry={fetchAnimals} />
      ) : favoriteAnimals.length ? (
        <div className="listing-grid">
          {favoriteAnimals.map((animal) => (
            <ListingCard key={animal._id} animal={animal} favorites={favorites} setFavorites={setFavorites} />
          ))}
        </div>
      ) : (
        <EmptyState
          title="No saved listings yet"
          description="Use the heart on a listing to keep it on this page."
          action={<Link className="button button-primary" to="/browse">Browse livestock</Link>}
        />
      )}
    </div>
  )
}

export default Favorites
