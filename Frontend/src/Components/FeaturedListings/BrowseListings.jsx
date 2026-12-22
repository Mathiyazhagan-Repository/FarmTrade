import { useEffect, useState } from 'react'
import api from '../../Services/api'
import isLegacyAnimalRouteError from '../../Utils/isLegacyAnimalRouteError'
import marketplaceErrorMessage from '../../Utils/marketplaceErrorMessage'
import ListingCard from '../ListingCard/ListingCard'
import HomeSectionError from '../Home/HomeSectionError'
import { EmptyState, LoadingSkeleton } from '../UI/Feedback'
import { Link } from 'react-router-dom'

const BrowseListings = ({ endpoint, title, kicker, description, favorites, setFavorites }) => {
  const [animals, setAnimals] = useState([])
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')
  const [legacyFallback, setLegacyFallback] = useState(false)
  const [attempt, setAttempt] = useState(0)

  useEffect(() => {
    let active = true
    const loadListings = async () => {
      setLoading(true)
      setError('')
      setLegacyFallback(false)
      try {
        const response = await api.get(endpoint)
        if (active) setAnimals(response.data.data.slice(0, 4))
      } catch (requestError) {
        if (endpoint.includes('/animals/featured') && isLegacyAnimalRouteError(requestError)) {
          console.warn('Featured-listing API is unavailable; showing recent listings without the featured label.')
          try {
            const fallbackResponse = await api.get('/animals', { params: { limit: 4, sort: 'newest' } })
            if (active) {
              setAnimals(fallbackResponse.data.data.slice(0, 4))
              setLegacyFallback(true)
            }
          } catch (fallbackError) {
            console.error(`Homepage section "${title}" could not be loaded:`, fallbackError)
            if (active) setError(marketplaceErrorMessage(fallbackError, title))
          }
        } else {
          console.error(`Homepage section "${title}" could not be loaded:`, requestError)
          if (active) setError(marketplaceErrorMessage(requestError, title))
        }
      } finally {
        if (active) setLoading(false)
      }
    }

    loadListings()
    return () => { active = false }
  }, [attempt, endpoint, title])

  const sectionTitle = legacyFallback ? 'Livestock to explore' : title
  const sectionKicker = legacyFallback ? 'From the FarmTrade marketplace' : kicker
  const sectionDescription = legacyFallback
    ? 'Browse recent livestock while staff-selected picks are unavailable.'
    : description

  return (
    <section className="section-shell featured-section" aria-labelledby={`${sectionTitle.toLowerCase().replace(/\s+/g, '-')}-heading`}>
      <div className="section-heading">
        <div>
          <p className="section-kicker">{sectionKicker}</p>
          <h2 id={`${sectionTitle.toLowerCase().replace(/\s+/g, '-')}-heading`}>{sectionTitle}</h2>
        </div>
        <Link to="/browse" className="text-link">View all listings</Link>
      </div>
      {sectionDescription && <p className="marketplace-section-description">{sectionDescription}</p>}

      {loading ? (
        <LoadingSkeleton count={4} />
      ) : error ? (
        <HomeSectionError message={error} onRetry={() => setAttempt((current) => current + 1)} />
      ) : legacyFallback ? (
        <p className="home-loading" role="status">
          Staff-selected picks are unavailable right now. Explore recent listings in the next section.
        </p>
      ) : animals.length === 0 ? (
        <EmptyState
          title="No listings to show yet"
          description="New livestock listings will appear here as sellers publish them."
          action={<Link className="button button-secondary" to="/browse">Browse all livestock</Link>}
        />
      ) : (
        <div className="listing-grid">
          {animals.map((animal) => (
            <ListingCard key={animal._id} animal={animal} favorites={favorites} setFavorites={setFavorites} />
          ))}
        </div>
      )}
    </section>
  )
}

export default BrowseListings
