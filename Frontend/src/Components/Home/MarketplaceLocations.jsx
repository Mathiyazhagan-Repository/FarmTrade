import { useEffect, useState } from 'react'
import { ArrowUpRight, MapPin } from 'lucide-react'
import { Link } from 'react-router-dom'
import api from '../../Services/api'
import getAvailableAnimals from '../../Services/animalListings'
import isLegacyAnimalRouteError from '../../Utils/isLegacyAnimalRouteError'
import marketplaceErrorMessage from '../../Utils/marketplaceErrorMessage'
import HomeSectionError from './HomeSectionError'
import { EmptyState } from '../UI/Feedback'

const locationsFromListings = (animals) => {
  const locations = new Map()
  animals.forEach(({ location }) => {
    const name = location?.trim()
    if (!name) return

    const key = name.toLocaleLowerCase()
    const existing = locations.get(key)
    if (existing) {
      existing.listings += 1
    } else {
      locations.set(key, { location: name, listings: 1 })
    }
  })

  return [...locations.values()]
    .sort((first, second) => second.listings - first.listings || first.location.localeCompare(second.location))
    .slice(0, 6)
}

const MarketplaceLocations = () => {
  const [locations, setLocations] = useState([])
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')
  const [attempt, setAttempt] = useState(0)

  useEffect(() => {
    let active = true
    setLoading(true)
    setError('')

    const loadLocations = async () => {
      try {
        let nextLocations
        try {
          const response = await api.get('/animals/locations', { params: { limit: 6 } })
          nextLocations = response.data.data
        } catch (requestError) {
          if (!isLegacyAnimalRouteError(requestError)) throw requestError
        }

        if (!nextLocations?.length) {
          const listingsResponse = await getAvailableAnimals({ limit: 50, sort: 'newest' })
          nextLocations = locationsFromListings(listingsResponse.data.data)
        }

        if (active) setLocations(nextLocations)
      } catch (requestError) {
        console.error('Marketplace locations could not be loaded:', requestError)
        if (active) setError(marketplaceErrorMessage(requestError, 'Marketplace locations'))
      } finally {
        if (active) setLoading(false)
      }
    }

    loadLocations()

    return () => { active = false }
  }, [attempt])

  return (
    <section className="section-shell marketplace-location-section" aria-labelledby="marketplace-location-heading">
      <div className="section-heading">
        <div>
          <p className="section-kicker">Trade closer to home</p>
          <h2 id="marketplace-location-heading">Explore livestock by location</h2>
        </div>
        <Link to="/browse" className="text-link">Browse all livestock</Link>
      </div>

      {loading ? (
        <div className="marketplace-location-grid" aria-busy="true">
          <p className="sr-only" role="status">Loading locations…</p>
          {Array.from({ length: 6 }, (_, index) => (
            <div className="marketplace-location-skeleton" key={index} aria-hidden="true" />
          ))}
        </div>
      ) : error ? (
        <HomeSectionError message={error} onRetry={() => setAttempt((current) => current + 1)} />
      ) : locations.length === 0 ? (
        <EmptyState
          title="No locations to explore yet"
          description="Locations will appear here when sellers add available listings."
          action={<Link className="button button-secondary" to="/browse">Browse all livestock</Link>}
        />
      ) : (
        <div className="marketplace-location-grid">
          {locations.map((location) => (
            <Link
              className="marketplace-location-card"
              key={location.location}
              to={`/browse?location=${encodeURIComponent(location.location)}`}
            >
              <span className="marketplace-location-icon">
                <MapPin size={19} aria-hidden="true" />
              </span>
              <span className="marketplace-location-copy">
                <strong>{location.location}</strong>
                <span>{location.listings} available {location.listings === 1 ? 'listing' : 'listings'}</span>
              </span>
              <ArrowUpRight className="marketplace-location-arrow" size={18} aria-hidden="true" />
            </Link>
          ))}
        </div>
      )}
    </section>
  )
}

export default MarketplaceLocations
