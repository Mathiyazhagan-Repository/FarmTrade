import { useEffect, useState } from 'react'
import api from '../../Services/api'
import getAvailableAnimals from '../../Services/animalListings'
import isLegacyAnimalRouteError from '../../Utils/isLegacyAnimalRouteError'
import marketplaceErrorMessage from '../../Utils/marketplaceErrorMessage'
import ListingCard from '../ListingCard/ListingCard'
import HomeSectionError from '../Home/HomeSectionError'
import { EmptyState, LoadingSkeleton } from '../UI/Feedback'
import Button from '../UI/Button'
import { Link } from 'react-router-dom'

const listingPageSize = 4

const BrowseListings = ({
  endpoint,
  title,
  kicker,
  description,
  emptyTitle = 'No listings to show yet',
  emptyDescription = 'New livestock listings will appear here as sellers publish them.',
  favorites,
  onToggleFavorite,
  loadMore = false,
  fallbackToRecent = false,
  recentFallbackDescription,
}) => {
  const [animals, setAnimals] = useState([])
  const [loading, setLoading] = useState(true)
  const [loadingMore, setLoadingMore] = useState(false)
  const [error, setError] = useState('')
  const [loadMoreError, setLoadMoreError] = useState('')
  const [hasMore, setHasMore] = useState(false)
  const [page, setPage] = useState(1)
  const [legacyFallback, setLegacyFallback] = useState(false)
  const [attempt, setAttempt] = useState(0)

  useEffect(() => {
    let active = true
    const loadListings = async () => {
      setLoading(true)
      setError('')
      setLegacyFallback(false)
      setLoadMoreError('')
      setHasMore(false)
      setPage(1)

      const showRecentListings = async () => {
        try {
          const fallbackResponse = await getAvailableAnimals({ limit: listingPageSize, page: 1, sort: 'newest' })
          if (!active) return
          const fallbackAnimals = fallbackResponse.data.data
          setAnimals(fallbackAnimals)
          const total = fallbackResponse.data.total ?? fallbackResponse.data.count
          setHasMore(loadMore && fallbackAnimals.length > 0 && (total ?? fallbackAnimals.length) > fallbackAnimals.length)
          setLegacyFallback(fallbackAnimals.length > 0)
        } catch (fallbackError) {
          console.error('Recent livestock could not be loaded:', fallbackError)
          if (active) setError(marketplaceErrorMessage(fallbackError, title))
        }
      }

      try {
        const response = loadMore
          ? await getAvailableAnimals({ page: 1, limit: listingPageSize, sort: 'newest' })
          : await api.get(endpoint)
        const listings = response.data.data.slice(0, listingPageSize)
        if (listings.length > 0) {
          if (active) {
            setAnimals(listings)
            const total = response.data.total ?? response.data.count
            setHasMore(loadMore && (total ?? listings.length) > listings.length)
          }
        } else if (loadMore || !fallbackToRecent) {
          if (active) setAnimals([])
        } else if (active) {
          await showRecentListings()
        }
      } catch (requestError) {
        if (fallbackToRecent && isLegacyAnimalRouteError(requestError)) {
          console.warn(`Homepage section "${title}" is unavailable; showing recent available livestock instead.`)
          await showRecentListings()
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
  }, [attempt, endpoint, fallbackToRecent, loadMore, title])

  const loadMoreListings = async () => {
    try {
      setLoadingMore(true)
      setLoadMoreError('')
      const nextPage = page + 1
      const response = await getAvailableAnimals({
        limit: listingPageSize,
        page: nextPage,
        sort: 'newest',
      })
      const nextListings = response.data.data
      const existingIds = new Set(animals.map((animal) => animal._id))
      const newListings = nextListings.filter((animal) => !existingIds.has(animal._id))
      const loadedCount = animals.length + newListings.length
      const total = response.data.total ?? response.data.count

      setAnimals((current) => [...current, ...newListings])
      setPage(nextPage)
      setHasMore(
        newListings.length > 0 &&
        nextListings.length === listingPageSize &&
        (total ?? loadedCount) > loadedCount
      )
    } catch (requestError) {
      console.error('More livestock could not be loaded:', requestError)
      setLoadMoreError(marketplaceErrorMessage(requestError, 'More livestock'))
    } finally {
      setLoadingMore(false)
    }
  }

  const sectionTitle = legacyFallback ? 'Livestock to explore' : title
  const sectionId = title.toLowerCase().replace(/\s+/g, '-')
  const sectionKicker = legacyFallback ? 'From the FarmTrade marketplace' : kicker
  const sectionDescription = legacyFallback
    ? recentFallbackDescription || `The ${title.toLowerCase()} feed is unavailable, so these are recent available listings.`
    : description

  return (
    <section
      className={`section-shell featured-section${legacyFallback ? ' featured-section-fallback' : ''}`}
      aria-labelledby={`${sectionId}-heading`}
    >
      <div className="section-heading">
        <div>
          <p className="section-kicker">{sectionKicker}</p>
          <h2 id={`${sectionId}-heading`}>{sectionTitle}</h2>
        </div>
        <Link to="/browse" className="text-link">View all listings</Link>
      </div>
      {sectionDescription && <p className="marketplace-section-description">{sectionDescription}</p>}

      {loading ? (
        <LoadingSkeleton count={4} />
      ) : error ? (
        <HomeSectionError message={error} onRetry={() => setAttempt((current) => current + 1)} />
      ) : animals.length === 0 ? (
        <EmptyState
          title={emptyTitle}
          description={emptyDescription}
          action={<Link className="button button-secondary" to="/browse">Browse all livestock</Link>}
        />
      ) : (
        <div className={`listing-grid${legacyFallback ? ' listing-grid-marquee' : ''}`}>
          {legacyFallback ? (
            <div className="listing-marquee-track">
              <div className="listing-marquee-group">
                {animals.map((animal) => (
                  <ListingCard key={animal._id} animal={animal} favorites={favorites} onToggleFavorite={onToggleFavorite} />
                ))}
              </div>
              <div className="listing-marquee-group listing-marquee-group-duplicate" aria-hidden="true" inert>
                {animals.map((animal) => (
                  <ListingCard key={`marquee-copy-${animal._id}`} animal={animal} favorites={favorites} onToggleFavorite={onToggleFavorite} />
                ))}
              </div>
            </div>
          ) : animals.map((animal) => (
            <ListingCard key={animal._id} animal={animal} favorites={favorites} onToggleFavorite={onToggleFavorite} />
          ))}
        </div>
      )}
      {!loading && !error && loadMoreError && <p className="form-error" role="alert">{loadMoreError}</p>}
      {!loading && !error && loadMore && hasMore && (
        <div className="listing-load-more">
          <Button type="button" variant="secondary" onClick={loadMoreListings} disabled={loadingMore}>
            {loadingMore ? 'Loading livestock…' : 'Load more livestock'}
          </Button>
        </div>
      )}
    </section>
  )
}

export default BrowseListings
