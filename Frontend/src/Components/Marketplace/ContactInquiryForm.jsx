import { useState } from 'react'
import api from '../../Services/api'
import Button from '../UI/Button'
import FormField from '../UI/FormField'

const ContactInquiryForm = ({ type = 'support', sellerId = '', animalId = '', onSuccess }) => {
  const [formData, setFormData] = useState({ name: '', email: '', phone: '', message: '' })
  const [submitting, setSubmitting] = useState(false)
  const [error, setError] = useState('')
  const [success, setSuccess] = useState('')

  const handleChange = (event) => {
    const { name, value } = event.target
    setFormData((current) => ({ ...current, [name]: value }))
    if (error) setError('')
  }

  const handleSubmit = async (event) => {
    event.preventDefault()
    try {
      setSubmitting(true)
      setError('')
      setSuccess('')
      const response = await api.post('/api/inquiries', {
        ...formData,
        type,
        ...(sellerId ? { seller: sellerId } : {}),
        ...(animalId ? { animal: animalId } : {}),
      })
      setSuccess(response.data.message)
      setFormData({ name: '', email: '', phone: '', message: '' })
      onSuccess?.()
    } catch (requestError) {
      setError(requestError.response?.data?.message || 'Your message could not be sent. Please try again.')
    } finally {
      setSubmitting(false)
    }
  }

  return (
    <form className="form-grid contact-inquiry-form" onSubmit={handleSubmit}>
      <FormField id="inquiry-name" label="Your name">
        <input className="form-control" id="inquiry-name" name="name" autoComplete="name" maxLength={80} value={formData.name} onChange={handleChange} required />
      </FormField>
      <FormField id="inquiry-email" label="Email address">
        <input className="form-control" id="inquiry-email" name="email" type="email" autoComplete="email" maxLength={254} value={formData.email} onChange={handleChange} required />
      </FormField>
      <FormField id="inquiry-phone" label="Phone number" hint="Optional. Use an Indian mobile number.">
        <input className="form-control" id="inquiry-phone" name="phone" type="tel" inputMode="tel" autoComplete="tel" value={formData.phone} onChange={handleChange} />
      </FormField>
      <div className="form-grid-full">
        <FormField id="inquiry-message" label="Message">
          <textarea className="form-control" id="inquiry-message" name="message" rows="5" minLength={10} maxLength={2000} value={formData.message} onChange={handleChange} required />
        </FormField>
      </div>
      {error && <p className="form-error form-grid-full" role="alert">{error}</p>}
      {success && <p className="auth-notice form-grid-full" role="status">{success}</p>}
      <div className="form-grid-full">
        <Button type="submit" disabled={submitting}>
          {submitting ? 'Sending message…' : 'Send message'}
        </Button>
      </div>
      <p className="form-hint form-grid-full">Messages are stored for review by the FarmTrade team. Email delivery is not configured.</p>
    </form>
  )
}

export default ContactInquiryForm
