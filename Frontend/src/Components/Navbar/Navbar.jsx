import { useCallback, useEffect, useRef, useState } from 'react'
import {
  ArrowUpRight,
  Bell,
  CircleHelp,
  Heart,
  LayoutDashboard,
  LifeBuoy,
  LogOut,
  Menu,
  MessageCircle,
  Package,
  Settings,
  ShoppingBag,
  Star,
  Store,
  UserRound,
  Users,
  Wheat,
  X,
} from 'lucide-react'
import { Link, NavLink, useLocation, useNavigate } from 'react-router-dom'
import api from '../../Services/api'
import {
  getNotifications,
  markAllNotificationsRead,
  markNotificationRead
} from '../../Services/notifications'
import { clearSession, getSession, getSessionExpiration } from '../../Services/authSession'
import formatNotificationTime from '../../Utils/notifications'
import Toast from '../UI/Toast'

const buyerLinks = [
  { label: 'Dashboard', to: '/dashboard', Icon: LayoutDashboard },
  { label: 'Favorites', to: '/favorites', Icon: Heart },
  { label: 'Purchase requests', to: '/purchase-requests', Icon: Package },
  { label: 'Notifications', to: '/notifications', Icon: Bell, notification: true },
  { label: 'My reviews', to: '/my-reviews', Icon: Star },
  { label: 'Help center', to: '/help', Icon: CircleHelp },
  { label: 'My support requests', to: '/support/requests', Icon: LifeBuoy },
  { label: 'Change password', to: '/account/security', Icon: Settings },
  { label: 'Become a seller', to: '/seller-onboarding', Icon: Store },
  { label: 'Cart', Icon: ShoppingBag, soon: true },
  { label: 'Messages', Icon: MessageCircle, soon: true },
]

const sellerLinks = [
  { label: 'Seller dashboard', to: '/dashboard', Icon: LayoutDashboard },
  { label: 'Buyer enquiries', to: '/seller/enquiries', Icon: MessageCircle },
  { label: 'Notifications', to: '/notifications', Icon: Bell, notification: true },
  { label: 'My reviews', to: '/my-reviews', Icon: Star },
  { label: 'Help center', to: '/help', Icon: CircleHelp },
  { label: 'My support requests', to: '/support/requests', Icon: LifeBuoy },
  { label: 'My listings', Icon: Store, soon: true },
  { label: 'Add livestock', Icon: Package, soon: true },
  { label: 'Orders', Icon: ShoppingBag, soon: true },
  { label: 'Earnings', Icon: ArrowUpRight, soon: true },
  { label: 'Store settings', Icon: Settings, soon: true },
]

const adminLinks = [
  { label: 'Admin dashboard', to: '/dashboard', Icon: LayoutDashboard },
  { label: 'Listings', to: '/dashboard#dashboard-listings-heading', Icon: Package, anchor: true },
  { label: 'Seller applications', to: '/seller-applications', Icon: Store },
  { label: 'Users', Icon: Users, soon: true },
  { label: 'Sellers', to: '/admin/sellers', Icon: Store },
  { label: 'Orders', Icon: ShoppingBag, soon: true },
  { label: 'Categories', to: '/admin/categories', Icon: Package },
  { label: 'Marketplace inbox', to: '/admin/inbox', Icon: Bell, notification: true },
  { label: 'Customer stories', to: '/admin/testimonials', Icon: Wheat },
  { label: 'Settings', Icon: Settings, soon: true },
]

const WorkspaceLinks = ({ items, onNavigate, notificationCount = 0 }) => (
  <>
    {items.map(({ label, to, Icon, soon, anchor, notification }) => (
      soon ? (
        <span className="workspace-link is-disabled" key={label} aria-disabled="true">
          <Icon size={17} aria-hidden="true" />
          <span>{label}</span>
          <small>Coming soon</small>
        </span>
      ) : anchor ? (
        <Link to={to} className="workspace-link" key={label} onClick={onNavigate}>
          <Icon size={17} aria-hidden="true" />
          <span>{label}</span>
          {notification && notificationCount > 0 && (
            <span className="workspace-link-notification-count">{notificationCount > 99 ? '99+' : notificationCount}</span>
          )}
        </Link>
      ) : (
        <NavLink
          to={to}
          key={label}
          end={to === '/dashboard'}
          className={({ isActive }) => `workspace-link${isActive ? ' is-active' : ''}`}
          onClick={onNavigate}
        >
          <Icon size={17} aria-hidden="true" />
          <span>{label}</span>
          {notification && notificationCount > 0 && (
            <span className="workspace-link-notification-count">{notificationCount > 99 ? '99+' : notificationCount}</span>
          )}
        </NavLink>
      )
    ))}
  </>
)

