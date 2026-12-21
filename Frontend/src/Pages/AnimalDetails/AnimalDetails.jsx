import { useCallback, useEffect, useState } from 'react'
import { ArrowLeft, MapPin, Tag } from 'lucide-react'
import { Link, useParams } from 'react-router-dom'
import api from '../../Services/api'
import ImageGallery from '../../Components/UI/ImageGallery'
import { ErrorState, LoadingSkeleton } from '../../Components/UI/Feedback'
import formatCurrency from '../../Utils/formatCurrency'

const AnimalDetails = () => {
  const { id } = useParams()
  const [animal, setAnimal] = useState(null)
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')

  const fetchAnimal = useCallback(async () => {
    try {
      setLoading(true)
      setError('')
      const response = await api.get(`/animals/${id}`)
      setAnimal(response.data.data)
    } catch (requestError) {
      console.error(requestError)
      setError('This listing could not be found or loaded.')
    } finally {
      setLoading(false)
    }
  }, [id])

  useEffect(() => {
    fetchAnimal()
  }, [fetchAnimal])

  if (loading) {
    return <div className="page-shell details-loading"><LoadingSkeleton count={1} /></div>
  }

  if (error || !animal) {
    return (
      <div className="page-shell details-error">
        <ErrorState title="Listing unavailable" description={error || 'This listing could not be found.'} onRetry={fetchAnimal} />
        <Link to="/browse" className="button button-secondary"><ArrowLeft size={17} aria-hidden="true" /> Back to listings</Link>
      </div>
    )
  }

  return (
    <div className="page-shell details-page">
      <Link to="/browse" className="back-link"><ArrowLeft size={17} aria-hidden="true" /> Back to listings</Link>
      <div className="details-layout">
        <ImageGallery
          title={animal.title}
          images={animal.image ? [`${import.meta.env.VITE_API_URL}${animal.image}`] : []}
        />
        <article className="details-panel">
          <span className="listing-category details-category"><Tag size={14} aria-hidden="true" />{animal.category}</span>
          <h1>{animal.title}</h1>
          <p className="details-price">{formatCurrency(animal.price)}</p>
          <p className="details-location"><MapPin size={17} aria-hidden="true" />{animal.location}</p>
          <div className="details-facts">
            <div><span>Animal type</span><strong>{animal.category}</strong></div>
            <div><span>Age</span><strong>{animal.age}</strong></div>
            <div><span>Location</span><strong>{animal.location}</strong></div>
          </div>
          <section className="details-description">
            <h2>About this listing</h2>
            <p>{animal.description || 'The seller has not added a description yet.'}</p>
          </section>
          <Link to="/browse" className="button button-primary details-action">Continue browsing</Link>
        </article>
      </div>
    </div>
  )
}

export default AnimalDetails
