import { SlidersHorizontal } from 'lucide-react'
import FormField from './FormField'
import Button from './Button'

const FilterSidebar = ({
  category,
  setCategory,
  categories,
  minPrice,
  setMinPrice,
  maxPrice,
  setMaxPrice,
  location,
  setLocation,
  onClear,
}) => (
  <aside className="filter-sidebar" aria-label="Listing filters">
    <div className="filter-heading">
      <h2><SlidersHorizontal size={19} aria-hidden="true" /> Filters</h2>
      <Button variant="ghost" className="filter-clear" onClick={onClear}>Clear all</Button>
    </div>

    <FormField id="animal-category" label="Animal type">
      <select id="animal-category" name="category" className="form-control" value={category} onChange={(event) => setCategory(event.target.value)}>
        {categories.map((item) => <option value={item} key={item}>{item}</option>)}
      </select>
    </FormField>

    <fieldset className="filter-price">
      <legend>Price range</legend>
      <div className="filter-price-inputs">
        <FormField id="minimum-price" label="Minimum price">
          <input id="minimum-price" name="minimumPrice" className="form-control" type="number" min="0" inputMode="numeric" placeholder="₹ Min" value={minPrice} onChange={(event) => setMinPrice(event.target.value)} />
        </FormField>
        <FormField id="maximum-price" label="Maximum price">
          <input id="maximum-price" name="maximumPrice" className="form-control" type="number" min="0" inputMode="numeric" placeholder="₹ Max" value={maxPrice} onChange={(event) => setMaxPrice(event.target.value)} />
        </FormField>
      </div>
    </fieldset>

    <FormField id="listing-location" label="Location">
      <input id="listing-location" name="location" className="form-control" type="search" placeholder="City or district" value={location} onChange={(event) => setLocation(event.target.value)} />
    </FormField>
  </aside>
)

export default FilterSidebar
