import { useCallback, useEffect, useState } from 'react'
import {
  ArrowLeft,
  ArrowRight,
  Banknote,
  Building2,
  CheckCircle2,
  Clock3,
  CreditCard,
  LockKeyhole,
  MapPin,
  ShieldCheck,
  Smartphone,
  Truck,
  Wallet,
  XCircle,
} from 'lucide-react'
import { Link, useNavigate, useParams } from 'react-router-dom'
import Button from '../../Components/UI/Button'
import { ErrorState } from '../../Components/UI/Feedback'
import { getPurchaseRequest, simulatePurchaseRequestPayment } from '../../Services/purchaseRequests'
import formatCurrency from '../../Utils/formatCurrency'

const paymentOptions = [
  { id: 'upi', label: 'UPI', Icon: Smartphone, note: 'Demo ID only' },
  { id: 'debit_card', label: 'Debit card', Icon: CreditCard, note: 'Fictional details' },
  { id: 'credit_card', label: 'Credit card', Icon: CreditCard, note: 'Fictional details' },
  { id: 'net_banking', label: 'Net banking', Icon: Building2, note: 'Sample banks' },
  { id: 'wallet', label: 'Wallets', Icon: Wallet, note: 'Sample wallets' },
]

const demoBanks = ['FarmTrade Demo Bank', 'Greenfield Demo Bank', 'Pasture Demo Bank']
const demoWallets = ['FarmTrade Demo Wallet', 'Field Wallet (Demo)', 'Market Wallet (Demo)']
const paymentOptionLabels = Object.fromEntries(paymentOptions.map(({ id, label }) => [id, label]))
const imageSource = (image) => (
  image?.startsWith('http') ? image : `${import.meta.env.VITE_API_URL || ''}${image || ''}`
)

