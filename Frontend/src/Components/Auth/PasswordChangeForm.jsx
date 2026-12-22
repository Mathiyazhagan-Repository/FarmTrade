import { useState } from 'react'
import { Check, Circle, Eye, EyeOff } from 'lucide-react'
import api from '../../Services/api'
import Button from '../UI/Button'
import FormField from '../UI/FormField'
import { isStrongPassword, passwordRequirements } from '../../Utils/authValidation'

const PasswordChangeForm = ({ initiallyOpen = false }) => {
  const [open, setOpen] = useState(initiallyOpen)
  const [passwords, setPasswords] = useState({ currentPassword: '', newPassword: '', confirmPassword: '' })
  const [showCurrent, setShowCurrent] = useState(false)
  const [showNew, setShowNew] = useState(false)
  const [showConfirm, setShowConfirm] = useState(false)
  const [submitting, setSubmitting] = useState(false)
  const [error, setError] = useState('')
  const [notice, setNotice] = useState('')

  const handleChange = (event) => {
    const { name, value } = event.target
    setPasswords((current) => ({ ...current, [name]: value }))
    if (error) setError('')
    if (notice) setNotice('')
  }

  const handleSubmit = async (event) => {
    event.preventDefault()
    if (!isStrongPassword(passwords.newPassword)) {
      setError('Use at least 8 characters, including one letter and one number.')
      return
    }
    if (passwords.newPassword !== passwords.confirmPassword) {
      setError('Passwords do not match.')
      return
    }
    if (passwords.currentPassword === passwords.newPassword) {
      setError('Choose a new password different from your current one.')
      return
    }

    try {
      setSubmitting(true)
      setError('')
      setNotice('')
      const requestData = {
        currentPassword: passwords.currentPassword,
        newPassword: passwords.newPassword,
      }
      await api.put('/api/auth/change-password', requestData)
      setPasswords({ currentPassword: '', newPassword: '', confirmPassword: '' })
      setNotice('Password changed. Other active sessions have been signed out.')
      if (!initiallyOpen) setOpen(false)
    } catch (requestError) {
      setError(requestError.response?.data?.message || 'Unable to change your password.')
    } finally {
      setSubmitting(false)
    }
  }

  const passwordInput = (id, name, label, value, visible, toggleVisibility, autocomplete, hint) => (
    <FormField id={id} label={label} hint={hint}>
      <div className="password-field">
        <input
          className="form-control"
          id={id}
          name={name}
          type={visible ? 'text' : 'password'}
          autoComplete={autocomplete}
          minLength={name === 'currentPassword' ? undefined : 8}
          maxLength={72}
          value={value}
          onChange={handleChange}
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
      {name === 'newPassword' && (
        <ul className="password-requirements" aria-label="Password requirements">
          {passwordRequirements(value).map(({ label: requirement, met }) => (
            <li className={met ? 'is-met' : ''} key={requirement}>
              {met ? <Check size={14} aria-hidden="true" /> : <Circle size={14} aria-hidden="true" />}
              {requirement}
            </li>
          ))}
        </ul>
      )}
    </FormField>
  )

  return (
    <section className="profile-security">
      {!open ? (
        <Button variant="secondary" onClick={() => setOpen(true)}>Change password</Button>
      ) : (
        <form className="profile-password-form" onSubmit={handleSubmit}>
          <h2>Change password</h2>
          {passwordInput(
            'currentPassword',
            'currentPassword',
            'Current password',
            passwords.currentPassword,
            showCurrent,
            () => setShowCurrent((visible) => !visible),
            'current-password'
          )}
          {passwordInput(
            'newPassword',
            'newPassword',
            'New password',
            passwords.newPassword,
            showNew,
            () => setShowNew((visible) => !visible),
            'new-password',
            'Use at least 8 characters, including one letter and one number.'
          )}
          {passwordInput(
            'confirmNewPassword',
            'confirmPassword',
            'Confirm new password',
            passwords.confirmPassword,
            showConfirm,
            () => setShowConfirm((visible) => !visible),
            'new-password'
          )}
          {error && <p className="form-error" role="alert">{error}</p>}
          <div className="profile-actions">
            <Button type="submit" disabled={submitting}>{submitting ? 'Saving…' : 'Save password'}</Button>
            {!initiallyOpen && (
              <Button type="button" variant="secondary" onClick={() => { setOpen(false); setError('') }}>
                Cancel
              </Button>
            )}
          </div>
        </form>
      )}
      {notice && <p className="auth-notice" role="status">{notice}</p>}
    </section>
  )
}

export default PasswordChangeForm
