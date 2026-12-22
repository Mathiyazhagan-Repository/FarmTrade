import { useEffect, useMemo, useState } from 'react'
import { ArrowLeft, Check, ImagePlus, MapPin, Star, X } from 'lucide-react'
import { Link, useNavigate, useParams } from 'react-router-dom'
import api from '../../Services/api'
import Button from '../../Components/UI/Button'
import DashboardHeader from '../../Components/UI/DashboardHeader'
import DashboardSidebar from '../../Components/UI/DashboardSidebar'
import FormField from '../../Components/UI/FormField'
import { ErrorState } from '../../Components/UI/Feedback'
import formatCurrency from '../../Utils/formatCurrency'

const emptyListing = {
  title: '',
  category: '',
  breed: '',
  color: '',
  description: '',
  age: '',
  ageMonths: '',
  gender: 'unspecified',
  weightKg: '',
  healthDetails: '',
  vaccinationDetails: '',
  price: '',
  priceNegotiable: false,
  state: '',
  district: '',
  cityOrVillage: '',
  pickupLocation: '',
  location: '',
  availability: 'available',
}

const imageSource = (image) => image?.startsWith('http')
  ? image
  : `${import.meta.env.VITE_API_URL || ''}${image || ''}`

const asListingFormData = (animal) => ({
  title: animal.title || '',
  category: animal.category || '',
  breed: animal.breed || '',
  color: animal.color || '',
  description: animal.description || '',
  age: animal.age || '',
  ageMonths: animal.ageMonths ?? '',
  gender: animal.gender || 'unspecified',
  weightKg: animal.weightKg ?? '',
  healthDetails: animal.healthDetails || '',
  vaccinationDetails: animal.vaccinationDetails || '',
  price: animal.price ?? '',
  priceNegotiable: Boolean(animal.priceNegotiable),
  state: animal.state || '',
  district: animal.district || '',
  cityOrVillage: animal.cityOrVillage || '',
  pickupLocation: animal.pickupLocation || '',
  location: animal.location || '',
  availability: animal.availability || 'available',
})

