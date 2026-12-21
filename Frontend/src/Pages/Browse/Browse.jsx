import { useCallback, useEffect, useState } from 'react'
import { Link } from 'react-router-dom'
import api from '../../Services/api'
import ListingCard from '../../Components/ListingCard/ListingCard'
import SearchBar from '../../Components/SearchBar/SearchBar'
import FilterSidebar from '../../Components/UI/FilterSidebar'
import Pagination from '../../Components/UI/Pagination'
import { EmptyState, ErrorState, LoadingSkeleton } from '../../Components/UI/Feedback'

const animalCategories = ['All', 'Cow', 'Goat', 'Hen', 'Pig']
const pageSize = 6

const Browse = ({ favorites, setFavorites }) => {
  const [animals, setAnimals] = useState([])
  const [search, setSearch] = useState('')
  const [category, setCategory] = useState('All')
  const [minPrice, setMinPrice] = useState('')
  const [maxPrice, setMaxPrice] = useState('')
  const [location, setLocation] = useState('')
  const [page, setPage] = useState(1)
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

  const updateFilter = (setter) => (value) => {
    setter(value)
    setPage(1)
  }

  const clearFilters = () => {
    setSearch('')
    setCategory('All')
    setMinPrice('')
    setMaxPrice('')
    setLocation('')
    setPage(1)
  }

  const normalizedSearch = search.trim().toLowerCase()
  const normalizedLocation = location.trim().toLowerCase()
  const filteredAnimals = animals.filter((animal) => {
    const matchesCategory = category === 'All' || animal.category === category
    const matchesSearch = !normalizedSearch || [animal.title, animal.category, animal.location]
      .some((value) => value?.toLowerCase().includes(normalizedSearch))
    const matchesLocation = !normalizedLocation || animal.location?.toLowerCase().includes(normalizedLocation)
    const price = Number(animal.price)
    const matchesMin = minPrice === '' || price >= Number(minPrice)
    const matchesMax = maxPrice === '' || price <= Number(maxPrice)
    return matchesCategory && matchesSearch && matchesLocation && matchesMin && matchesMax
  })
  const pageItems = filteredAnimals.slice((page - 1) * pageSize, page * pageSize)

  return (
    <div className="page-shell browse-page">
      <header className="page-heading browse-heading">
        <div>
          <p className="section-kicker">FarmTrade marketplace</p>
          <h1>Find your next animal</h1>
          <p>Compare livestock listings by type, price and location.</p>
        </div>
      </header>

      <div className="browse-search">
        <SearchBar searchTerm={search} setSearchTerm={updateFilter(setSearch)} />
      </div>

      <div className="browse-layout">
        <FilterSidebar
          category={category}
          setCategory={updateFilter(setCategory)}
          categories={animalCategories}
          minPrice={minPrice}
          setMinPrice={updateFilter(setMinPrice)}
          maxPrice={maxPrice}
          setMaxPrice={updateFilter(setMaxPrice)}
          location={location}
          setLocation={updateFilter(setLocation)}
          onClear={clearFilters}
        />

        <section className="browse-results" aria-label="Livestock results">
          {!loading && !error && (
            <div className="results-toolbar">
              <p>{filteredAnimals.length} {filteredAnimals.length === 1 ? 'listing' : 'listings'} found</p>
              <Link to="/#categories" className="results-category-link">Browse categories</Link>
            </div>
          )}
          {loading ? (
            <LoadingSkeleton count={6} />
          ) : error ? (
            <ErrorState description={error} onRetry={fetchAnimals} />
          ) : pageItems.length === 0 ? (
            <EmptyState
              title="No listings found"
              description="Try adjusting your search or clearing one of the filters."
            />
          ) : (
            <>
              <div className="listing-grid browse-listing-grid">
                {pageItems.map((animal) => (
                  <ListingCard key={animal._id} animal={animal} favorites={favorites} setFavorites={setFavorites} />
                ))}
              </div>
              <Pagination page={page} pageSize={pageSize} total={filteredAnimals.length} onPageChange={setPage} />
            </>
          )}
        </section>
      </div>
    </div>
  )
}

export default Browse
