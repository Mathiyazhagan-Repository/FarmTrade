import { useCallback, useEffect, useState } from 'react'
import { BadgeCheck, Clock3, Image, MapPin, ShieldAlert, Store } from 'lucide-react'
import { Link } from 'react-router-dom'
import api from '../../Services/api'
import Button from '../../Components/UI/Button'
import FormField from '../../Components/UI/FormField'
import { ErrorState } from '../../Components/UI/Feedback'
import { normalizePhone } from '../../Utils/authValidation'

const emptyProfile = {
  businessName: '',
  sellerType: 'farm',
  farmAddress: '',
  locality: '',
  district: '',
  state: '',
  pinCode: '',
  businessPhone: '',
  description: '',
  specializations: '',
  yearsExperience: '',
}

const statusDetails = {
  incomplete: {
    label: 'Not started',
    description: 'Add your farm details to begin seller verification.',
    Icon: Store,
    tone: 'incomplete',
  },
  pending_verification: {
    label: 'Pending verification',
    description: 'Your details are saved. Seller tools stay locked until your account is verified.',
    Icon: Clock3,
    tone: 'pending',
  },
  active: {
    label: 'Active',
    description: 'Your seller account is active and eligible to use seller tools.',
    Icon: BadgeCheck,
    tone: 'approved',
  },
  rejected: {
    label: 'Changes requested',
    description: 'Update your details and send them for verification again.',
    Icon: ShieldAlert,
    tone: 'rejected',
  },
  suspended: {
    label: 'Suspended',
    description: 'Seller tools are unavailable. Contact FarmTrade support if you need help.',
    Icon: ShieldAlert,
    tone: 'rejected',
  },
}

const profileFormValues = (profile, account) => ({
  ...emptyProfile,
  businessName: profile?.businessName || '',
  sellerType: profile?.sellerType || 'farm',
  farmAddress: profile?.farmAddress || '',
  locality: profile?.locality || '',
  district: profile?.district || '',
  state: profile?.state || '',
  pinCode: profile?.pinCode || '',
  businessPhone: profile?.businessPhone || account?.phone || '',
  description: profile?.description || '',
  specializations: profile?.livestockSpecializations?.join(', ') || '',
  yearsExperience: profile?.yearsExperience ?? '',
})