const Navbar = ({ favorites = [], favoritesCount = favorites.length }) => {
  const navigate = useNavigate()
  const location = useLocation()
  const workspaceRef = useRef(null)
  const notificationsRef = useRef(null)
  const accountNotificationsLoaderRef = useRef(null)
  const notificationsLoadedRef = useRef(false)
  const [menuOpen, setMenuOpen] = useState(false)
  const [isScrolled, setIsScrolled] = useState(false)
  const [session, setSession] = useState(getSession)
  const [adminNotifications, setAdminNotifications] = useState({ total: 0, recent: [] })
  const [accountNotifications, setAccountNotifications] = useState({ notifications: [], unreadCount: 0 })
  const [notificationsLoading, setNotificationsLoading] = useState(false)
  const [notificationsError, setNotificationsError] = useState('')
  const [accountNotificationsLoading, setAccountNotificationsLoading] = useState(false)
  const [accountNotificationsError, setAccountNotificationsError] = useState('')
  const [accountNotificationsRefresh, setAccountNotificationsRefresh] = useState(0)
  const [accountToast, setAccountToast] = useState(null)
  const [markingAllRead, setMarkingAllRead] = useState(false)
  const accountNotificationIdsRef = useRef(null)
  const token = session?.token
  const name = session?.name
  const role = session?.role || 'user'
  const notificationCount = adminNotifications.total
  const isAccountRole = role === 'user' || role === 'seller'
  const workspaceNotificationCount = isAccountRole ? accountNotifications.unreadCount : notificationCount
  const workspaceItems = role === 'admin' ? adminLinks : role === 'seller' ? sellerLinks : buyerLinks
  const profilePath = role === 'user' ? '/account' : role === 'seller' ? '/seller/profile' : '/profile'
  const dismissAccountToast = useCallback(() => setAccountToast(null), [])
  const openAccountNotification = useCallback(async (notification) => {
    if (!notification.readAt) {
      try {
        await markNotificationRead(notification.id)
        setAccountNotifications((current) => ({
          ...current,
          unreadCount: Math.max(0, current.unreadCount - 1),
          notifications: current.notifications.map((item) => (
            item.id === notification.id ? { ...item, readAt: new Date().toISOString() } : item
          ))
        }))
      } catch (requestError) {
        console.error('Notification could not be marked as read:', requestError)
        setAccountNotificationsError(
          requestError.response?.data?.message || 'This update could not be opened. Try again.'
        )
        return
      }
    }
    if (notificationsRef.current) notificationsRef.current.open = false
    navigate(notification.targetPath)
  }, [navigate])

  useEffect(() => {
    const refreshSession = () => {
      setSession(getSession())
      setAccountNotifications({ notifications: [], unreadCount: 0 })
      setAccountNotificationsError('')
    }
    window.addEventListener('farmtrade:session-changed', refreshSession)
    window.addEventListener('storage', refreshSession)
    return () => {
      window.removeEventListener('farmtrade:session-changed', refreshSession)
      window.removeEventListener('storage', refreshSession)
    }
  }, [])

  useEffect(() => {
    if (role !== 'admin' || !token) {
      setAdminNotifications({ total: 0, recent: [] })
      setNotificationsError('')
      setNotificationsLoading(false)
      notificationsLoadedRef.current = false
      return undefined
    }

    let active = true
    notificationsLoadedRef.current = false
    const loadNotifications = async () => {
      try {
        if (!notificationsLoadedRef.current) setNotificationsLoading(true)
        const response = await api.get('/api/inquiries/admin/notifications')
        if (active) {
          setAdminNotifications(response.data.data)
          setNotificationsError('')
        }
      } catch (requestError) {
        console.error('Admin notifications could not be loaded:', requestError)
        if (active) setNotificationsError('Notifications could not be loaded. Open the inbox to check again.')
      } finally {
        if (active) {
          setNotificationsLoading(false)
          notificationsLoadedRef.current = true
        }
      }
    }

    loadNotifications()
    const interval = window.setInterval(loadNotifications, 60_000)
    window.addEventListener('farmtrade:admin-inbox-updated', loadNotifications)
    return () => {
      active = false
      window.clearInterval(interval)
      window.removeEventListener('farmtrade:admin-inbox-updated', loadNotifications)
    }
  }, [role, token])

  useEffect(() => {
    if (!isAccountRole || !token) {
      setAccountNotifications({ notifications: [], unreadCount: 0 })
      setAccountNotificationsError('')
      setAccountNotificationsLoading(false)
      setAccountToast(null)
      accountNotificationIdsRef.current = null
      return undefined
    }

    let active = true
    accountNotificationIdsRef.current = null
    setAccountNotifications({ notifications: [], unreadCount: 0 })
    setAccountNotificationsError('')
    const loadNotifications = async () => {
      try {
        setAccountNotificationsLoading(true)
        const response = await getNotifications()
        if (active) {
          const nextNotifications = response.notifications
          const previousIds = accountNotificationIdsRef.current
          const newNotification = nextNotifications.find((notification) => (
            (!previousIds || !previousIds.has(notification.id)) &&
            !notification.readAt &&
            notification.type !== 'enquiry.sent'
          ))
          accountNotificationIdsRef.current = new Set(nextNotifications.map((notification) => notification.id))
          setAccountNotifications(response)
          setAccountNotificationsError('')
          if (newNotification) {
            setAccountToast({
              title: newNotification.title,
              message: newNotification.message,
              action: (
                <button
                  type="button"
                  className="toast-action"
                  onClick={() => {
                    setAccountToast(null)
                    openAccountNotification(newNotification)
                  }}
                >
                  Open update
                </button>
              ),
              type: 'success',
              placement: 'center',
            })
          }
        }
      } catch (requestError) {
        console.error('Account notifications could not be loaded:', requestError)
        if (active) {
          setAccountNotificationsError(
            requestError.response?.data?.message || 'Notifications could not be loaded. Try again.'
          )
        }
      } finally {
        if (active) setAccountNotificationsLoading(false)
      }
    }
    accountNotificationsLoaderRef.current = loadNotifications

    loadNotifications()
    const interval = window.setInterval(loadNotifications, 20_000)
    const refreshWhenVisible = () => {
      if (document.visibilityState === 'visible') loadNotifications()
    }
    window.addEventListener('focus', loadNotifications)
    document.addEventListener('visibilitychange', refreshWhenVisible)
    window.addEventListener('farmtrade:notifications-updated', loadNotifications)
    return () => {
      active = false
      accountNotificationsLoaderRef.current = null
      window.clearInterval(interval)
      window.removeEventListener('focus', loadNotifications)
      document.removeEventListener('visibilitychange', refreshWhenVisible)
      window.removeEventListener('farmtrade:notifications-updated', loadNotifications)
    }
  }, [accountNotificationsRefresh, isAccountRole, openAccountNotification, token])

  useEffect(() => {
    const savedToken = localStorage.getItem('token')
    if (!savedToken) return undefined

    const expiresAt = getSessionExpiration(savedToken)
    if (!expiresAt || expiresAt <= Date.now()) {
      clearSession()
      navigate('/login?session=expired', { replace: true })
      return undefined
    }

    const timeout = window.setTimeout(() => {
      clearSession()
      navigate('/login?session=expired', { replace: true })
    }, expiresAt - Date.now())

    return () => window.clearTimeout(timeout)
  }, [session?.token, navigate])

  useEffect(() => {
    setMenuOpen(false)
    if (workspaceRef.current) workspaceRef.current.open = false
    if (notificationsRef.current) notificationsRef.current.open = false
  }, [location.pathname])

  useEffect(() => {
    const updateScrollState = () => setIsScrolled(window.scrollY > 24)
    updateScrollState()
    window.addEventListener('scroll', updateScrollState, { passive: true })
    return () => window.removeEventListener('scroll', updateScrollState)
  }, [location.pathname])

  const handleLogout = async () => {
    let message = 'You are signed out.'
    try {
      await api.post('/api/auth/logout')
    } catch {
      message = 'You are signed out on this device, but the server could not revoke your session.'
    } finally {
      clearSession()
      setMenuOpen(false)
      navigate('/login', { replace: true, state: { message } })
    }
  }
  const closeMenu = () => setMenuOpen(false)
  const markAllAccountNotificationsRead = async () => {
    setMarkingAllRead(true)
    try {
      await markAllNotificationsRead()
      const readAt = new Date().toISOString()
      setAccountNotifications((current) => ({
        ...current,
        unreadCount: 0,
        notifications: current.notifications.map((item) => ({ ...item, readAt: item.readAt || readAt }))
      }))
      setAccountNotificationsError('')
    } catch (requestError) {
      console.error('Notifications could not be marked as read:', requestError)
      setAccountNotificationsError(
        requestError.response?.data?.message || 'Updates could not be marked as read. Try again.'
      )
    } finally {
      setMarkingAllRead(false)
    }
  }

  return (
    <header className={`site-header${location.pathname === '/' ? ' site-header-home' : ''}${isScrolled ? ' is-scrolled' : ''}`}>
      <div className="site-header-inner">
        <Link to="/" className="brand-lockup" aria-label="FarmTrade home">
          <span className="brand-mark"><Wheat size={21} aria-hidden="true" /></span>
          <span className="brand-name">FarmTrade</span>
        </Link>

        <nav className="primary-nav" aria-label="Main navigation">
          <NavLink to="/" end className={({ isActive }) => `primary-nav-link${isActive ? ' is-active' : ''}`}>Home</NavLink>
          <NavLink to="/browse" className={({ isActive }) => `primary-nav-link${isActive ? ' is-active' : ''}`}>Browse livestock</NavLink>
          <Link className="primary-nav-link" to="/#categories">Categories</Link>
          <NavLink className={({ isActive }) => `primary-nav-link${isActive ? ' is-active' : ''}`} to="/about">About</NavLink>
          <NavLink className={({ isActive }) => `primary-nav-link${isActive ? ' is-active' : ''}`} to="/contact">Contact</NavLink>
          <NavLink className={({ isActive }) => `primary-nav-link${isActive ? ' is-active' : ''}`} to="/help">Help center</NavLink>
        </nav>

        <div className={`header-actions${isAccountRole && token ? ' has-account-notifications' : ''}`}>
          {token ? (
            <>
              {role === 'admin' && (
                <details className="admin-notifications-menu" ref={notificationsRef}>
                  <summary aria-label={`Notifications${notificationCount ? `, ${notificationCount} open requests` : ''}`}>
                    <Bell size={19} aria-hidden="true" />
                    {notificationCount > 0 && (
                      <span className="admin-notification-count" aria-hidden="true">
                        {notificationCount > 99 ? '99+' : notificationCount}
                      </span>
                    )}
                  </summary>
                  <div className="admin-notifications-popover">
                    <div className="admin-notifications-heading">
                      <strong>Marketplace inbox</strong>
                      <span>{notificationsError ? 'Unavailable' : `${notificationCount} open`}</span>
                    </div>
                    {notificationsLoading && <p className="admin-notifications-state" role="status">Checking for requests…</p>}
                    {!notificationsLoading && notificationsError ? (
                      <p className="admin-notifications-state form-error" role="alert">{notificationsError}</p>
                    ) : !notificationsLoading && adminNotifications.recent.length === 0 ? (
                      <p className="admin-notifications-state">No open inbox requests.</p>
                    ) : (
                      <div className="admin-notifications-list">
                        {adminNotifications.recent.map((notification) => (
                          <Link
                            className="admin-notification-item"
                            key={`${notification.type}-${notification.id}`}
                            to={notification.type === 'support' ? '/admin/inbox?tab=supportRequests' : '/admin/inbox'}
                            onClick={() => { if (notificationsRef.current) notificationsRef.current.open = false }}
                          >
                            <span className="admin-notification-item-icon"><Bell size={16} aria-hidden="true" /></span>
                            <span className="admin-notification-item-copy">
                              <strong>{notification.title}</strong>
                              <small>{notification.label} from {notification.from}</small>
                            </span>
                          </Link>
                        ))}
                      </div>
                    )}
                    <Link
                      className="admin-notifications-open"
                      to="/admin/inbox"
                      onClick={() => { if (notificationsRef.current) notificationsRef.current.open = false }}
                    >
                      Open inbox
                    </Link>
                  </div>
                </details>
              )}
              {isAccountRole && (
                <details
                  className="account-notifications-menu"
                  ref={notificationsRef}
                  onToggle={(event) => {
                    if (event.currentTarget.open) accountNotificationsLoaderRef.current?.()
                  }}
                >
                  <summary aria-label={`Notifications${accountNotifications.unreadCount ? `, ${accountNotifications.unreadCount} unread` : ''}`}>
                    <Bell size={19} aria-hidden="true" />
                    {accountNotifications.unreadCount > 0 && (
                      <span className="account-notification-count" aria-hidden="true">
                        {accountNotifications.unreadCount > 99 ? '99+' : accountNotifications.unreadCount}
                      </span>
                    )}
                  </summary>
                  <section className="account-notifications-popover" aria-label="Notifications">
                    <div className="account-notifications-heading">
                      <div>
                        <strong>Your updates</strong>
                        <span>{role === 'seller' ? 'Seller activity' : 'Buyer activity'}</span>
                      </div>
                      {accountNotifications.unreadCount > 0 && (
                        <button
                          type="button"
                          className="account-notifications-mark-read"
                          onClick={markAllAccountNotificationsRead}
                          disabled={markingAllRead}
                        >
                          {markingAllRead ? 'Updating…' : 'Mark all read'}
                        </button>
                      )}
                    </div>
                    {accountNotificationsLoading && accountNotifications.notifications.length === 0 && (
                      <p className="account-notifications-state" role="status">Gathering your latest updates…</p>
                    )}
                    {accountNotificationsError && (
                      <div className="account-notifications-error" role="alert">
                        <p>{accountNotificationsError}</p>
                        <button type="button" onClick={() => setAccountNotificationsRefresh((value) => value + 1)}>
                          Try again
                        </button>
                      </div>
                    )}
                    {!accountNotificationsLoading && !accountNotificationsError &&
                      accountNotifications.notifications.length === 0 && (
                        <p className="account-notifications-state">Your updates will appear here.</p>
                      )}
                    {accountNotifications.notifications.length > 0 && (
                      <div className="account-notifications-list">
                        {accountNotifications.notifications.map((notification) => (
                          <button
                            type="button"
                            className={`account-notification-item${notification.readAt ? '' : ' is-unread'}`}
                            key={notification.id}
                            onClick={() => openAccountNotification(notification)}
                          >
                            <span className="account-notification-item-icon">
                              <Bell size={16} aria-hidden="true" />
                            </span>
                            <span className="account-notification-item-copy">
                              <strong>{notification.title}</strong>
                              <small>{notification.message}</small>
                              <time dateTime={notification.createdAt}>{formatNotificationTime(notification.createdAt)}</time>
                            </span>
                            {!notification.readAt && <span className="account-notification-unread-dot" aria-label="Unread" />}
                          </button>
                        ))}
                      </div>
                    )}
                    <Link
                      className="account-notifications-open"
                      to="/notifications"
                      onClick={() => { if (notificationsRef.current) notificationsRef.current.open = false }}
                    >
                      View all updates
                      <ArrowUpRight size={15} aria-hidden="true" />
                    </Link>
                  </section>
                </details>
              )}
              <NavLink
                to="/favorites"
                className={({ isActive }) => `header-favorites${isActive ? ' is-active' : ''}`}
                aria-label={`Favorites, ${favoritesCount} saved`}
              >
                <Heart size={19} aria-hidden="true" />
                <span className="favorite-count">{favoritesCount}</span>
              </NavLink>
              <details className="workspace-menu" ref={workspaceRef}>
                <summary>
                  {session.profileImage ? (
                    <img
                      className="user-avatar-image"
                      src={`${import.meta.env.VITE_API_URL}${session.profileImage}`}
                      alt=""
                    />
                  ) : (
                    <span className="user-avatar" aria-hidden="true">{(name || 'U').slice(0, 1).toUpperCase()}</span>
                  )}
                  <span className="workspace-name">{name || 'Account'}</span>
                </summary>
                <div className="workspace-popover">
                  <p className="workspace-caption">{role === 'admin' ? 'Administrator' : role === 'seller' ? 'Seller workspace' : 'Buyer account'}</p>
                  <WorkspaceLinks items={workspaceItems} notificationCount={workspaceNotificationCount} />
                  <Link to={profilePath} className="workspace-link">
                    <UserRound size={17} aria-hidden="true" />
                    <span>Profile</span>
                  </Link>
                  <button type="button" className="workspace-link workspace-logout" onClick={handleLogout}>
                    <LogOut size={17} aria-hidden="true" />
                    <span>Sign out</span>
                  </button>
                </div>
              </details>
            </>
          ) : (
            <>
              <Link to="/login" className="sign-in-link">Sign in</Link>
              <Link to="/register" className="button button-primary header-register">Create account</Link>
            </>
          )}
        </div>

        <button
          type="button"
          className="mobile-menu-toggle"
          aria-expanded={menuOpen}
          aria-controls="mobile-navigation"
          aria-label={menuOpen ? 'Close navigation menu' : 'Open navigation menu'}
          onClick={() => setMenuOpen((isOpen) => !isOpen)}
        >
          {menuOpen ? <X size={23} aria-hidden="true" /> : <Menu size={23} aria-hidden="true" />}
        </button>
      </div>

      <nav id="mobile-navigation" className="mobile-navigation" aria-label="Mobile navigation" hidden={!menuOpen}>
          <div className="mobile-nav-primary">
            <NavLink to="/" end className={({ isActive }) => `mobile-nav-link${isActive ? ' is-active' : ''}`} onClick={closeMenu}>Home</NavLink>
            <NavLink to="/browse" className={({ isActive }) => `mobile-nav-link${isActive ? ' is-active' : ''}`} onClick={closeMenu}>Browse livestock</NavLink>
            <Link to="/#categories" className="mobile-nav-link" onClick={closeMenu}>Categories</Link>
            <NavLink to="/about" className={({ isActive }) => `mobile-nav-link${isActive ? ' is-active' : ''}`} onClick={closeMenu}>About</NavLink>
            <NavLink to="/contact" className={({ isActive }) => `mobile-nav-link${isActive ? ' is-active' : ''}`} onClick={closeMenu}>Contact</NavLink>
            <NavLink to="/faq" className={({ isActive }) => `mobile-nav-link${isActive ? ' is-active' : ''}`} onClick={closeMenu}>FAQ</NavLink>
          </div>

          {token ? (
            <div className="mobile-workspace">
              <p className="workspace-caption">{role === 'admin' ? 'Administrator' : role === 'seller' ? 'Seller workspace' : 'Buyer account'}</p>
              <WorkspaceLinks items={workspaceItems} onNavigate={closeMenu} notificationCount={workspaceNotificationCount} />
              <NavLink to={profilePath} className="workspace-link" onClick={closeMenu}>
                <UserRound size={17} aria-hidden="true" />
                <span>Profile</span>
              </NavLink>
              <button type="button" className="workspace-link workspace-logout" onClick={handleLogout}>
                <LogOut size={17} aria-hidden="true" />
                <span>Sign out</span>
              </button>
            </div>
          ) : (
            <div className="mobile-auth-actions">
              <Link to="/login" className="button button-secondary" onClick={closeMenu}>Sign in</Link>
              <Link to="/register" className="button button-primary" onClick={closeMenu}>Create account</Link>
            </div>
          )}
      </nav>
      <Toast
        message={accountToast?.message}
        title={accountToast?.title}
        action={accountToast?.action}
        type={accountToast?.type}
        placement={accountToast?.placement}
        onDismiss={dismissAccountToast}
      />
    </header>
  )
}

export default Navbar
