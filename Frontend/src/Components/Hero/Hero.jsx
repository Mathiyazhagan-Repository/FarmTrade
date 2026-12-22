import { useEffect, useState } from 'react'
import { ArrowRight, MapPin, Sprout, Wheat } from 'lucide-react'
import { Link } from 'react-router-dom'
import api from '../../Services/api'
import formatCurrency from '../../Utils/formatCurrency'
import SearchBar from '../SearchBar/SearchBar'

const Hero = ({ searchTerm, setSearchTerm, onSearch }) => {
  const [spotlight, setSpotlight] = useState(null)
  const [imageUnavailable, setImageUnavailable] = useState(false)

  useEffect(() => {
    let active = true
    api.get('/animals', { params: { limit: 1, sort: 'newest' } })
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
