import { useCallback, useEffect, useState } from 'react'
import { LayoutGrid, List, SlidersHorizontal } from 'lucide-react'
import { Link, useSearchParams } from 'react-router-dom'
import api from '../../Services/api'
import deriveMarketplaceCategories from '../../Utils/deriveMarketplaceCategories'
import isLegacyAnimalRouteError from '../../Utils/isLegacyAnimalRouteError'
import ListingCard from '../../Components/ListingCard/ListingCard'
import SearchBar from '../../Components/SearchBar/SearchBar'
import FilterSidebar from '../../Components/UI/FilterSidebar'
import Pagination from '../../Components/UI/Pagination'
import Button from '../../Components/UI/Button'
import { EmptyState, ErrorState, LoadingSkeleton } from '../../Components/UI/Feedback'

const pageSize = 12

const readInitialFilters = (searchParams, initialCategory) => ({
  search: searchParams.get('search') || '',
  category: initialCategory || searchParams.get('category') || '',
  breed: searchParams.get('breed') || '',
  minPrice: searchParams.get('minPrice') || '',
  maxPrice: searchParams.get('maxPrice') || '',
  minAgeMonths: searchParams.get('minAgeMonths') || '',
  maxAgeMonths: searchParams.get('maxAgeMonths') || '',
  gender: searchParams.get('gender') || '',
  minWeight: searchParams.get('minWeight') || '',
  maxWeight: searchParams.get('maxWeight') || '',
  location: searchParams.get('location') || '',
  seller: searchParams.get('seller') || '',
  availability: searchParams.get('availability') || 'available',
  sort: searchParams.get('sort') || 'newest',
  page: Math.max(1, Number(searchParams.get('page')) || 1),
})

