import { useCallback, useEffect, useRef, useState } from 'react'
import api from '../../Services/api'
import { updateSessionUser } from '../../Services/authSession'
import { normalizePhone } from '../../Utils/authValidation'
import Button from '../../Components/UI/Button'
import FormField from '../../Components/UI/FormField'
import { ErrorState } from '../../Components/UI/Feedback'

const formatMemberDate = (value) => {
  const date = new Date(value)
  return Number.isNaN(date.getTime())
    ? 'Not available'
    : new Intl.DateTimeFormat(undefined, { dateStyle: 'long' }).format(date)
}

const ProfileSettings = () => {
  const [profile, setProfile] = useState(null)
  const [draft, setDraft] = useState({ name: '', phone: '' })
  const [loading, setLoading] = useState(true)
  const [editing, setEditing] = useState(false)
  const [saving, setSaving] = useState(false)
  const [uploading, setUploading] = useState(false)
  const [selectedImage, setSelectedImage] = useState(null)
  const [imagePreview, setImagePreview] = useState('')
  const [error, setError] = useState('')
  const [notice, setNotice] = useState('')
  const [fieldErrors, setFieldErrors] = useState({})
  const imageInput = useRef(null)
  const nameInput = useRef(null)
  const phoneInput = useRef(null)

  const loadProfile = useCallback(async () => {
    try {
      setLoading(true)
      setError('')
      const response = await api.get('/api/users/me')
      setProfile(response.data.data)
      setDraft({
        name: response.data.data.name || '',
        phone: response.data.data.phone || '',
      })
      updateSessionUser(response.data.data)
    } catch (requestError) {
      setError(requestError.response?.data?.message || 'Unable to load your profile.')
    } finally {
      setLoading(false)
    }
  }, [])

  useEffect(() => {
    loadProfile()
  }, [loadProfile])

  useEffect(() => () => {
    if (imagePreview) URL.revokeObjectURL(imagePreview)
  }, [imagePreview])

  const handleDraftChange = (event) => {
    const { name, value } = event.target
    setDraft((current) => ({ ...current, [name]: value }))
    setFieldErrors((current) => ({ ...current, [name]: '' }))
    setError('')
  }

  const handleProfileSave = async (event) => {
    event.preventDefault()
    const name = draft.name.trim()
    const phone = normalizePhone(draft.phone)
    if (name.length < 2 || name.length > 80) {
      setFieldErrors({ name: 'Enter a name between 2 and 80 characters.' })
      nameInput.current?.focus()
      return
    }
    if (!phone) {
      setFieldErrors({ phone: 'Enter a valid Indian mobile number.' })
      phoneInput.current?.focus()
      return
    }

    try {
      setSaving(true)
      setFieldErrors({})
      setError('')
      setNotice('')
      const response = await api.put('/api/users/me', { name, phone })
      setProfile(response.data.data)
      setDraft({ name: response.data.data.name, phone: response.data.data.phone })
      updateSessionUser(response.data.data)
      setEditing(false)
      setNotice('Profile details saved.')
    } catch (requestError) {
      setError(requestError.response?.data?.message || 'Unable to save your profile.')
    } finally {
      setSaving(false)
    }
  }

  const handleImageChange = (event) => {
    const image = event.target.files?.[0]
    if (!image) return
    if (!['image/jpeg', 'image/png', 'image/webp', 'image/gif'].includes(image.type)) {
      setError('Choose a JPEG, PNG, WebP or GIF image.')
      event.target.value = ''
      return
    }
    if (image.size > 5 * 1024 * 1024) {
      setError('Choose an image smaller than 5 MB.')
      event.target.value = ''
      return
    }

    setSelectedImage(image)
    setImagePreview(URL.createObjectURL(image))
    setError('')
    setNotice('')
  }

  const clearImageSelection = () => {
    setSelectedImage(null)
    setImagePreview('')
    if (imageInput.current) imageInput.current.value = ''
  }

  const handleImageUpload = async () => {
    if (!selectedImage) return
    const imageData = new FormData()
    imageData.append('image', selectedImage)

    try {
      setUploading(true)
      setError('')
      setNotice('')
      const response = await api.put('/api/users/me/profile-image', imageData)
      setProfile(response.data.data)
      updateSessionUser(response.data.data)
      clearImageSelection()
      setNotice('Profile photo updated.')
    } catch (requestError) {
      setError(requestError.response?.data?.message || 'Unable to update your profile photo.')
    } finally {
      setUploading(false)
    }
  }

  if (loading) {
    return <p className="account-status" role="status">Loading your profile…</p>
  }
  if (error && !profile) {
    return <ErrorState title="Profile unavailable" description={error} onRetry={loadProfile} />
  }

  const savedImage = profile?.profileImage
    ? profile.profileImage.startsWith('http')
      ? profile.profileImage
      : `${import.meta.env.VITE_API_URL || ''}${profile.profileImage}`
    : ''
  const avatar = imagePreview || savedImage

  return (
    <div className="account-section">
      <header className="account-section-heading">
        <div>
          <h2>Profile details</h2>
          <p>Update the name and phone number attached to your buyer account.</p>
        </div>
        {!editing && (
          <Button variant="secondary" onClick={() => { setEditing(true); setError(''); setFieldErrors({}) }}>
            Edit details
          </Button>
        )}
      </header>

      {notice && <p className="account-notice" role="status">{notice}</p>}
      {error && <p className="account-error" role="alert">{error}</p>}

      {editing ? (
        <form className="account-field-grid" onSubmit={handleProfileSave}>
          <FormField id="account-name" label="Full name" error={fieldErrors.name}>
            <input
              autoComplete="name"
              className="form-control"
              id="account-name"
              maxLength={80}
              name="name"
              onChange={handleDraftChange}
              ref={nameInput}
              required
              value={draft.name}
            />
          </FormField>
          <FormField
            id="account-phone"
            label="Phone number"
            hint="Use an Indian mobile number, with or without +91."
            error={fieldErrors.phone}
          >
            <input
              autoComplete="tel"
              className="form-control"
              id="account-phone"
              inputMode="tel"
              name="phone"
              onChange={handleDraftChange}
              ref={phoneInput}
              required
              type="tel"
              value={draft.phone}
            />
          </FormField>
          <div className="account-form-actions">
            <Button type="submit" disabled={saving}>
              {saving ? 'Saving…' : 'Save changes'}
            </Button>
            <Button
              type="button"
              variant="secondary"
              onClick={() => {
                setDraft({ name: profile.name || '', phone: profile.phone || '' })
                setEditing(false)
                setFieldErrors({})
                setError('')
              }}
            >
              Cancel
            </Button>
          </div>
        </form>
      ) : (
        <dl className="account-detail-list">
          <div>
            <dt>Full name</dt>
            <dd>{profile.name}</dd>
          </div>
          <div>
            <dt>Phone number</dt>
            <dd>{profile.phone || 'Add a phone number'}</dd>
          </div>
          <div className="account-detail-wide">
            <dt>Email address</dt>
            <dd>{profile.email}</dd>
            <p>Email changes aren’t available until email verification is supported.</p>
          </div>
          <div>
            <dt>Member since</dt>
            <dd>{formatMemberDate(profile.createdAt)}</dd>
          </div>
          <div>
            <dt>Account type</dt>
            <dd>Buyer</dd>
          </div>
        </dl>
      )}

      <section className="account-photo-section" aria-labelledby="account-photo-heading">
        <div>
          <h3 id="account-photo-heading">Profile photo</h3>
          <p>Choose a clear image. Use JPEG, PNG, WebP or GIF, up to 5 MB.</p>
        </div>
        <div className="account-photo-editor">
          {avatar ? (
            <img className="account-photo" src={avatar} alt="Selected profile preview" width="72" height="72" />
          ) : (
            <span className="account-photo account-photo-fallback" aria-hidden="true">
              {(profile.name || 'B').slice(0, 1).toUpperCase()}
            </span>
          )}
          <div className="account-photo-fields">
            <FormField id="account-photo" label="Choose a photo">
              <input
                accept="image/jpeg,image/png,image/webp,image/gif"
                className="form-control"
                id="account-photo"
                onChange={handleImageChange}
                ref={imageInput}
                type="file"
              />
            </FormField>
            {selectedImage && (
              <div className="account-form-actions">
                <Button type="button" onClick={handleImageUpload} disabled={uploading}>
                  {uploading ? 'Uploading…' : 'Save photo'}
                </Button>
                <Button type="button" variant="secondary" onClick={clearImageSelection} disabled={uploading}>
                  Cancel
                </Button>
              </div>
            )}
          </div>
        </div>
      </section>
    </div>
  )
}

export default ProfileSettings
