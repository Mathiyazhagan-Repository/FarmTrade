import { useCallback, useEffect, useState } from 'react'
import {
  ArrowRight,
  ChevronDown,
  CircleHelp,
  CreditCard,
  Package,
  ListChecks,
  Search,
  ShieldCheck,
  Store,
  Wheat,
} from 'lucide-react'
import { Link } from 'react-router-dom'
import { ErrorState } from '../../Components/UI/Feedback'
import { getSupportFAQs } from '../../Services/support'

const categoryIcons = {
  all: ListChecks,
  account: CircleHelp,
  buying: Wheat,
  listing: ListChecks,
  payment: CreditCard,
  safety: ShieldCheck,
  selling: Store,
}

const FAQ = () => {
  const [categories, setCategories] = useState([])
  const [faqs, setFaqs] = useState([])
  const [activeCategory, setActiveCategory] = useState('all')
  const [search, setSearch] = useState('')
  const [openQuestion, setOpenQuestion] = useState('')
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')

  const loadFAQs = useCallback(async () => {
    try {
      setLoading(true)
      setError('')
      const response = await getSupportFAQs()
      const data = response.data?.data
      if (!Array.isArray(data?.categories) || !Array.isArray(data?.faqs)) {
        throw new Error('The help service returned an invalid response.')
      }
      setCategories(data.categories)
      setFaqs(data.faqs)
    } catch (requestError) {
      console.error('Help articles could not be loaded:', requestError)
      setError(requestError.response?.data?.message || 'Help articles could not be loaded. Try again.')
    } finally {
      setLoading(false)
    }
  }, [])

  useEffect(() => {
    loadFAQs()
  }, [loadFAQs])

  const query = search.trim().toLowerCase()
  const visibleFAQs = faqs.filter((faq) => {
    if (activeCategory !== 'all' && faq.category !== activeCategory) return false
    return !query || `${faq.question} ${faq.answer} ${faq.categoryLabel}`.toLowerCase().includes(query)
  })

  return (
    <div className="page-shell help-center-page">
      <section className="help-center-hero" aria-labelledby="help-center-title">
        <div className="help-center-hero-copy">
          <p className="help-center-kicker"><Wheat size={16} aria-hidden="true" /> FarmTrade help center</p>
          <h1 id="help-center-title">Find your way around FarmTrade.</h1>
          <p>Clear answers for buying, selling, and keeping your account safe.</p>
          <div className="help-search">
            <Search size={20} aria-hidden="true" />
            <input
              aria-label="Search help topics"
              type="search"
              value={search}
              onChange={(event) => setSearch(event.target.value)}
              placeholder="Search a question or topic"
            />
            {search && (
              <button type="button" onClick={() => setSearch('')} aria-label="Clear search">
                Clear
              </button>
            )}
          </div>
          <p className="help-search-hint">Try “payment”, “seller” or “listing”.</p>
        </div>
        <svg className="help-field-art" viewBox="0 0 360 260" fill="none" aria-hidden="true">
          <path d="M360 17C251 24 222 58 191 90S119 157 0 164" />
          <path d="M360 48C267 53 241 83 208 113S122 181 0 190" />
          <path d="M360 80C282 84 257 108 225 137S129 205 0 218" />
          <path d="M360 112C297 115 273 134 240 161S137 231 0 244" />
          <path className="help-field-route" d="M360 17C251 24 222 58 191 90S119 157 0 164" />
          <circle cx="191" cy="90" r="6" />
          <circle cx="191" cy="90" r="13" />
        </svg>
        <div className="help-center-hero-note">
          <span>Direct, useful answers</span>
          <span>From first search to completed request</span>
        </div>
      </section>

      <section className="help-center-content" aria-label="Browse help topics">
        <div className="help-topic-sidebar">
          <p className="help-section-label">Browse by topic</p>
          <div className="help-category-list" role="group" aria-label="Help categories">
            {categories.map((category) => {
              const Icon = categoryIcons[category.id] || CircleHelp
              return (
                <button
                  type="button"
                  className={`help-category-button${activeCategory === category.id ? ' is-active' : ''}`}
                  aria-pressed={activeCategory === category.id}
                  key={category.id}
                  onClick={() => {
                    setActiveCategory(category.id)
                    setOpenQuestion('')
                  }}
                >
                  <Icon size={18} aria-hidden="true" />
                  <span>{category.label}</span>
                  <ArrowRight size={15} aria-hidden="true" />
                </button>
              )
            })}
          </div>
          <aside className="help-contact-note">
            <span className="help-contact-icon"><CircleHelp size={19} aria-hidden="true" /></span>
            <h2>Still need a person?</h2>
            <p>Sign in to send a private support request and check for replies from your account.</p>
            <Link to="/support">Contact support <ArrowRight size={15} aria-hidden="true" /></Link>
            <Link className="help-requests-shortcut" to="/support/requests">View my requests</Link>
          </aside>
        </div>

        <div className="help-answers">
          <div className="help-answers-heading">
            <div>
              <p className="help-section-label">The field guide</p>
              <h2>{activeCategory === 'all'
                ? 'Common questions'
                : categories.find((category) => category.id === activeCategory)?.label || 'Common questions'}</h2>
            </div>
            {!loading && <span>{visibleFAQs.length} {visibleFAQs.length === 1 ? 'answer' : 'answers'}</span>}
          </div>

          {loading ? (
            <div className="help-loading" role="status" aria-live="polite">Gathering answers…</div>
          ) : error ? (
            <ErrorState title="Help is temporarily unavailable" description={error} onRetry={loadFAQs} />
          ) : visibleFAQs.length === 0 ? (
            <div className="help-empty" role="status">
              <Search size={22} aria-hidden="true" />
              <h3>No matching answers</h3>
              <p>Try another search, or contact support and tell us what you need.</p>
              <button type="button" onClick={() => { setSearch(''); setActiveCategory('all') }}>
                Show all topics
              </button>
            </div>
          ) : (
            <div className="help-question-list">
              {visibleFAQs.map((faq) => {
                const isOpen = openQuestion === faq.id
                const answerId = `help-answer-${faq.id}`
                return (
                  <article className={`help-question${isOpen ? ' is-open' : ''}`} key={faq.id}>
                    <button
                      type="button"
                      className="help-question-toggle"
                      aria-expanded={isOpen}
                      aria-controls={answerId}
                      onClick={() => setOpenQuestion(isOpen ? '' : faq.id)}
                    >
                      <span>
                        <small>{faq.categoryLabel}</small>
                        <strong>{faq.question}</strong>
                      </span>
                      <ChevronDown size={20} aria-hidden="true" />
                    </button>
                    <div
                      id={answerId}
                      className="help-question-answer"
                      aria-hidden={!isOpen}
                      inert={!isOpen}
                    >
                      {isOpen && <p className="help-answer-copy">{faq.answer}</p>}
                    </div>
                  </article>
                )
              })}
            </div>
          )}
          <p className="help-center-footnote">
            FarmTrade does not process payments or independently inspect livestock. Confirm important details directly with the seller.
          </p>
        </div>
      </section>
      <section className="help-guides" aria-labelledby="help-guides-title">
        <div className="help-guides-heading">
          <div>
            <p className="help-section-label">Useful guides</p>
            <h2 id="help-guides-title">Pick up where you need help.</h2>
          </div>
        </div>
        <div className="help-guide-links">
          <Link to="/browse">
            <Search size={19} aria-hidden="true" />
            <span><small>For buyers</small><strong>Find and compare livestock</strong></span>
            <ArrowRight size={17} aria-hidden="true" />
          </Link>
          <Link to="/purchase-requests">
            <Package size={19} aria-hidden="true" />
            <span><small>For buyers</small><strong>Track a purchase request</strong></span>
            <ArrowRight size={17} aria-hidden="true" />
          </Link>
          <Link to="/seller-onboarding">
            <Store size={19} aria-hidden="true" />
            <span><small>For sellers</small><strong>Apply to sell on FarmTrade</strong></span>
            <ArrowRight size={17} aria-hidden="true" />
          </Link>
        </div>
      </section>
    </div>
  )
}

export default FAQ
