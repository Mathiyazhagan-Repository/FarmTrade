import { useEffect, useState } from 'react'
import { Check, Circle, Eye, EyeOff } from 'lucide-react'
import { Link, useLocation, useNavigate } from 'react-router-dom'
import api from '../../Services/api'
import Button from '../../Components/UI/Button'
import FormField from '../../Components/UI/FormField'
import { isStrongPassword, passwordRequirements } from '../../Utils/authValidation'

const ResetPassword = () => {
  const location = useLocation()
  const navigate = useNavigate()
  const [token] = useState(() => new URLSearchParams(location.hash.slice(1)).get('token') || '')
  const [password, setPassword] = useState('')
  const [confirmPassword, setConfirmPassword] = useState('')
  const [showPassword, setShowPassword] = useState(false)
  const [showConfirmPassword, setShowConfirmPassword] = useState(false)
  const [submitting, setSubmitting] = useState(false)
  const [error, setError] = useState(token ? '' : 'This password reset link is invalid or has expired.')

  useEffect(() => {
    if (!token) return
    window.history.replaceState(null, '', `${location.pathname}${location.search}`)
  }, [location.pathname, location.search, token])

  const handleSubmit = async (event) => {
    event.preventDefault()
    if (!isStrongPassword(password)) {
      setError('Use at least 8 characters, including one letter and one number.')
      return
    }
    if (password !== confirmPassword) {
      setError('Passwords do not match.')
      return
    }

    try {
      setSubmitting(true)
      setError('')
      await api.post('/api/auth/reset-password', { token, newPassword: password })
      navigate('/login', {
        replace: true,
        state: { message: 'Your password has been reset. Sign in with your new password.' },
      })
    } catch (requestError) {
      setError(requestError.response?.data?.message || 'Unable to reset your password. Request a new link and try again.')
    } finally {
      setSubmitting(false)
    }
  }

  const passwordField = (id, label, value, visible, toggleVisibility, onChange) => (
    <FormField id={id} label={label}>
      <div className="password-field">
        <input
          className="form-control"
          id={id}
          type={visible ? 'text' : 'password'}
          autoComplete="new-password"
          minLength={8}
          maxLength={72}
          value={value}
          onChange={(event) => { onChange(event.target.value); setError('') }}
          required
        />
        <button
          type="button"
          className="icon-button password-toggle"
          onClick={toggleVisibility}
          aria-label={visible ? `Hide ${label.toLowerCase()}` : `Show ${label.toLowerCase()}`}
          aria-pressed={visible}
        >
          {visible ? <EyeOff size={19} aria-hidden="true" /> : <Eye size={19} aria-hidden="true" />}
        </button>
      </div>
    </FormField>
  )

  return (
    <div className="auth-shell">
      <section className="auth-card" aria-labelledby="reset-password-heading">
        <h1 id="reset-password-heading">Choose a new password</h1>
        <p className="auth-intro">Use a strong password you have not used here before.</p>
        {error && <p className="auth-error" role="alert">{error}</p>}
        <form className="auth-form" onSubmit={handleSubmit}>
          {passwordField('new-password', 'New password', password, showPassword, () => setShowPassword((visible) => !visible), setPassword)}
          <ul className="password-requirements" aria-label="Password requirements">
            {passwordRequirements(password).map(({ label, met }) => (
              <li className={met ? 'is-met' : ''} key={label}>
                {met ? <Check size={14} aria-hidden="true" /> : <Circle size={14} aria-hidden="true" />}
                {label}
              </li>
            ))}
          </ul>
          {passwordField('confirm-new-password', 'Confirm new password', confirmPassword, showConfirmPassword, () => setShowConfirmPassword((visible) => !visible), setConfirmPassword)}
          <Button type="submit" className="auth-submit" disabled={submitting || !token}>
            {submitting ? 'Saving…' : 'Reset password'}
          </Button>
        </form>
        <p className="auth-switch"><Link to="/login">Back to sign in</Link></p>
      </section>
    </div>
  )
}

export default ResetPassword
