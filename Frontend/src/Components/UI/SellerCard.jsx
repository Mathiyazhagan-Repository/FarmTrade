import { BadgeCheck, MapPin, Store } from 'lucide-react'
import { Link } from 'react-router-dom'

const SellerCard = ({ id, name, image, location, rating, reviewCount = 0, listingCount, approved = false }) => (
  <article className="seller-card">
    {image ? (
      <img className="seller-avatar-image" src={image} alt="" loading="lazy" />
    ) : (
      <div className="seller-avatar" aria-hidden="true"><Store size={23} /></div>
    )}
    <div className="seller-details">
      <h3>{id ? <Link to={`/sellers/${id}`}>{name}</Link> : name}</h3>
      {approved && <span className="seller-verified"><BadgeCheck size={15} aria-hidden="true" /> FarmTrade seller</span>}
      {location && <p><MapPin size={15} aria-hidden="true" />{location}</p>}
      <div className="seller-stats">
        <span>
          {typeof rating === 'number'
            ? `Rating ${rating.toFixed(1)} (${reviewCount} ${reviewCount === 1 ? 'review' : 'reviews'})`
            : 'No ratings yet'}
        </span>
        {listingCount !== undefined && <span>{listingCount} listings</span>}
      </div>
    </div>
    {id && <Link to={`/sellers/${id}`} className="text-link">View profile</Link>}
  </article>
)

export default SellerCard
