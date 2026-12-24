import { useState } from 'react'
import { ArrowRight, Clock3, LockKeyhole, MessageSquareText } from 'lucide-react'
import { Link, useNavigate } from 'react-router-dom'
import Button from '../../Components/UI/Button'
import FormField from '../../Components/UI/FormField'
import { createSupportRequest } from '../../Services/support'

const categories = [
  { value: 'account', label: 'Account access' },
  { value: 'buying', label: 'Buying livestock' },
  { value: 'selling', label: 'Selling on FarmTrade' },
  { value: 'listing', label: 'A listing' },
  { value: 'payment', label: 'Payment or transaction' },
  { value: 'safety', label: 'Safety or reporting' },
  { value: 'other', label: 'Something else' },
]

const ContactSupport = () => {
  const navigate = useNavigate()
  const [form, setForm] = useState({ subject: '', category: 'other', description: '' })
  const [submitting, setSubmitting] = useState(false)
  const [error, setError] = useState('')

  const handleChange = (event) => {
    const { name, value } = event.target
    setForm((current) => ({ ...current, [name]: value }))
    if (error) setError('')
  }

  const handleSubmit = async (event) => {
    event.preventDefault()
    try {
      setSubmitting(true)
      setError('')
      const response = await createSupportRequest({
        subject: form.subject.trim(),
        category: form.category,
        description: form.description.trim(),
      })
      const requestId = response.data?.data?.request?.id
      if (!requestId) throw new Error('The support service returned an invalid request reference.')
      navigate(`/support/requests/${requestId}`, { state: { submitted: true } })
    } catch (requestError) {
      console.error('Support request could not be sent:', requestError)
      setError(requestError.response?.data?.message || requestError.message || 'Your request could not be sent. Try again.')
    } finally {
      setSubmitting(false)
    }
  }

  return (
    <div className="page-shell support-contact-page">
      <Link className="support-back-link" to="/help">Back to Help Center</Link>
      <header className="support-contact-heading">
        <div>
          <p className="help-section-label">FarmTrade support</p>
          <h1>Tell us what you need help with.</h1>
          <p>Your request stays in your account, where you can follow its status and read replies.</p>
        </div>
        <div className="support-heading-mark" aria-hidden="true">
          <MessageSquareText size={34} />
          <span />
        </div>
      </header>

      <div className="support-contact-layout">
        <form className="support-request-form" onSubmit={handleSubmit}>
          <div className="support-form-title">
            <span>New support request</span>
            <span>Required fields are marked</span>
          </div>
          <FormField id="support-subject" label="Subject *">
            <input
              className="form-control"
              id="support-subject"
              name="subject"
              maxLength={120}
              minLength={5}
              value={form.subject}
              onChange={handleChange}
              autoComplete="off"
              required
            />
          </FormField>
          <FormField id="support-category" label="What is this about? *">
            <select
              className="form-control"
              id="support-category"
              name="category"
              value={form.category}
              onChange={handleChange}
              required
            >
              {categories.map((category) => (
                <option key={category.value} value={category.value}>{category.label}</option>
              ))}
            </select>
          </FormField>
          <FormField
            id="support-description"
            label="Describe the issue *"
            hint="Include what happened and what you expected. Do not include passwords, one-time codes, or card details."
          >
            <textarea
              className="form-control"
              id="support-description"
              name="description"
              rows="7"
              minLength={20}
              maxLength={5000}
              value={form.description}
              onChange={handleChange}
              required
            />
          </FormField>
          <p className="support-attachment-note">
            File attachments are not available. Add any relevant non-sensitive details to your description.
          </p>
          {error && <p className="form-error" role="alert">{error}</p>}
          <div className="support-submit-row">
            <Button type="submit" disabled={submitting}>
              {submitting ? 'Sending request…' : 'Send support request'}
              {!submitting && <ArrowRight size={17} aria-hidden="true" />}
            </Button>
            <span>Only you and the FarmTrade support team can see this request.</span>
          </div>
        </form>

        <aside className="support-process-panel">
          <p className="help-section-label">What happens next</p>
          <h2>A clear path to an answer.</h2>
          <ol>
            <li>
              <span><MessageSquareText size={17} aria-hidden="true" /></span>
              <div><strong>Your request is saved</strong><p>Find it any time in My support requests.</p></div>
            </li>
            <li>
              <span><Clock3 size={17} aria-hidden="true" /></span>
              <div><strong>Our team reviews it</strong><p>We’ll add any response to the same request.</p></div>
            </li>
            <li>
              <span><LockKeyhole size={17} aria-hidden="true" /></span>
              <div><strong>Your request stays private</strong><p>Only your account can open its details.</p></div>
            </li>
          </ol>
          <Link to="/support/requests">View my support requests <ArrowRight size={15} aria-hidden="true" /></Link>
        </aside>
      </div>
    </div>
  )
}

export default ContactSupport
