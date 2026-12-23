import { useCallback, useEffect, useRef, useState } from 'react'
import { LayoutGrid, List, SlidersHorizontal, X } from 'lucide-react'
import { Link, useSearchParams } from 'react-router-dom'
import api from '../../Services/api'
import getAvailableAnimals from '../../Services/animalListings'
import deriveMarketplaceCategories from '../../Utils/deriveMarketplaceCategories'
import isLegacyAnimalRouteError from '../../Utils/isLegacyAnimalRouteError'
import ListingCard from '../../Components/ListingCard/ListingCard'
import SearchBar from '../../Components/SearchBar/SearchBar'
import FilterSidebar from '../../Components/UI/FilterSidebar'
import Pagination from '../../Components/UI/Pagination'
import Button from '../../Components/UI/Button'
import { EmptyState, ErrorState, LoadingSkeleton } from '../../Components/UI/Feedback'

const pageSize = 12

const readInitialFilters = (searchParams, initialCategory) => {
  const search = searchParams.get('search') || ''
  const requestedSort = searchParams.get('sort') || 'newest'

  return {
    search,
    category: initialCategory || searchParams.get('category') || '',
    subcategory: searchParams.get('subcategory') || '',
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
    sort: requestedSort === 'relevant' && !search.trim() ? 'newest' : requestedSort,
    page: Math.max(1, Number(searchParams.get('page')) || 1),
  }
}

