import { useEffect, useState } from 'react'
import api from '../../Services/api'
import deriveMarketplaceCategories from '../../Utils/deriveMarketplaceCategories'
import isLegacyAnimalRouteError from '../../Utils/isLegacyAnimalRouteError'
import marketplaceErrorMessage from '../../Utils/marketplaceErrorMessage'
import CategoryCard from '../CategoryCard/CategoryCard'
import HomeSectionError from '../Home/HomeSectionError'

const Categories = () => {
  const [categories, setCategories] = useState([])
  const [error, setError] = useState('')
  const [loading, setLoading] = useState(true)
  const [attempt, setAttempt] = useState(0)

  useEffect(() => {
    let active = true
    setLoading(true)
    setError('')
    const loadCategories = async () => {
      try {
        const response = await api.get('/api/categories')
        if (active) setCategories(response.data.data)
      } catch (requestError) {
        if (isLegacyAnimalRouteError(requestError)) {
          console.warn('Category API is unavailable; deriving category links from real marketplace listings.')
          try {
            const listingsResponse = await api.get('/animals', { params: { limit: 50 } })
            if (!active) return
            setCategories(deriveMarketplaceCategories(listingsResponse.data.data))
            return
          } catch (fallbackError) {
            console.error('Categories could not be loaded from marketplace listings:', fallbackError)
            if (active) setError(marketplaceErrorMessage(fallbackError, 'Categories'))
            return
          }
        }

        console.error('Marketplace categories could not be loaded:', requestError)
        if (active) setError(marketplaceErrorMessage(requestError, 'Categories'))
      } finally {
        if (active) setLoading(false)
      }
    }

    loadCategories()

    return () => { active = false }
  }, [attempt])

  return (
    <section
      id="categories"
      className="section-shell category-section"
      aria-labelledby="marketplace-categories-heading"
    >
      <div className="section-heading">
        <div>
          <p className="section-kicker">Find your market</p>
          <h2 id="marketplace-categories-heading">Browse by animal</h2>
        </div>
        <p>Start with the kind of livestock you are looking for.</p>
      </div>
      {loading ? (
        <div className="category-grid category-grid-loading" role="status" aria-label="Loading categories">
          {Array.from({ length: 5 }, (_, index) => <span className="category-skeleton" key={index} />)}
        </div>
      ) : error ? (
        <HomeSectionError message={error} onRetry={() => setAttempt((current) => current + 1)} />
      ) : categories.length === 0 ? (
        <p className="home-loading" role="status">Categories will appear here when they are available.</p>
      ) : (
        <div className="category-grid">
          {categories.map((category) => <CategoryCard key={category._id} category={category} />)}
        </div>
      )}
    </section>
  )
}

export default Categories