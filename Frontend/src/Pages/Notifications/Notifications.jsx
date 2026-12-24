import { useCallback, useEffect, useMemo, useState } from 'react'
import { ArrowUpRight, Bell, CheckCheck, Heart, MessageCircle, Package, Sprout, Star, Trash2 } from 'lucide-react'
import { useNavigate } from 'react-router-dom'
import { EmptyState, ErrorState } from '../../Components/UI/Feedback'
import {
  deleteNotification,
  getNotifications,
  markAllNotificationsRead,
  markNotificationRead
} from '../../Services/notifications'
import formatNotificationTime from '../../Utils/notifications'

const notificationIcon = (type) => {
  if (type === 'message.received') return MessageCircle
  if (type === 'listing.review') return Sprout
  if (type === 'review.received') return Star
  if (type === 'favorite.unavailable') return Heart
  if (type?.startsWith('enquiry.')) return Package
  return Bell
}

const Notifications = () => {
  const navigate = useNavigate()
  const [notifications, setNotifications] = useState([])
  const [unreadCount, setUnreadCount] = useState(0)
  const [filter, setFilter] = useState('all')
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')
  const [actionError, setActionError] = useState('')
  const [pendingAction, setPendingAction] = useState('')
  const [markingAllRead, setMarkingAllRead] = useState(false)

  const loadNotifications = useCallback(async () => {
    setLoading(true)
    setError('')
    try {
      const data = await getNotifications()
      setNotifications(data.notifications)
      setUnreadCount(data.unreadCount)
    } catch (requestError) {
      console.error('Notifications could not be loaded:', requestError)
      setError(requestError.response?.data?.message || 'Your notifications could not be loaded. Try again.')
    } finally {
      setLoading(false)
    }
  }, [])

  useEffect(() => {
    loadNotifications()
  }, [loadNotifications])

  const visibleNotifications = useMemo(() => (
    filter === 'unread'
      ? notifications.filter((notification) => !notification.readAt)
      : notifications
  ), [filter, notifications])

  const openNotification = async (notification) => {
    setActionError('')
    if (!notification.readAt) {
      setPendingAction(notification.id)
      try {
        await markNotificationRead(notification.id)
        const readAt = new Date().toISOString()
        setNotifications((current) => current.map((item) => (
          item.id === notification.id ? { ...item, readAt } : item
        )))
        setUnreadCount((count) => Math.max(0, count - 1))
        window.dispatchEvent(new Event('farmtrade:notifications-updated'))
      } catch (requestError) {
        console.error('Notification could not be marked as read:', requestError)
        setActionError(requestError.response?.data?.message || 'This update could not be opened. Try again.')
        setPendingAction('')
        return
      }
      setPendingAction('')
    }
    navigate(notification.targetPath)
  }

  const handleMarkAllRead = async () => {
    setMarkingAllRead(true)
    setActionError('')
    try {
      await markAllNotificationsRead()
      const readAt = new Date().toISOString()
      setNotifications((current) => current.map((item) => (
        item.readAt ? item : { ...item, readAt }
      )))
      setUnreadCount(0)
      window.dispatchEvent(new Event('farmtrade:notifications-updated'))
    } catch (requestError) {
      console.error('Notifications could not be marked as read:', requestError)
      setActionError(requestError.response?.data?.message || 'Updates could not be marked as read. Try again.')
    } finally {
      setMarkingAllRead(false)
    }
  }

  const handleDelete = async (notification) => {
    setPendingAction(notification.id)
    setActionError('')
    try {
      await deleteNotification(notification.id)
      setNotifications((current) => current.filter((item) => item.id !== notification.id))
      if (!notification.readAt) setUnreadCount((count) => Math.max(0, count - 1))
      window.dispatchEvent(new Event('farmtrade:notifications-updated'))
    } catch (requestError) {
      console.error('Notification could not be deleted:', requestError)
      setActionError(requestError.response?.data?.message || 'This notification could not be deleted. Try again.')
    } finally {
      setPendingAction('')
    }
  }

  return (
    <section className="page-shell notification-center-page">
      <header className="notification-center-header">
        <div>
          <p className="section-kicker">Your marketplace activity</p>
          <h1>Notifications</h1>
          <p>Replies, messages and changes to your activity appear here.</p>
        </div>
        <div className="notification-center-summary" aria-live="polite">
          <span className="notification-center-summary-icon"><Bell size={19} aria-hidden="true" /></span>
          <span><strong>{unreadCount}</strong> unread</span>
        </div>
      </header>

      <section className="notification-center-panel" aria-label="Notification history">
        <div className="notification-center-toolbar">
          <div className="notification-center-filters" role="group" aria-label="Filter notifications">
            <button
              type="button"
              className={filter === 'all' ? 'is-active' : ''}
              aria-pressed={filter === 'all'}
              onClick={() => setFilter('all')}
            >
              All updates
              <span>{notifications.length}</span>
            </button>
            <button
              type="button"
              className={filter === 'unread' ? 'is-active' : ''}
              aria-pressed={filter === 'unread'}
              onClick={() => setFilter('unread')}
            >
              Unread
              <span>{unreadCount}</span>
            </button>
          </div>
          {unreadCount > 0 && (
            <button
              type="button"
              className="notification-center-mark-all"
              onClick={handleMarkAllRead}
              disabled={markingAllRead}
            >
              <CheckCheck size={16} aria-hidden="true" />
              {markingAllRead ? 'Updating…' : 'Mark all as read'}
            </button>
          )}
        </div>

        {actionError && <p className="notification-center-action-error" role="alert">{actionError}</p>}

        {loading ? (
          <div className="notification-center-loading" role="status" aria-label="Loading notifications">
            <span />
            <span />
            <span />
          </div>
        ) : error ? (
          <ErrorState title="Updates are unavailable" description={error} onRetry={loadNotifications} />
        ) : visibleNotifications.length === 0 ? (
          <EmptyState
            title={filter === 'unread' ? 'You’re all caught up' : 'No updates yet'}
            description={filter === 'unread'
              ? 'New updates will appear here when something needs your attention.'
              : 'When a seller replies or something changes with your requests, you’ll find it here.'}
          />
        ) : (
          <div className="notification-center-feed">
            {visibleNotifications.map((notification) => {
              const Icon = notificationIcon(notification.type)
              const isPending = pendingAction === notification.id
              return (
                <article
                  className={`notification-center-item${notification.readAt ? '' : ' is-unread'}`}
                  key={notification.id}
                >
                  <button
                    type="button"
                    className="notification-center-item-open"
                    onClick={() => openNotification(notification)}
                    disabled={isPending}
                    aria-label={`Open notification: ${notification.title}`}
                  >
                    <span className="notification-center-item-icon"><Icon size={19} aria-hidden="true" /></span>
                    <span className="notification-center-item-copy">
                      <span className="notification-center-item-title">{notification.title}</span>
                      <span className="notification-center-item-message">{notification.message}</span>
                      <time dateTime={notification.createdAt}>{formatNotificationTime(notification.createdAt)}</time>
                    </span>
                    {!notification.readAt && <span className="notification-center-new">New</span>}
                    <ArrowUpRight className="notification-center-open-icon" size={17} aria-hidden="true" />
                  </button>
                  <button
                    type="button"
                    className="notification-center-delete"
                    onClick={() => handleDelete(notification)}
                    disabled={isPending}
                    aria-label={`Delete notification: ${notification.title}`}
                  >
                    <Trash2 size={17} aria-hidden="true" />
                  </button>
                </article>
              )
            })}
          </div>
        )}
        {!loading && !error && notifications.length > 0 && (
          <p className="notification-center-limit">Showing your latest {notifications.length} updates.</p>
        )}
      </section>
    </section>
  )
}

export default Notifications
