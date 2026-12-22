import { useEffect, useState } from 'react'

const ImageGallery = ({ images = [], title }) => {
  const [activeImage, setActiveImage] = useState(images[0] || '')

  useEffect(() => {
    setActiveImage(images[0] || '')
  }, [images])

  if (!activeImage) {
    return <div className="gallery-placeholder" role="img" aria-label={`${title} image unavailable`} />
  }

  return (
    <div className="image-gallery">
      <img className="gallery-main-image" src={activeImage} alt={title} width="960" height="640" />
      {images.length > 1 && (
        <div className="gallery-thumbnails" aria-label={`${title} photos`}>
          {images.map((image, index) => (
            <button
              type="button"
              className={`gallery-thumbnail${image === activeImage ? ' is-active' : ''}`}
              key={`${image}-${index}`}
              onClick={() => setActiveImage(image)}
              aria-label={`Show photo ${index + 1}`}
              aria-pressed={image === activeImage}
            >
              <img src={image} alt="" width="96" height="72" loading="lazy" />
            </button>
          ))}
        </div>
      )}
    </div>
  )
}

export default ImageGallery
