import { useEffect, useMemo, useRef, useState } from 'react'
import { ArrowDown, ArrowLeft, ArrowUp, Check, ImagePlus, MapPin, RotateCcw, Star, Upload, X } from 'lucide-react'
import { Link, useNavigate, useParams } from 'react-router-dom'
import api from '../../Services/api'
import Button from '../../Components/UI/Button'
import DashboardHeader from '../../Components/UI/DashboardHeader'
import DashboardSidebar from '../../Components/UI/DashboardSidebar'
import FormField from '../../Components/UI/FormField'
import { ErrorState } from '../../Components/UI/Feedback'
import Modal from '../../Components/UI/Modal'
import formatCurrency from '../../Utils/formatCurrency'
import getAnimalPriceUnitLabel from '../../Utils/getAnimalPriceUnitLabel'

const emptyListing = {
  title: '',
  category: '',
  subcategory: '',
  breed: '',
  color: '',
  description: '',
  age: '',
  ageMonths: '',
  gender: 'unspecified',
  weightKg: '',
  healthDetails: '',
  vaccinationDetails: '',
  feedingDetails: '',
  additionalDetails: '',
  price: '',
  priceUnit: 'animal',
  quantity: 1,
  priceNegotiable: false,
  state: '',
  district: '',
  cityOrVillage: '',
  pinCode: '',
  pickupLocation: '',
  location: '',
  availability: 'available',
}

const imageSource = (image) => image?.startsWith('http')
  ? image
  : `${import.meta.env.VITE_API_URL || ''}${image || ''}`

const ListingPhotoPreview = ({ src, alt, className, width, height }) => {
  const [unavailable, setUnavailable] = useState(false)

  useEffect(() => setUnavailable(false), [src])

  if (unavailable) {
    return (
      <div className={`${className} is-unavailable`} role="img" aria-label={`${alt || 'Listing photo'} unavailable`}>
        <ImagePlus size={20} aria-hidden="true" />
        <span>Photo unavailable</span>
      </div>
    )
  }

  return (
    <img
      className={className}
      src={src}
      alt={alt}
      width={width}
      height={height}
      decoding="async"
      onError={() => setUnavailable(true)}
    />
  )
}

