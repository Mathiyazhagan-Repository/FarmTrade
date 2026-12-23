import { Search, X } from 'lucide-react'

const SearchBar = ({
  searchTerm,
  setSearchTerm,
  onSubmit,
  placeholder = 'Search animals, breeds or locations…',
  suggestions = [],
}) => {
  return (
    <form
      className="search-control"
      role="search"
      onSubmit={(event) => {
        event.preventDefault()
        onSubmit?.()
      }}
    >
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
        aria-autocomplete={suggestions.length ? 'list' : undefined}
        list={suggestions.length ? 'marketplace-search-suggestions' : undefined}
        maxLength={100}
      />
      {suggestions.length > 0 && (
        <datalist id="marketplace-search-suggestions">
          {suggestions.map((suggestion) => <option value={suggestion} key={suggestion} />)}
        </datalist>
      )}
      {searchTerm && (
        <button type="button" className="icon-button search-clear" onClick={() => setSearchTerm('')} aria-label="Clear search">
          <X size={18} aria-hidden="true" />
        </button>
      )}
      <button type="submit" className="search-submit" aria-label="Search listings">
        <Search size={18} aria-hidden="true" />
        <span>Search</span>
      </button>
    </form>
  )
}

export default SearchBar
