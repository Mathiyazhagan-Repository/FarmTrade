import FormField from '../UI/FormField'

const AnimalFormFields = ({
  formData,
  onChange,
  categories,
  sellers,
  photos,
  onPhotosChange,
  requirePhoto = false,
}) => {
  const selectedCategory = categories.find((category) => category.name === formData.category)

  return (
    <>
      <FormField id="title" label="Listing title">
        <input className="form-control" id="title" name="title" maxLength={120} value={formData.title} onChange={onChange} required />
      </FormField>
      <FormField id="category" label="Animal type">
        <select className="form-control" id="category" name="category" value={formData.category} onChange={onChange} required>
          <option value="">Select an animal</option>
          {!categories.some((category) => category.name === formData.category) && formData.category && (
            <option value={formData.category}>{formData.category} (existing listing)</option>
          )}
          {categories.map((category) => <option value={category.name} key={category._id}>{category.name}</option>)}
        </select>
      </FormField>
      <FormField id="breed" label="Breed" hint="Choose a listed breed or enter another name.">
        <input
          className="form-control"
          id="breed"
          name="breed"
          list="animal-breeds"
          maxLength={100}
          value={formData.breed || ''}
          onChange={onChange}
        />
        <datalist id="animal-breeds">
          {(selectedCategory?.breeds || []).map((breed) => <option value={breed} key={breed} />)}
        </datalist>
      </FormField>
      <FormField id="age" label="Age">
        <input className="form-control" id="age" name="age" maxLength={50} placeholder="For example, 2 years" value={formData.age} onChange={onChange} required />
      </FormField>
      <FormField id="ageMonths" label="Exact age in months" hint="Optional; improves age filtering.">
        <input className="form-control" id="ageMonths" name="ageMonths" type="number" min="0" max="1200" inputMode="numeric" value={formData.ageMonths ?? ''} onChange={onChange} />
      </FormField>
      <FormField id="gender" label="Gender">
        <select className="form-control" id="gender" name="gender" value={formData.gender || 'unspecified'} onChange={onChange}>
          <option value="unspecified">Not specified</option>
          <option value="female">Female</option>
          <option value="male">Male</option>
          <option value="pair">Pair</option>
        </select>
      </FormField>
      <FormField id="weightKg" label="Weight (kg)" hint="Optional.">
        <input className="form-control" id="weightKg" name="weightKg" type="number" min="0" max="100000" step="0.1" inputMode="decimal" value={formData.weightKg ?? ''} onChange={onChange} />
      </FormField>
      <FormField id="price" label="Price (INR)">
        <input className="form-control" id="price" name="price" type="number" min="1" max="1000000000" inputMode="numeric" value={formData.price} onChange={onChange} required />
      </FormField>
      <FormField id="location" label="Location">
        <input className="form-control" id="location" name="location" maxLength={120} value={formData.location} onChange={onChange} required />
      </FormField>
      <FormField id="availability" label="Availability">
        <select className="form-control" id="availability" name="availability" value={formData.availability || 'available'} onChange={onChange}>
          <option value="available">Available</option>
          <option value="reserved">Reserved</option>
          <option value="sold">Sold</option>
          <option value="inactive">Inactive</option>
        </select>
      </FormField>
      <FormField id="seller" label="Seller" hint="Leave unassigned if this listing is not owned by an approved FarmTrade seller.">
        <select className="form-control" id="seller" name="seller" value={formData.seller || ''} onChange={onChange}>
          <option value="">Unassigned</option>
          {sellers.map((seller) => (
            <option value={seller._id} key={seller._id}>
              {seller.sellerApplication?.businessName || seller.name}
            </option>
          ))}
        </select>
      </FormField>
      <div className="form-grid-full">
        <FormField id="images" label="Listing photos" hint="Upload up to five JPEG, PNG, WebP, or GIF images. Each file can be up to 5 MB.">
          <input
            className="form-control"
            id="images"
            name="images"
            type="file"
            accept="image/jpeg,image/png,image/webp,image/gif"
            multiple
            required={requirePhoto}
            onChange={(event) => onPhotosChange([...event.target.files])}
          />
          {photos.length > 0 && <p className="form-hint">{photos.length} new {photos.length === 1 ? 'photo' : 'photos'} selected.</p>}
        </FormField>
      </div>
      <div className="form-grid-full">
        <FormField id="description" label="Description">
          <textarea className="form-control" id="description" name="description" value={formData.description || ''} onChange={onChange} maxLength={2000} />
        </FormField>
      </div>
      <FormField id="healthDetails" label="Health details" hint="Optional. Share only information you can support.">
        <textarea className="form-control" id="healthDetails" name="healthDetails" value={formData.healthDetails || ''} onChange={onChange} maxLength={1000} />
      </FormField>
      <FormField id="vaccinationDetails" label="Vaccination details" hint="Optional.">
        <textarea className="form-control" id="vaccinationDetails" name="vaccinationDetails" value={formData.vaccinationDetails || ''} onChange={onChange} maxLength={1000} />
      </FormField>
      <label className="featured-listing-toggle">
        <input type="checkbox" name="isFeatured" checked={Boolean(formData.isFeatured)} onChange={onChange} />
        <span>Feature this listing on the marketplace home page</span>
      </label>
    </>
  )
}

export default AnimalFormFields
