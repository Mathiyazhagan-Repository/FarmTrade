import { useCallback, useEffect, useState } from 'react'
import { ArrowRight, Clock3, MapPin, PackageCheck, Search, ShoppingBag, Truck } from 'lucide-react'
import { Link, useSearchParams } from 'react-router-dom'
import DashboardSidebar from '../../Components/UI/DashboardSidebar'
import { EmptyState, ErrorState } from '../../Components/UI/Feedback'
import Pagination from '../../Components/UI/Pagination'
import { getSellerOrders } from '../../Services/sellerOrders'
import { formatEnquiryDate } from '../../Utils/enquiries'
import formatCurrency from '../../Utils/formatCurrency'
import { sellerOrderMethodLabels, sellerOrderStatusLabels } from '../../Utils/sellerOrders'

const pageSize = 12
const statusTabs = [
  { id: 'all', label: 'All orders' },
  { id: 'new', label: 'Confirmed' },
  { id: 'processing', label: 'Preparing' },
  { id: 'ready_for_pickup', label: 'Ready for pickup' },
  { id: 'in_transit', label: 'Out for delivery' },
  { id: 'delivered', label: 'Delivered' },
  { id: 'completed', label: 'Completed' },
  { id: 'cancelled', label: 'Cancelled' },
]

const imageSource = (image) => (
  image?.startsWith('http') ? image : `${import.meta.env.VITE_API_URL || ''}${image || ''}`
)

const OrdersError = (error) => {
  if (error.response?.data?.message) return error.response.data.message
  if (error.response?.status === 404) {
    return 'The connected backend does not have Seller order tracking yet. Deploy the latest backend and reload this page.'
  }
  if (!error.response) return 'The backend could not be reached. Check the API connection and try again.'
  return `Orders could not be loaded (HTTP ${error.response.status}). Please try again.`
}

