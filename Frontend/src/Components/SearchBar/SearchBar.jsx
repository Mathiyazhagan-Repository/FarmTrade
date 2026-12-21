import { Search, X } from 'lucide-react'

const SearchBar = ({ searchTerm, setSearchTerm, placeholder = 'Search animals, breeds or locations' }) => {
  return (
    <div className="search-control">
      <Search size={20} aria-hidden="true" />
      <label className="sr-only" htmlFor="marketplace-search">Search livestock</label>
      <input
        id="marketplace-search"
        name="search"
        type="search"
        value={searchTerm}
        onChange={(event) => setSearchTerm(event.target.value)}
        placeholder={placeholder}
        autoComplete="off"
      />
      {searchTerm && (
        <button type="button" className="icon-button search-clear" onClick={() => setSearchTerm('')} aria-label="Clear search">
          <X size={18} aria-hidden="true" />
        </button>
      )}
    </div>
  )
}

export default SearchBar
