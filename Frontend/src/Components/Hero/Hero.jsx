import { ArrowRight, MapPin, Sprout, Wheat } from 'lucide-react'
import { Link } from 'react-router-dom'
import SearchBar from '../SearchBar/SearchBar'

const Hero = ({ searchTerm, setSearchTerm }) => (
  <section className="home-hero">
    <div className="hero-inner">
      <div className="hero-copy">
        <p className="hero-kicker"><Wheat size={17} aria-hidden="true" /> Livestock marketplace</p>
        <h1>Good livestock.<br /><span>Better connections.</span></h1>
        <p className="hero-description">
          Find cows, goats, hens and pigs from farmers across India. Search listings and compare what matters to you.
        </p>
        <div className="hero-actions">
          <Link to="/browse" className="button button-primary">
            Browse livestock <ArrowRight size={17} aria-hidden="true" />
          </Link>
          <a href="#about" className="hero-secondary-link">How FarmTrade works</a>
        </div>
        <div className="hero-search">
          <SearchBar searchTerm={searchTerm} setSearchTerm={setSearchTerm} />
        </div>
      </div>

      <div className="hero-field-card" role="group" aria-label="Explore livestock listings by animal and location">
        <div className="field-card-topline">
          <span className="field-card-icon"><Sprout size={19} aria-hidden="true" /></span>
          <span>Made for local discovery</span>
        </div>
        <div className="field-card-art" aria-hidden="true">
          <span className="field-ring field-ring-one" />
          <span className="field-ring field-ring-two" />
          <Wheat className="field-wheat" strokeWidth={1.2} />
        </div>
        <div className="field-card-bottom">
          <div>
            <p>From farm to market</p>
            <span>Explore by animal and location</span>
          </div>
          <MapPin size={21} aria-hidden="true" />
        </div>
      </div>
    </div>
  </section>
)

export default Hero