const SellerOnboarding = () => {
  const [account, setAccount] = useState(null)
  const [sellerProfile, setSellerProfile] = useState(null)
  const [status, setStatus] = useState('incomplete')
  const [isLegacy, setIsLegacy] = useState(false)
  const [formData, setFormData] = useState(emptyProfile)
  const [loading, setLoading] = useState(true)
  const [submitting, setSubmitting] = useState(false)
  const [error, setError] = useState('')
  const [notice, setNotice] = useState('')

  const loadSellerAccount = useCallback(async () => {
    try {
      setLoading(true)
      setError('')
      const response = await api.get('/api/seller/me')
      const data = response.data.data
      setAccount(data.account)
      setSellerProfile(data.sellerProfile)
      setStatus(data.status)
      setIsLegacy(data.isLegacy)
      setFormData(profileFormValues(data.sellerProfile, data.account))
    } catch (requestError) {
      setError(requestError.response?.data?.message || 'Unable to load your seller information.')
    } finally {
      setLoading(false)
    }
  }, [])

  useEffect(() => {
    loadSellerAccount()
  }, [loadSellerAccount])

  const handleChange = (event) => {
    const { name, value } = event.target
    setFormData((currentData) => ({ ...currentData, [name]: value }))
    if (error) setError('')
  }

  const handleSubmit = async (event) => {
    event.preventDefault()
    const businessPhone = normalizePhone(formData.businessPhone)
    if (!businessPhone) {
      setError('Enter a valid Indian business mobile number.')
      return
    }

    const payload = {
      ...formData,
      businessName: formData.businessName.trim(),
      farmAddress: formData.farmAddress.trim(),
      locality: formData.locality.trim(),
      district: formData.district.trim(),
      state: formData.state.trim(),
      pinCode: formData.pinCode.trim(),
      businessPhone,
      description: formData.description.trim(),
      livestockSpecializations: formData.specializations
        .split(',')
        .map((item) => item.trim())
        .filter(Boolean),
      yearsExperience: formData.yearsExperience,
    }
    delete payload.specializations

    try {
      setSubmitting(true)
      setError('')
      setNotice('')
      const shouldUpdate = (Boolean(sellerProfile) && !(isLegacy && status === 'rejected')) ||
        account.role === 'seller'
      const response = shouldUpdate
        ? await api.put('/api/seller/me', payload)
        : await api.post('/api/seller/onboarding', payload)
      setSellerProfile(response.data.data.sellerProfile)
      setStatus(response.data.data.status)
      setIsLegacy(false)
      setNotice(response.data.message)
    } catch (requestError) {
      setError(requestError.response?.data?.message || 'Unable to save your seller information.')
    } finally {
      setSubmitting(false)
    }
  }

  if (loading) {
    return <div className="page-shell"><p role="status">Loading your seller account…</p></div>
  }

  if (error && !account) {
    return (
      <div className="page-shell">
        <ErrorState title="Seller information unavailable" description={error} onRetry={loadSellerAccount} />
      </div>
    )
  }

  const currentStatus = statusDetails[status] || statusDetails.incomplete
  const StatusIcon = currentStatus.Icon
  const image = account.profileImage
    ? account.profileImage.startsWith('http')
      ? account.profileImage
      : `${import.meta.env.VITE_API_URL || ''}${account.profileImage}`
    : ''
  const legacyApplicationPending = isLegacy && status === 'pending_verification'
  const canEdit = status !== 'suspended' && !legacyApplicationPending

  return (
    <div className="seller-onboarding-page">
      <header className="seller-onboarding-heading">
        <p className="section-kicker">Seller account</p>
        <h1>Your farm, on FarmTrade</h1>
        <p>Share the details buyers need to know about your livestock business.</p>
      </header>

      <div className="seller-onboarding-layout">
        <aside className="seller-onboarding-aside">
          <section className={`seller-onboarding-status seller-status-panel-${currentStatus.tone}`} aria-live="polite">
            <div className="seller-onboarding-status-icon"><StatusIcon size={20} aria-hidden="true" /></div>
            <div>
              <span>Account status</span>
              <h2>{currentStatus.label}</h2>
              <p>{currentStatus.description}</p>
            </div>
          </section>

          <section className="seller-account-card" aria-labelledby="seller-account-heading">
            <h2 id="seller-account-heading">Your account</h2>
            <div className="seller-account-identity">
              <div className="seller-account-avatar">
                {image
                  ? <img src={image} alt="" />
                  : <Image size={20} aria-hidden="true" />}
              </div>
              <div>
                <strong>{account.name}</strong>
                <Link to={account.role === 'seller' ? '/seller/profile' : '/profile'}>Edit your profile photo</Link>
              </div>
            </div>
            <dl className="seller-account-details">
              <div><dt>Email</dt><dd>{account.email}</dd></div>
              <div><dt>Mobile</dt><dd>{account.phone || 'Add a number in your profile'}</dd></div>
            </dl>
            <Link className="seller-account-profile-link" to={account.role === 'seller' ? '/seller/profile' : '/profile'}>
              Manage personal information
            </Link>
          </section>

          <p className="seller-onboarding-privacy">
            <MapPin size={16} aria-hidden="true" />
            Farm details are used to describe your business. Verification documents are not required here.
          </p>
        </aside>

        <section className="seller-onboarding-form-card" aria-labelledby="seller-form-heading">
          <div className="seller-onboarding-form-heading">
            <div className="seller-form-heading-icon"><Store size={20} aria-hidden="true" /></div>
            <div>
              <h2 id="seller-form-heading">Farm information</h2>
              <p>Fields marked required help buyers understand where and what you sell.</p>
            </div>
          </div>

          {notice && <p className="seller-onboarding-notice" role="status">{notice}</p>}
          {error && <p className="form-error" role="alert">{error}</p>}

          {canEdit ? (
            <form className="seller-onboarding-form" onSubmit={handleSubmit}>
              <div className="seller-onboarding-fields">
                <FormField id="seller-business-name" label="Farm or business name">
                  <input
                    className="form-control"
                    id="seller-business-name"
                    name="businessName"
                    autoComplete="organization"
                    maxLength={100}
                    value={formData.businessName}
                    onChange={handleChange}
                    required
                  />
                </FormField>
                <FormField id="seller-type" label="Seller type">
                  <select className="form-control" id="seller-type" name="sellerType" value={formData.sellerType} onChange={handleChange} required>
                    <option value="individual">Individual livestock owner</option>
                    <option value="farm">Farm</option>
                    <option value="business">Livestock business</option>
                    <option value="cooperative">Cooperative</option>
                  </select>
                </FormField>
                <div className="seller-onboarding-fields-full">
                  <FormField id="seller-farm-address" label="Farm address">
                    <textarea
                      className="form-control"
                      id="seller-farm-address"
                      name="farmAddress"
                      autoComplete="street-address"
                      maxLength={300}
                      value={formData.farmAddress}
                      onChange={handleChange}
                      required
                    />
                  </FormField>
                </div>
                <FormField id="seller-locality" label="Village or locality">
                  <input
                    className="form-control"
                    id="seller-locality"
                    name="locality"
                    autoComplete="address-level3"
                    maxLength={100}
                    value={formData.locality}
                    onChange={handleChange}
                    required
                  />
                </FormField>
                <FormField id="seller-district" label="District">
                  <input
                    className="form-control"
                    id="seller-district"
                    name="district"
                    autoComplete="address-level2"
                    maxLength={80}
                    value={formData.district}
                    onChange={handleChange}
                    required
                  />
                </FormField>
                <FormField id="seller-state" label="State">
                  <input
                    className="form-control"
                    id="seller-state"
                    name="state"
                    autoComplete="address-level1"
                    maxLength={80}
                    value={formData.state}
                    onChange={handleChange}
                    required
                  />
                </FormField>
                <FormField id="seller-pin-code" label="PIN code">
                  <input
                    className="form-control"
                    id="seller-pin-code"
                    name="pinCode"
                    inputMode="numeric"
                    autoComplete="postal-code"
                    pattern="[1-9][0-9]{5}"
                    maxLength={6}
                    value={formData.pinCode}
                    onChange={handleChange}
                    required
                  />
                </FormField>
                <FormField id="seller-business-phone" label="Business contact number" hint="Use an Indian mobile number, with or without +91.">
                  <input
                    className="form-control"
                    id="seller-business-phone"
                    name="businessPhone"
                    type="tel"
                    inputMode="tel"
                    autoComplete="tel"
                    value={formData.businessPhone}
                    onChange={handleChange}
                    required
                  />
                </FormField>
                <FormField id="seller-years-experience" label="Years of experience" hint="Optional">
                  <input
                    className="form-control"
                    id="seller-years-experience"
                    name="yearsExperience"
                    type="number"
                    min="0"
                    max="80"
                    step="1"
                    value={formData.yearsExperience}
                    onChange={handleChange}
                  />
                </FormField>
                <div className="seller-onboarding-fields-full">
                  <FormField id="seller-specializations" label="Livestock specialization" hint="Optional. Separate multiple types with commas.">
                    <input
                      className="form-control"
                      id="seller-specializations"
                      name="specializations"
                      maxLength={600}
                      value={formData.specializations}
                      onChange={handleChange}
                      placeholder="For example: dairy cattle, goats"
                    />
                  </FormField>
                </div>
                <div className="seller-onboarding-fields-full">
                  <FormField id="seller-description" label="About your farm" hint="Optional. Up to 1,000 characters.">
                    <textarea
                      className="form-control"
                      id="seller-description"
                      name="description"
                      maxLength={1000}
                      value={formData.description}
                      onChange={handleChange}
                    />
                  </FormField>
                </div>
              </div>

              <div className="seller-onboarding-actions">
                <Button type="submit" disabled={submitting}>
                  {submitting
                    ? 'Saving details…'
                    : status === 'rejected'
                      ? 'Update and send for verification'
                      : status === 'incomplete'
                        ? 'Send for verification'
                        : 'Save farm information'}
                </Button>
                <span>Submitting details does not activate seller tools.</span>
              </div>
            </form>
          ) : (
            <div className="seller-onboarding-locked" role="status">
              <p>
                {status === 'suspended'
                  ? 'Seller tools are disabled for this account.'
                  : 'Your earlier application is still under review. You can update these details after its status changes.'}
              </p>
              {status === 'suspended' && <Link to="/contact">Contact FarmTrade support</Link>}
            </div>
          )}
        </section>
      </div>
    </div>
  )
}

export default SellerOnboarding
