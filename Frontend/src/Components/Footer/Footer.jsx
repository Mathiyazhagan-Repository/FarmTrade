import { Link } from 'react-router-dom'
import { Wheat } from 'lucide-react'

const Footer = ({ isHome = false }) => (
  <footer className={`site-footer${isHome ? ' site-footer-home' : ''}`}>
    <div className="footer-main">
      <div className="footer-brand">
        <Link to="/" className="brand-lockup">
          <span className="brand-mark"><Wheat size={20} aria-hidden="true" /></span>
          <span>FarmTrade</span>
        </Link>
        <p>A simpler way for livestock buyers and farmers to find one another.</p>
      </div>
      <div className="footer-section">
        <h2>About</h2>
        <p>FarmTrade brings livestock listings and local discovery together in one marketplace.</p>
        <Link to="/about">How FarmTrade works</Link>
      </div>
      <div className="footer-section">
        <h2>Contact</h2>
        <p>Send a message to the FarmTrade review team.</p>
        <Link to="/contact">Contact FarmTrade</Link>
      </div>
      <div className="footer-links">
        <h2>Explore</h2>
        <Link to="/">Home</Link>
        <Link to="/browse">Browse livestock</Link>
        <Link to="/sellers">Meet the sellers</Link>
        <Link to="/faq">Frequently asked questions</Link>
        <Link to="/register">Create an account</Link>
      </div>
    </div>
    <div className="footer-bottom">
      <span>© {new Date().getFullYear()} FarmTrade</span>
      <span>Built for a better livestock marketplace</span>
    </div>
  </footer>
)

export default Footer