const DemoPaymentCheckout = () => {
  const { id } = useParams()
  const navigate = useNavigate()
  const [order, setOrder] = useState(null)
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')
  const [step, setStep] = useState('method')
  const [paymentOption, setPaymentOption] = useState('upi')
  const [selectedBank, setSelectedBank] = useState(demoBanks[0])
  const [selectedWallet, setSelectedWallet] = useState(demoWallets[0])
  const [paymentError, setPaymentError] = useState('')
  const [saving, setSaving] = useState(false)

  const loadOrder = useCallback(async () => {
    try {
      setLoading(true)
      setError('')
      const response = await getPurchaseRequest(id)
      if (response.data?.viewer !== 'buyer') {
        setError('Only the buyer on this order can open its demo checkout.')
        return
      }
      const loaded = response.data?.data
      if (!loaded || loaded.paymentMethod !== 'demo_online') {
        setError('This order does not have online demo payment selected.')
        return
      }
      if (!['accepted', 'awaiting_payment', 'confirmed'].includes(loaded.status)) {
        setError('The seller must accept the order before demo checkout is available.')
        return
      }
      setOrder(loaded)
      if (loaded.demoPaymentOption) setPaymentOption(loaded.demoPaymentOption)
      if (loaded.demoPaymentStatus === 'simulated_success' || loaded.paymentStatus === 'paid_demo') {
        setStep('success')
      } else if (loaded.demoPaymentStatus === 'simulated_failure' || loaded.paymentStatus === 'failed_demo') {
        setStep('failure')
      }
    } catch (requestError) {
      console.error('Demo checkout could not be loaded:', requestError)
      setError(requestError.response?.data?.message || 'This demo checkout could not be loaded.')
    } finally {
      setLoading(false)
    }
  }, [id])

  useEffect(() => {
    loadOrder()
  }, [loadOrder])

  const totalAmount = (
    order?.totalAmount ?? (
      Number(order?.agreedAmount || 0) +
      Number(order?.deliveryFee || 0)
    )
  )

  const runPayment = async (outcome) => {
    try {
      setSaving(true)
      setPaymentError('')
      setStep('processing')
      await new Promise((resolve) => window.setTimeout(resolve, 750))
      const response = await simulatePurchaseRequestPayment(id, { outcome, paymentOption })
      const updatedOrder = response.data?.data
      setOrder(updatedOrder)
      setStep(updatedOrder?.paymentStatus === 'paid_demo' ? 'success' : 'failure')
    } catch (requestError) {
      console.error('Demo payment simulation failed:', requestError)
      setPaymentError(requestError.response?.data?.message || 'The demo payment result could not be saved.')
      setStep('details')
    } finally {
      setSaving(false)
    }
  }

  if (loading) {
    return <main className="demo-checkout-page"><p className="demo-checkout-loading" role="status">Loading demo checkout…</p></main>
  }

  if (error || !order) {
    return (
      <main className="demo-checkout-page">
        <div className="demo-checkout-error">
          <ErrorState title="Demo checkout unavailable" description={error || 'Order details could not be loaded.'} onRetry={loadOrder} />
          <Link className="demo-checkout-back" to={`/purchase-requests/${id}`}><ArrowLeft size={16} /> Back to order</Link>
        </div>
      </main>
    )
  }

  const animal = order.animalDetailsSnapshot || order.animal
  const image = imageSource(animal?.image || animal?.images?.[0])
  const receivingMethod = order.fulfillmentMethod === 'pickup'
    ? 'Self pickup'
    : 'Seller delivery'
  const demoTime = order.demoPaymentCompletedAt
    ? new Intl.DateTimeFormat('en-IN', { dateStyle: 'medium', timeStyle: 'short' }).format(new Date(order.demoPaymentCompletedAt))
    : 'Just now'

  const goToDetails = () => navigate(`/purchase-requests/${id}`)

  return (
    <main className="demo-checkout-page">
      <header className="demo-checkout-header">
        <Link to={`/purchase-requests/${id}`} className="demo-checkout-back"><ArrowLeft size={16} /> Order details</Link>
        <Link to="/" className="demo-checkout-brand" aria-label="FarmTrade home">
          <span className="demo-checkout-brand-mark" aria-hidden="true">F</span>
          <span>FarmTrade</span>
        </Link>
        <span className="demo-checkout-secure"><LockKeyhole size={15} /> Demo only</span>
      </header>

      <div className="demo-checkout-layout">
        <section className="demo-checkout-main" aria-labelledby="demo-checkout-title">
          <div className="demo-checkout-heading">
            <p className="section-kicker">Order {order.reference || `FT-${id.slice(-8).toUpperCase()}`}</p>
            <h1 id="demo-checkout-title">
              {step === 'success' ? 'Payment successful (demo)' : step === 'failure' ? 'Payment failed (demo)' : 'Complete demo checkout'}
            </h1>
            <p>This is a simulation. No money or payment credentials are collected.</p>
          </div>

          <ol className="demo-checkout-progress" aria-label="Demo checkout steps">
            {[
              ['method', 'Method'],
              ['details', 'Details'],
              ['processing', 'Processing'],
              ['success', 'Result'],
            ].map(([stepId, label], index) => {
              const isCurrent = step === stepId || (['success', 'failure'].includes(step) && stepId === 'success')
              const isComplete = ['details', 'processing', 'success', 'failure'].includes(step) && index === 0
                || ['processing', 'success', 'failure'].includes(step) && index === 1
                || ['success', 'failure'].includes(step) && index === 2
              return (
                <li className={isCurrent ? 'is-current' : isComplete ? 'is-complete' : ''} key={stepId}>
                  <span>{isComplete ? '✓' : index + 1}</span><small>{label}</small>
                </li>
              )
            })}
          </ol>

          {step === 'method' && (
            <section className="demo-checkout-panel" aria-labelledby="demo-payment-method-heading">
              <h2 id="demo-payment-method-heading">Choose a demo payment option</h2>
              <div className="demo-payment-options" role="radiogroup" aria-label="Demo payment option">
                {paymentOptions.map(({ id: optionId, label, Icon, note }) => (
                  <button
                    className={`demo-payment-option${paymentOption === optionId ? ' is-selected' : ''}`}
                    type="button"
                    role="radio"
                    aria-checked={paymentOption === optionId}
                    key={optionId}
                    onClick={() => setPaymentOption(optionId)}
                  >
                    <Icon size={20} aria-hidden="true" />
                    <span><strong>{label}</strong><small>{note}</small></span>
                    <span className="demo-payment-radio" aria-hidden="true" />
                  </button>
                ))}
              </div>
              <Button type="button" onClick={() => setStep('details')}>
                Continue <ArrowRight size={16} aria-hidden="true" />
              </Button>
            </section>
          )}

          {step === 'details' && (
            <section className="demo-checkout-panel" aria-labelledby="demo-payment-details-heading">
              <div className="demo-checkout-panel-heading">
                <button type="button" className="demo-checkout-text-button" onClick={() => setStep('method')}><ArrowLeft size={15} /> Payment options</button>
                <h2 id="demo-payment-details-heading">{paymentOptionLabels[paymentOption]} demo</h2>
              </div>

              {paymentOption === 'upi' && (
                <div className="demo-payment-detail">
                  <div className="demo-upi-mark" aria-hidden="true">UPI<br /><span>DEMO</span></div>
                  <p>Use this fictional demo ID. No UPI app will open.</p>
                  <label htmlFor="demo-upi-id">Sample UPI ID</label>
                  <input id="demo-upi-id" className="form-control" value="buyer@farmtrade.demo" readOnly />
                </div>
              )}
              {['debit_card', 'credit_card'].includes(paymentOption) && (
                <div className="demo-payment-detail">
                  <div className="demo-card-illustration" aria-label="Fictional sample card">
                    <span>FARMTRADE DEMO</span>
                    <strong>•••• •••• •••• 4242</strong>
                    <small>DEMO BUYER <span>12/30</span></small>
                  </div>
                  <p>Fictional card illustration only. Do not enter real card details.</p>
                </div>
              )}
              {paymentOption === 'net_banking' && (
                <div className="demo-payment-detail">
                  <label htmlFor="demo-bank">Select a fictional demo bank</label>
                  <select id="demo-bank" className="form-control" value={selectedBank} onChange={(event) => setSelectedBank(event.target.value)}>
                    {demoBanks.map((bank) => <option key={bank}>{bank}</option>)}
                  </select>
                </div>
              )}
              {paymentOption === 'wallet' && (
                <div className="demo-payment-detail">
                  <label htmlFor="demo-wallet">Select a sample wallet</label>
                  <select id="demo-wallet" className="form-control" value={selectedWallet} onChange={(event) => setSelectedWallet(event.target.value)}>
                    {demoWallets.map((walletName) => <option key={walletName}>{walletName}</option>)}
                  </select>
                </div>
              )}

              {paymentError && <p className="demo-payment-error" role="alert">{paymentError}</p>}
              <div className="demo-payment-actions">
                <Button type="button" onClick={() => runPayment('success')} disabled={saving}>
                  <ShieldCheck size={16} /> Simulate demo payment
                </Button>
                <button type="button" className="demo-payment-failure-link" onClick={() => runPayment('failure')} disabled={saving}>
                  Test the failed-payment screen
                </button>
              </div>
              <p className="demo-payment-safety-note"><LockKeyhole size={14} /> This test never contacts a bank, wallet, UPI app, or payment gateway.</p>
            </section>
          )}

          {step === 'processing' && (
            <section className="demo-checkout-result is-processing" role="status" aria-live="polite">
              <span className="demo-checkout-spinner" aria-hidden="true" />
              <h2>Simulating payment</h2>
              <p>FarmTrade is recording a demo result. No payment is being processed.</p>
            </section>
          )}

          {step === 'success' && (
            <section className="demo-checkout-result is-success" role="status" aria-live="polite">
              <CheckCircle2 size={44} aria-hidden="true" />
              <h2>Payment successful (demo)</h2>
              <p>This simulated result does not mean real money was paid.</p>
              <dl className="demo-payment-receipt">
                <div><dt>Demo reference</dt><dd>{order.demoTransactionReference || 'Recorded by FarmTrade'}</dd></div>
                <div><dt>Order</dt><dd>{order.reference || `FT-${id.slice(-8).toUpperCase()}`}</dd></div>
                <div><dt>Amount (demo)</dt><dd>{formatCurrency(totalAmount)}</dd></div>
                <div><dt>Method</dt><dd>{paymentOptionLabels[order.demoPaymentOption || paymentOption]}</dd></div>
                <div><dt>Date</dt><dd>{demoTime}</dd></div>
              </dl>
              <Button type="button" onClick={goToDetails}>Continue to order details</Button>
            </section>
          )}

          {step === 'failure' && (
            <section className="demo-checkout-result is-failure" role="alert" aria-live="polite">
              <XCircle size={44} aria-hidden="true" />
              <h2>Payment failed (demo)</h2>
              <p>The simulated attempt did not complete. No money was collected; your order remains available to retry.</p>
              {paymentError && <p className="demo-payment-error">{paymentError}</p>}
              <div className="demo-payment-actions">
                <Button type="button" onClick={() => setStep('details')}>Retry payment</Button>
                <Button type="button" variant="secondary" onClick={() => setStep('method')}>Change payment method</Button>
                <Link to={`/purchase-requests/${id}`} className="demo-payment-failure-link">Back to order details</Link>
              </div>
            </section>
          )}
        </section>

        <aside className="demo-checkout-summary" aria-label="Order summary">
          {image
            ? <img className="demo-checkout-animal-image" src={image} alt={animal?.title || 'Livestock'} />
            : <div className="demo-checkout-animal-image demo-checkout-image-placeholder" role="img" aria-label="Livestock image unavailable"><Banknote size={28} /></div>}
          <div className="demo-checkout-summary-body">
            <p className="section-kicker">Order summary</p>
            <h2>{animal?.title || 'Livestock order'}</h2>
            <p className="demo-checkout-seller">Seller: {order.seller?.sellerApplication?.businessName || order.seller?.name || 'FarmTrade seller'}</p>
            <div className="demo-checkout-summary-facts">
              <span><MapPin size={15} />{receivingMethod}</span>
              {order.fulfillmentMethod === 'delivery'
                ? <span><Truck size={15} />Delivery to saved address</span>
                : <span><MapPin size={15} />{order.pickupAddress || animal?.pickupLocation || animal?.location || 'Seller pickup location'}</span>}
              <span><Clock3 size={15} />Seller confirmed order</span>
            </div>
            <dl className="demo-checkout-price-breakdown">
              <div><dt>Livestock amount</dt><dd>{formatCurrency(order.agreedAmount ?? order.askingPrice ?? 0)}</dd></div>
              <div><dt>Delivery fee</dt><dd>{formatCurrency(order.fulfillmentMethod === 'pickup' ? 0 : order.deliveryFee || 0)}</dd></div>
              <div className="is-total"><dt>Total payable (demo)</dt><dd>{formatCurrency(totalAmount)}</dd></div>
            </dl>
            <p className="demo-checkout-disclaimer"><ShieldCheck size={15} />Demo only. Payment status is set by FarmTrade’s backend simulation, not by a real provider.</p>
          </div>
        </aside>
      </div>
    </main>
  )
}

export default DemoPaymentCheckout
