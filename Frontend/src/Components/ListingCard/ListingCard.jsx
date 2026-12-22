import { Heart, MapPin } from 'lucide-react'
import { Link } from 'react-router-dom'
import formatCurrency from '../../Utils/formatCurrency'

const ListingCard = ({ animal, favorites = [], setFavorites, view = 'grid' }) => {
  const isFavorite = favorites.includes(animal._id)
  const image = animal.image || animal.images?.[0]
  const imageUrl = image ? `${import.meta.env.VITE_API_URL}${image}` : ''
  const sellerName = animal.seller?.sellerApplication?.businessName || animal.seller?.name

  const toggleFavorite = () => {
    setFavorites((currentFavorites) => (
      currentFavorites.includes(animal._id)
        ? currentFavorites.filter((id) => id !== animal._id)
        : [...currentFavorites, animal._id]
    ))
  }

  return (
    <article className={`listing-card${view === 'list' ? ' listing-card-list' : ''}`}>
      <div className="listing-image-wrap">
        {imageUrl ? <img src={imageUrl} alt={animal.title} className="listing-image" loading="lazy" /> : (
          <div className="listing-image-placeholder" role="img" aria-label={`${animal.title} photo unavailable`} />
        )}
        <span className="listing-category">{animal.category}</span>
        {animal.availability && animal.availability !== 'available' && (
          <span className={`listing-availability listing-availability-${animal.availability}`}>
            {animal.availability === 'reserved' ? 'Reserved' : 'Sold'}
          </span>
        )}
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
        {animal.priceNegotiable && <p className="listing-price-negotiable">Price negotiable</p>}
        <p className="listing-location"><MapPin size={15} aria-hidden="true" />{animal.location}</p>
        <div className="listing-card-facts">
          {animal.breed && <span>{animal.breed}</span>}
          {animal.color && <span>{animal.color}</span>}
          {animal.gender && animal.gender !== 'unspecified' && <span>{animal.gender}</span>}
          {animal.weightKg !== undefined && animal.weightKg !== null && <span>{animal.weightKg} kg</span>}
        </div>
        {sellerName && animal.seller?._id && (
          <Link className="listing-seller-link" to={`/sellers/${animal.seller._id}`}>{sellerName}</Link>
        )}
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
