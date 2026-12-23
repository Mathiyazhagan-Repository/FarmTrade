import { SlidersHorizontal, X } from 'lucide-react'
import FormField from './FormField'
import Button from './Button'

const FilterSidebar = ({ filters, onChange, categories, sellers, onClear, onClose, isOpen }) => {
  const selectedCategory = categories.find((category) => (
    category.name.toLowerCase() === filters.category.toLowerCase()
  ))

  return (
    <aside
      className={`filter-sidebar${isOpen ? ' is-open' : ''}`}
      aria-label="Listing filters"
      aria-labelledby="listing-filters-title"
      aria-modal={isOpen || undefined}
      role={isOpen ? 'dialog' : undefined}
    >
      <div className="filter-heading">
        <h2 id="listing-filters-title"><SlidersHorizontal size={19} aria-hidden="true" /> Filters</h2>
        {isOpen && (
          <Button type="button" variant="ghost" className="filter-close" onClick={onClose} aria-label="Close filters">
            <X size={18} aria-hidden="true" />
          </Button>
        )}
        <Button type="button" variant="ghost" className="filter-clear" onClick={onClear}>Clear all</Button>
      </div>

      <FormField id="animal-category" label="Animal type">
        <select id="animal-category" name="category" className="form-control" value={filters.category} onChange={onChange}>
          <option value="">All animal types</option>
          {categories.map((category) => <option value={category.name} key={category._id}>{category.name}</option>)}
        </select>
      </FormField>

      {selectedCategory?.subcategories?.length > 0 && (
        <FormField id="animal-subcategory" label="Subcategory">
          <select
            id="animal-subcategory"
            name="subcategory"
            className="form-control"
            value={filters.subcategory}
            onChange={onChange}
          >
            <option value="">All subcategories</option>
            {selectedCategory.subcategories.map((subcategory) => (
              <option value={subcategory} key={subcategory}>{subcategory}</option>
            ))}
          </select>
        </FormField>
      )}

      <FormField id="animal-breed" label="Breed">
        <input
          id="animal-breed"
          name="breed"
          className="form-control"
          list="browse-breeds"
          value={filters.breed}
          onChange={onChange}
          placeholder="Any breed"
        />
        <datalist id="browse-breeds">
          {(selectedCategory?.breeds || []).map((breed) => <option value={breed} key={breed} />)}
        </datalist>
      </FormField>

      <fieldset className="filter-price">
        <legend>Price (INR)</legend>
        <div className="filter-price-inputs">
          <FormField id="minimum-price" label="Minimum price">
            <input id="minimum-price" name="minPrice" className="form-control" type="number" min="0" inputMode="numeric" placeholder="₹ Min" value={filters.minPrice} onChange={onChange} />
          </FormField>
          <FormField id="maximum-price" label="Maximum price">
            <input id="maximum-price" name="maxPrice" className="form-control" type="number" min="0" inputMode="numeric" placeholder="₹ Max" value={filters.maxPrice} onChange={onChange} />
          </FormField>
        </div>
      </fieldset>

      <fieldset className="filter-price">
        <legend>Age in months</legend>
        <div className="filter-price-inputs">
          <FormField id="minimum-age" label="Minimum age">
            <input id="minimum-age" name="minAgeMonths" className="form-control" type="number" min="0" max="1200" inputMode="numeric" placeholder="Min" value={filters.minAgeMonths} onChange={onChange} />
          </FormField>
          <FormField id="maximum-age" label="Maximum age">
            <input id="maximum-age" name="maxAgeMonths" className="form-control" type="number" min="0" max="1200" inputMode="numeric" placeholder="Max" value={filters.maxAgeMonths} onChange={onChange} />
          </FormField>
        </div>
      </fieldset>

      <FormField id="animal-gender" label="Gender">
        <select id="animal-gender" name="gender" className="form-control" value={filters.gender} onChange={onChange}>
          <option value="">Any gender</option>
          <option value="female">Female</option>
          <option value="male">Male</option>
          <option value="pair">Pair</option>
          <option value="unspecified">Not specified</option>
        </select>
      </FormField>

      <fieldset className="filter-price">
        <legend>Weight (kg)</legend>
        <div className="filter-price-inputs">
          <FormField id="minimum-weight" label="Minimum weight">
            <input id="minimum-weight" name="minWeight" className="form-control" type="number" min="0" step="0.1" inputMode="decimal" placeholder="Min" value={filters.minWeight} onChange={onChange} />
          </FormField>
          <FormField id="maximum-weight" label="Maximum weight">
            <input id="maximum-weight" name="maxWeight" className="form-control" type="number" min="0" step="0.1" inputMode="decimal" placeholder="Max" value={filters.maxWeight} onChange={onChange} />
          </FormField>
        </div>
      </fieldset>

      <FormField id="listing-location" label="Location">
        <input id="listing-location" name="location" className="form-control" type="search" placeholder="City or district" value={filters.location} onChange={onChange} />
      </FormField>

      <FormField id="listing-seller" label="Seller">
        <select id="listing-seller" name="seller" className="form-control" value={filters.seller} onChange={onChange}>
          <option value="">Any seller</option>
          {sellers.map((seller) => (
            <option value={seller._id} key={seller._id}>
              {seller.sellerApplication?.businessName || seller.name}
            </option>
          ))}
        </select>
      </FormField>

      <FormField id="listing-availability" label="Availability">
        <select id="listing-availability" name="availability" className="form-control" value={filters.availability} onChange={onChange}>
          <option value="available">Available</option>
          <option value="reserved">Reserved</option>
          <option value="sold">Sold</option>
          <option value="all">Any status</option>
        </select>
      </FormField>
    </aside>
  )
}

export default FilterSidebar