const Browse = ({ favorites, onToggleFavorite, initialCategory = '', categoryPage = false }) => {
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
  const filterToggleRef = useRef(null)

  const closeFilters = useCallback(() => {
    setFiltersOpen(false)
    window.requestAnimationFrame(() => filterToggleRef.current?.focus())
  }, [])

  useEffect(() => {
    let active = true
    const loadFilterOptions = async () => {
      const [categoryResult, sellerResult] = await Promise.allSettled([
        api.get('/api/animals/categories'),
        api.get('/api/sellers', { params: { limit: 50 } }),
      ])
      if (!active) return
      const errors = []
      if (categoryResult.status === 'fulfilled') {
        setCategories(categoryResult.value.data.data)
      } else if (isLegacyAnimalRouteError(categoryResult.reason)) {
        try {
          const categoryResponse = await api.get('/api/categories')
          if (!active) return
          setCategories(categoryResponse.data.data)
        } catch (fallbackError) {
          if (isLegacyAnimalRouteError(fallbackError)) {
            try {
              const listingsResponse = await api.get('/animals', { params: { limit: 50 } })
              if (!active) return
              setCategories(deriveMarketplaceCategories(listingsResponse.data.data))
            } catch (listingsError) {
              console.error('Category filter options could not be loaded:', listingsError)
              errors.push('Category filters could not be loaded.')
            }
          } else {
            console.error('Category filter options could not be loaded:', fallbackError)
            errors.push('Category filters could not be loaded.')
          }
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
    if (!filtersOpen) return undefined

    const previousOverflow = document.body.style.overflow
    document.body.style.overflow = 'hidden'
    const dialog = document.querySelector('#browse-filters [role="dialog"]')
    const getFocusableElements = () => [...(dialog?.querySelectorAll(
      'button:not(:disabled), input:not(:disabled), select:not(:disabled), [href], [tabindex]:not([tabindex="-1"])'
    ) || [])]
    getFocusableElements()[0]?.focus()

    const handleKeyDown = (event) => {
      if (event.key === 'Escape') {
        event.preventDefault()
        closeFilters()
        return
      }

      if (event.key !== 'Tab') return
      const focusableElements = getFocusableElements()
      if (!focusableElements.length) return
      const firstElement = focusableElements[0]
      const lastElement = focusableElements[focusableElements.length - 1]

      if (event.shiftKey && document.activeElement === firstElement) {
        event.preventDefault()
        lastElement.focus()
      } else if (!event.shiftKey && document.activeElement === lastElement) {
        event.preventDefault()
        firstElement.focus()
      }
    }

    document.addEventListener('keydown', handleKeyDown)
    return () => {
      document.removeEventListener('keydown', handleKeyDown)
      document.body.style.overflow = previousOverflow
    }
  }, [closeFilters, filtersOpen])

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
        const response = await getAvailableAnimals(params)
        if (!active) return
        const responseAnimals = response.data.data
        const responseTotal = response.data.total ?? response.data.count

        const visibleAnimals = responseAnimals.filter((animal) => (
          (!filters.category || animal.category?.toLowerCase() === filters.category.toLowerCase()) &&
          (!filters.subcategory || animal.subcategory?.toLowerCase() === filters.subcategory.toLowerCase())
        ))
        const marketplaceFiltersWereIgnored = visibleAnimals.length !== responseAnimals.length
        setAnimals(visibleAnimals)
        setTotal(marketplaceFiltersWereIgnored ? visibleAnimals.length : responseTotal)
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
      ...(name === 'category' ? { breed: '', subcategory: '' } : {}),
      page: 1,
    }))
  }, [])

  const clearFilter = (name) => {
    const defaults = readInitialFilters(new URLSearchParams(), initialCategory)
    const resetRanges = {
      priceRange: { minPrice: '', maxPrice: '' },
      ageRange: { minAgeMonths: '', maxAgeMonths: '' },
      weightRange: { minWeight: '', maxWeight: '' },
    }
    const resetRange = resetRanges[name]
    setFilters((current) => ({
      ...current,
      ...(resetRange || { [name]: defaults[name] }),
      ...(name === 'category' ? { breed: '', subcategory: '' } : {}),
      ...(name === 'search' && current.sort === 'relevant' ? { sort: 'newest' } : {}),
      page: 1,
    }))
  }

  const clearFilters = () => {
    setFilters(readInitialFilters(new URLSearchParams(), initialCategory))
  }

  const activeFilters = [
    filters.search && { name: 'search', label: `Search: ${filters.search}` },
    !categoryPage && filters.category && { name: 'category', label: `Type: ${filters.category}` },
    filters.subcategory && { name: 'subcategory', label: `Subcategory: ${filters.subcategory}` },
    filters.breed && { name: 'breed', label: `Breed: ${filters.breed}` },
    (filters.minPrice || filters.maxPrice) && {
      name: filters.minPrice && filters.maxPrice ? 'priceRange' : filters.minPrice ? 'minPrice' : 'maxPrice',
      label: `Price: ${filters.minPrice ? `₹${filters.minPrice}` : 'Any'} – ${filters.maxPrice ? `₹${filters.maxPrice}` : 'Any'}`,
    },
    filters.location && { name: 'location', label: `Location: ${filters.location}` },
    (filters.minAgeMonths || filters.maxAgeMonths) && {
      name: filters.minAgeMonths && filters.maxAgeMonths ? 'ageRange' : filters.minAgeMonths ? 'minAgeMonths' : 'maxAgeMonths',
      label: `Age: ${filters.minAgeMonths || 'Any'} – ${filters.maxAgeMonths || 'Any'} months`,
    },
    filters.gender && { name: 'gender', label: `Gender: ${filters.gender}` },
    (filters.minWeight || filters.maxWeight) && {
      name: filters.minWeight && filters.maxWeight ? 'weightRange' : filters.minWeight ? 'minWeight' : 'maxWeight',
      label: `Weight: ${filters.minWeight || 'Any'} – ${filters.maxWeight || 'Any'} kg`,
    },
    filters.availability !== 'available' && {
      name: 'availability',
      label: `Availability: ${filters.availability === 'all' ? 'Any status' : filters.availability}`,
    },
    filters.seller && {
      name: 'seller',
      label: `Seller: ${sellers.find((seller) => seller._id === filters.seller)?.sellerApplication?.businessName || 'Selected seller'}`,
    },
  ].filter(Boolean)

  const searchSuggestions = [...new Set([
    ...categories.flatMap((category) => [
      category.name,
      ...(category.subcategories || []),
      ...(category.breeds || []),
    ]),
    ...animals.flatMap((animal) => [
      animal.title,
      animal.category,
      animal.subcategory,
      animal.breed,
      animal.location,
    ]),
  ].filter((value) => typeof value === 'string' && value.trim()).map((value) => value.trim()))].slice(0, 40)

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
          suggestions={searchSuggestions}
          setSearchTerm={(value) => setFilters((current) => ({
            ...current,
            search: value,
            ...(value.trim() || current.sort !== 'relevant' ? {} : { sort: 'newest' }),
            page: 1,
          }))}
          onSubmit={() => setFilters((current) => ({ ...current, page: 1 }))}
        />
      </div>

      <div className="browse-mobile-controls">
        <Button
          type="button"
          variant="secondary"
          ref={filterToggleRef}
          aria-expanded={filtersOpen}
          aria-controls="browse-filters"
          onClick={() => (filtersOpen ? closeFilters() : setFiltersOpen(true))}
        >
          <SlidersHorizontal size={17} aria-hidden="true" />
          Filters
          {activeFilters.length > 0 && <span className="filter-count">{activeFilters.length}</span>}
        </Button>
      </div>

      <div className="browse-layout">
        <div
          id="browse-filters"
          className={`browse-filter-layer${filtersOpen ? ' is-open' : ''}`}
          onClick={(event) => {
            if (event.target === event.currentTarget) closeFilters()
          }}
        >
          <FilterSidebar
            filters={filters}
            onChange={handleFilterChange}
            categories={categories}
            sellers={sellers}
            onClear={clearFilters}
            isOpen={filtersOpen}
            onClose={closeFilters}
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
                  <option value="oldest">Oldest</option>
                  {filters.search.trim() && <option value="relevant">Most relevant</option>}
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
          {activeFilters.length > 0 && (
            <div className="active-filters" aria-label="Active filters">
              <span className="active-filters-label">Showing:</span>
              {activeFilters.map((filter) => (
                <button
                  type="button"
                  className="active-filter-chip"
                  key={filter.name}
                  onClick={() => clearFilter(filter.name)}
                  aria-label={`Remove ${filter.label} filter`}
                >
                  {filter.label}
                  <X size={14} aria-hidden="true" />
                </button>
              ))}
              <button type="button" className="active-filters-clear" onClick={clearFilters}>Clear all</button>
            </div>
          )}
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
                  <ListingCard key={animal._id} animal={animal} favorites={favorites} onToggleFavorite={onToggleFavorite} view={view} />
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
