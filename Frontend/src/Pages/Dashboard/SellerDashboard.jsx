import { useCallback, useEffect, useState } from 'react'
import {
  ArrowUpRight,
  BadgeCheck,
  Bell,
  CircleDollarSign,
  Clock3,
  ClipboardList,
  MessageSquareText,
  PackageCheck,
  Plus,
  Store,
} from 'lucide-react'
import { Link } from 'react-router-dom'
import api from '../../Services/api'
import DashboardSidebar from '../../Components/UI/DashboardSidebar'
import { EmptyState, ErrorState, LoadingSkeleton } from '../../Components/UI/Feedback'
import formatCurrency from '../../Utils/formatCurrency'

const numberFormat = new Intl.NumberFormat('en-IN')
const shortDateFormat = new Intl.DateTimeFormat('en-IN', { day: 'numeric', month: 'short' })
const weekdayFormat = new Intl.DateTimeFormat('en-IN', { weekday: 'short', timeZone: 'UTC' })
const longDateFormat = new Intl.DateTimeFormat('en-IN', {
  day: 'numeric',
  month: 'short',
  year: 'numeric',
})

const imageSource = (image) => {
  if (!image) return ''
  return image.startsWith('http') ? image : `${import.meta.env.VITE_API_URL || ''}${image}`
}

const listingStatus = (listing) => {
  if (listing.reviewStatus === 'pending') return 'Pending review'
  if (listing.reviewStatus === 'rejected') return 'Changes requested'
  return {
    available: 'Active',
    reserved: 'Reserved',
    sold: 'Sold',
    inactive: 'Paused',
  }[listing.availability] || 'Status unavailable'
}

const activityStatus = (status) => ({
  new: 'New',
  in_review: 'In review',
  pending: 'Pending',
  responded: 'Responded',
  accepted: 'Accepted',
  rejected: 'Rejected',
  cancelled: 'Cancelled',
  closed: 'Closed',
}[status] || 'Updated')

const statusClass = (listing) => {
  if (listing.reviewStatus === 'pending') return 'pending'
  if (listing.reviewStatus === 'rejected') return 'rejected'
  return ['available', 'reserved', 'sold', 'inactive'].includes(listing.availability)
    ? listing.availability
    : 'unknown'
}

const dashboardErrorMessage = (error) => {
  const serverMessage = error.response?.data?.message
  if (typeof serverMessage === 'string' && serverMessage) return serverMessage
  if (error.response?.status === 404) {
    return 'The configured backend does not have the Seller API yet. Deploy the latest backend changes, then reload this page.'
  }
  if (!error.response) {
    return 'The backend could not be reached. Check that it is running and that VITE_API_URL points to it.'
  }
  return `The seller dashboard could not be loaded (HTTP ${error.response.status}). Please try again.`
}

const metricCards = [
  { key: 'totalListings', label: 'Total livestock', Icon: Store, tone: 'pine' },
  { key: 'activeListings', label: 'Active listings', Icon: BadgeCheck, tone: 'leaf' },
  { key: 'pendingListings', label: 'Pending review', Icon: Clock3, tone: 'wheat' },
  { key: 'soldListings', label: 'Sold livestock', Icon: PackageCheck, tone: 'clay' },
  { key: 'totalEnquiries', label: 'Total enquiries', Icon: MessageSquareText, tone: 'leaf', hint: 'Messages and purchase requests' },
  { key: 'pendingPurchaseRequests', label: 'Pending enquiries', Icon: ClipboardList, tone: 'wheat' },
]

const MetricCard = ({ metric, value }) => (
  <article className={`seller-metric-card seller-metric-${metric.tone}`}>
    <div className="seller-metric-topline">
      <span className="seller-metric-icon"><metric.Icon size={18} aria-hidden="true" /></span>
      <strong>{numberFormat.format(value)}</strong>
    </div>
    <h3>{metric.label}</h3>
    {metric.hint && <p>{metric.hint}</p>}
  </article>
)

