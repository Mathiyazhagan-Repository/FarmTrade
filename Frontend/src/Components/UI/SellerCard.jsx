import { BadgeCheck, MapPin, Store } from 'lucide-react'

const SellerCard = ({ name, location, rating, listingCount, verified = false, onViewStore }) => (
  <article className="seller-card">
    <div className="seller-avatar" aria-hidden="true"><Store size={23} /></div>
    <div className="seller-details">
      <h3>{name}</h3>
      {verified && <span className="seller-verified"><BadgeCheck size={15} aria-hidden="true" /> Verified seller</span>}
      {location && <p><MapPin size={15} aria-hidden="true" />{location}</p>}
      {(rating !== undefined || listingCount !== undefined) && (
        <div className="seller-stats">
          {rating !== undefined && <span>Rating {rating}</span>}
          {listingCount !== undefined && <span>{listingCount} listings</span>}
        </div>
      )}
    </div>
    {onViewStore && (
      <button type="button" className="text-link" onClick={onViewStore}>View store</button>
    )}
  </article>
)

export default SellerCard
