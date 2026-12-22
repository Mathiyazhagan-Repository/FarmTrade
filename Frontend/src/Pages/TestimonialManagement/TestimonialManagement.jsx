import { useCallback, useEffect, useState } from 'react'
import { Eye, EyeOff } from 'lucide-react'
import api from '../../Services/api'
import Button from '../../Components/UI/Button'
import FormField from '../../Components/UI/FormField'
import { EmptyState, ErrorState } from '../../Components/UI/Feedback'

const TestimonialManagement = () => {
  const [stories, setStories] = useState([])
  const [formData, setFormData] = useState({ name: '', role: 'buyer', location: '', quote: '' })
  const [loading, setLoading] = useState(true)
  const [saving, setSaving] = useState(false)
  const [error, setError] = useState('')
  const [notice, setNotice] = useState('')

  const loadStories = useCallback(async () => {
    try {
      setLoading(true)
      setError('')
      const response = await api.get('/api/testimonials/admin')
      setStories(response.data.data)
    } catch (requestError) {
      setError(requestError.response?.data?.message || 'Customer stories could not be loaded.')
    } finally {
      setLoading(false)
    }
  }, [])

  useEffect(() => {
    loadStories()
  }, [loadStories])

  const handleSubmit = async (event) => {
    event.preventDefault()
    try {
      setSaving(true)
      setError('')
      const response = await api.post('/api/testimonials', formData)
      setNotice(response.data.message)
      setFormData({ name: '', role: 'buyer', location: '', quote: '' })
      await loadStories()
    } catch (requestError) {
      setError(requestError.response?.data?.message || 'Customer story could not be saved.')
    } finally {
      setSaving(false)
    }
  }

  const toggleApproval = async (story) => {
    try {
      setError('')
      const response = await api.patch(`/api/testimonials/${story._id}`, { approved: !story.approved })
      setStories((current) => current.map((item) => item._id === story._id ? response.data.data : item))
      setNotice(response.data.message)
    } catch (requestError) {
      setError(requestError.response?.data?.message || 'Customer story could not be updated.')
    }
  }

  const handleChange = (event) => {
    const { name, value } = event.target
    setFormData((current) => ({ ...current, [name]: value }))
  }

  return (
    <div className="page-shell testimonial-management-page">
      <header className="page-heading">
        <div>
          <p className="section-kicker">Administration</p>
          <h1>Customer stories</h1>
          <p>Only publish real feedback you have permission to share.</p>
        </div>
      </header>
      {notice && <p className="auth-notice" role="status">{notice}</p>}
      {error && <p className="form-error" role="alert">{error}</p>}

      <section className="category-editor-card">
        <h2>Add a customer story</h2>
        <form className="form-grid" onSubmit={handleSubmit}>
          <FormField id="story-name" label="Display name">
            <input id="story-name" className="form-control" name="name" value={formData.name} onChange={handleChange} maxLength={80} required />
          </FormField>
          <FormField id="story-role" label="Role">
            <select id="story-role" className="form-control" name="role" value={formData.role} onChange={handleChange}>
              <option value="buyer">Buyer</option>
              <option value="seller">Seller</option>
            </select>
          </FormField>
          <FormField id="story-location" label="Location">
            <input id="story-location" className="form-control" name="location" value={formData.location} onChange={handleChange} maxLength={120} />
          </FormField>
          <div className="form-grid-full">
            <FormField id="story-quote" label="Customer feedback" hint="Use only a real statement with permission to publish.">
              <textarea id="story-quote" className="form-control" name="quote" value={formData.quote} onChange={handleChange} minLength={20} maxLength={500} required />
            </FormField>
          </div>
          <div className="form-grid-full">
            <Button type="submit" disabled={saving}>{saving ? 'Saving…' : 'Save story for review'}</Button>
          </div>
        </form>
      </section>

      <section className="testimonial-management-list" aria-label="Customer stories">
        {loading ? <p role="status">Loading stories…</p> : error && stories.length === 0 ? (
          <ErrorState description={error} onRetry={loadStories} />
        ) : stories.length === 0 ? (
          <EmptyState title="No stories added" description="Customer feedback will appear here after it has been collected and approved." />
        ) : stories.map((story) => (
          <article className="testimonial-management-card" key={story._id}>
            <div>
              <blockquote>{story.quote}</blockquote>
              <p>{story.name} · {story.role}{story.location ? ` · ${story.location}` : ''}</p>
              <span className={`inbox-status ${story.approved ? 'inbox-status-closed' : 'inbox-status-new'}`}>
                {story.approved ? 'Published' : 'Not published'}
              </span>
            </div>
            <Button type="button" variant="secondary" aria-pressed={Boolean(story.approved)} onClick={() => toggleApproval(story)}>
              {story.approved ? <EyeOff size={17} aria-hidden="true" /> : <Eye size={17} aria-hidden="true" />}
              {story.approved ? 'Hide story' : 'Publish story'}
            </Button>
          </article>
        ))}
      </section>
    </div>
  )
}

export default TestimonialManagement
