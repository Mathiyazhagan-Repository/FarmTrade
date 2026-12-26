import { useEffect, useLayoutEffect, useRef, useState } from 'react'
import { Outlet, useLocation } from 'react-router-dom'
import Navbar from '../Components/Navbar/Navbar'
import Footer from '../Components/Footer/Footer'
import DashboardSidebar from '../Components/UI/DashboardSidebar'
import { getSession } from '../Services/authSession'

const workspacePaths = [
  '/dashboard',
  '/favorites',
  '/notifications',
  '/my-reviews',
  '/enquiries',
  '/purchase-requests',
  '/messages',
  '/profile',
  '/account',
  '/change-password',
  '/help',
  '/seller-onboarding',
  '/support',
  '/seller-applications',
  '/admin',
  '/seller',
  '/list-animal',
  '/editAnimal',
]

const isWorkspacePath = (pathname) => workspacePaths.some((path) => (
  pathname === path || pathname.startsWith(`${path}/`)
))

const MainLayout = ({ favorites, favoritesCount }) => {
  const { pathname } = useLocation()
  const mainRef = useRef(null)
  const [session, setSession] = useState(getSession)

  useEffect(() => {
    const refreshSession = () => setSession(getSession())
    window.addEventListener('farmtrade:session-changed', refreshSession)
    window.addEventListener('storage', refreshSession)
    return () => {
      window.removeEventListener('farmtrade:session-changed', refreshSession)
      window.removeEventListener('storage', refreshSession)
    }
  }, [])

  useLayoutEffect(() => {
    window.scrollTo({ top: 0, left: 0, behavior: 'instant' })
    mainRef.current?.focus({ preventScroll: true })
  }, [pathname])

  return (
    <div className="farmtrade-theme">
      <a className="skip-link" href="#main-content">Skip to content</a>
      <Navbar favorites={favorites} favoritesCount={favoritesCount} />
      <main id="main-content" ref={mainRef} tabIndex="-1">
        {session && isWorkspacePath(pathname) ? (
          <div className="workspace-layout">
            <DashboardSidebar role={session.role} />
            <div className="workspace-content">
              <Outlet />
            </div>
          </div>
        ) : (
          <Outlet />
        )}
      </main>
      <Footer isHome={pathname === '/'} />
    </div>
  )
}

export default MainLayout
