import { MapPinned, ShieldCheck, UserRound } from 'lucide-react'
import { NavLink, Outlet } from 'react-router-dom'
import './Account.css'

const accountSections = [
  { label: 'Profile', to: '/account', Icon: UserRound, end: true },
  { label: 'Addresses', to: '/account/addresses', Icon: MapPinned },
  { label: 'Security', to: '/account/security', Icon: ShieldCheck },
]

const AccountLayout = () => {
  return (
    <div className="account-shell">
      <header className="account-header">
        <div className="account-heading">
          <p className="account-kicker">Your FarmTrade account</p>
          <h1>Account settings</h1>
          <p>Keep your profile, delivery addresses and sign-in details up to date.</p>
        </div>
      </header>

      <div className="account-layout">
        <nav className="account-nav" aria-label="Account settings">
          {accountSections.map(({ label, to, Icon, end }) => (
            <NavLink
              className={({ isActive }) => `account-nav-link${isActive ? ' is-active' : ''}`}
              end={end}
              key={to}
              to={to}
            >
              <Icon size={18} aria-hidden="true" />
              <span>{label}</span>
            </NavLink>
          ))}
        </nav>
        <div className="account-panel">
          <Outlet />
        </div>
      </div>
    </div>
  )
}

export default AccountLayout
