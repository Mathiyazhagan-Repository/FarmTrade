import { useState } from 'react'
import { Heart, MapPin, Users } from 'lucide-react'
import { Link, useLocation, useNavigate } from 'react-router-dom'
import formatCurrency from '../../Utils/formatCurrency'
import getAnimalPriceUnitLabel from '../../Utils/getAnimalPriceUnitLabel'
import { getSession } from '../../Services/authSession'

const ListingCard = ({ animal, favorites = [], onToggleFavorite, view = 'grid' }) => {
  const navigate = useNavigate()
  const location = useLocation()
  const [favoritePending, setFavoritePending] = useState(false)
  const [favoriteError, setFavoriteError] = useState('')
  const isFavorite = favorites.includes(animal._id)
  const availability = animal.availability || 'available'
  const image = animal.image || animal.images?.[0]
  const imageUrl = image
    ? image.startsWith('http') ? image : `${import.meta.env.VITE_API_URL}${image}`
    : ''
  const sellerName = animal.seller?.sellerApplication?.businessName || animal.seller?.name

  const toggleFavorite = async () => {
    if (!getSession()) {
      navigate('/login', {
        state: {
          message: 'Sign in to save listings to your favorites.',
          from: `${location.pathname}${location.search}${location.hash}`
        }
      })
      return
    }

    setFavoritePending(true)
    setFavoriteError('')
    try {
      await onToggleFavorite(animal._id, !isFavorite, animal)
    } catch (requestError) {
      console.error('Favorite could not be updated:', requestError)
      setFavoriteError(requestError.response?.data?.message || 'Favorite could not be updated. Please try again.')
    } finally {
      setFavoritePending(false)
    }
  }

  return (
    <article className={`listing-card${view === 'list' ? ' listing-card-list' : ''}`}>
      <div className="listing-image-wrap">
        {imageUrl ? (
          <img
            src={imageUrl}
            alt={animal.title}
            className="listing-image"
            width="600"
            height="400"
            loading="lazy"
          />
        ) : (
          <div className="listing-image-placeholder" role="img" aria-label={`${animal.title} photo unavailable`} />
        )}
        <span className="listing-category">{animal.category}</span>
        <span className={`listing-availability listing-availability-${availability}`}>
          {availability === 'reserved' ? 'Reserved' : availability === 'sold' ? 'Sold' : 'Available'}
        </span>
        <button
          type="button"
          className={`favorite-toggle${isFavorite ? ' is-favorite' : ''}`}
          onClick={toggleFavorite}
          disabled={favoritePending}
          aria-label={isFavorite ? `Remove ${animal.title} from favorites` : `Add ${animal.title} to favorites`}
          aria-pressed={isFavorite}
          aria-busy={favoritePending}
        >
          <Heart size={19} aria-hidden="true" />
        </button>
      </div>

      <div className="listing-card-content">
        <div className="listing-card-title-row">
          <h3>{animal.title}</h3>
          <div className="listing-price-block">
            <p className="listing-price">{formatCurrency(animal.price)}</p>
            <small className="listing-price-unit">{getAnimalPriceUnitLabel(animal.priceUnit)}</small>
          </div>
        </div>
        {animal.priceNegotiable && <p className="listing-price-negotiable">Price negotiable</p>}
        <p className="listing-location"><MapPin size={15} aria-hidden="true" />{animal.location}</p>
        {animal.buyerInterest > 0 && (
          <p className="listing-interest">
            <Users size={15} aria-hidden="true" />
            <span>
              {animal.buyerInterest} interested {animal.buyerInterest === 1 ? 'buyer' : 'buyers'}
            </span>
          </p>
        )}
        <div className="listing-card-facts">
          {animal.subcategory && <span>{animal.subcategory}</span>}
          {animal.breed && <span>{animal.breed}</span>}
          {animal.color && <span>{animal.color}</span>}
          {animal.quantity > 1 && <span>{animal.quantity} animals</span>}
          {animal.gender && animal.gender !== 'unspecified' && <span>{animal.gender}</span>}
          {animal.weightKg !== undefined && animal.weightKg !== null && <span>{animal.weightKg} kg</span>}
        </div>
        {sellerName && animal.seller?._id && (
          <Link className="listing-seller-link" to={`/sellers/${animal.seller._id}`}>{sellerName}</Link>
        )}
        <div className="listing-card-footer">
          {animal.age && <span>Age {animal.age}</span>}
          <Link to={`/details/${animal._id}`} className="listing-details-link">
            View details
          </Link>
        </div>
        {favoriteError && <p className="listing-favorite-error" role="alert">{favoriteError}</p>}
      </div>
    </article>
  )
}

export default ListingCard
