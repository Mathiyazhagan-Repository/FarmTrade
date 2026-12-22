import { Link } from 'react-router-dom'

const faqs = [
  {
    question: 'How do I find livestock?',
    answer: 'Browse by category, then narrow listings by breed, price, age, gender, weight, location, seller, and availability.',
  },
  {
    question: 'Can I buy livestock directly on FarmTrade?',
    answer: 'There is no online checkout or payment yet. Signed-in buyers can submit a purchase request for an available listing.',
  },
  {
    question: 'How do I contact a seller?',
    answer: 'Use the contact form on a seller profile or listing. The message is saved for the FarmTrade review team; direct messaging and email delivery are not available yet.',
  },
  {
    question: 'Are livestock health details independently verified?',
    answer: 'Health and vaccination details are supplied with the listing. FarmTrade does not independently inspect or certify animals.',
  },
  {
    question: 'How can I become a seller?',
    answer: 'Create a buyer account, submit your business details, and wait for an administrator to review your seller application.',
  },
  {
    question: 'How do I report a listing?',
    answer: 'Sign in, open the listing, and choose Report listing. The report goes to the marketplace review team.',
  },
]

const FAQ = () => (
  <div className="page-shell information-page faq-page">
    <header className="page-heading information-heading">
      <div>
        <p className="section-kicker">Help and answers</p>
        <h1>Frequently asked questions</h1>
        <p>Here is what to expect when browsing and contacting people on FarmTrade.</p>
      </div>
    </header>
    <div className="faq-list">
      {faqs.map((faq) => (
        <details className="faq-item" key={faq.question}>
          <summary>{faq.question}</summary>
          <p>{faq.answer}</p>
        </details>
      ))}
    </div>
    <p className="faq-contact-link">Still need help? <Link to="/contact">Contact FarmTrade</Link>.</p>
  </div>
)

export default FAQ
