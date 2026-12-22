import { useEffect, useRef, useState } from 'react'
import {
  ArrowUpRight,
  Heart,
  LayoutDashboard,
  LogOut,
  Menu,
  MessageCircle,
  Package,
  Settings,
  ShoppingBag,
  Store,
  UserRound,
  Users,
  Wheat,
  X,
} from 'lucide-react'
import { Link, NavLink, useLocation, useNavigate } from 'react-router-dom'
import api from '../../Services/api'
import { clearSession, getSession, getSessionExpiration } from '../../Services/authSession'

const buyerLinks = [
  { label: 'Dashboard', to: '/dashboard', Icon: LayoutDashboard },
  { label: 'Favorites', to: '/favorites', Icon: Heart },
  { label: 'Change password', to: '/account/security', Icon: Settings },
  { label: 'Become a seller', to: '/seller-onboarding', Icon: Store },
  { label: 'Cart', Icon: ShoppingBag, soon: true },
  { label: 'My orders', Icon: Package, soon: true },
  { label: 'Messages', Icon: MessageCircle, soon: true },
]

const sellerLinks = [
  { label: 'Seller dashboard', to: '/dashboard', Icon: LayoutDashboard },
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
  { label: 'Marketplace inbox', to: '/admin/inbox', Icon: MessageCircle },
  { label: 'Customer stories', to: '/admin/testimonials', Icon: Wheat },
  { label: 'Settings', Icon: Settings, soon: true },
]

const WorkspaceLinks = ({ items, onNavigate }) => (
  <>
    {items.map(({ label, to, Icon, soon, anchor }) => (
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
        </NavLink>
      )
    ))}
  </>
)

const Navbar = ({ favorites = [] }) => {
  const navigate = useNavigate()
  const location = useLocation()
  const workspaceRef = useRef(null)
  const [menuOpen, setMenuOpen] = useState(false)
  const [session, setSession] = useState(getSession)
  const token = session?.token
  const name = session?.name
  const role = session?.role || 'user'
  const workspaceItems = role === 'admin' ? adminLinks : role === 'seller' ? sellerLinks : buyerLinks
  const profilePath = role === 'user' ? '/account' : '/profile'

  useEffect(() => {
    const refreshSession = () => setSession(getSession())
    window.addEventListener('farmtrade:session-changed', refreshSession)
    window.addEventListener('storage', refreshSession)
    return () => {
      window.removeEventListener('farmtrade:session-changed', refreshSession)
      window.removeEventListener('storage', refreshSession)
    }
  }, [])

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

  return (
    <header className="site-header">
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
        </nav>

        <div className="header-actions">
          {token ? (
            <>
              <NavLink
                to="/favorites"
                className={({ isActive }) => `header-favorites${isActive ? ' is-active' : ''}`}
                aria-label={`Favorites, ${favorites.length} saved`}
              >
                <Heart size={19} aria-hidden="true" />
                <span className="favorite-count">{favorites.length}</span>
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
                  <WorkspaceLinks items={workspaceItems} />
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
              <WorkspaceLinks items={workspaceItems} onNavigate={closeMenu} />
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
    </header>
  )
}

export default Navbar
