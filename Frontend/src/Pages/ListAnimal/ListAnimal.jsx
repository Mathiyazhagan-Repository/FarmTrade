import { useState } from 'react'
import { useNavigate } from 'react-router-dom'
import api from '../../Services/api'
import Button from '../../Components/UI/Button'
import FormField from '../../Components/UI/FormField'

const ListAnimal = () => {
  const navigate = useNavigate()
  const [formData, setFormData] = useState({
    title: '',
    category: '',
    age: '',
    price: '',
    location: '',
    description: '',
    image: null,
  })
  const [submitting, setSubmitting] = useState(false)
  const [error, setError] = useState('')

  const handleChange = (event) => {
    const { name, value, files } = event.target
    setFormData((currentData) => ({
      ...currentData,
      [name]: name === 'image' ? files[0] : value,
    }))
  }

  const handleSubmit = async (event) => {
    event.preventDefault()
    try {
      setSubmitting(true)
      setError('')
      const data = new FormData()
      Object.entries(formData).forEach(([key, value]) => {
        if (value !== null) data.append(key, value)
      })
      await api.post('/animals', data)
      navigate('/browse')
    } catch (requestError) {
      console.error(requestError)
      setError(requestError.response?.data?.message || 'Unable to add this listing. Please try again.')
    } finally {
      setSubmitting(false)
    }
  }

  return (
    <section className="form-card">
      <p className="section-kicker">Marketplace listings</p>
      <h1>List livestock</h1>
      <form className="form-grid" onSubmit={handleSubmit}>
        <FormField id="title" label="Listing title">
          <input className="form-control" id="title" name="title" type="text" value={formData.title} onChange={handleChange} required />
        </FormField>
        <FormField id="category" label="Animal type">
          <select className="form-control" id="category" name="category" value={formData.category} onChange={handleChange} required>
            <option value="">Select an animal</option>
            <option value="Cow">Cow</option>
            <option value="Goat">Goat</option>
            <option value="Hen">Hen</option>
            <option value="Pig">Pig</option>
          </select>
        </FormField>
        <FormField id="age" label="Age">
          <input className="form-control" id="age" name="age" type="text" value={formData.age} onChange={handleChange} required />
        </FormField>
        <FormField id="price" label="Price (INR)">
          <input className="form-control" id="price" name="price" type="number" min="1" inputMode="numeric" value={formData.price} onChange={handleChange} required />
        </FormField>
        <FormField id="location" label="Location">
          <input className="form-control" id="location" name="location" type="text" value={formData.location} onChange={handleChange} required />
        </FormField>
        <FormField id="image" label="Listing photo" hint="Choose a clear photo of the animal.">
          <input className="form-control" id="image" name="image" type="file" accept="image/*" onChange={handleChange} required />
        </FormField>
        <div className="form-grid-full">
          <FormField id="description" label="Description">
            <textarea className="form-control" id="description" name="description" value={formData.description} onChange={handleChange} maxLength={500} required />
          </FormField>
        </div>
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
