import {
  BadgeDollarSign,
  Bell,
  CircleHelp,
  ClipboardCheck,
  Heart,
  LayoutDashboard,
  LifeBuoy,
  MessageCircle,
  Package,
  Settings,
  ShoppingBag,
  Star,
  Store,
  UserRound,
  Users,
} from 'lucide-react'
import { Link, NavLink } from 'react-router-dom'

const buyerItems = [
  { label: 'Dashboard', to: '/dashboard', Icon: LayoutDashboard },
  { label: 'My enquiries', to: '/enquiries', Icon: MessageCircle },
  { label: 'Messages', to: '/messages', Icon: MessageCircle },
  { label: 'Favorites', to: '/favorites', Icon: Heart },
  { label: 'Purchase requests', to: '/purchase-requests', Icon: Package },
  { label: 'Notifications', to: '/notifications', Icon: Bell },
  { label: 'My reviews', to: '/my-reviews', Icon: Star },
  { label: 'Help center', to: '/help', Icon: CircleHelp },
  { label: 'My support requests', to: '/support/requests', Icon: LifeBuoy },
  { label: 'Change password', to: '/account/security', Icon: Settings },
  { label: 'Become a seller', to: '/seller-onboarding', Icon: Store },
  { label: 'Profile', to: '/account', Icon: UserRound },
  { label: 'Cart', Icon: ShoppingBag, soon: true },
]

const sellerItems = [
  { label: 'Seller dashboard', to: '/dashboard', Icon: LayoutDashboard },
  { label: 'My listings', to: '/seller/listings', Icon: Store, end: true },
  { label: 'Buyer enquiries', to: '/seller/enquiries', Icon: MessageCircle },
  { label: 'Purchase requests', to: '/seller/purchase-requests', Icon: ClipboardCheck },
  { label: 'Messages', to: '/seller/messages', Icon: MessageCircle },
  { label: 'My enquiries', to: '/enquiries', Icon: MessageCircle },
  { label: 'Notifications', to: '/notifications', Icon: Bell },
  { label: 'My reviews', to: '/my-reviews', Icon: Star },
  { label: 'Help center', to: '/help', Icon: CircleHelp },
  { label: 'My support requests', to: '/support/requests', Icon: LifeBuoy },
  { label: 'Add livestock', to: '/seller/listings/new', Icon: Package },
  { label: 'Profile', to: '/seller/profile', Icon: UserRound },
  { label: 'Orders', to: '/seller/orders', Icon: ShoppingBag },
  { label: 'Earnings', Icon: BadgeDollarSign, soon: true },
  { label: 'Store settings', Icon: Settings, soon: true },
]

const adminItems = [
  { label: 'Admin dashboard', to: '/dashboard', Icon: LayoutDashboard },
  { label: 'Listings', to: '/dashboard#dashboard-listings-heading', Icon: Package, anchor: true },
  { label: 'Seller applications', to: '/seller-applications', Icon: Store },
  { label: 'Listing reviews', to: '/admin/listing-reviews', Icon: ClipboardCheck },
  { label: 'Profile', to: '/profile', Icon: UserRound },
  { label: 'Users', Icon: Users, soon: true },
  { label: 'Sellers', to: '/admin/sellers', Icon: Store },
  { label: 'Orders', Icon: ShoppingBag, soon: true },
  { label: 'Categories', to: '/admin/categories', Icon: Package },
  { label: 'Marketplace inbox', to: '/admin/inbox', Icon: BadgeDollarSign },
  { label: 'Customer stories', to: '/admin/testimonials', Icon: MessageCircle },
  { label: 'Settings', Icon: Settings, soon: true },
]

const DashboardSidebar = ({ role = 'user' }) => {
  const items = role === 'admin' ? adminItems : role === 'seller' ? sellerItems : buyerItems

  return (
    <aside className={`dashboard-sidebar${role === 'seller' ? ' dashboard-sidebar-seller' : ''}`} aria-label="Workspace navigation">
      <p className="dashboard-sidebar-label">{role === 'admin' ? 'Administration' : role === 'seller' ? 'Seller tools' : 'Your account'}</p>
      <nav>
        {items.map(({ label, to, Icon, soon, anchor, end }) => (
          soon ? (
            <span className="dashboard-nav-link is-disabled" key={label} aria-disabled="true" title="This area is not available yet">
              <Icon size={18} aria-hidden="true" />
              <span>{label}</span>
              <small>Soon</small>
            </span>
          ) : anchor ? (
            <Link to={to} className="dashboard-nav-link" key={label}>
              <Icon size={18} aria-hidden="true" />
              <span>{label}</span>
            </Link>
          ) : (
            <NavLink
              to={to}
              key={label}
              end={end ?? to === '/dashboard'}
              className={({ isActive }) => `dashboard-nav-link${isActive ? ' is-active' : ''}`}
            >
              <Icon size={18} aria-hidden="true" />
              <span>{label}</span>
            </NavLink>
          )
        ))}
      </nav>
    </aside>
  )
}

export default DashboardSidebar
