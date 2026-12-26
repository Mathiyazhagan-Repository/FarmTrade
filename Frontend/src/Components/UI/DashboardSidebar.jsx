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
  Sprout,
  Settings,
  ShieldCheck,
  ShoppingBag,
  Star,
  Store,
  UserRound,
  Users,
} from 'lucide-react'
import { Link, NavLink } from 'react-router-dom'

const sidebarGroups = {
  user: [
    {
      label: 'Marketplace',
      items: [
        { label: 'Dashboard', to: '/dashboard', Icon: LayoutDashboard },
        { label: 'My enquiries', to: '/enquiries', Icon: MessageCircle },
        { label: 'Messages', to: '/messages', Icon: MessageCircle },
        { label: 'Favorites', to: '/favorites', Icon: Heart },
        { label: 'Purchase requests', to: '/purchase-requests', Icon: Package },
        { label: 'Notifications', to: '/notifications', Icon: Bell },
      ],
    },
    {
      label: 'Account and help',
      items: [
        { label: 'My reviews', to: '/my-reviews', Icon: Star },
        { label: 'Help center', to: '/help', Icon: CircleHelp },
        { label: 'My support requests', to: '/support/requests', Icon: LifeBuoy },
        { label: 'Change password', to: '/account/security', Icon: Settings },
        { label: 'Profile', to: '/account', Icon: UserRound },
      ],
    },
    {
      label: 'Explore',
      items: [
        { label: 'Become a seller', to: '/seller-onboarding', Icon: Store },
        { label: 'Cart', Icon: ShoppingBag, soon: true },
      ],
    },
  ],
  seller: [
    {
      label: 'Business',
      items: [
        { label: 'Seller dashboard', to: '/dashboard', Icon: LayoutDashboard },
        { label: 'My listings', to: '/seller/listings', Icon: Store, end: true },
        { label: 'Buyer enquiries', to: '/seller/enquiries', Icon: MessageCircle },
        { label: 'Purchase requests', to: '/seller/purchase-requests', Icon: ClipboardCheck },
        { label: 'Messages', to: '/seller/messages', Icon: MessageCircle },
        { label: 'My enquiries', to: '/enquiries', Icon: MessageCircle },
        { label: 'Add livestock', to: '/seller/listings/new', Icon: Package },
        { label: 'Orders', to: '/seller/orders', Icon: ShoppingBag },
        { label: 'Buyer reviews', to: '/seller/reviews', Icon: Star },
      ],
    },
    {
      label: 'Account and help',
      items: [
        { label: 'Notifications', to: '/notifications', Icon: Bell },
        { label: 'Reviews I wrote', to: '/my-reviews', Icon: Star },
        { label: 'Help center', to: '/help', Icon: CircleHelp },
        { label: 'My support requests', to: '/support/requests', Icon: LifeBuoy },
        { label: 'Profile', to: '/seller/profile', Icon: UserRound },
      ],
    },
    {
      label: 'More tools',
      items: [
        { label: 'Earnings', Icon: BadgeDollarSign, soon: true },
        { label: 'Store settings', Icon: Settings, soon: true },
      ],
    },
  ],
  admin: [
    {
      label: 'Overview',
      items: [
        { label: 'Admin dashboard', to: '/dashboard', Icon: LayoutDashboard },
        { label: 'Listings', to: '/dashboard#dashboard-listings-heading', Icon: Package, anchor: true },
        { label: 'Marketplace inbox', to: '/admin/inbox', Icon: BadgeDollarSign },
      ],
    },
    {
      label: 'Manage marketplace',
      items: [
        { label: 'Seller applications', to: '/seller-applications', Icon: Store },
        { label: 'Listing reviews', to: '/admin/listing-reviews', Icon: ClipboardCheck },
        { label: 'Sellers', to: '/admin/sellers', Icon: Store },
        { label: 'Categories', to: '/admin/categories', Icon: Package },
        { label: 'Customer stories', to: '/admin/testimonials', Icon: MessageCircle },
      ],
    },
    {
      label: 'Administration',
      items: [
        { label: 'Profile', to: '/profile', Icon: UserRound },
        { label: 'Users', Icon: Users, soon: true },
        { label: 'Orders', Icon: ShoppingBag, soon: true },
        { label: 'Settings', Icon: Settings, soon: true },
      ],
    },
  ],
}

const workspaceDetails = {
  user: {
    title: 'Buyer workspace',
    description: 'Listings, requests, and updates',
    Icon: Sprout,
  },
  seller: {
    title: 'Seller workspace',
    description: 'Listings, enquiries, and orders',
    Icon: Store,
  },
  admin: {
    title: 'Admin workspace',
    description: 'Marketplace operations',
    Icon: ShieldCheck,
  },
}

const DashboardSidebar = ({ role = 'user' }) => {
  const currentRole = sidebarGroups[role] ? role : 'user'
  const groups = sidebarGroups[currentRole]
  const workspace = workspaceDetails[currentRole]
  const WorkspaceIcon = workspace.Icon

  return (
    <aside className="dashboard-sidebar" aria-label={`${workspace.title} navigation`}>
      <header className="dashboard-sidebar-header">
        <span className="dashboard-sidebar-mark" aria-hidden="true">
          <WorkspaceIcon size={21} />
        </span>
        <div>
          <p className="dashboard-sidebar-kicker">FarmTrade</p>
          <h2>{workspace.title}</h2>
          <p className="dashboard-sidebar-description">{workspace.description}</p>
        </div>
      </header>
      <nav aria-label="Workspace sections">
        {groups.map(({ label: groupLabel, items }) => (
          <div className="dashboard-sidebar-group" key={groupLabel} role="group" aria-label={groupLabel}>
            <h3 className="dashboard-sidebar-group-title">{groupLabel}</h3>
            {items.map(({ label, to, Icon, soon, anchor, end }) => {
              const content = (
                <>
                  <span className="dashboard-nav-icon"><Icon size={17} aria-hidden="true" /></span>
                  <span className="dashboard-nav-label">{label}</span>
                  {soon && <small className="dashboard-nav-badge">Soon</small>}
                </>
              )

              if (soon) {
                return (
                  <span className="dashboard-nav-link is-disabled" key={label} aria-disabled="true">
                    {content}
                  </span>
                )
              }
              if (anchor) {
                return (
                  <Link to={to} className="dashboard-nav-link" key={label}>
                    {content}
                  </Link>
                )
              }
              return (
                <NavLink
                  to={to}
                  key={label}
                  end={end ?? to === '/dashboard'}
                  className={({ isActive }) => `dashboard-nav-link${isActive ? ' is-active' : ''}`}
                >
                  {content}
                </NavLink>
              )
            })}
          </div>
        ))}
      </nav>
    </aside>
  )
}

export default DashboardSidebar