const asListingFormData = (animal) => ({
  title: animal.title || '',
  category: animal.category || '',
  subcategory: animal.subcategory || '',
  breed: animal.breed || '',
  color: animal.color || '',
  description: animal.description || '',
  age: animal.age || '',
  ageMonths: animal.ageMonths ?? '',
  gender: animal.gender || 'unspecified',
  weightKg: animal.weightKg ?? '',
  healthDetails: animal.healthDetails || '',
  vaccinationDetails: animal.vaccinationDetails || '',
  feedingDetails: animal.feedingDetails || '',
  additionalDetails: animal.additionalDetails || '',
  price: animal.price ?? '',
  priceUnit: animal.priceUnit || 'animal',
  quantity: animal.quantity ?? 1,
  priceNegotiable: Boolean(animal.priceNegotiable),
  state: animal.state || '',
  district: animal.district || '',
  cityOrVillage: animal.cityOrVillage || '',
  pinCode: animal.pinCode || '',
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
  const [galleryItems, setGalleryItems] = useState([])
  const [primaryImageId, setPrimaryImageId] = useState(null)
  const [loading, setLoading] = useState(editing)
  const [loadingCategories, setLoadingCategories] = useState(true)
  const [saving, setSaving] = useState(false)
  const [savingAsDraft, setSavingAsDraft] = useState(false)
  const [previewOpen, setPreviewOpen] = useState(false)
  const [uploadProgress, setUploadProgress] = useState(null)
  const [error, setError] = useState('')
  const [photoError, setPhotoError] = useState('')
  const [dragActive, setDragActive] = useState(false)
  const originalListingRef = useRef(null)
  const replacePhotoInputRefs = useRef(new Map())
  const photoIdCounter = useRef(0)

  const photoPreviewUrls = useMemo(
    () => new Map(galleryItems
      .filter((item) => item.type === 'new')
      .map((item) => [item.id, URL.createObjectURL(item.file)])),
    [galleryItems],
  )

  useEffect(() => () => {
    photoPreviewUrls.forEach((url) => URL.revokeObjectURL(url))
  }, [photoPreviewUrls])

  useEffect(() => {
    let active = true
    const requests = [api.get('/api/categories')]
    if (editing) requests.push(api.get(`/api/seller/listings/${id}`))

    Promise.all(requests).then(([categoryResponse, animalResponse]) => {
      if (!active) return
      setCategories(categoryResponse.data.data)
      if (animalResponse) {
        const animal = animalResponse.data.data
        const images = [...new Set([...(animal.images || []), animal.image].filter(Boolean))]
        const items = images.map((url, index) => ({ id: `existing-${index}`, type: 'existing', value: url }))
        const initialFormData = asListingFormData(animal)
        originalListingRef.current = {
          formData: initialFormData,
          images,
          primaryImage: animal.image,
          availability: animal.availability,
          reviewStatus: animal.reviewStatus,
        }
        setFormData(initialFormData)
        setGalleryItems(items)
        setPrimaryImageId(items[images.indexOf(animal.image)]?.id || items[0]?.id || null)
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

  const gallery = galleryItems.map((item) => ({
    ...item,
    url: item.type === 'existing' ? imageSource(item.value) : photoPreviewUrls.get(item.id),
  }))
  const primaryImage = gallery.find((photo) => photo.id === primaryImageId) || gallery[0]
  const primaryImageIndex = primaryImage ? gallery.findIndex((photo) => photo.id === primaryImage.id) : 0
  const uploadedItems = galleryItems.filter((item) => item.type === 'new')

  const handleChange = (event) => {
    const { name, value, checked, type } = event.target
    setFormData((current) => ({
      ...current,
      [name]: type === 'checkbox' ? checked : value,
    }))
  }

  const validatePhoto = (photo) => {
    if (!['image/jpeg', 'image/png', 'image/webp', 'image/gif'].includes(photo.type)) {
      return 'Choose a JPEG, PNG, WebP, or GIF image.'
    }
    if (photo.size > 5 * 1024 * 1024) return 'Each photo must be 5 MB or smaller.'
    return ''
  }

  const addPhotos = (selected) => {
    if (!selected.length) return
    if (galleryItems.length + selected.length > 5) {
      setPhotoError('A listing can have up to five photos.')
      return
    }
    const validationError = selected.map(validatePhoto).find(Boolean)
    if (validationError) {
      setPhotoError(validationError)
      return
    }
    const additions = selected.map((file) => ({
      id: `new-${++photoIdCounter.current}`,
      type: 'new',
      file,
    }))
    setGalleryItems((current) => [...current, ...additions])
    setPrimaryImageId((current) => current || additions[0].id)
    setPhotoError('')
  }

  const handlePhotosChange = (event) => {
    addPhotos([...event.target.files])
    event.target.value = ''
  }

  const replacePhoto = (index, photo) => {
    if (!photo) return
    const validationError = validatePhoto(photo)
    if (validationError) {
      setPhotoError(validationError)
      return
    }
    setGalleryItems((current) => current.map((item, itemIndex) => (
      itemIndex === index ? { id: item.id, type: 'new', file: photo } : item
    )))
    setPhotoError('')
  }

  const removePhoto = (index) => {
    const removed = galleryItems[index]
    const next = galleryItems.filter((_, photoIndex) => photoIndex !== index)
    setGalleryItems(next)
    if (primaryImageId === removed?.id) {
      setPrimaryImageId(next[Math.min(index, next.length - 1)]?.id || null)
    }
    setPhotoError('')
  }

  const movePhoto = (index, direction) => {
    const targetIndex = index + direction
    if (targetIndex < 0 || targetIndex >= galleryItems.length) return
    const next = [...galleryItems]
    ;[next[index], next[targetIndex]] = [next[targetIndex], next[index]]
    setGalleryItems(next)
  }

  const handlePhotoDrop = (event) => {
    event.preventDefault()
    setDragActive(false)
    addPhotos([...event.dataTransfer.files])
  }

  const handleSubmit = (event) => {
    event.preventDefault()
    if (galleryItems.length === 0 || galleryItems.length > 5) {
      setError('Add between one and five listing photos.')
      return
    }

    setError('')
    setPreviewOpen(true)
  }

  const submitListing = async (saveAsDraft = false) => {
    if (saving) return

    const data = new FormData()
    Object.entries(formData).forEach(([key, value]) => {
      if (key === 'location') return
      if (editing && !hasStructuredLocation && ['state', 'district', 'cityOrVillage', 'pinCode'].includes(key)) return
      data.append(key, String(value))
    })
    const existingImages = galleryItems
      .filter((item) => item.type === 'existing')
      .map((item) => item.value)
    const uploadIndexes = new Map(uploadedItems.map((item, index) => [item.id, index]))
    data.append('existingImages', JSON.stringify(existingImages))
    data.append('imageOrder', JSON.stringify(galleryItems.map((item) => (
      item.type === 'existing'
        ? { type: 'existing', url: item.value }
        : { type: 'upload', index: uploadIndexes.get(item.id) }
    ))))
    data.append('primaryImageIndex', String(primaryImageIndex))
    data.append('saveAsDraft', String(saveAsDraft))
    uploadedItems.forEach((item) => data.append('images', item.file))

    try {
      setSaving(true)
      setSavingAsDraft(saveAsDraft)
      setUploadProgress(null)
      setError('')
      const response = editing
        ? await api.put(`/api/seller/listings/${id}`, data, {
          onUploadProgress: (event) => {
            if (event.total) setUploadProgress(Math.round((event.loaded / event.total) * 100))
          },
        })
        : await api.post('/api/seller/listings', data, {
          onUploadProgress: (event) => {
            if (event.total) setUploadProgress(Math.round((event.loaded / event.total) * 100))
          },
        })
      navigate('/seller/listings', {
        state: {
          notice: response.data.message || (editing ? 'Listing updated.' : 'Listing submitted for review.'),
          noticeType: response.data.cleanupWarning ? 'error' : 'success',
        },
      })
    } catch (requestError) {
      setUploadProgress(null)
      setError(requestError.response?.data?.message || 'The listing could not be saved.')
    } finally {
      setSaving(false)
      setSavingAsDraft(false)
    }
  }

  const closePreview = () => {
    if (!saving) setPreviewOpen(false)
  }

  if (loading || loadingCategories) {
    return <div className="page-shell"><p role="status">Loading listing details…</p></div>
  }
  if (error && categories.length === 0) {
    return <div className="page-shell"><ErrorState title="Listing options unavailable" description={error} /></div>
  }

  const locationPreview = [formData.cityOrVillage, formData.district, formData.state]
    .filter(Boolean)
    .join(', ') || formData.location
  const pinCodePreview = formData.pinCode ? `PIN ${formData.pinCode}` : ''
  const hasStructuredLocation = [formData.state, formData.district, formData.cityOrVillage].some(Boolean)
  const originalListing = originalListingRef.current
  const quantityChangedFields = originalListing
    ? Object.keys(formData).filter((field) => {
      if (['location', 'availability'].includes(field)) return false
      if (!hasStructuredLocation && ['state', 'district', 'cityOrVillage', 'pinCode'].includes(field)) return false
      return String(formData[field] ?? '') !== String(originalListing.formData[field] ?? '')
    })
    : []
  const imagesUnchanged = originalListing &&
    galleryItems.length === originalListing.images.length &&
    galleryItems.every((item, index) => item.type === 'existing' && item.value === originalListing.images[index]) &&
    primaryImage?.value === originalListing.primaryImage
  const isQuantityOnlyUpdate = editing &&
    (!originalListing?.reviewStatus || originalListing.reviewStatus === 'approved') &&
    quantityChangedFields.length === 1 &&
    quantityChangedFields[0] === 'quantity' &&
    imagesUnchanged
  const isQuantityOnlyEditOfPendingListing = editing &&
    originalListing?.reviewStatus === 'pending' &&
    quantityChangedFields.length === 1 &&
    quantityChangedFields[0] === 'quantity' &&
    imagesUnchanged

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
                <FormField id="subcategory" label="Subcategory" hint="Optional. Add a useful type, such as dairy or meat.">
                  <input className="form-control" id="subcategory" name="subcategory" autoComplete="off" maxLength={80} value={formData.subcategory} onChange={handleChange} />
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
                <div className="form-grid-full">
                  <FormField id="feedingDetails" label="Feeding information" hint="Optional. Describe the animal’s regular feed.">
                    <textarea className="form-control" id="feedingDetails" name="feedingDetails" autoComplete="off" maxLength={1000} value={formData.feedingDetails} onChange={handleChange} />
                  </FormField>
                </div>
                <div className="form-grid-full">
                  <FormField id="additionalDetails" label="Additional animal details" hint="Optional. Add useful details specific to this animal.">
                    <textarea className="form-control" id="additionalDetails" name="additionalDetails" autoComplete="off" maxLength={1000} value={formData.additionalDetails} onChange={handleChange} />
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
                <FormField id="priceUnit" label="Price applies to">
                  <select className="form-control" id="priceUnit" name="priceUnit" autoComplete="off" value={formData.priceUnit} onChange={handleChange} required>
                    <option value="animal">Per animal</option>
                    <option value="pair">Per pair</option>
                    <option value="kg">Per kilogram</option>
                    <option value="lot">Total for the full lot</option>
                  </select>
                </FormField>
                <FormField id="quantity" label="Quantity available" hint="Number of animals in this listing.">
                  <input className="form-control" id="quantity" name="quantity" autoComplete="off" type="number" min="1" max="9999" step="1" inputMode="numeric" value={formData.quantity} onChange={handleChange} required />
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
                <FormField id="pinCode" label="PIN code" hint="Enter the six-digit PIN code for the farm.">
                  <input className="form-control" id="pinCode" name="pinCode" type="text" inputMode="numeric" autoComplete="postal-code" maxLength={6} pattern="[1-9][0-9]{5}" title="Enter a valid six-digit Indian PIN code." value={formData.pinCode} onChange={handleChange} required={!editing} />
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
                {editing ? 'Review changes' : 'Preview listing'}
              </Button>
              <Button type="button" variant="secondary" onClick={() => navigate('/seller/listings')}>Cancel</Button>
            </div>
          </form>

          <aside className="seller-preview-rail" aria-label="Listing photos and preview">
            <section
              className={`seller-photo-section${dragActive ? ' is-drag-active' : ''}`}
              aria-labelledby="seller-photos-title"
              onDragEnter={(event) => {
                event.preventDefault()
                setDragActive(true)
              }}
              onDragOver={(event) => event.preventDefault()}
              onDragLeave={(event) => {
                if (!event.currentTarget.contains(event.relatedTarget)) setDragActive(false)
              }}
              onDrop={handlePhotoDrop}
            >
              <div className="seller-rail-heading">
                <h2 id="seller-photos-title">Listing photos</h2>
                <span>{gallery.length}/5</span>
              </div>
              <p id="seller-photo-guidance">Add up to five clear farm photos. Choose a cover photo and arrange them in the order buyers will see.</p>
              <div className="seller-primary-stage" aria-label="Primary listing photo preview">
                {primaryImage ? (
                  <ListingPhotoPreview
                    className="seller-primary-preview"
                    src={primaryImage.url}
                    alt={`${formData.title || 'Listing'} cover photo`}
                    width="640"
                    height="474"
                  />
                ) : (
                  <div className="seller-primary-placeholder"><ImagePlus size={28} aria-hidden="true" /><span>Your first photo will appear here</span></div>
                )}
                {primaryImage && (
                  <div className="seller-primary-caption">
                    <span><Star size={14} fill="currentColor" aria-hidden="true" /> Cover photo</span>
                    <span>{primaryImageIndex + 1} of {gallery.length}</span>
                  </div>
                )}
              </div>
              {gallery.length > 0 && (
                <div className="seller-photo-grid" role="list" aria-label="Listing photo order">
                  {gallery.map((photo, index) => (
                    <article
                      className={`seller-photo-card${photo.id === primaryImage?.id ? ' is-primary' : ''}`}
                      key={photo.id}
                      role="listitem"
                    >
                      <button
                        type="button"
                        className="seller-photo-select"
                        onClick={() => setPrimaryImageId(photo.id)}
                        aria-label={`Set photo ${index + 1} as cover photo`}
                        aria-pressed={photo.id === primaryImage?.id}
                        disabled={saving}
                      >
                        <ListingPhotoPreview
                          className="seller-photo-thumb-image"
                          src={photo.url}
                          alt={`${formData.title || 'Listing'} photo ${index + 1}`}
                          width="160"
                          height="120"
                        />
                        <span className="seller-photo-card-label">
                          <span>Photo {index + 1}</span>
                          {photo.id === primaryImage?.id && <span className="seller-photo-primary-badge"><Star size={12} fill="currentColor" aria-hidden="true" /> Cover</span>}
                        </span>
                      </button>
                      <div className="seller-photo-tools" role="group" aria-label={`Actions for photo ${index + 1}`}>
                        <button type="button" className="seller-photo-tool" onClick={() => movePhoto(index, -1)} disabled={index === 0 || saving} aria-label={`Move photo ${index + 1} earlier`} title="Move earlier">
                          <ArrowUp size={16} aria-hidden="true" />
                        </button>
                        <button type="button" className="seller-photo-tool" onClick={() => movePhoto(index, 1)} disabled={index === gallery.length - 1 || saving} aria-label={`Move photo ${index + 1} later`} title="Move later">
                          <ArrowDown size={16} aria-hidden="true" />
                        </button>
                        <button type="button" className="seller-photo-tool" onClick={() => replacePhotoInputRefs.current.get(photo.id)?.click()} disabled={saving} aria-label={`Replace photo ${index + 1}`} title="Replace photo">
                          <RotateCcw size={16} aria-hidden="true" />
                        </button>
                        <input
                          ref={(node) => {
                            if (node) replacePhotoInputRefs.current.set(photo.id, node)
                            else replacePhotoInputRefs.current.delete(photo.id)
                          }}
                          className="sr-only"
                          type="file"
                          accept="image/jpeg,image/png,image/webp,image/gif"
                          aria-label={`Choose a replacement for photo ${index + 1}`}
                          onChange={(event) => {
                            replacePhoto(index, event.target.files?.[0])
                            event.target.value = ''
                          }}
                          disabled={saving}
                        />
                        <button type="button" className="seller-photo-tool is-remove" onClick={() => removePhoto(index)} disabled={saving} aria-label={`Remove photo ${index + 1}`} title="Remove photo">
                          <X size={16} aria-hidden="true" />
                        </button>
                      </div>
                    </article>
                  ))}
                </div>
              )}
              {gallery.length < 5 && (
                <div className={`seller-photo-dropzone${dragActive ? ' is-active' : ''}`}>
                  <input
                    className="seller-photo-upload-input"
                    id="seller-photos"
                    name="images"
                    type="file"
                    accept="image/jpeg,image/png,image/webp,image/gif"
                    multiple
                    onChange={handlePhotosChange}
                    disabled={saving}
                    aria-describedby="seller-photo-guidance seller-photo-limits"
                  />
                  <label htmlFor="seller-photos" className="seller-photo-dropzone-label">
                    <span className="seller-photo-upload-icon"><Upload size={19} aria-hidden="true" /></span>
                    <span className="seller-photo-dropzone-copy">
                      <strong>Drop photos here or browse</strong>
                      <small>JPEG, PNG, WebP, or GIF · up to 5 MB each</small>
                    </span>
                    <span className="seller-photo-slots">{5 - gallery.length} {5 - gallery.length === 1 ? 'spot' : 'spots'} left</span>
                  </label>
                  <p id="seller-photo-limits" className="sr-only">A listing can have up to five photos. Each photo must be 5 MB or smaller.</p>
                </div>
              )}
              {photoError && <p className="seller-photo-error" role="alert">{photoError}</p>}
              <p className="seller-photo-note" aria-live="polite">
                {gallery.length === 0
                  ? 'Add at least one photo before saving this listing.'
                  : `${gallery.length} of 5 photos selected${primaryImage ? ` · cover photo ${primaryImageIndex + 1}` : ''}.`}
              </p>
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
                <div className="seller-live-preview-price">
                  <strong>{formData.price ? formatCurrency(formData.price) : 'Price'}</strong>
                  <small>{getAnimalPriceUnitLabel(formData.priceUnit)}</small>
                </div>
              </div>
              <p><MapPin size={15} aria-hidden="true" />{locationPreview || 'Farm location'}</p>
              {Number(formData.quantity) > 1 && <small>{formData.quantity} animals available</small>}
              {formData.priceNegotiable && <small>Price negotiable</small>}
            </section>
          </aside>
        </div>
        <Modal
          open={previewOpen}
          title={isQuantityOnlyUpdate ? 'Confirm stock update' : 'Review your listing'}
          description={isQuantityOnlyUpdate
            ? originalListing.availability === 'reserved'
              ? 'This restock will make your approved listing available to buyers immediately.'
              : 'Your quantity change will appear on the approved listing without admin review.'
            : isQuantityOnlyEditOfPendingListing
              ? 'This listing is already pending admin review. A quantity change will not publish it until that review is complete.'
              : 'Check the details buyers will see before you submit.'}
          onClose={closePreview}
          centered
          wide
          closeDisabled={saving}
        >
          <div className="seller-listing-review">
            <div className="seller-review-photo">
              {primaryImage && (
                <ListingPhotoPreview
                  className="seller-review-photo-image"
                  src={primaryImage.url}
                  alt={formData.title ? `${formData.title} primary listing photo` : 'Primary listing photo'}
                  width="640"
                  height="474"
                />
              )}
              <span>{gallery.length} {gallery.length === 1 ? 'photo' : 'photos'} in listing. Primary photo selected.</span>
            </div>
            <div className="seller-review-content">
              <p className="seller-review-category">
                {[formData.category, formData.subcategory].filter(Boolean).join(', ') || 'Animal type'}
              </p>
              <h3>{formData.title || 'Untitled listing'}</h3>
              <p className="seller-review-price">
                {formData.price ? formatCurrency(formData.price) : 'Price not set'}
                <small>{getAnimalPriceUnitLabel(formData.priceUnit)}</small>
              </p>
              <p className="seller-review-location">
                {[locationPreview, pinCodePreview].filter(Boolean).join(', ') || 'Farm location not set'}
              </p>
              <dl className="seller-review-facts">
                {[
                  ['Breed', formData.breed],
                  ['Age', formData.age],
                  ['Gender', formData.gender === 'unspecified' ? '' : formData.gender],
                  ['Weight', formData.weightKg ? `${formData.weightKg} kg` : ''],
                  ['Quantity', `${formData.quantity || 1} ${Number(formData.quantity) === 1 ? 'animal' : 'animals'}`],
                ].filter(([, value]) => value).map(([label, value]) => (
                  <div key={label}><dt>{label}</dt><dd>{value}</dd></div>
                ))}
              </dl>
              {[
                ['Description', formData.description],
                ['Health information', formData.healthDetails],
                ['Vaccination details', formData.vaccinationDetails],
                ['Feeding information', formData.feedingDetails],
                ['Additional animal details', formData.additionalDetails],
              ].filter(([, value]) => value.trim()).map(([label, value]) => (
                <section className="seller-review-copy" key={label}>
                  <h4>{label}</h4>
                  <p>{value}</p>
                </section>
              ))}
            </div>
          </div>
          {error && <p className="form-error seller-review-error" role="alert">{error}</p>}
          {saving && (
            <div className="seller-upload-progress" role="status" aria-live="polite">
              <span>
                {uploadedItems.length && uploadProgress !== 100
                  ? `Uploading listing photos${uploadProgress === null ? '…' : `… ${uploadProgress}%`}`
                  : 'Saving listing…'}
              </span>
              {uploadedItems.length > 0 && (
                <progress aria-label="Listing photo upload progress" value={uploadProgress ?? undefined} max="100" />
              )}
            </div>
          )}
          <div className="seller-listing-review-actions">
            <Button type="button" variant="secondary" onClick={closePreview} disabled={saving}>Back to editing</Button>
            {!isQuantityOnlyUpdate && (
              <Button type="button" variant="secondary" onClick={() => submitListing(true)} disabled={saving}>
                {saving && savingAsDraft ? 'Saving draft…' : 'Save as draft'}
              </Button>
            )}
            <Button type="button" onClick={() => submitListing(false)} disabled={saving}>
              {saving && !savingAsDraft
                ? isQuantityOnlyUpdate ? 'Updating quantity…' : 'Submitting…'
                : isQuantityOnlyUpdate
                  ? 'Update quantity now'
                  : editing ? 'Save changes for review' : 'Submit for review'}
            </Button>
          </div>
        </Modal>
      </main>
    </div>
  )
}

export default SellerListingForm
