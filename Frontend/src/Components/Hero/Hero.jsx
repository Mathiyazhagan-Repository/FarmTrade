import { useEffect, useState } from 'react'
import { ArrowRight, MapPin, Pause, Play, Sprout, Wheat } from 'lucide-react'
import { Link } from 'react-router-dom'
import getAvailableAnimals from '../../Services/animalListings'
import formatCurrency from '../../Utils/formatCurrency'
import SearchBar from '../SearchBar/SearchBar'

const Hero = ({ searchTerm, setSearchTerm, onSearch }) => {
  const [spotlight, setSpotlight] = useState(null)
  const [imageUnavailable, setImageUnavailable] = useState(false)
  const [motionPaused, setMotionPaused] = useState(false)

  useEffect(() => {
    const homePage = document.querySelector('.home-page')
    const footer = document.querySelector('.site-footer-home')
    homePage?.classList.toggle('home-motion-paused', motionPaused)
    footer?.classList.toggle('home-motion-paused', motionPaused)

    return () => {
      homePage?.classList.remove('home-motion-paused')
      footer?.classList.remove('home-motion-paused')
    }
  }, [motionPaused])

  useEffect(() => {
    let active = true
    getAvailableAnimals({ limit: 1, sort: 'newest' })
      .then((response) => {
        if (active) setSpotlight(response.data.data[0] || null)
      })
      .catch((error) => {
        console.error('Homepage spotlight listing could not be loaded:', error)
      })
    return () => { active = false }
  }, [])

  useEffect(() => {
    setImageUnavailable(false)
  }, [spotlight?._id])

  const image = spotlight?.image || spotlight?.images?.[0]
  const imageUrl = image
    ? image.startsWith('http') ? image : `${import.meta.env.VITE_API_URL}${image}`
    : ''

  return (
    <section className="home-hero">
      <svg className={`home-energy-ribbons${motionPaused ? ' is-paused' : ''}`} viewBox="0 0 1600 700" preserveAspectRatio="xMidYMid slice" aria-hidden="true" focusable="false">
        <defs>
          <linearGradient id="home-gold-current" x1="0" y1="1" x2="1" y2="0">
            <stop offset="0" stopColor="#d99026" stopOpacity="0" />
            <stop offset="0.42" stopColor="#f4c84d" stopOpacity="0.95" />
            <stop offset="0.58" stopColor="#fff3ac" stopOpacity="1" />
            <stop offset="1" stopColor="#e9a72f" stopOpacity="0" />
          </linearGradient>
          <linearGradient id="home-green-current" x1="0" y1="0" x2="1" y2="1">
            <stop offset="0" stopColor="#1f9f5d" stopOpacity="0" />
            <stop offset="0.48" stopColor="#43d884" stopOpacity="0.9" />
            <stop offset="1" stopColor="#9af2b8" stopOpacity="0" />
          </linearGradient>
        </defs>
        <path className="home-energy-path home-energy-glow home-energy-glow-gold" d="M560 735C675 640 706 492 875 510S1090 700 1230 470 1450 250 1710 100" />
        <path className="home-energy-path home-energy-base home-energy-base-gold" d="M560 735C675 640 706 492 875 510S1090 700 1230 470 1450 250 1710 100" />
        <path className="home-energy-path home-energy-dash home-energy-dash-gold" d="M560 735C675 640 706 492 875 510S1090 700 1230 470 1450 250 1710 100" />
        <path className="home-energy-path home-energy-glow home-energy-glow-green" d="M480 820C670 705 760 570 910 545S1090 390 1250 460 1500 610 1740 380" />
        <path className="home-energy-path home-energy-base home-energy-base-green" d="M480 820C670 705 760 570 910 545S1090 390 1250 460 1500 610 1740 380" />
        <path className="home-energy-path home-energy-dash home-energy-dash-green" d="M480 820C670 705 760 570 910 545S1090 390 1250 460 1500 610 1740 380" />
        <circle className="home-energy-particle home-energy-particle-one" cx="885" cy="456" r="3" />
        <circle className="home-energy-particle home-energy-particle-two" cx="1195" cy="352" r="2.5" />
        <circle className="home-energy-particle home-energy-particle-three" cx="1430" cy="261" r="3" />
      </svg>
      <button
        className="home-motion-toggle"
        type="button"
        aria-label={motionPaused ? 'Resume Home animations' : 'Pause Home animations'}
        aria-pressed={motionPaused}
        onClick={() => setMotionPaused((paused) => !paused)}
      >
        {motionPaused ? <Play size={16} aria-hidden="true" /> : <Pause size={16} aria-hidden="true" />}
      </button>
      <div className="hero-inner">
        <div className="hero-copy">
          <p className="hero-kicker"><Wheat size={17} aria-hidden="true" /> FarmTrade marketplace</p>
          <h1>Find livestock<br />closer to home.</h1>
          <p className="hero-description">
            Compare real livestock listings by breed, price and location, then ask questions before you decide.
          </p>
          <div className="hero-search">
            <SearchBar searchTerm={searchTerm} setSearchTerm={setSearchTerm} onSubmit={onSearch} />
          </div>
          <div className="hero-actions">
            <Link to="/browse" className="hero-secondary-link">Browse all livestock <ArrowRight size={17} aria-hidden="true" /></Link>
            <a href="#about" className="hero-secondary-link">How FarmTrade works</a>
          </div>
        </div>

        <aside className="hero-spotlight" aria-label="A recent livestock listing">
          {imageUrl && !imageUnavailable ? (
            <img
              className="hero-spotlight-image"
              src={imageUrl}
              alt={spotlight.title}
              width="1200"
              height="900"
              fetchPriority="high"
              onError={() => setImageUnavailable(true)}
            />
          ) : (
            <div className="hero-spotlight-fallback" aria-hidden="true">
              <span className="hero-spotlight-orbit hero-spotlight-orbit-one" />
              <span className="hero-spotlight-orbit hero-spotlight-orbit-two" />
              <Wheat size={106} strokeWidth={1} />
            </div>
          )}
          <div className="hero-spotlight-topline">
            <span><Sprout size={15} aria-hidden="true" /> Latest from the marketplace</span>
            <MapPin size={17} aria-hidden="true" />
          </div>
          {spotlight ? (
            <div className="hero-spotlight-caption">
              <div>
                <p>{spotlight.category}{spotlight.location ? ` · ${spotlight.location}` : ''}</p>
                <h2>{spotlight.title}</h2>
              </div>
              <div className="hero-spotlight-price">
                <strong>{formatCurrency(spotlight.price)}</strong>
                <Link to={`/details/${spotlight._id}`} aria-label={`View ${spotlight.title}`}>View listing</Link>
              </div>
            </div>
          ) : (
            <div className="hero-spotlight-caption hero-spotlight-caption-empty">
              <div>
                <p>Local livestock, clearly listed</p>
                <h2>Explore what’s available near you.</h2>
              </div>
            </div>
          )}
        </aside>
      </div>
    </section>
  )
}

export default Hero
