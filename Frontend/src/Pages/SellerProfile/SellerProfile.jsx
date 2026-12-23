import { useCallback, useEffect, useRef, useState } from 'react'
import {
  ArrowUpRight,
  BadgeCheck,
  Building2,
  Camera,
  Check,
  Clock3,
  ImagePlus,
  MapPin,
  ShieldCheck,
  Store,
  Trash2,
  UserRound,
} from 'lucide-react'
import { Link } from 'react-router-dom'
import api from '../../Services/api'
import { updateSessionUser } from '../../Services/authSession'
import Button from '../../Components/UI/Button'
import ConfirmationDialog from '../../Components/UI/ConfirmationDialog'
import FormField from '../../Components/UI/FormField'
import { ErrorState } from '../../Components/UI/Feedback'
import PasswordChangeForm from '../../Components/Auth/PasswordChangeForm'
import './SellerProfile.css'

const imageTypes = ['image/jpeg', 'image/png', 'image/webp', 'image/gif']
const imageLimit = 5

const imageUrl = (image) => {
  if (!image) return ''
  return image.startsWith('http') ? image : `${import.meta.env.VITE_API_URL || ''}${image}`
}

const dateFormat = new Intl.DateTimeFormat(undefined, { dateStyle: 'medium' })

const formatDate = (value) => {
  if (!value) return ''
  const date = new Date(value)
  return Number.isNaN(date.getTime()) ? '' : dateFormat.format(date)
}

const businessDraftFrom = (profile, pending = null) => {
  const source = { ...profile, ...(pending || {}) }
  return {
    businessName: source.businessName || '',
    sellerType: source.sellerType || 'farm',
    description: source.description || '',
    livestockSpecializations: source.livestockSpecializations?.join(', ') || '',
    yearsExperience: source.yearsExperience ?? '',
    businessPhone: source.businessPhone || '',
  }
}

const locationDraftFrom = (profile, pending = null) => {
  const source = { ...profile, ...(pending || {}) }
  return {
    farmAddress: source.farmAddress || '',
    locality: source.locality || '',
    district: source.district || '',
    state: source.state || '',
    pinCode: source.pinCode || '',
  }
}

const reviewCopy = {
  not_submitted: 'No business changes need review.',
  pending: 'Your current approved details stay in use while FarmTrade reviews these changes.',
  approved: 'Your latest business changes were approved.',
  rejected: 'Your latest business changes were not approved. Update them and send them for review.',
}

const profileLoadErrorMessage = (error) => {
  if (error.response?.status === 404) {
    return 'The connected backend does not have the Seller Profile API yet. Deploy the latest Backend changes, then reload this page.'
  }
  if (!error.response) {
    return 'The backend could not be reached. Check that it is running and that VITE_API_URL points to it.'
  }
  return error.response.data?.message ||
    `Your seller profile could not be loaded (HTTP ${error.response.status}). Please try again.`
}

