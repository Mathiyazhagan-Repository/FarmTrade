import { useCallback, useEffect, useRef, useState } from 'react'
import { MapPin, Pencil, Plus, Star, Trash2 } from 'lucide-react'
import { useLocation, useNavigate } from 'react-router-dom'
import api from '../../Services/api'
import { normalizePhone } from '../../Utils/authValidation'
import Button from '../../Components/UI/Button'
import FormField from '../../Components/UI/FormField'
import { ErrorState } from '../../Components/UI/Feedback'

const emptyAddress = {
  fullName: '',
  phone: '',
  addressLine: '',
  locality: '',
  city: '',
  district: '',
  state: '',
  pinCode: '',
  landmark: '',
  isDefault: false,
}

const addressFields = [
  { name: 'fullName', label: 'Full name', autoComplete: 'name', minLength: 2, maxLength: 80 },
  { name: 'phone', label: 'Phone number', type: 'tel', autoComplete: 'tel', maxLength: 16 },
  { name: 'addressLine', label: 'Address line', autoComplete: 'address-line1', minLength: 5, maxLength: 200, wide: true },
  { name: 'locality', label: 'Village or locality', autoComplete: 'address-line2', minLength: 2, maxLength: 100 },
  { name: 'city', label: 'City', autoComplete: 'address-level2', minLength: 2, maxLength: 100 },
  { name: 'district', label: 'District', minLength: 2, maxLength: 100 },
  { name: 'state', label: 'State', autoComplete: 'address-level1', minLength: 2, maxLength: 100 },
  { name: 'pinCode', label: 'PIN code', autoComplete: 'postal-code', inputMode: 'numeric', maxLength: 6 },
  { name: 'landmark', label: 'Landmark (optional)', maxLength: 120, wide: true },
]

