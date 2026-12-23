import { useCallback, useEffect, useState } from 'react'
import { useParams } from 'react-router-dom'
import api from '../../Services/api'
import isLegacyAnimalRouteError from '../../Utils/isLegacyAnimalRouteError'
import Browse from '../Browse/Browse'
import { ErrorState } from '../../Components/UI/Feedback'

const CategoryPage = ({ favorites, onToggleFavorite }) => {
  const { slug } = useParams()
  const [category, setCategory] = useState(null)
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')

  const loadCategory = useCallback(async () => {
    try {
      setLoading(true)
      setError('')
      const response = await api.get(`/api/categories/slug/${slug}`)
      setCategory(response.data.data)
    } catch (requestError) {
      if (requestError.response?.status === 404 || isLegacyAnimalRouteError(requestError)) {
        try {
          const categoriesResponse = await api.get('/api/animals/categories')
          const marketplaceCategory = categoriesResponse.data.data.find((item) => item.slug === slug)
          if (marketplaceCategory) {
            setCategory(marketplaceCategory)
          } else {
            setError('This category has no current livestock listings.')
          }
        } catch (fallbackError) {
          if (!isLegacyAnimalRouteError(fallbackError)) {
            setError(fallbackError.response?.data?.message || 'This category could not be loaded.')
          } else {
            try {
              const listingsResponse = await api.get('/animals', { params: { limit: 50 } })
              const categoryName = listingsResponse.data.data.find((animal) => (
                animal.category?.toLowerCase().trim().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '') === slug
              ))?.category
              if (categoryName) {
                setCategory({ _id: categoryName, name: categoryName, slug })
              } else {
                setError('This category has no current livestock listings.')
              }
            } catch (listingsError) {
              setError(listingsError.response?.data?.message || 'This category could not be loaded.')
            }
          }
        }
      } else {
        setError(requestError.response?.data?.message || 'This category could not be loaded.')
      }
    } finally {
      setLoading(false)
    }
  }, [slug])

  useEffect(() => {
    loadCategory()
  }, [loadCategory])

  if (loading) return <div className="page-shell"><p role="status">Loading category…</p></div>
  if (error || !category) {
    return <div className="page-shell"><ErrorState title="Category unavailable" description={error || 'This category is not available.'} onRetry={loadCategory} /></div>
  }

  return <Browse favorites={favorites} onToggleFavorite={onToggleFavorite} initialCategory={category.name} categoryPage />
}

export default CategoryPage
