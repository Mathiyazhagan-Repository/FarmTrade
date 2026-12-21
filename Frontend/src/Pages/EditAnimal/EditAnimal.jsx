import { useCallback, useEffect, useState } from 'react'
import { useNavigate, useParams } from 'react-router-dom'
import api from '../../Services/api'
import Button from '../../Components/UI/Button'
import FormField from '../../Components/UI/FormField'
import { ErrorState } from '../../Components/UI/Feedback'

const EditAnimal = () => {
  const { id } = useParams()
  const navigate = useNavigate()
  const [formData, setFormData] = useState(null)
  const [loading, setLoading] = useState(true)
  const [updating, setUpdating] = useState(false)
  const [error, setError] = useState('')

  const fetchAnimal = useCallback(async () => {
    try {
      setLoading(true)
      setError('')
      const response = await api.get(`/animals/${id}`)
      setFormData(response.data.data)
    } catch (requestError) {
      console.error(requestError)
      setError(requestError.response?.data?.message || 'Unable to load this listing.')
    } finally {
      setLoading(false)
    }
  }, [id])

  useEffect(() => {
    fetchAnimal()
  }, [fetchAnimal])

  const handleChange = (event) => {
    const { name, value } = event.target
    setFormData((currentData) => ({ ...currentData, [name]: value }))
  }

  const handleSubmit = async (event) => {
    event.preventDefault()
    try {
      setUpdating(true)
      setError('')
      await api.put(`/animals/${id}`, formData)
      navigate('/dashboard')
    } catch (requestError) {
      console.error(requestError)
      setError(requestError.response?.data?.message || 'Unable to update this listing.')
    } finally {
      setUpdating(false)
    }
  }

  if (loading) return <div className="page-shell"><p role="status">Loading listing…</p></div>
  if (error && !formData) {
    return <div className="page-shell"><ErrorState title="Listing unavailable" description={error} onRetry={fetchAnimal} /></div>
  }

  return (
    <section className="form-card">
      <p className="section-kicker">Marketplace listings</p>
      <h1>Edit listing</h1>
      <form className="form-grid" onSubmit={handleSubmit}>
        <FormField id="title" label="Listing title">
          <input className="form-control" id="title" name="title" value={formData.title} onChange={handleChange} required />
        </FormField>
        <FormField id="category" label="Animal type">
          <select className="form-control" id="category" name="category" value={formData.category} onChange={handleChange} required>
            <option value="Cow">Cow</option>
            <option value="Goat">Goat</option>
            <option value="Hen">Hen</option>
            <option value="Pig">Pig</option>
          </select>
        </FormField>
        <FormField id="price" label="Price (INR)">
          <input className="form-control" id="price" name="price" type="number" min="1" value={formData.price} onChange={handleChange} required />
        </FormField>
        <FormField id="location" label="Location">
          <input className="form-control" id="location" name="location" value={formData.location} onChange={handleChange} required />
        </FormField>
        <FormField id="age" label="Age">
          <input className="form-control" id="age" name="age" value={formData.age} onChange={handleChange} required />
        </FormField>
        <div className="form-grid-full">
          <FormField id="description" label="Description">
            <textarea className="form-control" id="description" name="description" value={formData.description || ''} onChange={handleChange} maxLength={500} />
          </FormField>
        </div>
        {formData.image && (
          <div className="form-grid-full current-listing-image">
            <p className="form-label">Current photo</p>
            <img src={`${import.meta.env.VITE_API_URL}${formData.image}`} alt={formData.title} />
            <p className="form-hint">Photo replacement is not available yet.</p>
          </div>
        )}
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
