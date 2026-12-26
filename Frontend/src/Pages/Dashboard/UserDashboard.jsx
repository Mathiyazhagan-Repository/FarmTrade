import { useCallback, useEffect, useState } from 'react'
import {
  ArrowUpRight,
  Bell,
  ClipboardList,
  Compass,
  Heart,
  MessageCircle,
  PackageCheck,
  UserRound,
} from 'lucide-react'
import { Link } from 'react-router-dom'
import DashboardHeader from '../../Components/UI/DashboardHeader'
import DashboardSidebar from '../../Components/UI/DashboardSidebar'
import { EmptyState, ErrorState } from '../../Components/UI/Feedback'
import { getUserDashboard } from '../../Services/userDashboard'
import { enquiryStatusLabels, formatEnquiryDate } from '../../Utils/enquiries'
import { sellerOrderStatusLabels } from '../../Utils/sellerOrders'

const metrics = [
  { key: 'favorites', label: 'Saved favorites', Icon: Heart, to: '/favorites', tone: 'leaf' },
  { key: 'activeEnquiries', label: 'Active enquiries', Icon: MessageCircle, to: '/enquiries', tone: 'wheat' },
  { key: 'purchaseRequests', label: 'Purchase requests', Icon: ClipboardList, to: '/purchase-requests', tone: 'blue' },
  { key: 'orders', label: 'Orders', Icon: PackageCheck, to: '/purchase-requests', tone: 'pine' },
  { key: 'unreadNotifications', label: 'Unread updates', Icon: Bell, to: '/notifications', tone: 'rose' },
]

const quickActions = [
  { label: 'Browse livestock', to: '/browse', Icon: Compass },
  { label: 'View favorites', to: '/favorites', Icon: Heart },
  { label: 'View enquiries', to: '/enquiries', Icon: MessageCircle },
  { label: 'View orders', to: '/purchase-requests', Icon: ClipboardList },
  { label: 'Edit profile', to: '/profile', Icon: UserRound },
  { label: 'Open notifications', to: '/notifications', Icon: Bell },
]

const imageUrl = (path) => (
  path?.startsWith('http') ? path : `${import.meta.env.VITE_API_URL || ''}${path || ''}`
)

const getActivityLink = (activity) => (
  activity.type === 'notification'
    ? activity.targetPath || '/notifications'
    : `/purchase-requests/${activity.id}`
)

const dashboardErrorMessage = (error) => {
  const serverMessage = error.response?.data?.message
  if (typeof serverMessage === 'string' && serverMessage) return serverMessage
  if (error.response?.status === 404) {
    return 'The configured backend does not provide the User Dashboard API yet. Deploy the latest backend changes, then try again.'
  }
  if (!error.response) {
    return 'FarmTrade could not reach the backend. Check your connection and the configured API URL, then try again.'
  }
  return `Your dashboard could not be loaded (HTTP ${error.response.status}). Try again.`
}

const ActivityIcon = ({ type }) => {
  if (type === 'notification') return <Bell size={18} aria-hidden="true" />
  if (type === 'order') return <PackageCheck size={18} aria-hidden="true" />
  return <MessageCircle size={18} aria-hidden="true" />
}

