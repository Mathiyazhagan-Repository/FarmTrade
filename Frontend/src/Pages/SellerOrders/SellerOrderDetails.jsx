import { useCallback, useEffect, useMemo, useState } from 'react'
import {
  ArrowLeft,
  ArrowRight,
  BadgeCheck,
  Check,
  Clock3,
  MapPin,
  MessageSquareText,
  PackageCheck,
  Phone,
  Truck,
  UserRound,
} from 'lucide-react'
import { Link, useParams } from 'react-router-dom'
import Button from '../../Components/UI/Button'
import ConfirmationDialog from '../../Components/UI/ConfirmationDialog'
import { ErrorState } from '../../Components/UI/Feedback'
import FormField from '../../Components/UI/FormField'
import Toast from '../../Components/UI/Toast'
import DashboardSidebar from '../../Components/UI/DashboardSidebar'
import { getSellerOrder, updateSellerOrder } from '../../Services/sellerOrders'
import { formatEnquiryDate } from '../../Utils/enquiries'
import formatCurrency from '../../Utils/formatCurrency'
import { sellerOrderMethodLabels, sellerOrderStatusLabels } from '../../Utils/sellerOrders'

const imageSource = (image) => (
  image?.startsWith('http') ? image : `${import.meta.env.VITE_API_URL || ''}${image || ''}`
)

const orderSteps = (method, status) => {
  if (method === 'pickup') return ['new', 'processing', 'ready_for_pickup', 'completed']
  if (method === 'local_transport') return ['new', 'processing', 'ready_for_pickup', 'in_transit', 'completed']
  if (method === 'delivery') return ['new', 'processing', 'in_transit', 'completed']
  if (status === 'completed') return ['new', 'completed']
  return ['new', 'processing']
}

const stepLabels = {
  new: 'Accepted',
  processing: 'Preparing',
  ready_for_pickup: 'Ready for pickup',
  in_transit: 'In transit',
  completed: 'Both confirmed',
}

const requestHistoryLabels = {
  accepted: 'Request accepted',
  awaiting_payment: 'Awaiting direct payment',
  confirmed: 'Request confirmed',
  completed: 'Both parties confirmed completion',
  cancelled: 'Request cancelled',
}

