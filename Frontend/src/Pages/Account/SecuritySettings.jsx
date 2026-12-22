import { useState } from 'react'
import { Link, useNavigate } from 'react-router-dom'
import api from '../../Services/api'
import { clearSession } from '../../Services/authSession'
import Button from '../../Components/UI/Button'
import FormField from '../../Components/UI/FormField'
import PasswordChangeForm from '../../Components/Auth/PasswordChangeForm'

const SecuritySettings = () => {
  const navigate = useNavigate()
  const [showDeactivation, setShowDeactivation] = useState(false)
  const [password, setPassword] = useState('')
  const [understood, setUnderstood] = useState(false)
  const [submitting, setSubmitting] = useState(false)
  const [error, setError] = useState('')

  const handleDeactivate = async (event) => {
    event.preventDefault()
    if (!understood) {
      setError('Confirm that you understand what deactivation does.')
      return
    }

    try {
      setSubmitting(true)
      setError('')
      const response = await api.post('/api/users/me/deactivate', { password })
      clearSession()
      navigate('/login', {
        replace: true,
        state: { message: response.data.message }
      })
    } catch (requestError) {
      setError(requestError.response?.data?.message || 'Unable to deactivate your account.')
    } finally {
      setSubmitting(false)
    }
  }

  return (
    <div className="account-section account-security-page">
      <header className="account-section-heading">
        <div>
          <h2>Sign-in security</h2>
          <p>Change your password or deactivate this buyer account.</p>
        </div>
      </header>

      <section className="account-security-block">
        <PasswordChangeForm initiallyOpen />
      </section>

      <section className="account-danger-zone" aria-labelledby="account-deactivation-heading">
        <div>
          <h3 id="account-deactivation-heading">Deactivate account</h3>
          <p>
            Deactivation signs you out and blocks future sign-ins. Your profile and saved addresses
            remain stored. Contact <Link to="/contact">FarmTrade support</Link> to restore access.
          </p>
        </div>
        {!showDeactivation ? (
          <Button variant="danger" onClick={() => { setShowDeactivation(true); setError('') }}>
            Deactivate account
          </Button>
        ) : (
          <form className="account-deactivation-form" onSubmit={handleDeactivate}>
            <FormField id="deactivation-password" label="Confirm your password">
              <input
                autoComplete="current-password"
                className="form-control"
                id="deactivation-password"
                maxLength={72}
                onChange={(event) => {
                  setPassword(event.target.value)
                  setError('')
                }}
                required
                type="password"
                value={password}
              />
            </FormField>
            <label className="account-checkbox" htmlFor="deactivation-confirm">
              <input
                checked={understood}
                id="deactivation-confirm"
                onChange={(event) => {
                  setUnderstood(event.target.checked)
                  setError('')
                }}
                type="checkbox"
              />
              <span>I understand I’ll need support to restore access.</span>
            </label>
            {error && <p className="account-error" role="alert">{error}</p>}
            <div className="account-form-actions">
              <Button type="submit" variant="danger" disabled={submitting}>
                {submitting ? 'Deactivating…' : 'Confirm deactivation'}
              </Button>
              <Button
                type="button"
                variant="secondary"
                disabled={submitting}
                onClick={() => {
                  setShowDeactivation(false)
                  setPassword('')
                  setUnderstood(false)
                  setError('')
                }}
              >
                Cancel
              </Button>
            </div>
          </form>
        )}
      </section>
    </div>
  )
}

export default SecuritySettings
