import { useEffect, useRef, useState } from 'react'
import { ArrowRight, BadgeCheck, Search, ShieldCheck, Sprout, Wheat } from 'lucide-react'
import { Link, useNavigate } from 'react-router-dom'
import api from '../../Services/api'
import marketplaceErrorMessage from '../../Utils/marketplaceErrorMessage'
import Categories from '../../Components/Categories/Categories'
import BrowseListings from '../../Components/FeaturedListings/BrowseListings'
import RecommendedListings from '../../Components/FeaturedListings/RecommendedListings'
import Hero from '../../Components/Hero/Hero'
import HomeSectionError from '../../Components/Home/HomeSectionError'
import MarketplaceLocations from '../../Components/Home/MarketplaceLocations'
import SellerCard from '../../Components/UI/SellerCard'
import { EmptyState } from '../../Components/UI/Feedback'
import './HomePage.css'

const Home = ({ favorites, onToggleFavorite }) => {
  const navigate = useNavigate()
  const homePageRef = useRef(null)
  const [searchTerm, setSearchTerm] = useState('')
  const [sellers, setSellers] = useState([])
  const [testimonials, setTestimonials] = useState([])
  const [sellersLoading, setSellersLoading] = useState(true)
  const [storiesLoading, setStoriesLoading] = useState(true)
  const [sellerError, setSellerError] = useState('')
  const [storyError, setStoryError] = useState('')
  const [attempt, setAttempt] = useState(0)

  useEffect(() => {
    const homePage = homePageRef.current
    if (
      !homePage ||
      window.matchMedia('(prefers-reduced-motion: reduce)').matches ||
      typeof IntersectionObserver === 'undefined'
    ) return undefined

    const sections = Array.from(homePage.querySelectorAll(
      ':scope > .home-band, :scope > .marketplace-story-section, :scope > .faq-preview',
    ))
    const footer = document.querySelector('.site-footer-home')
    if (footer) sections.push(footer)
    const observer = new IntersectionObserver((entries) => {
      entries.forEach((entry) => {
        if (entry.isIntersecting) {
          entry.target.classList.add('is-in-view')
          entry.target.classList.remove('is-off-screen')
        } else if (entry.target.classList.contains('is-in-view')) {
          entry.target.classList.add('is-off-screen')
        }
      })
    }, { threshold: 0.08, rootMargin: '0px 0px -36px 0px' })

    homePage.classList.add('home-motion-ready')
    footer?.classList.add('home-motion-ready')
    sections.forEach((section) => observer.observe(section))

    return () => {
      observer.disconnect()
      sections.forEach((section) => section.classList.remove('is-in-view', 'is-off-screen'))
      homePage.classList.remove('home-motion-ready')
      footer?.classList.remove('home-motion-ready')
    }
  }, [])

  useEffect(() => {
    let active = true
    setSellersLoading(true)
    setStoriesLoading(true)
    setSellerError('')
    setStoryError('')
    Promise.allSettled([
      api.get('/api/sellers/featured', { params: { limit: 3 } }),
      api.get('/api/testimonials'),
    ]).then(([sellerResult, storyResult]) => {
      if (!active) return
      if (sellerResult.status === 'fulfilled') {
        setSellers(sellerResult.value.data.data)
      } else {
        console.error('Featured sellers could not be loaded:', sellerResult.reason)
        setSellerError(marketplaceErrorMessage(sellerResult.reason, 'Featured sellers'))
      }
      if (storyResult.status === 'fulfilled') {
        setTestimonials(storyResult.value.data.data)
      } else {
        console.error('Customer stories could not be loaded:', storyResult.reason)
        setStoryError(marketplaceErrorMessage(storyResult.reason, 'Customer stories'))
      }
      setSellersLoading(false)
      setStoriesLoading(false)
    })

    return () => { active = false }
  }, [attempt])

  const startSearch = () => {
    const query = searchTerm.trim()
    navigate(query ? `/browse?search=${encodeURIComponent(query)}` : '/browse')
  }

  return (
    <div className="home-page" ref={homePageRef}>
      <Hero searchTerm={searchTerm} setSearchTerm={setSearchTerm} onSearch={startSearch} />
      <div className="home-band home-category-band">
        <Categories />
      </div>

      <div className="home-band home-location-band">
        <MarketplaceLocations />
      </div>

      <div className="home-band home-featured-band">
        <BrowseListings
          endpoint="/animals/featured?limit=4"
          title="Featured livestock"
          kicker="Selected by FarmTrade"
          description="Listings selected by our marketplace team."
          fallbackToRecent
          recentFallbackDescription="No livestock has been selected as featured yet, so these are the latest available listings."
          favorites={favorites}
          onToggleFavorite={onToggleFavorite}
        />
      </div>
      <div className="home-band home-popular-band">
        <BrowseListings
          endpoint="/animals/popular?limit=4"
          title="Popular livestock"
          kicker="Sought after by buyers"
          description="Ranked by unique buyers who sent a request in the past 90 days."
          emptyTitle="Buyer interest will appear here"
          emptyDescription="Available listings with buyer requests from the past 90 days will show up here."
          fallbackToRecent
          favorites={favorites}
          onToggleFavorite={onToggleFavorite}
        />
      </div>
      <div className="home-band home-recent-band">
        <BrowseListings
          endpoint="/animals?limit=4&sort=newest"
          title="Recently added"
          kicker="Fresh from the farm"
          favorites={favorites}
          onToggleFavorite={onToggleFavorite}
          loadMore
        />
      </div>
      <div className="home-band home-recommended-band">
        <RecommendedListings favorites={favorites} onToggleFavorite={onToggleFavorite} />
      </div>

      <div className="home-band home-sellers-band">
        <section className="section-shell featured-sellers-section" aria-labelledby="featured-sellers-heading">
          <div className="section-heading">
            <div>
              <p className="section-kicker">Local sellers</p>
              <h2 id="featured-sellers-heading">Featured farmers</h2>
            </div>
            <Link to="/sellers" className="text-link">Meet our sellers</Link>
          </div>
          {sellersLoading ? <p className="home-loading" role="status">Loading featured farmers…</p> : sellerError ? (
            <HomeSectionError message={sellerError} onRetry={() => setAttempt((current) => current + 1)} />
          ) : sellers.length === 0 ? (
            <EmptyState
              title="Featured sellers are coming soon"
              description="FarmTrade will introduce approved sellers here as they join the marketplace."
            />
          ) : (
            <div className="seller-card-grid">
              {sellers.map((seller) => (
                <SellerCard
                  key={seller._id}
                  id={seller._id}
                  name={seller.sellerApplication?.businessName || seller.name}
                  image={seller.profileImage ? `${import.meta.env.VITE_API_URL}${seller.profileImage}` : ''}
                  location={seller.sellerApplication?.location}
                  rating={seller.rating}
                  reviewCount={seller.reviewCount}
                  listingCount={seller.listingCount}
                  approved
                />
              ))}
            </div>
          )}
        </section>
      </div>

      <section className="marketplace-story-section" id="about">
        <div className="section-shell marketplace-story-inner">
          <div className="marketplace-story-heading">
            <p className="section-kicker"><Wheat size={15} aria-hidden="true" /> From farm to market</p>
            <h2>Good decisions start with clear details.</h2>
            <p>FarmTrade helps buyers compare livestock and connect with farmers, without losing sight of the people behind each listing.</p>
          </div>
          <div className="marketplace-story-steps">
            <article>
              <span><Search size={20} aria-hidden="true" /></span>
              <h3>Find the right animal</h3>
              <p>Search by type, breed, price, age, and location.</p>
            </article>
            <article>
              <span><BadgeCheck size={20} aria-hidden="true" /></span>
              <h3>Review the listing</h3>
              <p>Compare photos and the information the seller has provided.</p>
            </article>
            <article>
              <span><Sprout size={20} aria-hidden="true" /></span>
              <h3>Send a request</h3>
              <p>Contact the seller or ask FarmTrade to review a purchase request.</p>
            </article>
          </div>
        </div>
      </section>

      <div className="home-band home-benefits-band">
        <section className="section-shell marketplace-benefits" aria-labelledby="marketplace-benefits-heading">
          <div className="section-heading">
            <div>
              <p className="section-kicker">A clearer marketplace</p>
              <h2 id="marketplace-benefits-heading">Why choose FarmTrade</h2>
            </div>
          </div>
          <div className="benefit-grid">
            <article>
              <ShieldCheck size={23} aria-hidden="true" />
              <h3>Seller applications are reviewed</h3>
              <p>Seller access is approved by a marketplace administrator.</p>
            </article>
            <article>
              <Search size={23} aria-hidden="true" />
              <h3>Useful ways to compare</h3>
              <p>Filter available livestock by the details that matter to you.</p>
            </article>
            <article>
              <Wheat size={23} aria-hidden="true" />
              <h3>Built around local trade</h3>
              <p>Browse livestock listings and sellers by location.</p>
            </article>
          </div>
        </section>
      </div>

      <div className="home-band home-testimonials-band">
        <section className="section-shell customer-stories-section" aria-labelledby="customer-stories-heading">
          <div className="section-heading">
            <div>
              <p className="section-kicker">Community voices</p>
              <h2 id="customer-stories-heading">Buyer and farmer stories</h2>
            </div>
          </div>
          {storiesLoading ? <p className="home-loading" role="status">Loading customer stories…</p> : storyError ? (
            <HomeSectionError message={storyError} onRetry={() => setAttempt((current) => current + 1)} />
          ) : testimonials.length === 0 ? (
            <EmptyState
              title="No customer stories yet"
              description="Published buyer and farmer feedback will appear here when it is available."
            />
          ) : (
            <div className="testimonial-grid">
              {testimonials.map((story) => (
                <figure className="testimonial-card" key={story._id}>
                  <blockquote>{story.quote}</blockquote>
                  <figcaption>
                    <strong>{story.name}</strong>
                    <span>{story.role === 'buyer' ? 'Buyer' : 'Farmer'}{story.location ? ` · ${story.location}` : ''}</span>
                  </figcaption>
                </figure>
              ))}
            </div>
          )}
        </section>
      </div>

      <section className="faq-preview" aria-labelledby="faq-preview-heading">
        <div className="section-shell faq-preview-inner">
          <div>
            <p className="section-kicker">Need a hand?</p>
            <h2 id="faq-preview-heading">Questions before you get started?</h2>
          </div>
          <Link to="/faq" className="button button-secondary">Read common questions <ArrowRight size={17} aria-hidden="true" /></Link>
        </div>
      </section>
    </div>
  )
}

export default Home
