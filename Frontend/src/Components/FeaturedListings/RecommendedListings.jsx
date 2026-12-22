import { useEffect, useState } from 'react'
import { Link } from 'react-router-dom'
import api from '../../Services/api'
import isLegacyAnimalRouteError from '../../Utils/isLegacyAnimalRouteError'
import marketplaceErrorMessage from '../../Utils/marketplaceErrorMessage'
import HomeSectionError from '../Home/HomeSectionError'
import ListingCard from '../ListingCard/ListingCard'
import { EmptyState, LoadingSkeleton } from '../UI/Feedback'

const RecommendedListings = ({ favorites, setFavorites }) => {
  const [animals, setAnimals] = useState([])
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')
  const [notice, setNotice] = useState('')
  const [legacyFallback, setLegacyFallback] = useState(false)
  const [attempt, setAttempt] = useState(0)

  useEffect(() => {
    let active = true

    const loadRecommendations = async () => {
      try {
        setLoading(true)
        setError('')
        setNotice('')
        setLegacyFallback(false)

        const latestFavoriteId = favorites?.[favorites.length - 1]
        let preference = null
        if (latestFavoriteId) {
          try {
            const favoriteResponse = await api.get(`/animals/${latestFavoriteId}`)
            preference = favoriteResponse.data.data
          } catch {
            if (active) setNotice('A saved listing is no longer available, so these suggestions use current marketplace listings.')
          }
        }

        try {
          const params = {
            limit: preference ? 5 : 4,
            ...(preference?.category ? { category: preference.category } : {}),
            ...(preference?.location ? { location: preference.location } : {}),
          }
          const response = await api.get('/animals/recommended', { params })
          if (!active) return
          const suggestions = response.data.data
            .filter((animal) => animal._id !== preference?._id)
            .slice(0, 4)

          if (preference && suggestions.length === 0) {
            const fallbackResponse = await api.get('/animals/recommended', { params: { limit: 5 } })
            if (!active) return
            setAnimals(fallbackResponse.data.data.filter((animal) => animal._id !== preference._id).slice(0, 4))
            setNotice('No livestock matched your most recent favorite by category and location; showing recent featured suggestions instead.')
          } else {
            setAnimals(suggestions)
          }
        } catch (requestError) {
          if (!isLegacyAnimalRouteError(requestError)) throw requestError

          console.warn('Recommendation API is unavailable; deriving suggestions from real livestock listings.')
          if (!preference) {
            if (!active) return
            setAnimals([])
            setLegacyFallback(true)
            setNotice('Save a listing to get suggestions based on its category and location.')
            return
          }
          const listingsResponse = await api.get('/animals', { params: { limit: 50, sort: 'newest' } })
          if (!active) return
          const listings = listingsResponse.data.data
            .filter((animal) => animal._id !== preference?._id)
          const matchedListings = preference
            ? listings.filter((animal) => (
              animal.category === preference.category ||
              animal.location?.toLowerCase() === preference.location?.toLowerCase()
            ))
            : listings
          if (preference && matchedListings.length === 0) {
            setAnimals(listings.slice(0, 4))
            setNotice('No category or location matches were found; showing recent listings until the recommendation service is deployed.')
          } else {
            setAnimals(matchedListings.slice(0, 4))
            setNotice(preference
              ? 'Suggestions match the category or location of your saved listing.'
              : 'Showing the latest marketplace listings for now.')
          }
        }
      } catch (requestError) {
        console.error('Recommended livestock could not be loaded:', requestError)
        if (active) setError(marketplaceErrorMessage(requestError, 'Recommendations'))
      } finally {
        if (active) setLoading(false)
      }
    }

    loadRecommendations()
    return () => { active = false }
  }, [attempt, favorites])

  return (
    <section className="section-shell featured-section" aria-labelledby="recommended-livestock-heading">
      <div className="section-heading">
        <div>
          <p className="section-kicker">A good place to start</p>
          <h2 id="recommended-livestock-heading">Recommended livestock</h2>
        </div>
        <Link to="/browse" className="text-link">View all listings</Link>
      </div>
      <p className="marketplace-section-description">
        {favorites?.length
          ? 'Suggestions match the category and location of your most recently saved listing.'
          : 'Save a listing to see suggestions matched to its category and location.'}
      </p>
      {notice && !legacyFallback && <p className="browse-options-error" role="status">{notice}</p>}
      {loading ? (
        <LoadingSkeleton count={4} />
      ) : error ? (
        <HomeSectionError message={error} onRetry={() => setAttempt((current) => current + 1)} />
      ) : legacyFallback ? (
        <p className="home-loading" role="status">{notice}</p>
      ) : animals.length === 0 ? (
        <EmptyState
          title="No listings to recommend yet"
          description="Available livestock will appear here as listings are added."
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

export default RecommendedListings
