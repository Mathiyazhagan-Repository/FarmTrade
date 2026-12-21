import { useCallback, useEffect, useState } from 'react'
import { Link } from 'react-router-dom'
import api from '../../Services/api'
import Button from '../../Components/UI/Button'
import FormField from '../../Components/UI/FormField'
import { ErrorState } from '../../Components/UI/Feedback'
import { updateSessionUser } from '../../Services/authSession'
import { isStrongPassword, normalizePhone } from '../../Utils/authValidation'

const Profile = () => {
  const [user, setUser] = useState(null)
  const [savedUser, setSavedUser] = useState(null)
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')
  const [editMode, setEditMode] = useState(false)
  const [showPasswordForm, setShowPasswordForm] = useState(false)
  const [passwordData, setPasswordData] = useState({ currentPassword: '', newPassword: '' })
  const [avatarFile, setAvatarFile] = useState(null)
  const [avatarPreview, setAvatarPreview] = useState('')
  const [savingProfile, setSavingProfile] = useState(false)
  const [savingPassword, setSavingPassword] = useState(false)
  const [uploadingAvatar, setUploadingAvatar] = useState(false)
  const [notice, setNotice] = useState('')

  const fetchProfile = useCallback(async () => {
    try {
      setLoading(true)
      setError('')
      const response = await api.get('/api/auth/me')
      setUser(response.data.data)
      setSavedUser(response.data.data)
      updateSessionUser(response.data.data)
    } catch (requestError) {
      setError(requestError.response?.data?.message || 'Unable to load your profile.')
    } finally {
      setLoading(false)
    }
  }, [])

  useEffect(() => {
    fetchProfile()
  }, [fetchProfile])

  useEffect(() => () => {
    if (avatarPreview) URL.revokeObjectURL(avatarPreview)
  }, [avatarPreview])

  const handleProfileChange = (event) => {
    const { name, value } = event.target
    setUser((currentUser) => ({ ...currentUser, [name]: value }))
  }

  const handleUpdate = async (event) => {
    event.preventDefault()
    const phone = normalizePhone(user.phone)
    if (!phone) {
      setError('Enter a valid Indian mobile number.')
      return
    }

    try {
      setSavingProfile(true)
      setError('')
      const response = await api.put('/api/auth/me', { name: user.name.trim(), phone })
      setUser(response.data.data)
      setSavedUser(response.data.data)
      updateSessionUser(response.data.data)
      setEditMode(false)
      setNotice('Profile updated.')
    } catch (requestError) {
      setError(requestError.response?.data?.message || 'Unable to update your profile.')
    } finally {
      setSavingProfile(false)
    }
  }

  const handleAvatarChange = (event) => {
    const file = event.target.files?.[0]
    if (!file) return

    setAvatarFile(file)
    setAvatarPreview(URL.createObjectURL(file))
    setError('')
  }

  const handleAvatarUpload = async () => {
    if (!avatarFile) return

    const imageData = new FormData()
    imageData.append('image', avatarFile)

    try {
      setUploadingAvatar(true)
      setError('')
      const response = await api.post('/api/auth/me/avatar', imageData)
      setUser(response.data.data)
      setSavedUser(response.data.data)
      updateSessionUser(response.data.data)
      setAvatarFile(null)
      setAvatarPreview('')
      setNotice('Profile photo updated.')
    } catch (requestError) {
      setError(requestError.response?.data?.message || 'Unable to update your profile photo.')
    } finally {
      setUploadingAvatar(false)
    }
  }

  const handlePasswordChange = (event) => {
    const { name, value } = event.target
    setPasswordData((currentData) => ({ ...currentData, [name]: value }))
  }

  const handleChangePassword = async (event) => {
    event.preventDefault()
    if (!isStrongPassword(passwordData.newPassword)) {
      setError('Use at least 8 characters, including one letter and one number.')
      return
    }
    if (passwordData.currentPassword === passwordData.newPassword) {
      setError('Choose a new password different from your current one.')
      return
    }

    try {
      setSavingPassword(true)
      setError('')
      await api.put('/api/auth/change-password', passwordData)
      setPasswordData({ currentPassword: '', newPassword: '' })
      setShowPasswordForm(false)
      setNotice('Password changed. Other active sessions have been signed out.')
    } catch (requestError) {
      setError(requestError.response?.data?.message || 'Unable to change your password.')
    } finally {
      setSavingPassword(false)
    }
  }

  if (loading) {
    return <div className="page-shell"><p role="status">Loading profile…</p></div>
  }

  if (error && !user) {
    return <div className="page-shell"><ErrorState title="Profile unavailable" description={error} onRetry={fetchProfile} /></div>
  }

  return (
    <section className="profile-card">
      <div className="section-heading">
        <div>
          <p className="section-kicker">Account settings</p>
          <h1>My profile</h1>
        </div>
        {!editMode && <Button variant="secondary" onClick={() => setEditMode(true)}>Edit profile</Button>}
      </div>
      {notice && <p className="auth-notice" role="status">{notice}</p>}
      {error && <p className="form-error" role="alert">{error}</p>}

      {editMode ? (
        <form className="profile-info-grid" onSubmit={handleUpdate}>
          <FormField id="profile-name" label="Name">
            <input className="form-control" id="profile-name" name="name" autoComplete="name" maxLength={80} value={user.name} onChange={handleProfileChange} required />
          </FormField>
          <FormField id="profile-phone" label="Phone number" hint="Use an Indian mobile number, with or without +91.">
            <input className="form-control" id="profile-phone" name="phone" type="tel" autoComplete="tel" inputMode="tel" value={user.phone || ''} onChange={handleProfileChange} required />
          </FormField>
          <div className="profile-actions">
            <Button type="submit" disabled={savingProfile}>{savingProfile ? 'Saving…' : 'Save changes'}</Button>
            <Button type="button" variant="secondary" onClick={() => { setUser(savedUser); setEditMode(false) }}>Cancel</Button>
          </div>
        </form>
      ) : (
        <div className="profile-info-grid">
          <div className="profile-info-item"><span>Name</span><strong>{user.name}</strong></div>
          <div className="profile-info-item"><span>Email</span><strong>{user.email}</strong></div>
          <div className="profile-info-item"><span>Phone</span><strong>{user.phone || 'Add a phone number'}</strong></div>
          <div className="profile-info-item"><span>Role</span><strong>{user.role}</strong></div>
          <div className="profile-info-item"><span>Member since</span><strong>{new Date(user.createdAt).toLocaleDateString()}</strong></div>
        </div>
      )}

      <section className="profile-avatar-section" aria-labelledby="profile-photo-heading">
        <div>
          <h2 id="profile-photo-heading">Profile photo</h2>
          <p>Use a JPEG, PNG, WebP, or GIF image up to 5 MB.</p>
        </div>
        <div className="profile-avatar-controls">
          {(avatarPreview || (user.profileImage && `${import.meta.env.VITE_API_URL}${user.profileImage}`)) ? (
            <img
              className="profile-avatar"
              src={avatarPreview || `${import.meta.env.VITE_API_URL}${user.profileImage}`}
              alt="Profile preview"
            />
          ) : (
            <span className="profile-avatar profile-avatar-fallback" aria-hidden="true">
              {(user.name || 'U').slice(0, 1).toUpperCase()}
            </span>
          )}
          <FormField id="profile-image" label="Choose a photo">
            <input
              className="form-control"
              id="profile-image"
              name="image"
              type="file"
              accept="image/jpeg,image/png,image/webp,image/gif"
              onChange={handleAvatarChange}
            />
          </FormField>
          <Button type="button" variant="secondary" onClick={handleAvatarUpload} disabled={!avatarFile || uploadingAvatar}>
            {uploadingAvatar ? 'Uploading…' : 'Upload photo'}
          </Button>
        </div>
      </section>

      <div className="profile-security">
        {!showPasswordForm ? (
          <Button variant="secondary" onClick={() => setShowPasswordForm(true)}>Change password</Button>
        ) : (
          <form className="profile-password-form" onSubmit={handleChangePassword}>
            <h2>Change password</h2>
            <FormField id="currentPassword" label="Current password">
              <input className="form-control" id="currentPassword" name="currentPassword" type="password" autoComplete="current-password" value={passwordData.currentPassword} onChange={handlePasswordChange} required />
            </FormField>
            <FormField id="newPassword" label="New password" hint="Use at least 8 characters, including one letter and one number.">
              <input className="form-control" id="newPassword" name="newPassword" type="password" autoComplete="new-password" minLength={8} maxLength={72} value={passwordData.newPassword} onChange={handlePasswordChange} required />
            </FormField>
            <div className="profile-actions">
              <Button type="submit" disabled={savingPassword}>{savingPassword ? 'Saving…' : 'Save password'}</Button>
              <Button type="button" variant="secondary" onClick={() => setShowPasswordForm(false)}>Cancel</Button>
            </div>
          </form>
        )}
        <Link to="/" className="back-link">Back to marketplace</Link>
      </div>
    </section>
  )
}

export default Profile
