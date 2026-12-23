import { useLayoutEffect, useRef } from 'react'
import { Outlet, useLocation } from 'react-router-dom'
import Navbar from '../Components/Navbar/Navbar'
import Footer from '../Components/Footer/Footer'

const MainLayout = ({ favorites, favoritesCount }) => {
  const { pathname } = useLocation()
  const mainRef = useRef(null)

  useLayoutEffect(() => {
    window.scrollTo({ top: 0, left: 0, behavior: 'instant' })
    mainRef.current?.focus({ preventScroll: true })
  }, [pathname])

  return (
    <div className="farmtrade-theme">
      <a className="skip-link" href="#main-content">Skip to content</a>
      <Navbar favorites={favorites} favoritesCount={favoritesCount} />
      <main id="main-content" ref={mainRef} tabIndex="-1">
        <Outlet />
      </main>
      <Footer isHome={pathname === '/'} />
    </div>
  )
}

export default MainLayout