const SellerOrders = () => {
  const [searchParams, setSearchParams] = useSearchParams()
  const requestedStatus = searchParams.get('status') || 'all'
  const status = statusTabs.some((tab) => tab.id === requestedStatus) ? requestedStatus : 'all'
  const page = Math.max(1, Number(searchParams.get('page')) || 1)
  const search = (searchParams.get('search') || '').trim()
  const queryString = searchParams.toString()
  const [searchInput, setSearchInput] = useState(search)
  const [orders, setOrders] = useState([])
  const [summary, setSummary] = useState({})
  const [total, setTotal] = useState(0)
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')

  const loadOrders = useCallback(async () => {
    try {
      setLoading(true)
      setError('')
      const response = await getSellerOrders({
        status,
        search,
        page,
        limit: pageSize,
      })
      if (!Array.isArray(response.data?.data)) {
        throw new Error('The orders service returned an invalid response.')
      }
      setOrders(response.data.data)
      setSummary(response.data.summary || {})
      setTotal(response.data.meta?.total ?? 0)
    } catch (requestError) {
      console.error('Seller orders could not be loaded:', requestError)
      setError(OrdersError(requestError))
    } finally {
      setLoading(false)
    }
  }, [page, search, status])

  useEffect(() => {
    loadOrders()
  }, [loadOrders])

  useEffect(() => {
    setSearchInput(search)
  }, [search])

  useEffect(() => {
    const timer = window.setTimeout(() => {
      const next = new URLSearchParams(queryString)
      const nextSearch = searchInput.trim()
      if (nextSearch) next.set('search', nextSearch)
      else next.delete('search')
      if (next.toString() !== queryString) {
        next.delete('page')
        setSearchParams(next, { replace: true })
      }
    }, 250)
    return () => window.clearTimeout(timer)
  }, [queryString, searchInput, setSearchParams])

  const updateFilter = (nextStatus) => {
    const next = new URLSearchParams(searchParams)
    if (nextStatus === 'all') next.delete('status')
    else next.set('status', nextStatus)
    next.delete('page')
    setSearchParams(next)
  }

  const updatePage = (nextPage) => {
    const next = new URLSearchParams(searchParams)
    if (nextPage === 1) next.delete('page')
    else next.set('page', String(nextPage))
    setSearchParams(next)
  }

  return (
    <div className="dashboard-shell seller-dashboard-shell seller-orders-shell">
      <DashboardSidebar role="seller" />
      <main className="dashboard-main seller-orders-page">
        <header className="seller-orders-intro">
          <div className="seller-orders-intro-copy">
            <p className="section-kicker">Seller workspace</p>
            <h1>Orders</h1>
            <p>Keep accepted requests moving from preparation to livestock handover.</p>
            <div className="seller-orders-payment-note">
              <span className="seller-orders-payment-mark" aria-hidden="true" />
              Payment is arranged directly. FarmTrade does not verify or process it.
            </div>
          </div>
          <div className="seller-order-route" aria-label="Order stages: accepted, prepare, hand over">
            <span className="seller-order-route-line" aria-hidden="true" />
            <span className="seller-order-route-step is-reached">
              <ShoppingBag size={17} aria-hidden="true" />
              <small>Accepted</small>
            </span>
            <span className="seller-order-route-step">
              <Clock3 size={17} aria-hidden="true" />
              <small>Prepare</small>
            </span>
            <span className="seller-order-route-step">
              <Truck size={17} aria-hidden="true" />
              <small>Handover</small>
            </span>
          </div>
        </header>

        <section className="seller-orders-summary" aria-label="Order overview">
          <article>
            <span className="seller-orders-summary-icon"><ShoppingBag size={18} aria-hidden="true" /></span>
            <div><strong>{loading ? '—' : total}</strong><span>{status === 'all' ? 'orders in view' : 'matching orders'}</span></div>
          </article>
          <article>
            <span className="seller-orders-summary-icon is-wheat"><Clock3 size={18} aria-hidden="true" /></span>
            <div><strong>{loading ? '—' : summary.new || 0}</strong><span>confirmed orders</span></div>
          </article>
          <article>
            <span className="seller-orders-summary-icon is-leaf"><PackageCheck size={18} aria-hidden="true" /></span>
            <div><strong>{loading ? '—' : summary.completed || 0}</strong><span>mutually confirmed complete</span></div>
          </article>
        </section>

        <section className="seller-orders-board" aria-labelledby="seller-orders-heading">
          <div className="seller-orders-board-heading">
            <div>
              <h2 id="seller-orders-heading">Handover queue</h2>
              <p>Order tracking starts when you accept a purchase request.</p>
            </div>
            <label className="seller-orders-search">
              <Search size={17} aria-hidden="true" />
              <span className="sr-only">Search orders</span>
              <input
                type="search"
                value={searchInput}
                onChange={(event) => setSearchInput(event.target.value)}
                placeholder="Search buyer or livestock"
                maxLength={100}
              />
            </label>
          </div>

          <div className="seller-orders-tabs" role="group" aria-label="Filter orders by fulfillment status">
            {statusTabs.map((tab) => (
              <button
                key={tab.id}
                type="button"
                aria-pressed={status === tab.id}
                className={status === tab.id ? 'is-active' : ''}
                onClick={() => updateFilter(tab.id)}
              >
                {tab.label}
                <span>{tab.id === 'all' ? Object.values(summary).reduce((count, value) => count + value, 0) : summary[tab.id] || 0}</span>
              </button>
            ))}
          </div>

          {loading ? (
            <div className="seller-orders-loading" role="status" aria-live="polite">Loading your orders…</div>
          ) : error ? (
            <ErrorState title="Orders could not be loaded" description={error} onRetry={loadOrders} />
          ) : orders.length === 0 ? (
            <EmptyState
              title={search ? 'No matching orders' : status === 'all' ? 'No orders yet' : `No ${sellerOrderStatusLabels[status].toLowerCase()} orders`}
              description={search
                ? 'Try a different buyer name, animal title, or request message.'
                : 'Accepted purchase requests will appear here so you can arrange the handover with the buyer.'}
              action={status !== 'all' || search
                ? <button type="button" className="seller-orders-clear" onClick={() => { setSearchInput(''); updateFilter('all') }}>Clear filters</button>
                : null}
            />
          ) : (
            <>
              <ul className="seller-orders-list">
                {orders.map((order, index) => {
                  const image = imageSource(order.animal?.image || order.animal?.images?.[0])
                  return (
                    <li key={order.id} className="seller-order-row" style={{ '--order-index': index }}>
                      <Link to={`/seller/orders/${order.id}`} className="seller-order-row-link">
                        {image
                          ? <img className="seller-order-image" src={image} alt="" width="72" height="64" loading="lazy" />
                          : <span className="seller-order-image seller-order-image-placeholder"><ShoppingBag size={20} aria-hidden="true" /></span>}
                        <div className="seller-order-listing">
                          <span className="seller-order-reference">{order.reference}</span>
                          <h3>{order.animal?.title || 'Livestock listing unavailable'}</h3>
                          <p>{order.buyer?.name || 'Buyer details unavailable'}</p>
                        </div>
                        <div className="seller-order-amount">
                          <strong>{order.agreedAmount ? formatCurrency(order.agreedAmount) : 'Amount not recorded'}</strong>
                          <span>{order.agreedAmount ? 'Seller-reported agreed amount' : 'Enter agreed amount in order details'}</span>
                        </div>
                        <div className="seller-order-fulfillment">
                          <span className={`seller-order-status seller-order-status-${order.fulfillmentStatus}`}>
                            {sellerOrderStatusLabels[order.fulfillmentStatus] || 'Order updated'}
                          </span>
                          <span className="seller-order-method">
                            <MapPin size={14} aria-hidden="true" />
                            {sellerOrderMethodLabels[order.fulfillmentMethod] || 'Fulfillment method not set'}
                          </span>
                        </div>
                        <div className="seller-order-date">
                          <time dateTime={order.createdAt}>{formatEnquiryDate(order.createdAt)}</time>
                          <span>Payment not verified</span>
                        </div>
                        <ArrowRight className="seller-order-open-icon" size={18} aria-hidden="true" />
                      </Link>
                    </li>
                  )
                })}
              </ul>
              <Pagination page={page} pageSize={pageSize} total={total} onPageChange={updatePage} />
            </>
          )}
        </section>
      </main>
    </div>
  )
}

export default SellerOrders
