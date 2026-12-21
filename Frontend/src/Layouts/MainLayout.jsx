import { useEffect, useRef } from 'react'
import { Outlet, useLocation } from 'react-router-dom'
import Navbar from '../Components/Navbar/Navbar'
import Footer from '../Components/Footer/Footer'

const MainLayout = ({ favorites }) => {
  const { pathname } = useLocation()
  const mainRef = useRef(null)

  useEffect(() => {
    mainRef.current?.focus({ preventScroll: true })
  }, [pathname])

  return (
    <>
      <a className="skip-link" href="#main-content">Skip to content</a>
      <Navbar favorites={favorites} />
      <main id="main-content" ref={mainRef} tabIndex="-1">
        <Outlet />
      </main>
      <Footer />
    </>
  )
}

export default MainLayout
