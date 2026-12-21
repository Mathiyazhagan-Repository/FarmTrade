import { Heart, MapPin } from 'lucide-react'
import { Link } from 'react-router-dom'
import formatCurrency from '../../Utils/formatCurrency'

const ListingCard = ({ animal, favorites = [], setFavorites }) => {
  const isFavorite = favorites.includes(animal._id)
  const imageUrl = `${import.meta.env.VITE_API_URL}${animal.image || ''}`

  const toggleFavorite = () => {
    setFavorites((currentFavorites) => (
      currentFavorites.includes(animal._id)
        ? currentFavorites.filter((id) => id !== animal._id)
        : [...currentFavorites, animal._id]
    ))
  }

  return (
    <article className="listing-card">
      <div className="listing-image-wrap">
        <img
          src={imageUrl}
          alt={animal.title}
          className="listing-image"
          loading="lazy"
        />
        <span className="listing-category">{animal.category}</span>
        <button
          type="button"
          className={`favorite-toggle${isFavorite ? ' is-favorite' : ''}`}
          onClick={toggleFavorite}
          aria-label={isFavorite ? `Remove ${animal.title} from favorites` : `Add ${animal.title} to favorites`}
          aria-pressed={isFavorite}
        >
          <Heart size={19} aria-hidden="true" />
        </button>
      </div>

      <div className="listing-card-content">
        <div className="listing-card-title-row">
          <h3>{animal.title}</h3>
          <p className="listing-price">{formatCurrency(animal.price)}</p>
        </div>
        <p className="listing-location"><MapPin size={15} aria-hidden="true" />{animal.location}</p>
        <div className="listing-card-footer">
          <span>{animal.age ? `Age ${animal.age}` : 'Details available'}</span>
          <Link to={`/details/${animal._id}`} className="listing-details-link">
            View details
          </Link>
        </div>
      </div>
    </article>
  )
}

export default ListingCard
