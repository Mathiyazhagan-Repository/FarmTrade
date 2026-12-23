import { useCallback, useEffect, useState } from 'react'
import { Check, X } from 'lucide-react'
import api from '../../Services/api'
import Button from '../../Components/UI/Button'
import ConfirmationDialog from '../../Components/UI/ConfirmationDialog'
import Toast from '../../Components/UI/Toast'
import { EmptyState, ErrorState } from '../../Components/UI/Feedback'

const formatDate = (value) => {
  if (!value) return 'Date unavailable'
  const date = new Date(value)
  return Number.isNaN(date.getTime())
    ? 'Date unavailable'
    : new Intl.DateTimeFormat(undefined, { dateStyle: 'medium' }).format(date)
}

const SellerApplications = () => {
  const [applications, setApplications] = useState([])
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')
  const [selectedApplication, setSelectedApplication] = useState(null)
  const [decision, setDecision] = useState('')
  const [reviewingId, setReviewingId] = useState('')
  const [toast, setToast] = useState(null)

  const loadApplications = useCallback(async () => {
    try {
      setLoading(true)
      setError('')
      const response = await api.get('/api/auth/seller-applications')
      setApplications(response.data.data)
    } catch (requestError) {
      setError(requestError.response?.data?.message || 'Unable to load seller applications.')
    } finally {
      setLoading(false)
    }
  }, [])

  useEffect(() => {
    loadApplications()
  }, [loadApplications])

  const startReview = (application, nextDecision) => {
    setSelectedApplication(application)
    setDecision(nextDecision)
  }

  const handleReview = async () => {
    if (!selectedApplication || !decision) return

    try {
      setReviewingId(selectedApplication._id)
      const response = await api.patch(
        `/api/auth/seller-applications/${selectedApplication._id}`,
        { decision }
      )
      setApplications((currentApplications) => (
        currentApplications.filter((application) => application._id !== selectedApplication._id)
      ))
      setToast({ message: response.data.message, type: 'success' })
      setSelectedApplication(null)
      setDecision('')
    } catch (requestError) {
      setToast({
        message: requestError.response?.data?.message || 'Unable to review this application.',
        type: 'error',
      })
    } finally {
      setReviewingId('')
    }
  }

  return (
    <div className="page-shell seller-applications-page">
      <header className="page-heading">
        <div>
          <p className="section-kicker">Administration</p>
          <h1>Seller applications</h1>
          <p>Review business details before granting seller access.</p>
        </div>
      </header>

      {loading ? (
        <p role="status">Loading applications…</p>
      ) : error ? (
        <ErrorState description={error} onRetry={loadApplications} />
      ) : applications.length === 0 ? (
        <EmptyState title="No applications to review" description="New seller applications will appear here." />
      ) : (
        <section className="seller-application-list" aria-label="Pending seller applications">
          {applications.map((application) => (
            <article className="seller-application-card" key={application._id}>
              <div className="seller-application-heading">
                <div>
                  <p className="section-kicker">Submitted {formatDate(application.sellerApplication.submittedAt)}</p>
                  <p className="seller-application-kind">
                    {application.reviewType === 'business_update' ? 'Business information change' : 'New seller application'}
                  </p>
                  <h2>{application.sellerApplication.businessName}</h2>
                  <p>{application.name}</p>
                </div>
                <span className="application-status-label">
                  {application.reviewType === 'business_update' ? 'Seller remains active' : 'Pending review'}
                </span>
              </div>
              <dl className="seller-application-details">
                <div><dt>Email</dt><dd>{application.email}</dd></div>
                <div><dt>Business phone</dt><dd>{application.sellerApplication.phone}</dd></div>
                <div><dt>Location</dt><dd>{application.sellerApplication.location}</dd></div>
                <div><dt>Address</dt><dd>{application.sellerApplication.address}</dd></div>
                {application.sellerApplication.description && (
                  <div className="seller-application-description">
                    <dt>About the business</dt>
                    <dd>{application.sellerApplication.description}</dd>
                  </div>
                )}
              </dl>
              {application.currentBusiness && (
                <section className="seller-application-current" aria-label="Currently approved business information">
                  <h3>Currently approved information</h3>
                  <dl className="seller-application-details">
                    <div><dt>Farm name</dt><dd>{application.currentBusiness.businessName || 'Not provided'}</dd></div>
                    <div><dt>Business phone</dt><dd>{application.currentBusiness.phone || 'Not provided'}</dd></div>
                    <div><dt>Location</dt><dd>{application.currentBusiness.location || 'Not provided'}</dd></div>
                    <div><dt>Address</dt><dd>{application.currentBusiness.address || 'Not provided'}</dd></div>
                  </dl>
                </section>
              )}
              <div className="seller-application-actions">
                <Button
                  type="button"
                  onClick={() => startReview(application, 'approve')}
                  aria-label={`Approve ${application.sellerApplication.businessName}`}
                >
                  <Check size={17} aria-hidden="true" />
                  Approve
                </Button>
                <Button
                  type="button"
                  variant="secondary"
                  onClick={() => startReview(application, 'reject')}
                  aria-label={`Reject ${application.sellerApplication.businessName}`}
                >
                  <X size={17} aria-hidden="true" />
                  Reject
                </Button>
              </div>
            </article>
          ))}
        </section>
      )}

      <ConfirmationDialog
        open={Boolean(selectedApplication)}
        title={selectedApplication?.reviewType === 'business_update'
          ? decision === 'approve' ? 'Approve business changes?' : 'Reject business changes?'
          : decision === 'approve' ? 'Approve seller application?' : 'Reject seller application?'}
        description={selectedApplication
          ? selectedApplication.reviewType === 'business_update'
            ? decision === 'approve'
              ? `The approved business information for ${selectedApplication.sellerApplication.businessName} will be updated.`
              : `The submitted changes for ${selectedApplication.sellerApplication.businessName} will be discarded. The seller stays active.`
            : `${selectedApplication.sellerApplication.businessName} will ${decision === 'approve' ? 'receive seller access' : 'remain a buyer'}.`
          : ''}
        confirmLabel={selectedApplication?.reviewType === 'business_update'
          ? decision === 'approve' ? 'Approve changes' : 'Reject changes'
          : decision === 'approve' ? 'Approve seller' : 'Reject application'}
        confirmingLabel={decision === 'approve' ? 'Approving…' : 'Rejecting…'}
        isConfirming={Boolean(reviewingId)}
        onCancel={() => !reviewingId && setSelectedApplication(null)}
        onConfirm={handleReview}
      />
      <Toast message={toast?.message} type={toast?.type} onDismiss={() => setToast(null)} />
    </div>
  )
}

export default SellerApplications
