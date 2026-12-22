import ContactInquiryForm from '../../Components/Marketplace/ContactInquiryForm'

const Contact = () => (
  <div className="page-shell information-page contact-page">
    <header className="page-heading information-heading">
      <div>
        <p className="section-kicker">Contact FarmTrade</p>
        <h1>How can we help?</h1>
        <p>Send a message to the FarmTrade review team. Email delivery is not configured, so messages are saved for review in the marketplace inbox.</p>
      </div>
    </header>
    <section className="information-panel contact-form-panel" aria-label="Contact form">
      <ContactInquiryForm />
    </section>
  </div>
)

export default Contact