const TrendChart = ({ id, title, description, series, color }) => {
  const maximum = Math.max(...series.map((entry) => entry.count), 0)
  const hasActivity = maximum > 0

  return (
    <figure className="seller-trend-panel" aria-labelledby={`${id}-title`}>
      <div className="seller-trend-heading">
        <div>
          <h3 id={`${id}-title`}>{title}</h3>
          <p>{description}</p>
        </div>
        <span className="seller-trend-legend">
          <i className={`seller-trend-legend-dot seller-trend-dot-${color}`} aria-hidden="true" />
          {title}
        </span>
      </div>
      {hasActivity ? (
        <>
          <div className="seller-trend-chart" aria-hidden="true">
            {series.map((entry) => (
              <div className="seller-trend-column" key={entry.date}>
                <span className="seller-trend-value">{numberFormat.format(entry.count)}</span>
                <div className="seller-trend-track">
                  <span
                    className={`seller-trend-bar seller-trend-bar-${color}`}
                    style={{ height: `${(entry.count / maximum) * 100}%` }}
                  />
                </div>
                <span className="seller-trend-day">{weekdayFormat.format(new Date(`${entry.date}T12:00:00Z`))}</span>
              </div>
            ))}
          </div>
          <table className="seller-trend-data">
            <caption>{title}, daily totals for the last seven days</caption>
            <thead><tr><th scope="col">Date</th><th scope="col">Count</th></tr></thead>
            <tbody>
              {series.map((entry) => (
                <tr key={entry.date}>
                  <th scope="row">{longDateFormat.format(new Date(`${entry.date}T12:00:00Z`))}</th>
                  <td>{numberFormat.format(entry.count)}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </>
      ) : (
        <div className="seller-trend-empty">
          <span>{title === 'Listings' ? 'No new listings this week.' : 'No buyer enquiries this week.'}</span>
          <p>New activity will appear here as it comes in.</p>
        </div>
      )}
    </figure>
  )
}

const SellerDashboard = () => {
  const [dashboard, setDashboard] = useState(null)
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')

  const loadDashboard = useCallback(async () => {
    try {
      setLoading(true)
      setError('')
      const response = await api.get('/api/seller/dashboard')
      setDashboard(response.data.data)
    } catch (requestError) {
      setError(dashboardErrorMessage(requestError))
    } finally {
      setLoading(false)
    }
  }, [])

  useEffect(() => {
    loadDashboard()
  }, [loadDashboard])

  const seller = dashboard?.seller
  const completion = seller?.profileCompletion
  const listings = dashboard?.recentActivity?.listings || []
  const buyerActivity = dashboard?.recentActivity?.buyerActivity || []

  return (
    <div className="dashboard-shell seller-dashboard-shell">
      <DashboardSidebar role="seller" />
      <section className="dashboard-main seller-dashboard-main" aria-label="Seller business overview">
        {loading ? (
          <>
            <div className="seller-dashboard-loading" role="status">Loading your business overview…</div>
            <LoadingSkeleton count={4} />
          </>
        ) : error ? (
          <ErrorState description={error} onRetry={loadDashboard} />
        ) : (
          <>
            <header className="seller-welcome-panel">
              <div className="seller-welcome-copy">
                <p className="seller-welcome-eyebrow">FarmTrade seller workspace</p>
                <h1>Welcome back, {seller.name}</h1>
                <p className="seller-welcome-business">{seller.businessName}</p>
                <span className="seller-account-status">
                  <BadgeCheck size={15} aria-hidden="true" />
                  {seller.status === 'active' ? 'Seller account active' : `Seller status: ${seller.status}`}
                </span>
              </div>
              <div className="seller-profile-completion">
                <div className="seller-completion-heading">
                  <span>Farm profile</span>
                  <strong>{completion.percentage}%</strong>
                </div>
                <div
                  className="seller-completion-track"
                  role="progressbar"
                  aria-label="Farm profile completion"
                  aria-valuemin="0"
                  aria-valuemax="100"
                  aria-valuenow={completion.percentage}
                >
                  <span style={{ width: `${completion.percentage}%` }} />
                </div>
                <p>{completion.completed} of {completion.total} business details added</p>
                <Link to="/seller-onboarding">
                  {completion.percentage === 100 ? 'Edit farm profile' : 'Complete your profile'}
                  <ArrowUpRight size={15} aria-hidden="true" />
                </Link>
              </div>
            </header>

            <nav className="seller-quick-actions" aria-label="Seller quick actions">
              <Link className="seller-quick-action-primary" to="/seller/listings/new">
                <Plus size={18} aria-hidden="true" /> Add livestock
              </Link>
              <Link to="/seller/listings">Manage listings <ArrowUpRight size={15} aria-hidden="true" /></Link>
              <a href="#seller-buyer-activity">See buyer activity <ArrowUpRight size={15} aria-hidden="true" /></a>
              <a href="#seller-analytics">View analytics <ArrowUpRight size={15} aria-hidden="true" /></a>
            </nav>

            <section className="seller-overview-section" aria-labelledby="seller-overview-title">
              <div className="seller-dashboard-section-heading">
                <div>
                  <h2 id="seller-overview-title">Business at a glance</h2>
                  <p>Live totals from your listings and buyer activity.</p>
                </div>
              </div>
              <div className="seller-metrics-grid">
                {metricCards.map((metric) => (
                  <MetricCard key={metric.key} metric={metric} value={dashboard.metrics[metric.key]} />
                ))}
              </div>
            </section>

            <section className="seller-analytics-section" id="seller-analytics" aria-labelledby="seller-analytics-title">
              <div className="seller-dashboard-section-heading">
                <div>
                  <h2 id="seller-analytics-title">Activity over the last seven days</h2>
                  <p>Daily totals calculated from your FarmTrade activity.</p>
                </div>
              </div>
              <div className="seller-trends-grid">
                <TrendChart
                  id="listing-trend"
                  title="Listings"
                  description="Livestock added each day"
                  series={dashboard.trends.listingActivity}
                  color="pine"
                />
                <TrendChart
                  id="enquiry-trend"
                  title="Buyer enquiries"
                  description="Messages and purchase requests received"
                  series={dashboard.trends.enquiryTrend}
                  color="wheat"
                />
              </div>
            </section>

            <div className="seller-activity-grid">
              <section className="seller-activity-panel" aria-labelledby="seller-recent-listings-title">
                <div className="seller-dashboard-section-heading">
                  <div>
                    <h2 id="seller-recent-listings-title">Recent livestock</h2>
                    <p>Your latest listing updates.</p>
                  </div>
                  <Link to="/seller/listings">All listings <ArrowUpRight size={15} aria-hidden="true" /></Link>
                </div>
                {listings.length === 0 ? (
                  <EmptyState
                    title="No livestock listed yet"
                    description="Add your first listing to introduce your livestock to buyers."
                    action={<Link className="button button-primary" to="/seller/listings/new">Add livestock</Link>}
                  />
                ) : (
                  <ul className="seller-recent-listings">
                    {listings.map((listing) => {
                      const image = imageSource(listing.image)
                      return (
                        <li key={listing._id}>
                          {image
                            ? <img src={image} alt="" width="58" height="52" loading="lazy" />
                            : <span className="seller-listing-thumb-placeholder" aria-hidden="true"><Store size={18} /></span>}
                          <div className="seller-recent-listing-copy">
                            <strong>{listing.title}</strong>
                            <span>{listing.category} · {formatCurrency(listing.price)}</span>
                          </div>
                          <span className={`seller-dashboard-status seller-dashboard-status-${statusClass(listing)}`}>
                            {listingStatus(listing)}
                          </span>
                        </li>
                      )
                    })}
                  </ul>
                )}
              </section>

              <section className="seller-activity-panel" id="seller-buyer-activity" aria-labelledby="seller-buyer-activity-title">
                <div className="seller-dashboard-section-heading">
                  <div>
                    <h2 id="seller-buyer-activity-title">Latest buyer activity</h2>
                    <p>Recent messages and purchase requests.</p>
                  </div>
                  <span className="seller-activity-count">{numberFormat.format(dashboard.metrics.totalEnquiries)} total</span>
                </div>
                {buyerActivity.length === 0 ? (
                  <EmptyState
                    title="No buyer activity yet"
                    description="Buyer messages and purchase requests for your listings will appear here."
                  />
                ) : (
                  <ul className="seller-buyer-activity-list">
                    {buyerActivity.map((activity) => (
                      <li key={`${activity.type}-${activity.id}`}>
                        <span className={`seller-buyer-activity-icon seller-buyer-icon-${activity.type}`}>
                          {activity.type === 'purchase_request'
                            ? <ClipboardList size={17} aria-hidden="true" />
                            : <MessageSquareText size={17} aria-hidden="true" />}
                        </span>
                        <div className="seller-buyer-activity-copy">
                          <div>
                            <strong>{activity.buyerName || 'Buyer details unavailable'}</strong>
                            <time dateTime={activity.createdAt}>{shortDateFormat.format(new Date(activity.createdAt))}</time>
                          </div>
                          <span>                          {activity.type === 'purchase_request' ? 'Buyer enquiry' : 'Message'}{activity.listingTitle ? ` · ${activity.listingTitle}` : ''}</span>
                          <span className={`seller-buyer-status seller-buyer-status-${activity.status}`}>
                            {activityStatus(activity.status)}
                          </span>
                          {activity.message && <p>{activity.message}</p>}
                        </div>
                      </li>
                    ))}
                  </ul>
                )}
              </section>
            </div>

            <section className="seller-unavailable-section" aria-label="Features not available yet">
              <article>
                <span className="seller-unavailable-icon"><CircleDollarSign size={19} aria-hidden="true" /></span>
                <div>
                  <h2>Orders and sales</h2>
                  <p>Order tracking isn’t available yet, so order counts, sales totals, and sales trends aren’t shown. Listing prices aren’t treated as sales.</p>
                </div>
                <span className="seller-unavailable-label">Not available yet</span>
              </article>
              <article>
                <span className="seller-unavailable-icon"><Bell size={19} aria-hidden="true" /></span>
                <div>
                  <h2>Notifications</h2>
                  <p>There’s no notification feed yet. Check buyer activity here for new messages and requests.</p>
                </div>
                <span className="seller-unavailable-label">Not available yet</span>
              </article>
            </section>
          </>
        )}
      </section>
    </div>
  )
}

export default SellerDashboard
