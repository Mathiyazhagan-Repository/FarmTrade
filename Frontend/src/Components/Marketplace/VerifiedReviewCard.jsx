import { BadgeCheck, Leaf, Star } from 'lucide-react'
import { formatEnquiryDate } from '../../Utils/enquiries'

const imageSource = (image) => (
  !image
    ? ''
    : image.startsWith('http')
      ? image
      : `${(import.meta.env.VITE_API_URL || '').replace(/\/+$/, '')}${image.startsWith('/') ? image : `/${image}`}`
)

const VerifiedReviewCard = ({ review, animalDetails }) => {
  const animal = {
    ...animalDetails,
    ...review.animal,
    image: review.animal?.image || review.animal?.images?.[0] || animalDetails?.image || animalDetails?.images?.[0],
  }
  const image = imageSource(animal.image || animal.images?.[0])

  return (
    <article className="verified-review-card">
      <div className="verified-review-copy">
        <div className="verified-review-top">
          <div className="verified-review-author">
            <span className="verified-review-author-mark" aria-hidden="true">
              <BadgeCheck size={20} />
            </span>
            <div>
              <strong>{review.reviewerLabel || 'Verified buyer'}</strong>
              <span>Confirmed transaction</span>
            </div>
          </div>
          <span className="verified-review-rating" aria-label={`${review.rating} out of 5 stars`}>
            <Star size={15} fill="currentColor" aria-hidden="true" />
            <b>{Number(review.rating).toFixed(1)}</b>
          </span>
        </div>

        <blockquote>{review.text}</blockquote>
        <time dateTime={review.createdAt}>{formatEnquiryDate(review.createdAt, true)}</time>
      </div>

      <figure className={`verified-review-animal${image ? '' : ' is-placeholder'}`}>
        {image ? (
          <img src={image} alt={`${animal.title || 'Livestock'} from the reviewed transaction`} loading="lazy" />
        ) : (
          <span className="verified-review-animal-placeholder" aria-hidden="true">
            <Leaf size={32} />
          </span>
        )}
        <figcaption>
          <span>{animal.category || 'Livestock'}</span>
          <strong>{animal.title || 'Reviewed livestock'}</strong>
        </figcaption>
      </figure>
    </article>
  )
}

export default VerifiedReviewCard
