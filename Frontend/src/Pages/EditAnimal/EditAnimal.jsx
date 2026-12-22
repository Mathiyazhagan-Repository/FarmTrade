import { useCallback, useEffect, useState } from 'react'
import { useNavigate, useParams } from 'react-router-dom'
import api from '../../Services/api'
import AnimalFormFields from '../../Components/Marketplace/AnimalFormFields'
import Button from '../../Components/UI/Button'
import { ErrorState } from '../../Components/UI/Feedback'

const EditAnimal = () => {
  const { id } = useParams()
  const navigate = useNavigate()
  const [formData, setFormData] = useState(null)
  const [categories, setCategories] = useState([])
  const [sellers, setSellers] = useState([])
  const [photos, setPhotos] = useState([])
  const [loading, setLoading] = useState(true)
  const [updating, setUpdating] = useState(false)
  const [error, setError] = useState('')

  const fetchListingData = useCallback(async () => {
    try {
      setLoading(true)
      setError('')
      const [animalResponse, categoryResponse, sellerResponse] = await Promise.all([
        api.get(`/animals/${id}`),
        api.get('/api/categories'),
        api.get('/api/sellers', { params: { limit: 50 } }),
      ])
      const animal = animalResponse.data.data
      setCategories(categoryResponse.data.data)
      setSellers(sellerResponse.data.data)
      setFormData({
        ...animal,
        seller: animal.seller?._id || animal.seller || '',
        isFeatured: Boolean(animal.isFeatured),
        ageMonths: animal.ageMonths ?? '',
        weightKg: animal.weightKg ?? '',
      })
    } catch (requestError) {
      setError(requestError.response?.data?.message || 'Unable to load this listing.')
    } finally {
      setLoading(false)
    }
  }, [id])

  useEffect(() => {
    fetchListingData()
  }, [fetchListingData])

  const handleChange = (event) => {
    const { name, value, checked, type } = event.target
    setFormData((currentData) => ({
      ...currentData,
      [name]: type === 'checkbox' ? checked : value,
    }))
  }

  const handlePhotosChange = (files) => {
    setPhotos(files)
    if (files.length > 5) setError('Choose no more than five photos.')
    else if (files.some((file) => file.size > 5 * 1024 * 1024)) setError('Each photo must be 5 MB or smaller.')
    else setError('')
  }

  const handleSubmit = async (event) => {
    event.preventDefault()
    if (photos.length > 5) {
      setError('Choose no more than five photos.')
      return
    }
    if (photos.some((file) => file.size > 5 * 1024 * 1024)) {
      setError('Each photo must be 5 MB or smaller.')
      return
    }

    try {
      setUpdating(true)
      setError('')
      const data = new FormData()
      Object.entries(formData).forEach(([key, value]) => {
        if (key !== '_id' && key !== '__v' && key !== 'createdAt' && key !== 'updatedAt' && key !== 'images') {
          data.append(key, value === null ? '' : String(value))
        }
      })
      photos.forEach((photo) => data.append('images', photo))
      await api.put(`/animals/${id}`, data)
      navigate('/dashboard')
    } catch (requestError) {
      setError(requestError.response?.data?.message || 'Unable to update this listing.')
    } finally {
      setUpdating(false)
    }
  }

  if (loading) return <div className="page-shell"><p role="status">Loading listing…</p></div>
  if (error && !formData) {
    return <div className="page-shell"><ErrorState title="Listing unavailable" description={error} onRetry={fetchListingData} /></div>
  }

  const currentImages = formData.images?.length ? formData.images : [formData.image].filter(Boolean)

  return (
    <section className="form-card animal-listing-form">
      <p className="section-kicker">Marketplace listings</p>
      <h1>Edit listing</h1>
      {currentImages.length > 0 && (
        <div className="current-listing-photos">
          {currentImages.map((image, index) => (
            <img key={image} src={`${import.meta.env.VITE_API_URL}${image}`} alt={`${formData.title} photo ${index + 1}`} />
          ))}
          <p className="form-hint">Uploading new photos replaces the current gallery.</p>
        </div>
      )}
      <form className="form-grid" onSubmit={handleSubmit}>
        <AnimalFormFields
          formData={formData}
          onChange={handleChange}
          categories={categories}
          sellers={sellers}
          photos={photos}
          onPhotosChange={handlePhotosChange}
        />
        {error && <p className="form-error form-grid-full" role="alert">{error}</p>}
        <div className="form-grid-full form-actions">
          <Button type="submit" disabled={updating}>{updating ? 'Saving changes…' : 'Save changes'}</Button>
          <Button type="button" variant="secondary" onClick={() => navigate('/dashboard')}>Cancel</Button>
        </div>
      </form>
    </section>
  )
}

export default EditAnimal
