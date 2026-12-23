import { useState } from 'react'
import { Eye, EyeOff } from 'lucide-react'
import { Link, useLocation, useNavigate } from 'react-router-dom'
import api from '../../Services/api'
import Button from '../../Components/UI/Button'
import FormField from '../../Components/UI/FormField'
import { saveSession } from '../../Services/authSession'

const Login = () => {
  const navigate = useNavigate()
  const location = useLocation()
  const [formData, setFormData] = useState({ email: '', password: '' })
  const [showPassword, setShowPassword] = useState(false)
  const [submitting, setSubmitting] = useState(false)
  const [error, setError] = useState('')
  const notice = location.state?.message ||
    (new URLSearchParams(location.search).get('session') === 'expired'
      ? 'Your session expired. Sign in again to continue.'
      : '')

  const handleChange = (event) => {
    const { name, value } = event.target
    setFormData((currentData) => ({ ...currentData, [name]: value }))
    if (error) setError('')
  }

  const handleSubmit = async (event) => {
    event.preventDefault()
    try {
      setSubmitting(true)
      setError('')
      const response = await api.post('/api/auth/login', {
        email: formData.email.trim().toLowerCase(),
        password: formData.password,
      })
      if (!response.data.token || !response.data.data) {
        setError('The sign-in service is out of date. Please redeploy the backend and try again.')
        return
      }

      saveSession(response.data.data, response.data.token)
      const intendedRole = location.state?.intendedRole
      if (intendedRole === 'seller' && response.data.data.role === 'user') {
        navigate('/seller-onboarding', { replace: true })
      } else {
        const returnPath = location.state?.from
        navigate(
          typeof returnPath === 'string' && returnPath.startsWith('/') && !returnPath.startsWith('//')
            ? returnPath
            : '/',
          { replace: true }
        )
      }
    } catch (requestError) {
      const responseMessage = requestError.response?.data?.message
      const networkMessage = requestError.request
        ? 'Cannot reach the sign-in service. Check the API URL or server status.'
        : 'Unable to sign in. Please try again.'
      setError(responseMessage || networkMessage)
    } finally {
      setSubmitting(false)
    }
  }

  return (
    <div className="auth-shell">
      <section className="auth-card" aria-labelledby="login-heading">
        <h1 id="login-heading">Welcome back</h1>
        <p className="auth-intro">Sign in to continue to FarmTrade.</p>
        {notice && <p className="auth-notice" role="status">{notice}</p>}
        <form className="auth-form" onSubmit={handleSubmit}>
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
          <FormField id="password" label="Password">
            <div className="password-field">
              <input
                className="form-control"
                type={showPassword ? 'text' : 'password'}
                name="password"
                id="password"
                autoComplete="current-password"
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
          </FormField>
          <Link className="auth-forgot-link" to="/forgot-password">Forgot password?</Link>
          {error && <p className="auth-error" role="alert">{error}</p>}
          <Button type="submit" className="auth-submit" disabled={submitting}>
            {submitting ? 'Signing in…' : 'Sign in'}
          </Button>
        </form>
        <p className="auth-switch">New to FarmTrade? <Link to="/register">Create an account</Link></p>
      </section>
    </div>
  )
}

export default Login
