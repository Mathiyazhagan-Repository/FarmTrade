import { useCallback, useEffect, useRef, useState } from 'react'
import { createPortal } from 'react-dom'
import {
  ArrowUpRight,
  Bell,
  Heart,
  Home,
  LogOut,
  Menu,
  MessageCircle,
  Search,
  ShoppingBag,
  UserRound,
  Wheat,
  X,
} from 'lucide-react'
import { Link, NavLink, useLocation, useNavigate } from 'react-router-dom'
import api from '../../Services/api'
import {
  getNotifications,
  getUnreadNotificationCount,
  listenForNotificationUpdates,
  markAllNotificationsRead,
  markNotificationRead
} from '../../Services/notifications'
import { clearSession, getSession, getSessionExpiration } from '../../Services/authSession'
import formatNotificationTime from '../../Utils/notifications'
import Toast from '../UI/Toast'

const imageUrl = (path) => {
  if (!path) return ''
  if (/^(?:[a-z][a-z\d+.-]*:)?\/\//i.test(path)) return path

  const baseUrl = (import.meta.env.VITE_API_URL || '').replace(/\/+$/, '')
  return `${baseUrl}/${path.replace(/^\/+/, '')}`
}

const Navbar = ({ favorites = [], favoritesCount = favorites.length }) => {
  const navigate = useNavigate()
  const location = useLocation()
  const workspaceRef = useRef(null)
  const notificationsRef = useRef(null)
  const accountNotificationsLoaderRef = useRef(null)
  const notificationsLoadedRef = useRef(false)
  const accountNotificationUnreadCountRef = useRef(null)
  const [menuOpen, setMenuOpen] = useState(false)
  const [isScrolled, setIsScrolled] = useState(false)
  const [session, setSession] = useState(getSession)
  const [profileImageFailed, setProfileImageFailed] = useState(false)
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
  const profilePath = role === 'user' ? '/account' : role === 'seller' ? '/seller/profile' : '/profile'
  const primaryWorkspaceLink = role === 'seller'
    ? { label: 'Orders', to: '/seller/orders' }
    : role === 'admin'
      ? { label: 'Inbox', to: '/admin/inbox' }
      : { label: 'My enquiries', to: '/enquiries' }
  const mobileBottomItems = [
    { label: 'Home', to: '/', Icon: Home, end: true },
    { label: 'Browse', to: '/browse', Icon: Search },
    { label: 'Favorites', to: '/favorites', Icon: Heart },
    {
      label: role === 'seller' ? 'Orders' : 'Enquiries',
      to: role === 'seller' ? '/seller/orders' : '/enquiries',
      Icon: role === 'seller' ? ShoppingBag : MessageCircle,
    },
    { label: 'Profile', to: profilePath, Icon: UserRound },
  ]
  const hasMobileBottomNavigation = Boolean(token && isAccountRole)
  const dismissAccountToast = useCallback(() => setAccountToast(null), [])
  const openAccountNotification = useCallback(async (notification) => {
    if (!notification.readAt) {
      try {
        await markNotificationRead(notification.id)
        accountNotificationUnreadCountRef.current = Math.max(
          0,
          (accountNotificationUnreadCountRef.current ?? 0) - 1
        )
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
      accountNotificationUnreadCountRef.current = null
      accountNotificationIdsRef.current = null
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
    setProfileImageFailed(false)
  }, [session?.profileImage])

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
      accountNotificationUnreadCountRef.current = null
      return undefined
    }

    let active = true
    let loadingNotifications = false
    let checkingUnreadCount = false
    let reconnectDelay = 1_000
    let reconnectTimer
    const streamController = new AbortController()
    accountNotificationIdsRef.current = null
    accountNotificationUnreadCountRef.current = null
    setAccountNotifications({ notifications: [], unreadCount: 0 })
    setAccountNotificationsError('')
    const loadNotifications = async () => {
      if (!active || loadingNotifications) return
      loadingNotifications = true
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
          accountNotificationUnreadCountRef.current = response.unreadCount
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
        loadingNotifications = false
        if (active) setAccountNotificationsLoading(false)
      }
    }
    const checkUnreadNotificationCount = async () => {
      if (
        !active ||
        checkingUnreadCount ||
        accountNotificationIdsRef.current === null ||
        document.visibilityState !== 'visible'
      ) return

      checkingUnreadCount = true
      try {
        const unreadCount = await getUnreadNotificationCount()
        if (
          active &&
          unreadCount !== accountNotificationUnreadCountRef.current
        ) {
          await loadNotifications()
        }
      } catch (requestError) {
        console.error('Unread notifications could not be refreshed:', requestError)
        if (active) {
          setAccountNotificationsError(
            requestError.response?.data?.message || 'Notifications could not be refreshed. Try again.'
          )
        }
      } finally {
        checkingUnreadCount = false
      }
    }
    const connectNotificationStream = async () => {
      try {
        await listenForNotificationUpdates({
          token,
          signal: streamController.signal,
          onNotification: loadNotifications,
        })
        reconnectDelay = 1_000
      } catch (streamError) {
        if (!active || streamError.name === 'AbortError') return
        console.error('Live notifications could not connect:', streamError)
      }
      if (!active) return
      reconnectTimer = window.setTimeout(connectNotificationStream, reconnectDelay)
      reconnectDelay = Math.min(reconnectDelay * 2, 15_000)
    }
    accountNotificationsLoaderRef.current = loadNotifications

    loadNotifications()
    connectNotificationStream()
    const unreadCountInterval = window.setInterval(checkUnreadNotificationCount, 5_000)
    const reconciliationInterval = window.setInterval(loadNotifications, 20_000)
    const refreshWhenVisible = () => {
      if (document.visibilityState === 'visible') {
        loadNotifications()
        checkUnreadNotificationCount()
      }
    }
    window.addEventListener('focus', loadNotifications)
    document.addEventListener('visibilitychange', refreshWhenVisible)
    window.addEventListener('farmtrade:notifications-updated', loadNotifications)
    return () => {
      active = false
      accountNotificationsLoaderRef.current = null
      streamController.abort()
      window.clearTimeout(reconnectTimer)
      window.clearInterval(unreadCountInterval)
      window.clearInterval(reconciliationInterval)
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
      accountNotificationUnreadCountRef.current = 0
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
          {token ? (
            <NavLink
              className={({ isActive }) => `primary-nav-link${isActive ? ' is-active' : ''}`}
              to={primaryWorkspaceLink.to}
            >
              {primaryWorkspaceLink.label}
            </NavLink>
          ) : (
            <>
              <NavLink className={({ isActive }) => `primary-nav-link${isActive ? ' is-active' : ''}`} to="/about">About</NavLink>
              <NavLink className={({ isActive }) => `primary-nav-link${isActive ? ' is-active' : ''}`} to="/contact">Contact</NavLink>
              <NavLink className={({ isActive }) => `primary-nav-link${isActive ? ' is-active' : ''}`} to="/help">Help center</NavLink>
            </>
          )}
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
                  {session.profileImage && !profileImageFailed ? (
                    <img
                      className="user-avatar-image"
                      src={imageUrl(session.profileImage)}
                      alt=""
                      onError={() => setProfileImageFailed(true)}
                    />
                  ) : (
                    <span className="user-avatar" aria-hidden="true">{(name || 'U').slice(0, 1).toUpperCase()}</span>
                  )}
                  <span className="workspace-name">{name || 'Account'}</span>
                </summary>
                <div className="workspace-popover">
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
      {hasMobileBottomNavigation && createPortal(
        <nav className="mobile-bottom-navigation" aria-label="Quick navigation">
          {mobileBottomItems.map(({ label, to, Icon, end }) => (
            <NavLink
              key={to}
              to={to}
              end={end}
              className={({ isActive }) => `mobile-bottom-link${isActive ? ' is-active' : ''}`}
              aria-label={label === 'Favorites' ? `Favorites, ${favoritesCount} saved` : undefined}
              onClick={closeMenu}
            >
              <Icon size={19} strokeWidth={1.9} aria-hidden="true" />
              <span>{label}</span>
              {label === 'Favorites' && favoritesCount > 0 && (
                <span className="mobile-bottom-count" aria-hidden="true">
                  {favoritesCount > 99 ? '99+' : favoritesCount}
                </span>
              )}
            </NavLink>
          ))}
        </nav>,
        document.body,
      )}
    </header>
  )
}

export default Navbar
