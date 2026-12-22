import { useState } from 'react'
import { Link } from 'react-router-dom'
import api from '../../Services/api'
import Button from '../../Components/UI/Button'
import FormField from '../../Components/UI/FormField'

const ForgotPassword = () => {
  const [email, setEmail] = useState('')
  const [submitting, setSubmitting] = useState(false)
  const [error, setError] = useState('')
  const [notice, setNotice] = useState('')

  const handleSubmit = async (event) => {
    event.preventDefault()
    try {
      setSubmitting(true)
      setError('')
      setNotice('')
      const response = await api.post('/api/auth/forgot-password', { email: email.trim().toLowerCase() })
      setNotice(response.data.message)
    } catch (requestError) {
      setError(requestError.response?.data?.message || 'Password recovery is unavailable right now.')
    } finally {
      setSubmitting(false)
    }
  }

  return (
    <div className="auth-shell">
      <section className="auth-card" aria-labelledby="forgot-password-heading">
        <h1 id="forgot-password-heading">Reset your password</h1>
        <p className="auth-intro">Enter the email address on your FarmTrade account.</p>
        {notice && <p className="auth-notice" role="status">{notice}</p>}
        {error && <p className="auth-error" role="alert">{error}</p>}
        <form className="auth-form" onSubmit={handleSubmit}>
          <FormField id="recovery-email" label="Email address">
            <input
              className="form-control"
              id="recovery-email"
              name="email"
              type="email"
              autoComplete="email"
              autoCapitalize="none"
              spellCheck={false}
              maxLength={254}
              value={email}
              onChange={(event) => setEmail(event.target.value)}
              required
            />
          </FormField>
          <Button type="submit" className="auth-submit" disabled={submitting}>
            {submitting ? 'Sending…' : 'Send reset link'}
          </Button>
        </form>
        <p className="auth-switch"><Link to="/login">Back to sign in</Link></p>
      </section>
    </div>
  )
}

export default ForgotPassword
