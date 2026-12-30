import { useCallback, useEffect, useState } from 'react'
import {
  ArrowUpRight,
  CircleHelp,
  Clock3,
  Coins,
  PackageCheck,
  ReceiptText,
  ShieldAlert,
  WalletCards,
} from 'lucide-react'
import { Link, useSearchParams } from 'react-router-dom'
import DashboardSidebar from '../../Components/UI/DashboardSidebar'
import { EmptyState, ErrorState } from '../../Components/UI/Feedback'
import Pagination from '../../Components/UI/Pagination'
import { getSellerEarnings } from '../../Services/sellerOrders'
import { formatEnquiryDate } from '../../Utils/enquiries'
import formatCurrency from '../../Utils/formatCurrency'
import './SellerEarnings.css'

const pageSize = 10
const statusTabs = [
  { id: 'all', label: 'All transactions', summary: 'total' },
  { id: 'active', label: 'In progress', summary: 'activeTransactions' },
  { id: 'awaiting_payment', label: 'Awaiting direct payment', summary: 'awaitingDirectPayment' },
  { id: 'completed', label: 'Completed', summary: 'completedTransactions' },
  { id: 'cancelled', label: 'Cancelled', summary: 'cancelledTransactions' },
]

const imageSource = (image) => {
  if (!image) return ''
  if (/^https?:\/\//i.test(image)) return image
  const baseUrl = (import.meta.env.VITE_API_URL || '').replace(/\/+$/, '')
  return `${baseUrl}${image.startsWith('/') ? image : `/${image}`}`
}

const earningsErrorMessage = (error) => {
  if (error.response?.data?.message) return error.response.data.message
  if (error.response?.status === 404) {
    return 'The connected backend does not have the seller earnings endpoint yet. Deploy the latest backend update, then try again.'
  }
  if (!error.response) return 'FarmTrade could not reach the backend. Check the API connection and try again.'
  return `Transaction records could not be loaded (HTTP ${error.response.status}). Please try again.`
}

const transactionStatus = (status) => {
  if (status === 'completed') return { label: 'Completed', tone: 'completed' }
  if (status === 'awaiting_payment') return { label: 'Awaiting direct payment', tone: 'waiting' }
  if (status === 'cancelled') return { label: 'Cancelled', tone: 'cancelled' }
  return { label: 'In progress', tone: 'active' }
}

const SellerEarnings = () => {
  const [searchParams, setSearchParams] = useSearchParams()
  const requestedStatus = searchParams.get('status') || 'all'
  const status = statusTabs.some((tab) => tab.id === requestedStatus) ? requestedStatus : 'all'
  const page = Math.max(1, Number(searchParams.get('page')) || 1)
  const [earnings, setEarnings] = useState(null)
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')

  const loadEarnings = useCallback(async () => {
    try {
      setLoading(true)
      setError('')
      const response = await getSellerEarnings({ status, page, limit: pageSize })
      if (!response.data?.data?.summary || !Array.isArray(response.data.data.transactions)) {
        throw new Error('The earnings service returned an invalid response.')
      }
      setEarnings(response.data.data)
    } catch (requestError) {
      console.error('Seller earnings could not be loaded:', requestError)
      setError(earningsErrorMessage(requestError))
    } finally {
      setLoading(false)
    }
  }, [page, status])

  useEffect(() => {
    loadEarnings()
  }, [loadEarnings])

  const updateQuery = (nextValues) => {
    const next = new URLSearchParams(searchParams)
    Object.entries(nextValues).forEach(([key, value]) => {
      if (value === null || value === undefined || value === '') next.delete(key)
      else next.set(key, String(value))
    })
    setSearchParams(next)
  }

  const summary = earnings?.summary
  const transactionCount = status === 'all'
    ? earnings?.pagination.total
    : summary?.[statusTabs.find((tab) => tab.id === status)?.summary]

  return (
    <div className="dashboard-shell seller-dashboard-shell seller-earnings-shell">
      <DashboardSidebar role="seller" />
      <main className="dashboard-main seller-earnings-page">
        <header className="seller-earnings-heading">
          <div>
            <p className="section-kicker">Seller workspace</p>
            <h1>Earnings &amp; transactions</h1>
            <p>A clear record of completed orders and amounts reported by you.</p>
          </div>
          <Link className="seller-earnings-orders-link" to="/seller/orders">
            View orders <ArrowUpRight size={16} aria-hidden="true" />
          </Link>
        </header>

        <section className="seller-earnings-hero" aria-labelledby="seller-reported-value-title">
          <div className="seller-earnings-hero-main">
            <span className="seller-earnings-overline">
              <ReceiptText size={15} aria-hidden="true" />
              Completed transaction record
            </span>
            <h2 id="seller-reported-value-title">Seller-reported completed value</h2>
            <strong className="seller-earnings-total" aria-live="polite">
              {loading ? '—' : formatCurrency(summary?.completedReportedAmount || 0)}
            </strong>
            <p>
              {loading
                ? 'Loading confirmed transaction records…'
                : `Across ${summary?.completedTransactions || 0} mutually confirmed ${summary?.completedTransactions === 1 ? 'transaction' : 'transactions'}.`}
            </p>
            {!loading && summary?.completedTransactionsWithoutAmount > 0 && (
              <span className="seller-earnings-missing-amount">
                {summary.completedTransactionsWithoutAmount} completed {summary.completedTransactionsWithoutAmount === 1 ? 'order has' : 'orders have'} no agreed amount recorded.
              </span>
            )}
          </div>

          <aside className="seller-earnings-hero-note">
            <span className="seller-earnings-note-icon"><ShieldAlert size={22} aria-hidden="true" /></span>
            <div>
              <h3>This is not verified income</h3>
              <p>Amounts come from seller-reported agreements. FarmTrade does not process or verify direct payments.</p>
            </div>
            <Link to="/help">Payment information <ArrowUpRight size={14} aria-hidden="true" /></Link>
          </aside>
        </section>

        <section className="seller-earnings-facts" aria-label="Transaction status summary">
          <article>
            <span className="seller-earnings-fact-icon"><PackageCheck size={18} aria-hidden="true" /></span>
            <div>
              <strong>{loading ? '—' : summary?.completedTransactions || 0}</strong>
              <span>Completed together</span>
            </div>
          </article>
          <article>
            <span className="seller-earnings-fact-icon is-wheat"><Clock3 size={18} aria-hidden="true" /></span>
            <div>
              <strong>{loading ? '—' : summary?.awaitingDirectPayment || 0}</strong>
              <span>Awaiting direct payment</span>
            </div>
          </article>
          <article>
            <span className="seller-earnings-fact-icon is-muted"><WalletCards size={18} aria-hidden="true" /></span>
            <div>
              <strong>Unavailable</strong>
              <span>Payout balance</span>
            </div>
          </article>
        </section>

        <section className="seller-earnings-capabilities" aria-label="Payment and payout availability">
          <div className="seller-earnings-capability-intro">
            <span><Coins size={18} aria-hidden="true" /></span>
            <div>
              <h2>Payment &amp; payout services</h2>
              <p>These financial services are not connected to FarmTrade.</p>
            </div>
          </div>
          <div className="seller-earnings-capability-list">
            <div><span>Payment verification</span><strong>Not available</strong></div>
            <div><span>Platform fees &amp; refunds</span><strong>Not tracked</strong></div>
            <div><span>Seller payouts</span><strong>Not available</strong></div>
          </div>
        </section>

        <section className="seller-earnings-transactions" aria-labelledby="seller-transactions-heading">
          <div className="seller-earnings-transactions-heading">
            <div>
              <p className="section-kicker">Your sales record</p>
              <h2 id="seller-transactions-heading">Transaction history</h2>
              <p>Order records and reported amounts. Direct payment methods and transfers are not recorded.</p>
            </div>
            <span className="seller-earnings-record-count">
              {loading ? 'Loading' : `${transactionCount || 0} ${transactionCount === 1 ? 'record' : 'records'}`}
            </span>
          </div>

          <div className="seller-earnings-tabs" role="group" aria-label="Filter transactions by status">
            {statusTabs.map((tab) => (
              <button
                key={tab.id}
                type="button"
                aria-pressed={status === tab.id}
                className={status === tab.id ? 'is-active' : ''}
                onClick={() => updateQuery({ status: tab.id === 'all' ? null : tab.id, page: null })}
              >
                {tab.label}
                <span>{loading ? '—' : tab.id === 'all' ? earnings?.pagination.total || 0 : summary?.[tab.summary] || 0}</span>
              </button>
            ))}
          </div>

          {loading ? (
            <div className="seller-earnings-loading" role="status" aria-live="polite">
              <span />
              <span />
              <span />
              <span />
              Loading transaction records…
            </div>
          ) : error ? (
            <ErrorState title="Transaction history is unavailable" description={error} onRetry={loadEarnings} />
          ) : earnings.transactions.length === 0 ? (
            <EmptyState
              title={status === 'all' ? 'No transactions yet' : 'No transactions in this status'}
              description={status === 'all'
                ? 'Accepted purchase requests will appear here. Completed amounts are shown only when recorded by the seller.'
                : 'Try another status to see your other order records.'}
              action={status !== 'all'
                ? <button type="button" className="seller-earnings-reset" onClick={() => updateQuery({ status: null, page: null })}>Show all transactions</button>
                : null}
            />
          ) : (
            <>
              <ul className="seller-earnings-list">
                {earnings.transactions.map((transaction) => {
                  const image = imageSource(transaction.animal?.image)
                  const state = transactionStatus(transaction.status)
                  const transactionDate = transaction.completedAt || transaction.createdAt
                  return (
                    <li className="seller-earnings-row" key={transaction.id}>
                      <div className="seller-earnings-listing">
                        {image
                          ? <img src={image} alt="" width="58" height="54" loading="lazy" />
                          : <span className="seller-earnings-image-placeholder"><ReceiptText size={19} aria-hidden="true" /></span>}
                        <div>
                          <span className="seller-earnings-reference">{transaction.reference}</span>
                          <h3>{transaction.animal?.title || 'Livestock listing unavailable'}</h3>
                          <p>{transaction.buyer?.name || 'Buyer details unavailable'}</p>
                        </div>
                      </div>
                      <div className="seller-earnings-amount">
                        <span>Agreed amount</span>
                        <strong>{transaction.agreedAmount == null ? 'Not recorded' : formatCurrency(transaction.agreedAmount)}</strong>
                        {transaction.agreedAmount != null && <small>Seller-reported</small>}
                      </div>
                      <div className="seller-earnings-payment">
                        <span>Payment</span>
                        <strong><i aria-hidden="true" />Off-platform · unverified</strong>
                      </div>
                      <div className="seller-earnings-status">
                        <span>Order status</span>
                        <strong className={`seller-earnings-status-pill is-${state.tone}`}>{state.label}</strong>
                        <time dateTime={transactionDate}>{formatEnquiryDate(transactionDate)}</time>
                      </div>
                      <Link className="seller-earnings-detail-link" to={`/seller/orders/${transaction.id}`}>
                        Details <ArrowUpRight size={15} aria-hidden="true" />
                      </Link>
                    </li>
                  )
                })}
              </ul>
              <Pagination
                page={earnings.pagination.page}
                pageSize={pageSize}
                total={earnings.pagination.total}
                onPageChange={(nextPage) => updateQuery({ page: nextPage === 1 ? null : nextPage })}
              />
            </>
          )}
        </section>

        <p className="seller-earnings-footnote">
          <CircleHelp size={15} aria-hidden="true" />
          FarmTrade does not calculate net earnings, deduct commissions, record refunds, or initiate money transfers.
        </p>
      </main>
    </div>
  )
}

export default SellerEarnings
