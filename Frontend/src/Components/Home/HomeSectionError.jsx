import { AlertCircle, RefreshCw } from 'lucide-react'

const HomeSectionError = ({ message, onRetry }) => (
  <div className="home-section-error" role="alert">
    <AlertCircle size={19} aria-hidden="true" />
    <p>{message}</p>
    <button type="button" onClick={onRetry}>
      <RefreshCw size={15} aria-hidden="true" />
      Try again
    </button>
  </div>
)

export default HomeSectionError