const SellerOrderDetails = () => {
  const { id } = useParams()
  const [order, setOrder] = useState(null)
  const [method, setMethod] = useState('')
  const [agreedAmount, setAgreedAmount] = useState('')
  const [pickupInstructions, setPickupInstructions] = useState('')
  const [deliveryInfo, setDeliveryInfo] = useState('')
  const [deliveryFee, setDeliveryFee] = useState('')
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')
  const [saving, setSaving] = useState(false)
  const [cancelOpen, setCancelOpen] = useState(false)
  const [toast, setToast] = useState(null)

  const loadOrder = useCallback(async () => {
    try {
      setLoading(true)
      setError('')
      const response = await getSellerOrder(id)
      const loadedOrder = response.data.data
      setOrder(loadedOrder)
      setMethod(loadedOrder.fulfillmentMethod || '')
      setAgreedAmount(loadedOrder.agreedAmount == null ? '' : String(loadedOrder.agreedAmount))
      setPickupInstructions(loadedOrder.pickupInstructions || '')
      setDeliveryInfo(loadedOrder.deliveryInfo || '')
      setDeliveryFee(loadedOrder.deliveryFee == null ? '' : String(loadedOrder.deliveryFee))
    } catch (requestError) {
      console.error('Seller order details could not be loaded:', requestError)
      setError(requestError.response?.data?.message || 'Order details could not be loaded.')
    } finally {
      setLoading(false)
    }
  }, [id])

  useEffect(() => {
    loadOrder()
  }, [loadOrder])

  const dismissToast = useCallback(() => setToast(null), [])
  const isActive = order && !['completed', 'cancelled'].includes(order.fulfillmentStatus)
  const isEditable = order?.fulfillmentStatus === 'new'
  const steps = useMemo(
    () => orderSteps(order?.fulfillmentMethod, order?.fulfillmentStatus),
    [order?.fulfillmentMethod, order?.fulfillmentStatus]
  )
  const currentStepIndex = steps.indexOf(order?.fulfillmentStatus)
  const progress = currentStepIndex < 0 || steps.length < 2
    ? 0
    : (currentStepIndex / (steps.length - 1)) * 100
  const methodForActions = order?.fulfillmentMethod
  const canStartProcessing = order?.fulfillmentStatus === 'new' && Boolean(methodForActions || method)
  const canMarkReady = order?.fulfillmentStatus === 'processing' &&
    ['pickup', 'local_transport'].includes(methodForActions)
  const canMarkInTransit = ['processing', 'ready_for_pickup'].includes(order?.fulfillmentStatus) &&
    ['local_transport', 'delivery'].includes(methodForActions)
  const canCancel = ['new', 'processing', 'ready_for_pickup'].includes(order?.fulfillmentStatus) &&
    ['accepted', 'awaiting_payment'].includes(order?.status)

  const saveOrderDetails = async (event) => {
    event.preventDefault()
    try {
      setSaving(true)
      const update = {
        pickupInstructions,
        ...(method === 'pickup' ? { deliveryFee: '0' } : {}),
        ...(method === 'delivery' && deliveryFee !== '' ? { deliveryFee } : {}),
        ...(order.fulfillmentMethod === 'local_transport' || order.fulfillmentMethod === 'delivery' || method === 'local_transport' || method === 'delivery'
          ? { deliveryInfo }
          : {}),
        ...(isEditable ? { fulfillmentMethod: method || '', agreedAmount: agreedAmount || null } : {}),
      }
      const response = await updateSellerOrder(id, update)
      setOrder(response.data.data)
      setToast({ message: response.data.message || 'Order details saved.', type: 'success' })
    } catch (requestError) {
      setToast({
        message: requestError.response?.data?.message || 'Order details could not be saved.',
        type: 'error',
      })
    } finally {
      setSaving(false)
    }
  }

  const updateStatus = async (status) => {
    try {
      setSaving(true)
      const update = status === 'processing' && order.fulfillmentStatus === 'new'
        ? {
          status,
          fulfillmentMethod: method || '',
          agreedAmount: agreedAmount || null,
          pickupInstructions,
          ...(method === 'pickup' ? { deliveryFee: '0' } : {}),
          ...(method === 'delivery' && deliveryFee !== '' ? { deliveryFee } : {}),
          ...(['local_transport', 'delivery'].includes(method) ? { deliveryInfo } : {}),
        }
        : { status }
      const response = await updateSellerOrder(id, update)
      setOrder(response.data.data)
      setCancelOpen(false)
      setToast({
        message: response.data.message || 'Order updated.',
        type: 'success',
      })
    } catch (requestError) {
      setToast({
        message: requestError.response?.data?.message || 'Order status could not be updated.',
        type: 'error',
      })
    } finally {
      setSaving(false)
    }
  }

  if (loading) {
    return (
      <div className="dashboard-shell seller-dashboard-shell seller-orders-shell">
        <DashboardSidebar role="seller" />
        <main className="dashboard-main seller-order-details-page">
          <p className="seller-order-loading" role="status">Loading order details…</p>
        </main>
      </div>
    )
  }

  if (error || !order) {
    return (
      <div className="dashboard-shell seller-dashboard-shell seller-orders-shell">
        <DashboardSidebar role="seller" />
        <main className="dashboard-main seller-order-details-page">
          <Link to="/seller/orders" className="seller-order-back-link"><ArrowLeft size={17} aria-hidden="true" /> All orders</Link>
          <ErrorState
            title="Order unavailable"
            description={error || 'This order could not be found in your seller account.'}
            onRetry={loadOrder}
          />
        </main>
      </div>
    )
  }

  const fulfillmentHistory = order.fulfillmentHistory || []
  const historyEntries = fulfillmentHistory.length
    ? fulfillmentHistory
    : (Array.isArray(order.statusHistory) ? order.statusHistory : []).filter((entry) => (
      Object.hasOwn(requestHistoryLabels, entry.status)
    ))
  const showingRequestHistory = fulfillmentHistory.length === 0 && historyEntries.length > 0
  const image = imageSource(order.animal?.image || order.animal?.images?.[0])
  const status = order.fulfillmentStatus
  const progressWidth = status === 'cancelled' ? 0 : `${progress}%`

  return (
    <div className="dashboard-shell seller-dashboard-shell seller-orders-shell">
      <DashboardSidebar role="seller" />
      <main className="dashboard-main seller-order-details-page">
        <Link to="/seller/orders" className="seller-order-back-link"><ArrowLeft size={17} aria-hidden="true" /> All orders</Link>

        <header className="seller-order-detail-header">
          <div>
            <p className="section-kicker">Order details</p>
            <h1>{order.reference}</h1>
            <p>Accepted {formatEnquiryDate(order.createdAt, true)}</p>
          </div>
          <span className={`seller-order-status seller-order-status-${status}`}>
            {sellerOrderStatusLabels[status] || 'Order updated'}
          </span>
        </header>

        {status === 'cancelled' ? (
          <section className="seller-order-terminal seller-order-terminal-cancelled" role="status">
            <span><PackageCheck size={20} aria-hidden="true" /></span>
            <div>
              <strong>This order was cancelled</strong>
              <p>The purchase request is closed. FarmTrade did not process or verify payment.</p>
            </div>
          </section>
        ) : status === 'completed' ? (
          <section className="seller-order-terminal seller-order-terminal-complete" role="status">
            <span><BadgeCheck size={20} aria-hidden="true" /></span>
            <div>
              <strong>Both parties confirmed completion</strong>
              <p>The transaction was arranged directly. FarmTrade did not process or verify payment or livestock handover.</p>
            </div>
          </section>
        ) : null}

        <section className="seller-order-progress" aria-labelledby="seller-order-progress-heading">
          <div className="seller-order-progress-heading">
            <div>
              <p className="section-kicker">Fulfillment journey</p>
              <h2 id="seller-order-progress-heading">{status === 'cancelled' ? 'Order closed' : 'From acceptance to handover'}</h2>
            </div>
            <span>{sellerOrderStatusLabels[status] || 'Order updated'}</span>
          </div>
          <div className={`seller-order-progress-steps${status === 'cancelled' ? ' is-cancelled' : ''}`}>
            <span className="seller-order-progress-track" aria-hidden="true">
              <i style={{ width: progressWidth }} />
            </span>
            {steps.map((step, index) => {
              const reached = currentStepIndex >= index
              return (
                <div className={`seller-order-progress-step${reached ? ' is-reached' : ''}`} key={step}>
                  <span>{reached ? <Check size={14} aria-hidden="true" /> : index + 1}</span>
                  <small>{stepLabels[step]}</small>
                </div>
              )
            })}
          </div>
        </section>

        <div className="seller-order-detail-grid">
          <div className="seller-order-detail-main">
            <section className="seller-order-panel seller-order-listing-panel" aria-labelledby="seller-order-listing-heading">
              <div className="seller-order-panel-heading">
                <span className="seller-order-panel-icon"><PackageCheck size={18} aria-hidden="true" /></span>
                <div>
                  <h2 id="seller-order-listing-heading">Livestock and request</h2>
                  <p>Requested by {order.buyer?.name || 'Buyer details unavailable'}</p>
                </div>
              </div>
              <div className="seller-order-listing-summary">
                {image
                  ? <img src={image} alt="" width="120" height="96" />
                  : <span className="seller-order-image-placeholder"><PackageCheck size={22} aria-hidden="true" /></span>}
                <div>
                  <span>{order.animal?.category || 'Livestock'}</span>
                  <h3>{order.animal?.title || 'Listing unavailable'}</h3>
                  {order.requestedQuantity && <p>Requested quantity: {order.requestedQuantity}</p>}
                  {order.offeredAmount && <p>Buyer offer: {formatCurrency(order.offeredAmount)}</p>}
                  {order.paymentMethod && <p>Payment choice: {order.paymentMethod === 'demo_online' ? 'Online checkout demo' : 'Cash at handover'}</p>}
                </div>
              </div>
              {order.message && (
                <div className="seller-order-message">
                  <strong><MessageSquareText size={15} aria-hidden="true" /> Buyer request</strong>
                  <p>{order.message}</p>
                </div>
              )}
              {order.sellerTerms && (
                <div className="seller-order-message is-seller-term">
                  <strong>Terms from you</strong>
                  <p>{order.sellerTerms}</p>
                </div>
              )}
            </section>

            <section className="seller-order-panel" aria-labelledby="seller-order-fulfillment-heading">
              <div className="seller-order-panel-heading">
                <span className="seller-order-panel-icon is-wheat"><Truck size={18} aria-hidden="true" /></span>
                <div>
                  <h2 id="seller-order-fulfillment-heading">Fulfillment details</h2>
                  <p>{isActive ? 'Choose how the livestock will be handed over.' : 'Review the handover details recorded for this order.'}</p>
                </div>
              </div>
              <form className="seller-order-form" onSubmit={saveOrderDetails}>
                <div className="seller-order-form-grid">
                  <FormField
                    id="seller-order-method"
                    label="Handover method"
                    hint={isEditable
                      ? 'Select pickup or transport before starting fulfillment.'
                      : order.fulfillmentMethod
                        ? 'Handover method is fixed after processing begins.'
                        : 'Not recorded for this older request.'}
                  >
                    <select
                      id="seller-order-method"
                      className="form-control"
                      value={method}
                      onChange={(event) => {
                        setMethod(event.target.value)
                        if (event.target.value === 'pickup') setDeliveryInfo('')
                      }}
                      disabled={!isEditable || saving || Boolean(order.paymentMethod && order.fulfillmentMethod)}
                    >
                      <option value="">{isActive ? 'Choose a method' : 'Not recorded'}</option>
                      <option value="pickup">Buyer pickup</option>
                      <option value="local_transport">Local transport</option>
                      <option value="delivery">Seller-arranged delivery</option>
                    </select>
                  </FormField>
                  <FormField
                    id="seller-order-amount"
                    label="Agreed amount (₹)"
                    hint="Seller-reported amount only. It does not verify payment."
                  >
                    <input
                      id="seller-order-amount"
                      className="form-control"
                      type="number"
                      min="1"
                      step="0.01"
                      inputMode="decimal"
                      value={agreedAmount}
                      onChange={(event) => setAgreedAmount(event.target.value)}
                      placeholder="Not recorded"
                      disabled={!isEditable || saving || Boolean(order.paymentMethod)}
                    />
                  </FormField>
                  {method === 'delivery' && (
                    <FormField
                      id="seller-order-delivery-fee"
                      label="Delivery fee (₹)"
                      hint="Quote the fee for the buyer’s address, or enter 0 for free delivery."
                    >
                      <input
                        id="seller-order-delivery-fee"
                        className="form-control"
                        type="number"
                        min="0"
                        step="0.01"
                        value={deliveryFee}
                        onChange={(event) => setDeliveryFee(event.target.value)}
                        disabled={!isEditable || saving || Boolean(order.paymentMethod)}
                      />
                    </FormField>
                  )}
                </div>
                <FormField
                  id="seller-order-pickup"
                  label="Pickup instructions"
                  hint="Add a pickup time, farm directions, or what the buyer should bring."
                >
                  <textarea
                    id="seller-order-pickup"
                    className="form-control"
                    rows="3"
                    maxLength="1000"
                    value={pickupInstructions}
                    onChange={(event) => setPickupInstructions(event.target.value)}
                    disabled={!isActive || saving}
                  />
                </FormField>
                {(method === 'local_transport' || method === 'delivery') && (
                  <FormField
                    id="seller-order-delivery"
                    label="Transport or delivery details"
                    hint="Enter seller-arranged transport details. FarmTrade does not provide shipment tracking."
                  >
                    <textarea
                      id="seller-order-delivery"
                      className="form-control"
                      rows="3"
                      maxLength="1000"
                      value={deliveryInfo}
                      onChange={(event) => setDeliveryInfo(event.target.value)}
                      disabled={!isActive || saving}
                    />
                  </FormField>
                )}
                <div className="seller-order-form-footer">
                  {isActive && (
                    <Button type="submit" variant="secondary" disabled={saving}>
                      {saving ? 'Saving…' : 'Save details'}
                    </Button>
                  )}
                  {isActive && status === 'new' && (
                    <Button type="button" onClick={() => updateStatus('processing')} disabled={!canStartProcessing || saving}>
                      Start processing <ArrowRight size={16} aria-hidden="true" />
                    </Button>
                  )}
                  {isActive && status === 'processing' && canMarkReady && (
                    <Button type="button" onClick={() => updateStatus('ready_for_pickup')} disabled={saving}>
                      Mark ready for pickup <ArrowRight size={16} aria-hidden="true" />
                    </Button>
                  )}
                  {isActive && canMarkInTransit && (
                    <Button type="button" onClick={() => updateStatus('in_transit')} disabled={saving}>
                      Mark in transit <Truck size={16} aria-hidden="true" />
                    </Button>
                  )}
                  {canCancel && (
                    <Button type="button" variant="ghost" onClick={() => setCancelOpen(true)} disabled={saving}>
                      Cancel order
                    </Button>
                  )}
                </div>
                {status === 'new' && !method && (
                  <p className="seller-order-form-hint" role="status">Choose a handover method before processing can start.</p>
                )}
                {status === 'in_transit' && (
                  <p className="seller-order-form-hint" role="status">
                    Do not mark this order complete here. Both parties must confirm completion on the purchase request.
                  </p>
                )}
                {!isActive && !order.fulfillmentMethod && (
                  <p className="seller-order-form-hint" role="status">
                    This older order is read-only. Its handover method and detailed fulfillment steps were not recorded.
                  </p>
                )}
              </form>
            </section>

            <section className="seller-order-panel" aria-labelledby="seller-order-history-heading">
              <div className="seller-order-panel-heading">
                <span className="seller-order-panel-icon"><Clock3 size={18} aria-hidden="true" /></span>
                <div>
                  <h2 id="seller-order-history-heading">Order history</h2>
                  <p>{showingRequestHistory
                    ? 'Earlier purchase-request events are shown for this older order.'
                    : 'Fulfillment changes recorded for this request.'}</p>
                </div>
              </div>
              {historyEntries.length ? (
                <ol className="seller-order-history">
                  {[...historyEntries].reverse().map((entry, index) => (
                    <li key={`${entry.status}-${entry.createdAt || index}-${index}`}>
                      <span className={`seller-order-history-dot seller-order-status-${entry.status}`} aria-hidden="true">
                        {index === 0 && <Check size={12} />}
                      </span>
                      <div>
                        <div>
                          <strong>{showingRequestHistory
                            ? requestHistoryLabels[entry.status]
                            : sellerOrderStatusLabels[entry.status] || 'Order updated'}</strong>
                          <time dateTime={entry.createdAt}>{formatEnquiryDate(entry.createdAt, true)}</time>
                        </div>
                        <p>{entry.actorRole === 'seller'
                          ? 'Seller update'
                          : entry.actorRole === 'buyer' ? 'Buyer update' : 'Purchase request update'}</p>
                        {entry.message && <blockquote>{entry.message}</blockquote>}
                      </div>
                    </li>
                  ))}
                </ol>
              ) : (
                <p className="seller-order-history-empty">No order history was recorded for this request.</p>
              )}
            </section>
          </div>

          <aside className="seller-order-detail-aside">
            <section className="seller-order-panel seller-order-summary-panel" aria-labelledby="seller-order-summary-heading">
              <h2 id="seller-order-summary-heading">Order summary</h2>
              <dl>
                <div><dt>Order reference</dt><dd>{order.reference}</dd></div>
                <div><dt>Request received</dt><dd>{formatEnquiryDate(order.createdAt)}</dd></div>
                <div><dt>Handover</dt><dd>{sellerOrderMethodLabels[order.fulfillmentMethod] || (isActive ? 'Not selected' : 'Not recorded')}</dd></div>
                <div><dt>Agreed amount</dt><dd>{order.agreedAmount ? formatCurrency(order.agreedAmount) : 'Not recorded'}</dd></div>
                <div><dt>Delivery fee</dt><dd>{order.fulfillmentMethod === 'pickup' ? '₹0 · free pickup' : order.deliveryFee == null ? 'Not quoted' : formatCurrency(order.deliveryFee)}</dd></div>
                <div><dt>Payment choice</dt><dd>{order.paymentMethod === 'demo_online' ? 'Online checkout demo' : order.paymentMethod === 'cash_on_delivery' ? 'Cash at handover' : 'Not selected'}</dd></div>
                <div><dt>Payment status</dt><dd><span className="seller-order-payment-status">{order.demoPaymentStatus === 'simulated_success' ? 'Demo only · not real payment' : order.paymentMethod === 'cash_on_delivery' ? 'Cash due at handover · unverified' : 'Not processed · unverified'}</span></dd></div>
              </dl>
              <p>Only both parties’ completion confirmations mark the transaction complete. Demo checkout does not collect or verify money.</p>
            </section>

            <section className="seller-order-panel seller-order-buyer-panel" aria-labelledby="seller-order-buyer-heading">
              <div className="seller-order-panel-heading">
                <span className="seller-order-panel-icon"><UserRound size={18} aria-hidden="true" /></span>
                <div><h2 id="seller-order-buyer-heading">Buyer</h2><p>Contact information for this order</p></div>
              </div>
              <strong>{order.buyer?.name || 'Buyer details unavailable'}</strong>
              {order.buyer?.email && <a href={`mailto:${order.buyer.email}`}>{order.buyer.email}</a>}
              {order.buyer?.phone && (
                <a href={`tel:${order.buyer.phone}`}><Phone size={14} aria-hidden="true" />{order.buyer.phone}</a>
              )}
              {!order.buyer?.email && !order.buyer?.phone && <p>Contact details were not provided.</p>}
              {order.animal?.location && <p><MapPin size={14} aria-hidden="true" />{order.animal.location}</p>}
            </section>

            <section className="seller-order-payment-notice">
              <BadgeCheck size={17} aria-hidden="true" />
              <p>FarmTrade does not process, verify, or mark direct payments as paid.</p>
            </section>
          </aside>
        </div>
      </main>

      <ConfirmationDialog
        open={cancelOpen}
        title="Cancel this order?"
        description="The purchase request will be cancelled, and the buyer will see that you stopped fulfillment."
        confirmLabel="Cancel order"
        confirmingLabel="Cancelling…"
        isConfirming={saving}
        onCancel={() => !saving && setCancelOpen(false)}
        onConfirm={() => updateStatus('cancelled')}
      />
      <Toast message={toast?.message} type={toast?.type} onDismiss={dismissToast} />
    </div>
  )
}

export default SellerOrderDetails
