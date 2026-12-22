import { Link } from 'react-router-dom'

const About = () => (
  <div className="page-shell information-page">
    <header className="page-heading information-heading">
      <div>
        <p className="section-kicker">About FarmTrade</p>
        <h1>A clearer way to find livestock.</h1>
        <p>FarmTrade brings livestock buyers and farmers together through searchable, location-aware listings.</p>
      </div>
    </header>
    <section className="information-panel">
      <h2>Built for local discovery</h2>
      <p>Buyers can compare available livestock by category, breed, price, age, weight, and location. Sellers can apply for a marketplace account, and an administrator reviews applications before seller access is approved.</p>
      <p>Listing details are provided by the person who creates each listing. Ask questions and review animal details before making a decision.</p>
    </section>
    <section className="information-panel">
      <h2>What FarmTrade supports today</h2>
      <ul>
        <li>Public livestock discovery and search.</li>
        <li>Seller profiles and marketplace contact requests.</li>
        <li>Purchase requests for available listings.</li>
        <li>Marketplace review of reports and inquiries.</li>
      </ul>
      <p>Online payment and checkout are not available yet.</p>
      <Link to="/browse" className="button button-primary">Browse livestock</Link>
    </section>
  </div>
)

export default About
