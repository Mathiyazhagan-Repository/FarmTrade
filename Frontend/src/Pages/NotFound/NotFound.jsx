import { Link } from 'react-router-dom'

const NotFound = () => (
  <section className="not-found-page">
    <div>
      <p className="section-kicker">Page not found</p>
      <h1>We can’t find that page</h1>
      <p>The address may be outdated, or the page may have moved.</p>
      <Link to="/" className="button button-primary">Return to FarmTrade</Link>
    </div>
  </section>
)

export default NotFound