const UserDashboard = () => {
  const [dashboard, setDashboard] = useState(null)
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')

  const loadDashboard = useCallback(async () => {
    setLoading(true)
    setError('')
    try {
      const data = await getUserDashboard()
      setDashboard(data)
    } catch (requestError) {
      console.error('User dashboard could not be loaded:', requestError)
      setError(dashboardErrorMessage(requestError))
    } finally {
      setLoading(false)
    }
  }, [])

  useEffect(() => {
    loadDashboard()
  }, [loadDashboard])

  const profile = dashboard?.profile
  const activity = dashboard?.recentActivity || []
  const initials = profile?.name
    ?.trim()
    .split(/\s+/)
    .slice(0, 2)
    .map((part) => part[0])
    .join('')
    .toUpperCase()

  return (
    <div className="dashboard-shell user-dashboard-shell">
      <DashboardSidebar role="user" />
      <section className="dashboard-main user-dashboard">
        <DashboardHeader
          title={profile ? `Welcome back, ${profile.name.split(/\s+/)[0]}` : 'Your marketplace'}
          description="Your saved livestock, requests and marketplace updates, together."
          action={<Link to="/browse" className="button button-primary"><Compass size={17} aria-hidden="true" /> Browse livestock</Link>}
        />

        {error && !dashboard ? (
          <ErrorState title="Dashboard unavailable" description={error} onRetry={loadDashboard} />
        ) : loading && !dashboard ? (
          <div className="user-dashboard-loading" role="status" aria-label="Loading your dashboard">
            <span />
            <span />
            <span />
            <span />
          </div>
        ) : dashboard && (
          <>
            {error && <p className="user-dashboard-refresh-error" role="alert">{error}</p>}

            <section className="user-profile-summary" aria-label="Profile summary">
              <div className="user-profile-identity">
                <div className="user-profile-avatar">
                  {profile.profileImage
                    ? <img src={imageUrl(profile.profileImage)} alt="" />
                    : <span aria-hidden="true">{initials || <UserRound size={28} />}</span>}
                </div>
                <div className="user-profile-copy">
                  <p className="user-profile-label">Your account</p>
                  <h2>{profile.name}</h2>
                  <p>{profile.email}</p>
                </div>
              </div>
              <div className="user-profile-details">
                <span>{profile.phone || 'Add a phone number to your profile'}</span>
                <Link to="/profile" className="user-profile-edit">
                  Edit profile <ArrowUpRight size={16} aria-hidden="true" />
                </Link>
              </div>
            </section>

            <section className="user-dashboard-metrics" aria-label="Marketplace activity">
              {metrics.map(({ key, label, Icon, to, tone }, index) => (
                <Link
                  to={to}
                  className="user-dashboard-metric"
                  key={key}
                  style={{ '--metric-order': index }}
                >
                  <span className={`user-dashboard-metric-icon tone-${tone}`}>
                    <Icon size={18} aria-hidden="true" />
                  </span>
                  <span className="user-dashboard-metric-label">{label}</span>
                  <strong>{dashboard.metrics[key]}</strong>
                </Link>
              ))}
            </section>

            <div className="user-dashboard-lower">
              <section className="user-activity-panel" aria-labelledby="user-activity-heading">
                <div className="user-dashboard-section-heading">
                  <div>
                    <p className="section-kicker">Requests and notifications</p>
                    <h2 id="user-activity-heading">Recent activity</h2>
                  </div>
                  <Link to="/notifications" className="user-dashboard-text-link">
                    All notifications <ArrowUpRight size={15} aria-hidden="true" />
                  </Link>
                </div>

                {activity.length === 0 ? (
                  <EmptyState
                    title="Your activity starts here"
                    description="Save a listing or contact a seller and your updates will appear here."
                    action={<Link to="/browse" className="button button-secondary">Explore livestock</Link>}
                  />
                ) : (
                  <ol className="user-activity-list">
                    {activity.map((item) => (
                      <li key={`${item.type}-${item.id}`}>
                        <Link to={getActivityLink(item)} className="user-activity-item">
                          <span className={`user-activity-icon activity-${item.type}`}>
                            {item.image
                              ? <img src={imageUrl(item.image)} alt="" />
                              : <ActivityIcon type={item.type} />}
                          </span>
                          <span className="user-activity-copy">
                            <strong>
                              {item.type === 'notification'
                                ? item.title
                                : item.type === 'order'
                                  ? item.status === 'completed' ? 'Transaction completed' : 'Order updated'
                                  : 'Purchase request'}
                            </strong>
                            <span>{item.type === 'notification' ? item.message : item.title}</span>
                          </span>
                          <span className="user-activity-meta">
                            {item.type !== 'notification' && (
                              <span className={`user-activity-status status-${item.status}`}>
                                {sellerOrderStatusLabels[item.status] || enquiryStatusLabels[item.status] || item.status}
                              </span>
                            )}
                            <time dateTime={item.createdAt}>{formatEnquiryDate(item.createdAt)}</time>
                          </span>
                          {item.type === 'notification' && item.unread && (
                            <span className="user-activity-unread" aria-label="Unread" />
                          )}
                        </Link>
                      </li>
                    ))}
                  </ol>
                )}
              </section>

              <section className="user-quick-actions" aria-labelledby="user-quick-actions-heading">
                <div className="user-dashboard-section-heading">
                  <div>
                    <p className="section-kicker">Shortcuts</p>
                    <h2 id="user-quick-actions-heading">Quick actions</h2>
                  </div>
                </div>
                <nav aria-label="Quick actions">
                  {quickActions.map(({ label, to, Icon }) => (
                    <Link to={to} key={label}>
                      <span><Icon size={17} aria-hidden="true" /></span>
                      {label}
                      <ArrowUpRight size={15} aria-hidden="true" />
                    </Link>
                  ))}
                </nav>
              </section>
            </div>

            <p className="user-dashboard-order-note">
              Accepted requests enter order tracking. A transaction is complete only after both parties confirm; FarmTrade does not process payments.
            </p>
          </>
        )}
      </section>
    </div>
  )
}

export default UserDashboard