const AddressesPage = () => {
  const location = useLocation()
  const navigate = useNavigate()
  const [addresses, setAddresses] = useState([])
  const [loading, setLoading] = useState(true)
  const [editorOpen, setEditorOpen] = useState(false)
  const [editingId, setEditingId] = useState('')
  const [draft, setDraft] = useState(emptyAddress)
  const [saving, setSaving] = useState(false)
  const [pendingDeleteId, setPendingDeleteId] = useState('')
  const [pendingAction, setPendingAction] = useState('')
  const [error, setError] = useState('')
  const [notice, setNotice] = useState('')
  const [fieldErrors, setFieldErrors] = useState({})
  const formRef = useRef(null)

  const loadAddresses = useCallback(async () => {
    try {
      setLoading(true)
      setError('')
      const response = await api.get('/api/users/me/addresses')
      setAddresses(response.data.data)
    } catch (requestError) {
      setError(requestError.response?.data?.message || 'Unable to load your addresses.')
    } finally {
      setLoading(false)
    }
  }, [])

  useEffect(() => {
    loadAddresses()
  }, [loadAddresses])

  const startNewAddress = () => {
    setDraft({ ...emptyAddress, isDefault: addresses.length === 0 })
    setEditingId('')
    setEditorOpen(true)
    setError('')
    setNotice('')
    setFieldErrors({})
  }

  const startEditAddress = (address) => {
    setDraft({
      fullName: address.fullName,
      phone: address.phone,
      addressLine: address.addressLine,
      locality: address.locality,
      city: address.city,
      district: address.district,
      state: address.state,
      pinCode: address.pinCode,
      landmark: address.landmark || '',
      isDefault: address.isDefault,
    })
    setEditingId(address.id)
    setEditorOpen(true)
    setError('')
    setNotice('')
    setFieldErrors({})
  }

  const handleChange = (event) => {
    const { name, value, checked, type } = event.target
    setDraft((current) => ({ ...current, [name]: type === 'checkbox' ? checked : value }))
    setFieldErrors((current) => ({ ...current, [name]: '' }))
    setError('')
  }

  const closeEditor = () => {
    setEditorOpen(false)
    setEditingId('')
    setDraft(emptyAddress)
    setError('')
    setFieldErrors({})
  }

  const handleSave = async (event) => {
    event.preventDefault()
    const phone = normalizePhone(draft.phone)
    const validationErrors = {}
    const requiredTextFields = ['fullName', 'addressLine', 'locality', 'city', 'district', 'state']
    for (const name of requiredTextFields) {
      const value = draft[name].trim()
      const minimum = name === 'fullName' ? 2 : name === 'addressLine' ? 5 : 2
      const maximum = name === 'fullName' ? 80 : name === 'addressLine' ? 200 : 100
      if (value.length < minimum || value.length > maximum) {
        validationErrors[name] = `Enter between ${minimum} and ${maximum} characters.`
      }
    }
    if (!phone) {
      validationErrors.phone = 'Enter a valid Indian mobile number.'
    }
    if (!/^\d{6}$/.test(draft.pinCode.trim())) {
      validationErrors.pinCode = 'Enter a 6-digit PIN code.'
    }
    if (draft.landmark.trim().length > 120) {
      validationErrors.landmark = 'Keep the landmark under 120 characters.'
    }
    if (Object.keys(validationErrors).length > 0) {
      setFieldErrors(validationErrors)
      setError('')
      const firstInvalidField = Object.keys(validationErrors)[0]
      requestAnimationFrame(() => {
        formRef.current?.querySelector(`[name="${firstInvalidField}"]`)?.focus()
      })
      return
    }

    const payload = { ...draft, phone, pinCode: draft.pinCode.trim() }
    try {
      setSaving(true)
      setFieldErrors({})
      setError('')
      const response = editingId
        ? await api.put(`/api/users/me/addresses/${editingId}`, payload)
        : await api.post('/api/users/me/addresses', payload)
      setNotice(response.data.message)
      closeEditor()
      await loadAddresses()
      const { returnTo, resumePurchase } = location.state || {}
      if (!editingId && returnTo?.startsWith('/details/') && resumePurchase?.animalId) {
        navigate(returnTo, {
          replace: true,
          state: {
            resumePurchase: {
              ...resumePurchase,
              deliveryAddressId: response.data.data.id,
            },
          },
        })
      }
    } catch (requestError) {
      setError(requestError.response?.data?.message || 'Unable to save this address.')
    } finally {
      setSaving(false)
    }
  }

  const handleSetDefault = async (addressId) => {
    try {
      setPendingAction(`default:${addressId}`)
      setError('')
      setNotice('')
      const response = await api.put(`/api/users/me/addresses/${addressId}/default`)
      setNotice(response.data.message)
      await loadAddresses()
    } catch (requestError) {
      setError(requestError.response?.data?.message || 'Unable to update your default address.')
    } finally {
      setPendingAction('')
    }
  }

  const handleDelete = async (addressId) => {
    try {
      setPendingAction(`remove:${addressId}`)
      setError('')
      setNotice('')
      const response = await api.delete(`/api/users/me/addresses/${addressId}`)
      setNotice(response.data.message)
      setPendingDeleteId('')
      await loadAddresses()
    } catch (requestError) {
      setError(requestError.response?.data?.message || 'Unable to remove this address.')
    } finally {
      setPendingAction('')
    }
  }

  if (loading) {
    return <p className="account-status" role="status">Loading your addresses…</p>
  }
  if (error && addresses.length === 0 && !editorOpen) {
    return <ErrorState title="Addresses unavailable" description={error} onRetry={loadAddresses} />
  }

  return (
    <div className="account-section">
      <header className="account-section-heading">
        <div>
          <h2>Delivery addresses</h2>
          <p>Save the places where you can collect livestock or receive deliveries.</p>
        </div>
        {!editorOpen && (
          <Button onClick={startNewAddress}>
            <Plus size={17} aria-hidden="true" />
            Add address
          </Button>
        )}
      </header>

      {notice && <p className="account-notice" role="status">{notice}</p>}
      {error && <p className="account-error" role="alert">{error}</p>}

      {editorOpen && (
        <form className="account-address-form" onSubmit={handleSave} ref={formRef}>
          <div className="account-form-heading">
            <div>
              <h3>{editingId ? 'Edit address' : 'Add an address'}</h3>
              <p>Enter the address details used to arrange collection or delivery.</p>
            </div>
          </div>
          <div className="account-field-grid">
            {addressFields.map(({ name, label, type, autoComplete, inputMode, minLength, maxLength, wide }) => (
              <div className={wide ? 'account-field-wide' : undefined} key={name}>
                <FormField
                  id={`address-${name}`}
                  label={label}
                  error={fieldErrors[name]}
                >
                  {name === 'addressLine' ? (
                    <textarea
                      autoComplete={autoComplete}
                      className="form-control"
                      id={`address-${name}`}
                      minLength={minLength}
                      maxLength={maxLength}
                      name={name}
                      onChange={handleChange}
                      required
                      rows={2}
                      value={draft[name]}
                    />
                  ) : (
                    <input
                      autoComplete={autoComplete}
                      className="form-control"
                      id={`address-${name}`}
                      inputMode={inputMode}
                      minLength={minLength}
                      maxLength={maxLength}
                      name={name}
                      onChange={handleChange}
                      required={name !== 'landmark'}
                      type={type || 'text'}
                      value={draft[name]}
                    />
                  )}
                </FormField>
              </div>
            ))}
            <label className="account-checkbox account-field-wide" htmlFor="address-default">
              <input
                checked={draft.isDefault}
                id="address-default"
                name="isDefault"
                onChange={handleChange}
                type="checkbox"
              />
              <span>Set as my default address</span>
            </label>
          </div>
          <div className="account-form-actions">
            <Button type="submit" disabled={saving}>
              {saving ? 'Saving…' : editingId ? 'Save address' : 'Add address'}
            </Button>
            <Button type="button" variant="secondary" onClick={closeEditor} disabled={saving}>
              Cancel
            </Button>
          </div>
        </form>
      )}

      {!editorOpen && addresses.length === 0 ? (
        <div className="account-empty-state">
          <MapPin size={28} aria-hidden="true" />
          <h3>No saved addresses</h3>
          <p>Add an address to keep collection and delivery details together.</p>
          <Button onClick={startNewAddress}>Add your first address</Button>
        </div>
      ) : (
        <div className="account-address-list">
          {addresses.map((address) => (
            <article
              className={`account-address${address.isDefault ? ' is-default' : ''}`}
              key={address.id}
            >
              <div className="account-address-copy">
                <div className="account-address-title">
                  <h3>{address.fullName}</h3>
                  {address.isDefault && (
                    <span className="account-default-badge">
                      <Star size={14} aria-hidden="true" />
                      Default
                    </span>
                  )}
                </div>
                <p>{address.addressLine}, {address.locality}</p>
                <p>{address.city}, {address.district}, {address.state} {address.pinCode}</p>
                {address.landmark && <p>Landmark: {address.landmark}</p>}
                <p>{address.phone}</p>
              </div>
              <div className="account-address-actions">
                {!address.isDefault && (
                  <Button
                    variant="ghost"
                    disabled={Boolean(pendingAction)}
                    onClick={() => handleSetDefault(address.id)}
                  >
                    {pendingAction === `default:${address.id}` ? 'Setting…' : 'Set as default'}
                  </Button>
                )}
                <Button variant="ghost" disabled={Boolean(pendingAction)} onClick={() => startEditAddress(address)}>
                  <Pencil size={16} aria-hidden="true" />
                  Edit
                </Button>
                {pendingDeleteId === address.id ? (
                  <div className="account-delete-confirm" role="group" aria-label={`Remove ${address.fullName}'s address`}>
                    <span>Remove this address?</span>
                    <Button
                      variant="danger"
                      disabled={Boolean(pendingAction)}
                      onClick={() => handleDelete(address.id)}
                    >
                      {pendingAction === `remove:${address.id}` ? 'Removing…' : 'Remove'}
                    </Button>
                    <Button
                      variant="secondary"
                      disabled={Boolean(pendingAction)}
                      onClick={() => setPendingDeleteId('')}
                    >
                      Keep
                    </Button>
                  </div>
                ) : (
                  <Button
                    variant="ghost"
                    disabled={Boolean(pendingAction)}
                    onClick={() => setPendingDeleteId(address.id)}
                  >
                    <Trash2 size={16} aria-hidden="true" />
                    Remove
                  </Button>
                )}
              </div>
            </article>
          ))}
        </div>
      )}
    </div>
  )
}

export default AddressesPage
