import { useState } from 'react'
import { Check, Circle, Eye, EyeOff } from 'lucide-react'
import { Link, useNavigate } from 'react-router-dom'
import api from '../../Services/api'
import Button from '../../Components/UI/Button'
import FormField from '../../Components/UI/FormField'
import { isStrongPassword, normalizePhone, passwordRequirements } from '../../Utils/authValidation'

const Register = () => {
  const navigate = useNavigate()
  const [formData, setFormData] = useState({
    name: '',
    email: '',
    phone: '',
    accountType: 'buyer',
    termsAccepted: false,
    password: '',
    confirmPassword: '',
  })
  const [showPassword, setShowPassword] = useState(false)
  const [showConfirmPassword, setShowConfirmPassword] = useState(false)
  const [submitting, setSubmitting] = useState(false)
  const [error, setError] = useState('')

  const handleChange = (event) => {
    const { name, value } = event.target
    const nextValue = event.target.type === 'checkbox' ? event.target.checked : value
    setFormData((currentData) => ({ ...currentData, [name]: nextValue }))
    if (error) setError('')
  }

  const handleSubmit = async (event) => {
    event.preventDefault()
    const phone = normalizePhone(formData.phone)

    if (!phone) {
      setError('Enter a valid Indian mobile number.')
      return
    }
    if (!isStrongPassword(formData.password)) {
      setError('Use at least 8 characters, including one letter and one number.')
      return
    }
    if (formData.password !== formData.confirmPassword) {
      setError('Passwords do not match.')
      return
    }
    if (!formData.termsAccepted) {
      setError('Accept the terms and privacy policy to create your account.')
      return
    }

    try {
      setSubmitting(true)
      setError('')
      await api.post('/api/auth/register', {
        name: formData.name.trim(),
        email: formData.email.trim().toLowerCase(),
        phone,
        password: formData.password,
        accountType: formData.accountType,
        termsAccepted: formData.termsAccepted,
      })
      navigate('/login', {
        replace: true,
        state: {
          message: formData.accountType === 'seller'
            ? 'Your account is ready. Sign in, then add your farm details for verification.'
            : 'Your buyer account is ready. Sign in to continue.',
          intendedRole: formData.accountType,
        },
      })
    } catch (requestError) {
      setError(requestError.response?.data?.message || 'Unable to create your account. Please try again.')
    } finally {
      setSubmitting(false)
    }
  }

  return (
    <div className="auth-shell">
      <section className="auth-card" aria-labelledby="register-heading">
        <h1 id="register-heading">Join FarmTrade</h1>
        <p className="auth-intro">Create an account to save and manage livestock listings.</p>
        <form className="auth-form" onSubmit={handleSubmit}>
          <FormField id="name" label="Full name">
            <input
              className="form-control"
              type="text"
              name="name"
              id="name"
              autoComplete="name"
              maxLength={80}
              value={formData.name}
              onChange={handleChange}
              required
            />
          </FormField>
          <FormField id="email" label="Email address">
            <input
              className="form-control"
              type="email"
              name="email"
              id="email"
              autoComplete="email"
              autoCapitalize="none"
              spellCheck={false}
              maxLength={254}
              value={formData.email}
              onChange={handleChange}
              required
            />
          </FormField>
          <FormField id="phone" label="Phone number" hint="Use an Indian mobile number, with or without +91.">
            <input
              className="form-control"
              type="tel"
              name="phone"
              id="phone"
              autoComplete="tel"
              inputMode="tel"
              value={formData.phone}
              onChange={handleChange}
              required
            />
          </FormField>
          <fieldset className="account-type-field">
            <legend>Account type</legend>
            <div className="account-type-options">
              <label className={`account-type-option${formData.accountType === 'buyer' ? ' is-selected' : ''}`}>
                <input
                  type="radio"
                  name="accountType"
                  value="buyer"
                  checked={formData.accountType === 'buyer'}
                  onChange={handleChange}
                />
                <span>
                  <strong>Buyer</strong>
                  <small>Browse, save and purchase livestock</small>
                </span>
              </label>
              <label className={`account-type-option${formData.accountType === 'seller' ? ' is-selected' : ''}`}>
                <input
                  type="radio"
                  name="accountType"
                  value="seller"
                  checked={formData.accountType === 'seller'}
                  onChange={handleChange}
                />
                <span>
                  <strong>Seller</strong>
                  <small>Apply to list and manage livestock</small>
                </span>
              </label>
            </div>
          </fieldset>
          <FormField id="password" label="Password">
            <div className="password-field">
              <input
                className="form-control"
                type={showPassword ? 'text' : 'password'}
                name="password"
                id="password"
                autoComplete="new-password"
                minLength={8}
                maxLength={72}
                value={formData.password}
                onChange={handleChange}
                required
              />
              <button
                type="button"
                className="icon-button password-toggle"
                onClick={() => setShowPassword((visible) => !visible)}
                aria-label={showPassword ? 'Hide password' : 'Show password'}
                aria-pressed={showPassword}
              >
                {showPassword ? <EyeOff size={19} aria-hidden="true" /> : <Eye size={19} aria-hidden="true" />}
              </button>
            </div>
            <ul className="password-requirements" aria-label="Password requirements">
              {passwordRequirements(formData.password).map(({ label, met }) => (
                <li className={met ? 'is-met' : ''} key={label}>
                  {met ? <Check size={14} aria-hidden="true" /> : <Circle size={14} aria-hidden="true" />}
                  {label}
                </li>
              ))}
            </ul>
          </FormField>
          <FormField id="confirmPassword" label="Confirm password">
            <div className="password-field">
              <input
                className="form-control"
                type={showConfirmPassword ? 'text' : 'password'}
                name="confirmPassword"
                id="confirmPassword"
                autoComplete="new-password"
                minLength={8}
                maxLength={72}
                value={formData.confirmPassword}
                onChange={handleChange}
                required
              />
              <button
                type="button"
                className="icon-button password-toggle"
                onClick={() => setShowConfirmPassword((visible) => !visible)}
                aria-label={showConfirmPassword ? 'Hide password confirmation' : 'Show password confirmation'}
                aria-pressed={showConfirmPassword}
              >
                {showConfirmPassword ? <EyeOff size={19} aria-hidden="true" /> : <Eye size={19} aria-hidden="true" />}
              </button>
            </div>
          </FormField>
          <label className="seller-checkbox-field registration-terms">
            <input
              type="checkbox"
              name="termsAccepted"
              checked={formData.termsAccepted}
              onChange={handleChange}
              required
            />
            <span>
              <strong>I agree to the terms and privacy policy</strong>
              <small>I understand seller tools remain unavailable until my account is verified.</small>
            </span>
          </label>
          {error && <p className="auth-error" role="alert">{error}</p>}
          <Button type="submit" className="auth-submit" disabled={submitting}>
            {submitting ? 'Creating account…' : 'Create account'}
          </Button>
        </form>
        <p className="auth-switch">Already have an account? <Link to="/login">Sign in</Link></p>
      </section>
    </div>
  )
}

export default Register
