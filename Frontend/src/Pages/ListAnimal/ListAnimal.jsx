import { useEffect, useState } from 'react'
import { useNavigate } from 'react-router-dom'
import api from '../../Services/api'
import AnimalFormFields from '../../Components/Marketplace/AnimalFormFields'
import Button from '../../Components/UI/Button'
import { ErrorState } from '../../Components/UI/Feedback'

const emptyListing = {
  title: '',
  category: '',
  breed: '',
  age: '',
  ageMonths: '',
  gender: 'unspecified',
  weightKg: '',
  price: '',
  location: '',
  availability: 'available',
  seller: '',
  description: '',
  healthDetails: '',
  vaccinationDetails: '',
  isFeatured: false,
}

const ListAnimal = () => {
  const navigate = useNavigate()
  const [formData, setFormData] = useState(emptyListing)
  const [categories, setCategories] = useState([])
  const [sellers, setSellers] = useState([])
  const [photos, setPhotos] = useState([])
  const [loadingReferences, setLoadingReferences] = useState(true)
  const [submitting, setSubmitting] = useState(false)
  const [error, setError] = useState('')

  useEffect(() => {
    let active = true
    Promise.all([
      api.get('/api/categories'),
      api.get('/api/sellers', { params: { limit: 50 } }),
    ]).then(([categoryResponse, sellerResponse]) => {
      if (!active) return
      setCategories(categoryResponse.data.data)
      setSellers(sellerResponse.data.data)
    }).catch((requestError) => {
      if (active) setError(requestError.response?.data?.message || 'Listing options could not be loaded.')
    }).finally(() => {
      if (active) setLoadingReferences(false)
    })

    return () => { active = false }
  }, [])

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
    if (photos.length === 0 || photos.length > 5) {
      setError('Upload between one and five listing photos.')
      return
    }
    if (photos.some((file) => file.size > 5 * 1024 * 1024)) {
      setError('Each photo must be 5 MB or smaller.')
      return
    }

    try {
      setSubmitting(true)
      setError('')
      const data = new FormData()
      Object.entries(formData).forEach(([key, value]) => {
        data.append(key, String(value))
      })
      photos.forEach((photo) => data.append('images', photo))
      await api.post('/animals', data)
      navigate('/browse')
    } catch (requestError) {
      setError(requestError.response?.data?.message || 'Unable to add this listing. Please try again.')
    } finally {
      setSubmitting(false)
    }
  }

  if (loadingReferences) {
    return <div className="page-shell"><p role="status">Loading listing options…</p></div>
  }
  if (error && categories.length === 0) {
    return <div className="page-shell"><ErrorState title="Listing options unavailable" description={error} /></div>
  }

  return (
    <section className="form-card animal-listing-form">
      <p className="section-kicker">Marketplace listings</p>
      <h1>List livestock</h1>
      <p className="animal-form-intro">Add clear, accurate details so buyers can compare your listing.</p>
      <form className="form-grid" onSubmit={handleSubmit}>
        <AnimalFormFields
          formData={formData}
          onChange={handleChange}
          categories={categories}
          sellers={sellers}
          photos={photos}
          onPhotosChange={handlePhotosChange}
          requirePhoto
        />
        {error && <p className="form-error form-grid-full" role="alert">{error}</p>}
        <div className="form-grid-full">
          <Button type="submit" disabled={submitting}>
            {submitting ? 'Saving listing…' : 'Publish listing'}
          </Button>
        </div>
      </form>
    </section>
  )
}

export default ListAnimal