const Browse = ({ favorites, setFavorites, initialCategory = '', categoryPage = false }) => {
  const [searchParams] = useSearchParams()
  const [filters, setFilters] = useState(() => readInitialFilters(searchParams, initialCategory))
  const [animals, setAnimals] = useState([])
  const [total, setTotal] = useState(0)
  const [categories, setCategories] = useState([])
  const [sellers, setSellers] = useState([])
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')
  const [optionsError, setOptionsError] = useState('')
  const [view, setView] = useState('grid')
  const [filtersOpen, setFiltersOpen] = useState(false)
  const [attempt, setAttempt] = useState(0)

  useEffect(() => {
    let active = true
    const loadFilterOptions = async () => {
      const [categoryResult, sellerResult] = await Promise.allSettled([
        api.get('/api/categories'),
        api.get('/api/sellers', { params: { limit: 50 } }),
      ])
      if (!active) return
      const errors = []
      if (categoryResult.status === 'fulfilled') {
        setCategories(categoryResult.value.data.data)
      } else if (isLegacyAnimalRouteError(categoryResult.reason)) {
        try {
          const listingsResponse = await api.get('/animals', { params: { limit: 50 } })
          if (!active) return
          setCategories(deriveMarketplaceCategories(listingsResponse.data.data))
        } catch (fallbackError) {
          console.error('Category filter options could not be loaded:', fallbackError)
          errors.push('Category filters could not be loaded.')
        }
      } else {
        console.error('Category filter options could not be loaded:', categoryResult.reason)
        errors.push('Category filters could not be loaded.')
      }
      if (sellerResult.status === 'fulfilled') {
        setSellers(sellerResult.value.data.data)
      } else {
        console.error('Seller filter options could not be loaded:', sellerResult.reason)
        errors.push('Seller filters require the latest backend.')
      }
      if (active) setOptionsError(errors.join(' '))
    }

    loadFilterOptions()
    return () => { active = false }
  }, [])

  useEffect(() => {
    if (!initialCategory) return
    setFilters((current) => current.category === initialCategory
      ? current
      : { ...current, category: initialCategory, page: 1 })
  }, [initialCategory])

  useEffect(() => {
    let active = true
    const timer = window.setTimeout(async () => {
      const params = { page: filters.page, limit: pageSize, sort: filters.sort, availability: filters.availability }
      Object.entries(filters).forEach(([key, value]) => {
        if (value !== '' && !['page', 'sort', 'availability'].includes(key)) params[key] = value
      })

      try {
        setLoading(true)
        setError('')
        const response = await api.get('/animals', { params })
        if (!active) return
        const responseAnimals = response.data.data
        const categoryFilterIgnored = categoryPage && filters.category && responseAnimals.some((animal) => (
          animal.category?.toLowerCase() !== filters.category.toLowerCase()
        ))
        const visibleAnimals = categoryFilterIgnored
          ? responseAnimals.filter((animal) => animal.category?.toLowerCase() === filters.category.toLowerCase())
          : responseAnimals
        setAnimals(visibleAnimals)
        setTotal(categoryFilterIgnored ? visibleAnimals.length : response.data.total ?? response.data.count)
      } catch (requestError) {
        if (active) setError(requestError.response?.data?.message || 'Listings could not be loaded. Check your connection and try again.')
      } finally {
        if (active) setLoading(false)
      }
    }, 250)

    return () => {
      active = false
      window.clearTimeout(timer)
    }
  }, [attempt, categoryPage, filters])

  const handleFilterChange = useCallback((event) => {
    const { name, value } = event.target
    setFilters((current) => ({
      ...current,
      [name]: value,
      ...(name === 'category' ? { breed: '' } : {}),
      page: 1,
    }))
  }, [])

  const clearFilters = () => {
    setFilters(readInitialFilters(new URLSearchParams(), initialCategory))
  }

  const title = categoryPage && initialCategory
    ? `${initialCategory} livestock`
    : 'Find your next animal'

  return (
    <div className="page-shell browse-page">
      <header className="page-heading browse-heading">
        <div>
          <p className="section-kicker">FarmTrade marketplace</p>
          <h1>{title}</h1>
          <p>Compare available livestock by type, breed, price, age, weight and location.</p>
        </div>
      </header>

      <div className="browse-search">
        <SearchBar
          searchTerm={filters.search}
          setSearchTerm={(value) => setFilters((current) => ({ ...current, search: value, page: 1 }))}
          onSubmit={() => setFilters((current) => ({ ...current, page: 1 }))}
        />
      </div>

      <div className="browse-mobile-controls">
        <Button
          type="button"
          variant="secondary"
          aria-expanded={filtersOpen}
          aria-controls="browse-filters"
          onClick={() => setFiltersOpen((open) => !open)}
        >
          <SlidersHorizontal size={17} aria-hidden="true" />
          {filtersOpen ? 'Hide filters' : 'Filters'}
        </Button>
      </div>

      <div className="browse-layout">
        <div id="browse-filters">
          <FilterSidebar
            filters={filters}
            onChange={handleFilterChange}
            categories={categories}
            sellers={sellers}
            onClear={clearFilters}
            isOpen={filtersOpen}
          />
        </div>

        <section className="browse-results" aria-label="Livestock results" aria-busy={loading}>
          <div className="results-toolbar">
            <p>{loading ? 'Loading listings…' : `${total} ${total === 1 ? 'listing' : 'listings'} found`}</p>
            <div className="results-controls">
              <label className="sort-control" htmlFor="listing-sort">
                <span>Sort by</span>
                <select id="listing-sort" name="sort" value={filters.sort} onChange={handleFilterChange}>
                  <option value="newest">Newest</option>
                  <option value="price_asc">Price: low to high</option>
                  <option value="price_desc">Price: high to low</option>
                  <option value="age_asc">Youngest first</option>
                  <option value="weight_asc">Lightest first</option>
                  <option value="weight_desc">Heaviest first</option>
                  <option value="title_asc">Name</option>
                </select>
              </label>
              <div className="view-switch" role="group" aria-label="Listing view">
                <button type="button" className={view === 'grid' ? 'is-selected' : ''} aria-label="Grid view" aria-pressed={view === 'grid'} onClick={() => setView('grid')}>
                  <LayoutGrid size={18} aria-hidden="true" />
                </button>
                <button type="button" className={view === 'list' ? 'is-selected' : ''} aria-label="List view" aria-pressed={view === 'list'} onClick={() => setView('list')}>
                  <List size={18} aria-hidden="true" />
                </button>
              </div>
            </div>
          </div>
          {optionsError && <p className="browse-options-error" role="status">{optionsError}</p>}
          {loading ? (
            <LoadingSkeleton count={6} />
          ) : error ? (
            <ErrorState description={error} onRetry={() => setAttempt((current) => current + 1)} />
          ) : animals.length === 0 ? (
            <EmptyState
              title="No listings found"
              description="Try adjusting your filters or clear them to see all available livestock."
              action={<Button type="button" variant="secondary" onClick={clearFilters}>Clear filters</Button>}
            />
          ) : (
            <>
              <div className={`listing-grid browse-listing-grid${view === 'list' ? ' is-list-view' : ''}`}>
                {animals.map((animal) => (
                  <ListingCard key={animal._id} animal={animal} favorites={favorites} setFavorites={setFavorites} view={view} />
                ))}
              </div>
              <Pagination page={filters.page} pageSize={pageSize} total={total} onPageChange={(page) => setFilters((current) => ({ ...current, page }))} />
            </>
          )}
        </section>
      </div>
      {categoryPage && <Link className="browse-all-categories" to="/#categories">Browse all categories</Link>}
    </div>
  )
}

export default Browse
