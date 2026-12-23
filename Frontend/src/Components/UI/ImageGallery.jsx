import { useEffect, useState } from 'react'
import { ZoomIn } from 'lucide-react'
import Modal from './Modal'

const ImageGallery = ({ images = [], title }) => {
  const initialImage = images[0] || ''
  const [activeImage, setActiveImage] = useState(initialImage)
  const [unavailableImages, setUnavailableImages] = useState([])
  const [previewOpen, setPreviewOpen] = useState(false)
  const imagesKey = images.join('\u0000')

  useEffect(() => {
    setActiveImage(initialImage)
    setUnavailableImages([])
  }, [imagesKey, initialImage])

  const markImageUnavailable = (image) => {
    setUnavailableImages((current) => (
      current.includes(image) ? current : [...current, image]
    ))
    if (image === activeImage) {
      setActiveImage(images.find((candidate) => (
        candidate !== image && !unavailableImages.includes(candidate)
      )) || '')
    }
  }

  const availableImages = images.filter((image) => !unavailableImages.includes(image))

  if (!activeImage) {
    return <div className="gallery-placeholder" role="img" aria-label={`${title} image unavailable`} />
  }

  return (
    <div className="image-gallery">
      <button
        type="button"
        className="gallery-main-trigger"
        onClick={() => setPreviewOpen(true)}
        aria-label={`Enlarge photo of ${title}`}
      >
        <img
          className="gallery-main-image"
          src={activeImage}
          alt={title}
          width="960"
          height="640"
          onError={() => markImageUnavailable(activeImage)}
        />
        <span className="gallery-zoom-hint"><ZoomIn size={16} aria-hidden="true" /> View larger</span>
      </button>
      {availableImages.length > 1 && (
        <div className="gallery-thumbnails" aria-label={`${title} photos`}>
          {availableImages.map((image, index) => (
            <button
              type="button"
              className={`gallery-thumbnail${image === activeImage ? ' is-active' : ''}`}
              key={`${image}-${index}`}
              onClick={() => setActiveImage(image)}
              aria-label={`Show photo ${index + 1}`}
              aria-pressed={image === activeImage}
            >
              <img
                src={image}
                alt=""
                width="96"
                height="72"
                loading="lazy"
                onError={() => markImageUnavailable(image)}
              />
            </button>
          ))}
        </div>
      )}
      <Modal
        open={previewOpen}
        title={`${title} photo`}
        onClose={() => setPreviewOpen(false)}
        centered
        wide
      >
        <img
          className="gallery-preview-image"
          src={activeImage}
          alt={title}
          onError={() => markImageUnavailable(activeImage)}
        />
      </Modal>
    </div>
  )
}

export default ImageGallery