const SellerProfile = () => {
  const [account, setAccount] = useState(null)
  const [sellerProfile, setSellerProfile] = useState(null)
  const [hasSellerProfile, setHasSellerProfile] = useState(false)
  const [businessReview, setBusinessReview] = useState(null)
  const [personalDraft, setPersonalDraft] = useState({ name: '', phone: '' })
  const [businessDraft, setBusinessDraft] = useState(businessDraftFrom({}))
  const [locationDraft, setLocationDraft] = useState(locationDraftFrom({}))
  const [loading, setLoading] = useState(true)
  const [savingSection, setSavingSection] = useState('')
  const [uploadingProfileImage, setUploadingProfileImage] = useState(false)
  const [removingProfileImage, setRemovingProfileImage] = useState(false)
  const [confirmProfileImageRemoval, setConfirmProfileImageRemoval] = useState(false)
  const [uploadingBusinessImages, setUploadingBusinessImages] = useState(false)
  const [selectedImages, setSelectedImages] = useState([])
  const [imagePreviews, setImagePreviews] = useState([])
  const [selectedImageForRemoval, setSelectedImageForRemoval] = useState('')
  const [removingImage, setRemovingImage] = useState(false)
  const [error, setError] = useState('')
  const [notice, setNotice] = useState('')
  const profileImageInput = useRef(null)
  const businessImagesInput = useRef(null)

  const loadProfile = useCallback(async () => {
    try {
      setLoading(true)
      setError('')
      const response = await api.get('/api/seller/profile')
      const data = response.data.data
      setAccount(data.account)
      setSellerProfile(data.sellerProfile)
      setHasSellerProfile(data.hasSellerProfile)
      setBusinessReview(data.businessReview)
      setPersonalDraft({ name: data.account.name || '', phone: data.account.phone || '' })
      setBusinessDraft(businessDraftFrom(data.sellerProfile, data.businessReview?.pendingChanges))
      setLocationDraft(locationDraftFrom(data.sellerProfile, data.businessReview?.pendingChanges))
      updateSessionUser(data.account)
    } catch (requestError) {
      setError(profileLoadErrorMessage(requestError))
    } finally {
      setLoading(false)
    }
  }, [])

  useEffect(() => {
    loadProfile()
  }, [loadProfile])

  useEffect(() => () => {
    imagePreviews.forEach((preview) => URL.revokeObjectURL(preview.url))
  }, [imagePreviews])

  const syncProfile = (data) => {
    const profile = data.sellerProfile
    const review = data.businessReview || businessReview
    setSellerProfile(profile)
    setBusinessReview(review)
    setBusinessDraft(businessDraftFrom(profile, review?.pendingChanges))
    setLocationDraft(locationDraftFrom(profile, review?.pendingChanges))
  }

  const handlePersonalSave = async (event) => {
    event.preventDefault()
    try {
      setSavingSection('personal')
      setError('')
      setNotice('')
      const response = await api.put('/api/seller/profile', {
        name: personalDraft.name.trim(),
        phone: personalDraft.phone,
      })
      setAccount(response.data.data)
      setPersonalDraft({
        name: response.data.data.name,
        phone: response.data.data.phone || '',
      })
      updateSessionUser(response.data.data)
      setNotice(response.data.message)
    } catch (requestError) {
      setError(requestError.response?.data?.message || 'Personal information could not be saved.')
    } finally {
      setSavingSection('')
    }
  }

  const handleBusinessSave = async (event) => {
    event.preventDefault()
    try {
      setSavingSection('business')
      setError('')
      setNotice('')
      const response = await api.put('/api/seller/business', {
        ...businessDraft,
        businessName: businessDraft.businessName.trim(),
        description: businessDraft.description.trim(),
        livestockSpecializations: businessDraft.livestockSpecializations
          .split(',')
          .map((item) => item.trim())
          .filter(Boolean),
      })
      syncProfile(response.data.data)
      setNotice(response.data.message)
    } catch (requestError) {
      setError(requestError.response?.data?.message || 'Business information could not be saved.')
    } finally {
      setSavingSection('')
    }
  }

  const handleLocationSave = async (event) => {
    event.preventDefault()
    try {
      setSavingSection('location')
      setError('')
      setNotice('')
      const response = await api.put('/api/seller/location', {
        ...locationDraft,
        farmAddress: locationDraft.farmAddress.trim(),
        locality: locationDraft.locality.trim(),
        district: locationDraft.district.trim(),
        state: locationDraft.state.trim(),
        pinCode: locationDraft.pinCode.trim(),
      })
      syncProfile(response.data.data)
      setNotice(response.data.message)
    } catch (requestError) {
      setError(requestError.response?.data?.message || 'Farm location could not be saved.')
    } finally {
      setSavingSection('')
    }
  }

  const handleProfileImageChange = async (event) => {
    const image = event.target.files?.[0]
    if (!image) return
    if (!imageTypes.includes(image.type)) {
      setError('Choose a JPEG, PNG, WebP or GIF image.')
      event.target.value = ''
      return
    }
    if (image.size > 5 * 1024 * 1024) {
      setError('Choose an image smaller than 5 MB.')
      event.target.value = ''
      return
    }

    const formData = new FormData()
    formData.append('image', image)
    try {
      setUploadingProfileImage(true)
      setError('')
      setNotice('')
      const response = await api.put('/api/seller/profile/image', formData)
      setAccount(response.data.data)
      updateSessionUser(response.data.data)
      setNotice('Profile photo updated.')
      event.target.value = ''
    } catch (requestError) {
      setError(requestError.response?.data?.message || 'Profile photo could not be updated.')
    } finally {
      setUploadingProfileImage(false)
    }
  }

  const handleProfileImageRemoval = async () => {
    try {
      setRemovingProfileImage(true)
      setError('')
      setNotice('')
      const response = await api.delete('/api/seller/profile/image')
      setAccount(response.data.data)
      updateSessionUser(response.data.data)
      setConfirmProfileImageRemoval(false)
      setNotice(response.data.message)
    } catch (requestError) {
      setError(requestError.response?.data?.message || 'Profile photo could not be removed.')
    } finally {
      setRemovingProfileImage(false)
    }
  }

  const handleBusinessImageSelection = (event) => {
    const files = Array.from(event.target.files || [])
    if (files.length === 0) return
    if (files.some((file) => !imageTypes.includes(file.type))) {
      setError('Choose JPEG, PNG, WebP or GIF images only.')
      event.target.value = ''
      return
    }
    if (files.some((file) => file.size > 5 * 1024 * 1024)) {
      setError('Each image must be smaller than 5 MB.')
      event.target.value = ''
      return
    }
    if ((sellerProfile.businessImages?.length || 0) + files.length > imageLimit) {
      setError(`Your farm gallery can contain up to ${imageLimit} images.`)
      event.target.value = ''
      return
    }

    setSelectedImages(files)
    setImagePreviews(files.map((file) => ({ name: file.name, url: URL.createObjectURL(file) })))
    setError('')
    setNotice('')
  }

  const clearImageSelection = () => {
    setSelectedImages([])
    setImagePreviews([])
    if (businessImagesInput.current) businessImagesInput.current.value = ''
  }

  const handleBusinessImageUpload = async () => {
    if (selectedImages.length === 0) return
    const formData = new FormData()
    selectedImages.forEach((image) => formData.append('images', image))
    try {
      setUploadingBusinessImages(true)
      setError('')
      setNotice('')
      const response = await api.post('/api/seller/business/images', formData)
      setSellerProfile((current) => ({
        ...current,
        businessImages: response.data.data.businessImages,
      }))
      clearImageSelection()
      setNotice(response.data.message)
    } catch (requestError) {
      setError(requestError.response?.data?.message || 'Business images could not be uploaded.')
    } finally {
      setUploadingBusinessImages(false)
    }
  }

  const handleBusinessImageRemoval = async () => {
    if (!selectedImageForRemoval) return
    try {
      setRemovingImage(true)
      setError('')
      const response = await api.delete('/api/seller/business/images', {
        data: { imagePath: selectedImageForRemoval },
      })
      setSellerProfile((current) => ({
        ...current,
        businessImages: response.data.data.businessImages,
      }))
      setSelectedImageForRemoval('')
      setNotice(response.data.message)
    } catch (requestError) {
      setError(requestError.response?.data?.message || 'Business image could not be removed.')
    } finally {
      setRemovingImage(false)
    }
  }

  if (loading) {
    return <div className="seller-profile-page"><p className="seller-profile-loading" role="status">Loading your seller profile…</p></div>
  }
  if (error && !account) {
    return (
      <div className="seller-profile-page">
        <ErrorState title="Seller profile unavailable" description={error} onRetry={loadProfile} />
      </div>
    )
  }

  const profileImage = imageUrl(account.profileImage)
  const profileStatus = sellerProfile.status || 'active'
  const reviewStatus = businessReview?.status || 'not_submitted'
  const businessImages = sellerProfile.businessImages || []

  return (
    <main className="seller-profile-page">
      <header className="seller-profile-heading">
        <div>
          <p className="seller-profile-kicker">Your seller workspace</p>
          <h1>Seller profile</h1>
          <p>Keep your personal details and farm information up to date.</p>
        </div>
        <span className={`seller-profile-status seller-profile-status-${profileStatus}`}>
          {profileStatus === 'active'
            ? <BadgeCheck size={17} aria-hidden="true" />
            : <Clock3 size={17} aria-hidden="true" />}
          {profileStatus === 'active' ? 'Seller account active' : profileStatus.replaceAll('_', ' ')}
        </span>
      </header>

      <section className="seller-profile-farm-banner" aria-label="Farm business overview">
        {sellerProfile.businessImages?.[0]
          ? <img src={imageUrl(sellerProfile.businessImages[0])} alt="" width="96" height="96" />
          : <span className="seller-profile-farm-mark"><Store size={23} aria-hidden="true" /></span>}
        <div>
          <span>Farm or business</span>
          <strong>{sellerProfile.businessName || account.name}</strong>
          <p>
            {[sellerProfile.locality, sellerProfile.district, sellerProfile.state].filter(Boolean).join(', ') ||
              'Add your farm location to complete this profile.'}
          </p>
        </div>
        <Link to="/dashboard">Back to dashboard <ArrowUpRight size={16} aria-hidden="true" /></Link>
      </section>

      <nav className="seller-profile-nav" aria-label="Seller profile sections">
        <a href="#seller-personal"><UserRound size={17} aria-hidden="true" /> Personal</a>
        <a href="#seller-business"><Building2 size={17} aria-hidden="true" /> Business</a>
        <a href="#seller-location"><MapPin size={17} aria-hidden="true" /> Farm location</a>
        <a href="#seller-images"><ImagePlus size={17} aria-hidden="true" /> Farm images</a>
        <a href="#seller-settings"><ShieldCheck size={17} aria-hidden="true" /> Account settings</a>
      </nav>

      {notice && <p className="seller-profile-notice" role="status"><Check size={17} aria-hidden="true" />{notice}</p>}
      {error && <p className="seller-profile-error" role="alert">{error}</p>}

      {!hasSellerProfile && (
        <aside className="seller-profile-migration" role="status">
          <Store size={20} aria-hidden="true" />
          <div>
            <strong>Complete your farm information first</strong>
            <p>Add your district, state and PIN code before managing business details and farm images.</p>
          </div>
          <Link to="/seller-onboarding">Complete farm information <ArrowUpRight size={16} aria-hidden="true" /></Link>
        </aside>
      )}

      {reviewStatus !== 'not_submitted' && (
        <aside className={`seller-profile-review seller-profile-review-${reviewStatus}`} role="status">
          {reviewStatus === 'pending' ? <Clock3 size={19} aria-hidden="true" /> : <ShieldCheck size={19} aria-hidden="true" />}
          <div>
            <strong>
              {reviewStatus === 'pending'
                ? `Business changes under review${formatDate(businessReview.submittedAt) ? ` · sent ${formatDate(businessReview.submittedAt)}` : ''}`
                : reviewStatus === 'approved' ? 'Business changes approved' : 'Review needs your attention'}
            </strong>
            <p>{reviewCopy[reviewStatus]}</p>
          </div>
        </aside>
      )}

      <div className="seller-profile-sections">
        <section className="seller-profile-section" id="seller-personal" aria-labelledby="seller-personal-title">
          <div className="seller-profile-section-heading">
            <span className="seller-profile-section-icon"><UserRound size={19} aria-hidden="true" /></span>
            <div>
              <h2 id="seller-personal-title">Personal information</h2>
              <p>Your account identity and contact details.</p>
            </div>
          </div>
          <div className="seller-profile-photo-row">
            {profileImage
              ? <img src={profileImage} alt={`${account.name} profile`} width="78" height="78" />
              : <span className="seller-profile-avatar" aria-hidden="true">{(account.name || 'S').slice(0, 1).toUpperCase()}</span>}
            <div>
              <strong>Profile photo</strong>
              <p>Use a clear JPEG, PNG, WebP or GIF image, up to 5 MB.</p>
              <FormField id="seller-profile-image" label="Choose a profile photo">
                <input
                  accept="image/jpeg,image/png,image/webp,image/gif"
                  className="seller-profile-file-input"
                  id="seller-profile-image"
                  onChange={handleProfileImageChange}
                  ref={profileImageInput}
                  type="file"
                />
              </FormField>
              {profileImage && (
                <Button
                  type="button"
                  variant="secondary"
                  disabled={uploadingProfileImage || removingProfileImage}
                  onClick={() => setConfirmProfileImageRemoval(true)}
                >
                  <Trash2 size={16} aria-hidden="true" />
                  Remove photo
                </Button>
              )}
              {uploadingProfileImage && <span className="seller-profile-inline-status" role="status">Uploading photo…</span>}
            </div>
          </div>
          <form className="seller-profile-form" onSubmit={handlePersonalSave}>
            <FormField id="seller-personal-name" label="Full name">
              <input
                autoComplete="name"
                className="form-control"
                id="seller-personal-name"
                maxLength={80}
                minLength={2}
                name="name"
                onChange={(event) => setPersonalDraft((current) => ({ ...current, name: event.target.value }))}
                required
                value={personalDraft.name}
              />
            </FormField>
            <FormField
              id="seller-personal-phone"
              label="Mobile number"
              hint="Phone changes are saved directly. FarmTrade does not verify phone numbers yet."
            >
              <input
                autoComplete="tel"
                className="form-control"
                id="seller-personal-phone"
                inputMode="tel"
                name="phone"
                onChange={(event) => setPersonalDraft((current) => ({ ...current, phone: event.target.value }))}
                required
                type="tel"
                value={personalDraft.phone}
              />
            </FormField>
            <div className="seller-profile-readonly">
              <span>Email address</span>
              <strong>{account.email}</strong>
              <small>Email changes need email verification, which isn’t available yet.</small>
            </div>
            <div className="seller-profile-form-actions">
              <Button type="submit" disabled={savingSection === 'personal'}>
                {savingSection === 'personal' ? 'Saving…' : 'Save personal information'}
              </Button>
            </div>
          </form>
        </section>

        <section className="seller-profile-section" id="seller-business" aria-labelledby="seller-business-title">
          <div className="seller-profile-section-heading">
            <span className="seller-profile-section-icon"><Building2 size={19} aria-hidden="true" /></span>
            <div>
              <h2 id="seller-business-title">Business information</h2>
              <p>Describe your farm and the livestock you work with.</p>
            </div>
          </div>
          {hasSellerProfile ? (
            <form className="seller-profile-form" onSubmit={handleBusinessSave}>
              <FormField id="seller-business-name" label="Farm or business name">
                <input
                  autoComplete="organization"
                  className="form-control"
                  id="seller-business-name"
                  maxLength={100}
                  minLength={2}
                  name="businessName"
                  onChange={(event) => setBusinessDraft((current) => ({ ...current, businessName: event.target.value }))}
                  required
                  value={businessDraft.businessName}
                />
              </FormField>
              <FormField id="seller-business-type" label="Seller type">
                <select
                  className="form-control"
                  id="seller-business-type"
                  name="sellerType"
                  onChange={(event) => setBusinessDraft((current) => ({ ...current, sellerType: event.target.value }))}
                  required
                  value={businessDraft.sellerType}
                >
                  <option value="individual">Individual livestock owner</option>
                  <option value="farm">Farm</option>
                  <option value="business">Livestock business</option>
                  <option value="cooperative">Cooperative</option>
                </select>
              </FormField>
              <FormField
                id="seller-business-phone"
                label="Business contact number"
                hint="Changes to this number go to review before they become active."
              >
                <input
                  autoComplete="tel"
                  className="form-control"
                  id="seller-business-phone"
                  inputMode="tel"
                  name="businessPhone"
                  onChange={(event) => setBusinessDraft((current) => ({ ...current, businessPhone: event.target.value }))}
                  required
                  type="tel"
                  value={businessDraft.businessPhone}
                />
              </FormField>
              <FormField id="seller-business-experience" label="Years of experience" hint="Optional">
                <input
                  className="form-control"
                  id="seller-business-experience"
                  max="80"
                  min="0"
                  name="yearsExperience"
                  onChange={(event) => setBusinessDraft((current) => ({ ...current, yearsExperience: event.target.value }))}
                  step="1"
                  type="number"
                  value={businessDraft.yearsExperience}
                />
              </FormField>
              <div className="seller-profile-form-wide">
                <FormField id="seller-specializations" label="Livestock specializations" hint="Separate multiple types with commas.">
                  <input
                    className="form-control"
                    id="seller-specializations"
                    maxLength={600}
                    name="livestockSpecializations"
                    onChange={(event) => setBusinessDraft((current) => ({
                      ...current,
                      livestockSpecializations: event.target.value,
                    }))}
                    placeholder="For example: dairy cattle, goats…"
                    value={businessDraft.livestockSpecializations}
                  />
                </FormField>
              </div>
              <div className="seller-profile-form-wide">
                <FormField id="seller-business-description" label="About your farm" hint="Optional. Up to 1,000 characters.">
                  <textarea
                    className="form-control"
                    id="seller-business-description"
                    maxLength={1000}
                    name="description"
                    onChange={(event) => setBusinessDraft((current) => ({ ...current, description: event.target.value }))}
                    rows={4}
                    value={businessDraft.description}
                  />
                </FormField>
              </div>
              <div className="seller-profile-form-note">
                Changes to your farm name, type or business phone need review. Your current approved details remain in use until approval.
              </div>
              <div className="seller-profile-form-actions">
                <Button type="submit" disabled={savingSection === 'business'}>
                  {savingSection === 'business' ? 'Saving…' : 'Save business information'}
                </Button>
              </div>
            </form>
          ) : (
            <p className="seller-profile-section-notice">Complete your farm information to edit these details.</p>
          )}
        </section>

        <section className="seller-profile-section" id="seller-location" aria-labelledby="seller-location-title">
          <div className="seller-profile-section-heading">
            <span className="seller-profile-section-icon"><MapPin size={19} aria-hidden="true" /></span>
            <div>
              <h2 id="seller-location-title">Farm location</h2>
              <p>Keep your farm address and local area current.</p>
            </div>
          </div>
          {hasSellerProfile ? (
            <form className="seller-profile-form" onSubmit={handleLocationSave}>
              <div className="seller-profile-form-wide">
                <FormField id="seller-farm-address" label="Farm address">
                  <textarea
                    autoComplete="street-address"
                    className="form-control"
                    id="seller-farm-address"
                    maxLength={300}
                    minLength={5}
                    name="farmAddress"
                    onChange={(event) => setLocationDraft((current) => ({ ...current, farmAddress: event.target.value }))}
                    required
                    rows={2}
                    value={locationDraft.farmAddress}
                  />
                </FormField>
              </div>
              <FormField id="seller-locality" label="Village or locality">
                <input
                  autoComplete="address-level3"
                  className="form-control"
                  id="seller-locality"
                  maxLength={100}
                  minLength={2}
                  name="locality"
                  onChange={(event) => setLocationDraft((current) => ({ ...current, locality: event.target.value }))}
                  required
                  value={locationDraft.locality}
                />
              </FormField>
              <FormField id="seller-district" label="District">
                <input
                  autoComplete="address-level2"
                  className="form-control"
                  id="seller-district"
                  maxLength={80}
                  minLength={2}
                  name="district"
                  onChange={(event) => setLocationDraft((current) => ({ ...current, district: event.target.value }))}
                  required
                  value={locationDraft.district}
                />
              </FormField>
              <FormField id="seller-state" label="State">
                <input
                  autoComplete="address-level1"
                  className="form-control"
                  id="seller-state"
                  maxLength={80}
                  minLength={2}
                  name="state"
                  onChange={(event) => setLocationDraft((current) => ({ ...current, state: event.target.value }))}
                  required
                  value={locationDraft.state}
                />
              </FormField>
              <FormField id="seller-pin-code" label="PIN code">
                <input
                  autoComplete="postal-code"
                  className="form-control"
                  id="seller-pin-code"
                  inputMode="numeric"
                  maxLength={6}
                  name="pinCode"
                  onChange={(event) => setLocationDraft((current) => ({ ...current, pinCode: event.target.value }))}
                  pattern="[1-9][0-9]{5}"
                  required
                  value={locationDraft.pinCode}
                />
              </FormField>
              <div className="seller-profile-form-note">
                Farm address and location changes need review before they replace your approved details.
              </div>
              <div className="seller-profile-form-actions">
                <Button type="submit" disabled={savingSection === 'location'}>
                  {savingSection === 'location' ? 'Saving…' : 'Save farm location'}
                </Button>
              </div>
            </form>
          ) : (
            <p className="seller-profile-section-notice">Complete your farm information to edit this location.</p>
          )}
        </section>

        <section className="seller-profile-section" id="seller-images" aria-labelledby="seller-images-title">
          <div className="seller-profile-section-heading">
            <span className="seller-profile-section-icon"><Camera size={19} aria-hidden="true" /></span>
            <div>
              <h2 id="seller-images-title">Farm images</h2>
              <p>Show buyers your farm and business surroundings.</p>
            </div>
            <span className="seller-profile-image-count">{businessImages.length} of {imageLimit}</span>
          </div>
          {hasSellerProfile ? (
            <>
              {businessImages.length > 0 || imagePreviews.length > 0 ? (
                <div className="seller-business-gallery">
                  {businessImages.map((image) => (
                    <figure className="seller-business-image" key={image}>
                      <img src={imageUrl(image)} alt="Farm and business" width="220" height="160" loading="lazy" />
                      <Button
                        aria-label="Remove farm image"
                        className="seller-business-image-remove"
                        disabled={removingImage}
                        onClick={() => setSelectedImageForRemoval(image)}
                        type="button"
                        variant="secondary"
                      >
                        <Trash2 size={16} aria-hidden="true" />
                      </Button>
                    </figure>
                  ))}
                  {imagePreviews.map((preview) => (
                    <figure className="seller-business-image seller-business-image-preview" key={preview.url}>
                      <img src={preview.url} alt={`Preview: ${preview.name}`} width="220" height="160" />
                      <figcaption>Ready to upload</figcaption>
                    </figure>
                  ))}
                </div>
              ) : (
                <div className="seller-business-gallery-empty">
                  <ImagePlus size={23} aria-hidden="true" />
                  <strong>No farm images yet</strong>
                  <p>Add up to five photos of your farm or business.</p>
                </div>
              )}
              {businessImages.length < imageLimit && (
                <div className="seller-business-upload">
                  <FormField
                    id="seller-business-images"
                    label="Choose farm images"
                    hint={`Select up to ${imageLimit - businessImages.length} more. JPEG, PNG, WebP or GIF, up to 5 MB each.`}
                  >
                    <input
                      accept="image/jpeg,image/png,image/webp,image/gif"
                      className="form-control"
                      id="seller-business-images"
                      multiple
                      name="images"
                      onChange={handleBusinessImageSelection}
                      ref={businessImagesInput}
                      type="file"
                    />
                  </FormField>
                  {selectedImages.length > 0 && (
                    <div className="seller-profile-form-actions">
                      <Button type="button" disabled={uploadingBusinessImages} onClick={handleBusinessImageUpload}>
                        {uploadingBusinessImages ? 'Uploading…' : `Upload ${selectedImages.length} ${selectedImages.length === 1 ? 'image' : 'images'}`}
                      </Button>
                      <Button type="button" variant="secondary" disabled={uploadingBusinessImages} onClick={clearImageSelection}>
                        Cancel
                      </Button>
                    </div>
                  )}
                </div>
              )}
            </>
          ) : (
            <p className="seller-profile-section-notice">Complete your farm information before adding business images.</p>
          )}
        </section>

        <section className="seller-profile-section seller-profile-security-section" id="seller-settings" aria-labelledby="seller-settings-title">
          <div className="seller-profile-section-heading">
            <span className="seller-profile-section-icon"><ShieldCheck size={19} aria-hidden="true" /></span>
            <div>
              <h2 id="seller-settings-title">Account settings</h2>
              <p>Protect your account with a strong, private password.</p>
            </div>
          </div>
          <PasswordChangeForm />
        </section>
      </div>

      <ConfirmationDialog
        open={confirmProfileImageRemoval}
        title="Remove your profile photo?"
        description="Your account and navigation will show your initials instead."
        confirmLabel="Remove photo"
        confirmingLabel="Removing…"
        isConfirming={removingProfileImage}
        centered
        onCancel={() => !removingProfileImage && setConfirmProfileImageRemoval(false)}
        onConfirm={handleProfileImageRemoval}
      />
      <ConfirmationDialog
        open={Boolean(selectedImageForRemoval)}
        title="Remove this farm image?"
        description="This image will be removed from your business gallery."
        confirmLabel="Remove image"
        confirmingLabel="Removing…"
        isConfirming={removingImage}
        onCancel={() => !removingImage && setSelectedImageForRemoval('')}
        onConfirm={handleBusinessImageRemoval}
      />
    </main>
  )
}

export default SellerProfile