const SellerListingForm = () => {
  const { id } = useParams()
  const navigate = useNavigate()
  const editing = Boolean(id)
  const [formData, setFormData] = useState(emptyListing)
  const [categories, setCategories] = useState([])
  const [existingImages, setExistingImages] = useState([])
  const [photos, setPhotos] = useState([])
  const [primaryImageIndex, setPrimaryImageIndex] = useState(0)
  const [loading, setLoading] = useState(editing)
  const [loadingCategories, setLoadingCategories] = useState(true)
  const [saving, setSaving] = useState(false)
  const [error, setError] = useState('')

  const photoPreviewUrls = useMemo(
    () => photos.map((photo) => URL.createObjectURL(photo)),
    [photos],
  )

  useEffect(() => () => {
    photoPreviewUrls.forEach((url) => URL.revokeObjectURL(url))
  }, [photoPreviewUrls])

  useEffect(() => {
    let active = true
    const requests = [api.get('/api/categories')]
    if (editing) requests.push(api.get(`/animals/seller/${id}`))

    Promise.all(requests).then(([categoryResponse, animalResponse]) => {
      if (!active) return
      setCategories(categoryResponse.data.data)
      if (animalResponse) {
        const animal = animalResponse.data.data
        const images = [...new Set([...(animal.images || []), animal.image].filter(Boolean))]
        setFormData(asListingFormData(animal))
        setExistingImages(images)
        setPrimaryImageIndex(Math.max(0, images.indexOf(animal.image)))
      }
    }).catch((requestError) => {
      if (active) setError(requestError.response?.data?.message || 'Listing details could not be loaded.')
    }).finally(() => {
      if (active) {
        setLoading(false)
        setLoadingCategories(false)
      }
    })

    return () => { active = false }
  }, [editing, id])

  const gallery = [
    ...existingImages.map((url) => ({ url: imageSource(url), existing: true })),
    ...photoPreviewUrls.map((url) => ({ url, existing: false })),
  ]

  const handleChange = (event) => {
    const { name, value, checked, type } = event.target
    setFormData((current) => ({
      ...current,
      [name]: type === 'checkbox' ? checked : value,
    }))
  }

  const handlePhotosChange = (event) => {
    const selected = [...event.target.files]
    event.target.value = ''
    const nextCount = existingImages.length + photos.length + selected.length
    if (nextCount > 5) {
      setError('A listing can have up to five photos.')
      return
    }
    if (selected.some((photo) => photo.size > 5 * 1024 * 1024)) {
      setError('Each photo must be 5 MB or smaller.')
      return
    }
    if (selected.some((photo) => !['image/jpeg', 'image/png', 'image/webp', 'image/gif'].includes(photo.type))) {
      setError('Choose JPEG, PNG, WebP, or GIF photos.')
      return
    }
    setPhotos((current) => [...current, ...selected])
    setError('')
  }

  const removePhoto = (index) => {
    if (index < existingImages.length) {
      setExistingImages((current) => current.filter((_, photoIndex) => photoIndex !== index))
    } else {
      const newPhotoIndex = index - existingImages.length
      setPhotos((current) => current.filter((_, photoIndex) => photoIndex !== newPhotoIndex))
    }
    setPrimaryImageIndex((current) => {
      if (current === index) return 0
      return current > index ? current - 1 : current
    })
  }

  const handleSubmit = async (event) => {
    event.preventDefault()
    if (gallery.length === 0 || gallery.length > 5) {
      setError('Add between one and five listing photos.')
      return
    }

    const data = new FormData()
    Object.entries(formData).forEach(([key, value]) => {
      if (key === 'location') return
      if (editing && !hasStructuredLocation && ['state', 'district', 'cityOrVillage'].includes(key)) return
      data.append(key, String(value))
    })
    data.append('existingImages', JSON.stringify(existingImages))
    data.append('primaryImageIndex', String(primaryImageIndex))
    photos.forEach((photo) => data.append('images', photo))

    try {
      setSaving(true)
      setError('')
      const response = editing
        ? await api.put(`/animals/seller/${id}`, data)
        : await api.post('/animals/seller', data)
      navigate('/seller/listings', {
        state: {
          notice: response.data.message || (editing ? 'Listing updated.' : 'Listing submitted for review.'),
          noticeType: response.data.cleanupWarning ? 'error' : 'success',
        },
      })
    } catch (requestError) {
      setError(requestError.response?.data?.message || 'The listing could not be saved.')
    } finally {
      setSaving(false)
    }
  }

  if (loading || loadingCategories) {
    return <div className="page-shell"><p role="status">Loading listing details…</p></div>
  }
  if (error && categories.length === 0) {
    return <div className="page-shell"><ErrorState title="Listing options unavailable" description={error} /></div>
  }

  const primaryImage = gallery[primaryImageIndex]
  const locationPreview = [formData.cityOrVillage, formData.district, formData.state]
    .filter(Boolean)
    .join(', ') || formData.location
  const hasStructuredLocation = [formData.state, formData.district, formData.cityOrVillage].some(Boolean)

  return (
    <div className="dashboard-shell">
      <DashboardSidebar role="seller" />
      <main className="dashboard-main seller-listing-form-page">
        <DashboardHeader
          title={editing ? 'Edit your listing' : 'Add livestock'}
          description="Share accurate details so buyers know what to expect."
          action={<Link to="/seller/listings"><ArrowLeft size={17} aria-hidden="true" /> My listings</Link>}
        />

        {editing && (
          <p className="listing-review-note">
            Saving changes sends this listing back for review before it appears in the marketplace.
          </p>
        )}

        <div className="seller-form-layout">
          <form className="seller-listing-form" onSubmit={handleSubmit}>
            <section className="seller-form-section" aria-labelledby="listing-basics-title">
              <div className="seller-form-section-heading">
                <div>
                  <h2 id="listing-basics-title">Listing details</h2>
                  <p>Start with the information buyers scan first.</p>
                </div>
              </div>
              <div className="form-grid">
                <FormField id="title" label="Listing title">
                  <input className="form-control" id="title" name="title" autoComplete="off" maxLength={120} value={formData.title} onChange={handleChange} required />
                </FormField>
                <FormField id="category" label="Animal type">
                  <select className="form-control" id="category" name="category" autoComplete="off" value={formData.category} onChange={handleChange} required>
                    <option value="">Select an animal</option>
                    {formData.category && !categories.some((category) => category.name === formData.category) && (
                      <option value={formData.category}>{formData.category} (existing listing)</option>
                    )}
                    {categories.map((category) => <option value={category.name} key={category._id}>{category.name}</option>)}
                  </select>
                </FormField>
                <FormField id="breed" label="Breed">
                  <input className="form-control" id="breed" name="breed" list="seller-animal-breeds" autoComplete="off" maxLength={100} value={formData.breed} onChange={handleChange} />
                  <datalist id="seller-animal-breeds">
                    {(categories.find((category) => category.name === formData.category)?.breeds || [])
                      .map((breed) => <option value={breed} key={breed} />)}
                  </datalist>
                </FormField>
                <FormField id="color" label="Color">
                  <input className="form-control" id="color" name="color" autoComplete="off" maxLength={80} value={formData.color} onChange={handleChange} />
                </FormField>
                <div className="form-grid-full">
                  <FormField id="description" label="Description" hint="Mention the animal’s background or traits buyers should know.">
                    <textarea className="form-control" id="description" name="description" autoComplete="off" maxLength={2000} value={formData.description} onChange={handleChange} />
                  </FormField>
                </div>
              </div>
            </section>

            <section className="seller-form-section" aria-labelledby="animal-details-title">
              <div className="seller-form-section-heading">
                <div>
                  <h2 id="animal-details-title">Animal information</h2>
                  <p>Include what you can verify. Leave optional details blank when unknown.</p>
                </div>
              </div>
              <div className="form-grid">
                <FormField id="age" label="Age">
                  <input className="form-control" id="age" name="age" autoComplete="off" maxLength={50} placeholder="For example, 2 years…" value={formData.age} onChange={handleChange} required />
                </FormField>
                <FormField id="ageMonths" label="Age in months" hint="Optional, used for marketplace filters.">
                  <input className="form-control" id="ageMonths" name="ageMonths" autoComplete="off" type="number" min="0" max="1200" inputMode="numeric" value={formData.ageMonths} onChange={handleChange} />
                </FormField>
                <FormField id="gender" label="Gender">
                  <select className="form-control" id="gender" name="gender" autoComplete="off" value={formData.gender} onChange={handleChange}>
                    <option value="unspecified">Not specified</option>
                    <option value="female">Female</option>
                    <option value="male">Male</option>
                    <option value="pair">Pair</option>
                  </select>
                </FormField>
                <FormField id="weightKg" label="Weight in kilograms">
                  <input className="form-control" id="weightKg" name="weightKg" autoComplete="off" type="number" min="0" max="100000" step="0.1" inputMode="decimal" value={formData.weightKg} onChange={handleChange} />
                </FormField>
                <div className="form-grid-full">
                  <FormField id="healthDetails" label="Health information" hint="Optional. Share details you can support.">
                    <textarea className="form-control" id="healthDetails" name="healthDetails" autoComplete="off" maxLength={1000} value={formData.healthDetails} onChange={handleChange} />
                  </FormField>
                </div>
                <div className="form-grid-full">
                  <FormField id="vaccinationDetails" label="Vaccination details" hint="Optional. Include dates when available.">
                    <textarea className="form-control" id="vaccinationDetails" name="vaccinationDetails" autoComplete="off" maxLength={1000} value={formData.vaccinationDetails} onChange={handleChange} />
                  </FormField>
                </div>
              </div>
            </section>

            <section className="seller-form-section" aria-labelledby="pricing-title">
              <div className="seller-form-section-heading">
                <div>
                  <h2 id="pricing-title">Price and availability</h2>
                  <p>Set a clear price and keep the availability up to date.</p>
                </div>
              </div>
              <div className="form-grid">
                <FormField id="price" label="Price in rupees">
                  <input className="form-control" id="price" name="price" autoComplete="off" type="number" min="1" max="1000000000" inputMode="numeric" value={formData.price} onChange={handleChange} required />
                </FormField>
                <FormField id="availability" label="Availability">
                  <select className="form-control" id="availability" name="availability" autoComplete="off" value={formData.availability} onChange={handleChange}>
                    <option value="available">Available</option>
                    <option value="reserved">Reserved</option>
                    <option value="sold">Sold</option>
                    <option value="inactive">Inactive</option>
                  </select>
                </FormField>
                <label className="seller-checkbox-field form-grid-full">
                  <input type="checkbox" name="priceNegotiable" checked={formData.priceNegotiable} onChange={handleChange} />
                  <span>
                    <strong>Price is negotiable</strong>
                    <small>Let buyers know they can discuss the price with you.</small>
                  </span>
                </label>
              </div>
            </section>

            <section className="seller-form-section" aria-labelledby="location-title">
              <div className="seller-form-section-heading">
                <div>
                  <h2 id="location-title">Farm location</h2>
                  <p>Tell buyers where the animal is located and where pickup happens.</p>
                </div>
              </div>
              <div className="form-grid">
                <FormField id="state" label="State">
                  <input className="form-control" id="state" name="state" autoComplete="off" maxLength={80} value={formData.state} onChange={handleChange} required={!editing || hasStructuredLocation} />
                </FormField>
                <FormField id="district" label="District">
                  <input className="form-control" id="district" name="district" autoComplete="off" maxLength={80} value={formData.district} onChange={handleChange} required={!editing || hasStructuredLocation} />
                </FormField>
                <FormField id="cityOrVillage" label="City or village">
                  <input className="form-control" id="cityOrVillage" name="cityOrVillage" autoComplete="off" maxLength={100} value={formData.cityOrVillage} onChange={handleChange} required={!editing || hasStructuredLocation} />
                </FormField>
                <FormField id="pickupLocation" label="Pickup location" hint="Optional, for example, the farm gate or a nearby market.">
                  <input className="form-control" id="pickupLocation" name="pickupLocation" autoComplete="off" maxLength={200} value={formData.pickupLocation} onChange={handleChange} />
                </FormField>
              </div>
              {editing && !hasStructuredLocation && (
                <p className="form-hint seller-legacy-location">
                  This listing uses its saved location: {formData.location || 'not provided'}. Add all three fields to replace it.
                </p>
              )}
            </section>

            {error && <p className="form-error seller-form-error" role="alert">{error}</p>}
            <div className="seller-form-actions">
              <Button type="submit" disabled={saving}>
                {saving ? 'Saving listing…' : editing ? 'Save changes for review' : 'Submit for review'}
              </Button>
              <Button type="button" variant="secondary" onClick={() => navigate('/seller/listings')}>Cancel</Button>
            </div>
          </form>

          <aside className="seller-preview-rail" aria-label="Listing photos and preview">
            <section className="seller-photo-section">
              <div className="seller-rail-heading">
                <h2>Listing photos</h2>
                <span>{gallery.length}/5</span>
              </div>
              <p>Use clear photos taken at your farm. The selected primary photo appears first.</p>
              {primaryImage ? (
                <img className="seller-primary-preview" src={primaryImage.url} alt="Selected primary listing photo" width="640" height="474" />
              ) : (
                <div className="seller-primary-placeholder"><ImagePlus size={28} aria-hidden="true" /><span>Your first photo appears here</span></div>
              )}
              <div className="seller-photo-grid">
                {gallery.map((photo, index) => (
                  <div className={`seller-photo-thumb${index === primaryImageIndex ? ' is-primary' : ''}`} key={`${photo.url}-${index}`}>
                    <button
                      type="button"
                      className="seller-photo-select"
                      onClick={() => setPrimaryImageIndex(index)}
                      aria-label={`Set photo ${index + 1} as primary`}
                      aria-pressed={index === primaryImageIndex}
                    >
                      <img src={photo.url} alt="" />
                      {index === primaryImageIndex && <span><Star size={13} fill="currentColor" aria-hidden="true" /> Primary</span>}
                    </button>
                    <button
                      type="button"
                      className="seller-photo-remove"
                      onClick={() => removePhoto(index)}
                      aria-label={`Remove photo ${index + 1}`}
                    >
                      <X size={15} aria-hidden="true" />
                    </button>
                  </div>
                ))}
              </div>
              <FormField id="seller-photos" label="Add photos" hint="JPEG, PNG, WebP, or GIF. Up to five photos, 5 MB each.">
                <input
                  className="form-control"
                  id="seller-photos"
                  name="images"
                  type="file"
                  accept="image/jpeg,image/png,image/webp,image/gif"
                  multiple
                  onChange={handlePhotosChange}
                  disabled={gallery.length >= 5}
                />
              </FormField>
            </section>

            <section className="seller-live-preview">
              <div className="seller-rail-heading">
                <h2>Buyer preview</h2>
                <Check size={17} aria-hidden="true" />
              </div>
              <div className="seller-live-preview-title">
                <div>
                  <span>{formData.category || 'Animal type'}</span>
                  <h3>{formData.title || 'Your listing title'}</h3>
                </div>
                <strong>{formData.price ? formatCurrency(formData.price) : 'Price'}</strong>
              </div>
              <p><MapPin size={15} aria-hidden="true" />{locationPreview || 'Farm location'}</p>
              {formData.priceNegotiable && <small>Price negotiable</small>}
            </section>
          </aside>
        </div>
      </main>
    </div>
  )
}

export default SellerListingForm
