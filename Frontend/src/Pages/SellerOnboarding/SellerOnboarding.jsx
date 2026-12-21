import { useCallback, useEffect, useState } from 'react'
import { Link } from 'react-router-dom'
import api from '../../Services/api'
import Button from '../../Components/UI/Button'
import FormField from '../../Components/UI/FormField'
import { ErrorState } from '../../Components/UI/Feedback'
import { normalizePhone } from '../../Utils/authValidation'
import { updateSessionUser } from '../../Services/authSession'

const SellerOnboarding = () => {
  const [account, setAccount] = useState(null)
  const [loading, setLoading] = useState(true)
  const [submitting, setSubmitting] = useState(false)
  const [error, setError] = useState('')
  const [notice, setNotice] = useState('')
  const [formData, setFormData] = useState({
    businessName: '',
    phone: '',
    location: '',
    address: '',
    description: '',
  })

  const loadAccount = useCallback(async () => {
    try {
      setLoading(true)
      setError('')
      const response = await api.get('/api/auth/me')
      setAccount(response.data.data)
      updateSessionUser(response.data.data)
      setFormData((currentData) => ({
        ...currentData,
        businessName: response.data.data.sellerApplication?.businessName || currentData.businessName,
        phone: response.data.data.sellerApplication?.phone || response.data.data.phone || currentData.phone,
        location: response.data.data.sellerApplication?.location || currentData.location,
        address: response.data.data.sellerApplication?.address || currentData.address,
        description: response.data.data.sellerApplication?.description || currentData.description,
      }))
    } catch (requestError) {
      setError(requestError.response?.data?.message || 'Unable to load your seller application.')
    } finally {
      setLoading(false)
    }
  }, [])

  useEffect(() => {
    loadAccount()
  }, [loadAccount])

  const handleChange = (event) => {
    const { name, value } = event.target
    setFormData((currentData) => ({ ...currentData, [name]: value }))
    if (error) setError('')
  }

  const handleSubmit = async (event) => {
    event.preventDefault()
    const phone = normalizePhone(formData.phone)
    if (!phone) {
      setError('Enter a valid Indian mobile number.')
      return
    }

    try {
      setSubmitting(true)
      setError('')
      setNotice('')
      const response = await api.post('/api/auth/seller-applications', {
        ...formData,
        businessName: formData.businessName.trim(),
        phone,
        location: formData.location.trim(),
        address: formData.address.trim(),
        description: formData.description.trim(),
      })
      setAccount((currentAccount) => ({
        ...currentAccount,
        sellerApplication: response.data.data.sellerApplication,
      }))
      setNotice(response.data.message)
    } catch (requestError) {
      setError(requestError.response?.data?.message || 'Unable to submit your application right now.')
    } finally {
      setSubmitting(false)
    }
  }

  if (loading) {
    return <div className="page-shell"><p role="status">Loading your seller application…</p></div>
  }

  if (error && !account) {
    return (
      <div className="page-shell">
        <ErrorState title="Seller application unavailable" description={error} onRetry={loadAccount} />
      </div>
    )
  }

  const application = account.sellerApplication
  const canApply = account.role === 'user' && application?.status !== 'pending'

  return (
    <section className="form-card seller-onboarding-card">
      <p className="section-kicker">FarmTrade seller account</p>
      <h1>Tell us about your business</h1>
      <p className="seller-onboarding-intro">
        Share your business details. An administrator will review your application before your account becomes a seller.
      </p>

      {application?.status === 'pending' && (
        <div className="application-status application-status-pending" role="status">
          <strong>Application under review</strong>
          <p>We’ll update your account after the review is complete.</p>
        </div>
      )}
      {application?.status === 'approved' && (
        <div className="application-status application-status-approved" role="status">
          <strong>Your seller application is approved</strong>
          <p>Seller listing tools will appear as the marketplace seller features become available.</p>
          <Link to="/profile">View your account profile</Link>
        </div>
      )}
      {application?.status === 'rejected' && (
        <div className="application-status application-status-rejected" role="status">
          <strong>Your previous application was not approved</strong>
          <p>Review your business details and submit an updated application.</p>
        </div>
      )}
      {notice && <p className="auth-notice" role="status">{notice}</p>}

      {canApply && (
        <form className="form-grid seller-onboarding-form" onSubmit={handleSubmit}>
          <FormField id="seller-business-name" label="Shop or business name">
            <input
              className="form-control"
              id="seller-business-name"
              name="businessName"
              autoComplete="organization"
              maxLength={100}
              value={formData.businessName}
              onChange={handleChange}
              required
            />
          </FormField>
          <FormField id="seller-phone" label="Business phone" hint="Use an Indian mobile number, with or without +91.">
            <input
              className="form-control"
              id="seller-phone"
              name="phone"
              type="tel"
              autoComplete="tel"
              inputMode="tel"
              value={formData.phone}
              onChange={handleChange}
              required
            />
          </FormField>
          <FormField id="seller-location" label="City or district">
            <input
              className="form-control"
              id="seller-location"
              name="location"
              autoComplete="address-level2"
              maxLength={120}
              value={formData.location}
              onChange={handleChange}
              required
            />
          </FormField>
          <div className="form-grid-full">
            <FormField id="seller-address" label="Business address">
              <textarea
                className="form-control"
                id="seller-address"
                name="address"
                autoComplete="street-address"
                maxLength={300}
                value={formData.address}
                onChange={handleChange}
                required
              />
            </FormField>
          </div>
          <div className="form-grid-full">
            <FormField id="seller-description" label="About your business" hint="Optional. Up to 1,000 characters.">
              <textarea
                className="form-control"
                id="seller-description"
                name="description"
                maxLength={1000}
                value={formData.description}
                onChange={handleChange}
              />
            </FormField>
          </div>
          <p className="seller-document-note form-grid-full">
            Verification documents are not collected yet. They’ll be added only when secure private storage and document requirements are defined.
          </p>
          {error && <p className="form-error form-grid-full" role="alert">{error}</p>}
          <div className="form-grid-full">
            <Button type="submit" disabled={submitting}>
              {submitting ? 'Sending application…' : 'Submit for review'}
            </Button>
          </div>
        </form>
      )}
      {!canApply && account.role !== 'user' && !application && (
        <div className="application-status" role="status">
          <strong>This account does not need seller onboarding.</strong>
          <Link to="/profile">Return to your profile</Link>
        </div>
      )}
    </section>
  )
}

export default SellerOnboarding
