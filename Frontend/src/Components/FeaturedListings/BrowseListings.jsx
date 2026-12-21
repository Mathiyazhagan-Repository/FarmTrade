import { useCallback, useEffect, useState } from 'react'
import api from '../../Services/api'
import ListingCard from '../ListingCard/ListingCard'
import { EmptyState, ErrorState, LoadingSkeleton } from '../UI/Feedback'
import { Link } from 'react-router-dom'

const BrowseListings = ({ selectedCategory, searchTerm, favorites, setFavorites }) => {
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
      setError('Listings could not be loaded. Check your connection and try again.')
    } finally {
      setLoading(false)
    }
  }, [])

  useEffect(() => {
    fetchAnimals()
  }, [fetchAnimals])

  const normalizedSearch = searchTerm.trim().toLowerCase()
  const filteredAnimals = animals.filter((animal) => {
    const categoryMatches = selectedCategory === 'All' || animal.category === selectedCategory
    const searchMatches = !normalizedSearch || [animal.title, animal.category, animal.location]
      .some((value) => value?.toLowerCase().includes(normalizedSearch))
    return categoryMatches && searchMatches
  })

  return (
    <section className="section-shell featured-section" aria-labelledby="featured-heading">
      <div className="section-heading">
        <div>
          <p className="section-kicker">The marketplace</p>
          <h2 id="featured-heading">Livestock listings</h2>
        </div>
        <Link to="/browse" className="text-link">View all listings</Link>
      </div>

      {loading ? (
        <LoadingSkeleton count={4} />
      ) : error ? (
        <ErrorState description={error} onRetry={fetchAnimals} />
      ) : filteredAnimals.length === 0 ? (
        <EmptyState
          title="No listings match that search"
          description="Try another animal type, location or search term."
          action={<Link className="button button-secondary" to="/browse">Browse all livestock</Link>}
        />
      ) : (
        <div className="listing-grid">
          {filteredAnimals.slice(0, 8).map((animal) => (
            <ListingCard key={animal._id} animal={animal} favorites={favorites} setFavorites={setFavorites} />
          ))}
        </div>
      )}
    </section>
  )
}

export default BrowseListings
