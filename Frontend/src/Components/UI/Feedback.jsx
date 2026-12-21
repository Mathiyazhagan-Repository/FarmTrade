import { AlertCircle, Inbox, RefreshCw } from 'lucide-react'
import Button from './Button'

export const EmptyState = ({ title, description, action }) => (
  <div className="feedback-state" role="status">
    <span className="feedback-icon"><Inbox size={24} aria-hidden="true" /></span>
    <h3>{title}</h3>
    {description && <p>{description}</p>}
    {action}
  </div>
)

export const ErrorState = ({ title = 'Something went wrong', description, onRetry }) => (
  <div className="feedback-state feedback-error" role="alert">
    <span className="feedback-icon"><AlertCircle size={24} aria-hidden="true" /></span>
    <h3>{title}</h3>
    {description && <p>{description}</p>}
    {onRetry && (
      <Button variant="secondary" onClick={onRetry}>
        <RefreshCw size={16} aria-hidden="true" />
        Try again
      </Button>
    )}
  </div>
)

export const LoadingSkeleton = ({ count = 4 }) => (
  <div className="listing-grid" aria-label="Loading listings" aria-busy="true">
    {Array.from({ length: count }, (_, index) => (
      <div className="listing-skeleton" key={index}>
        <div className="skeleton-block skeleton-image" />
        <div className="skeleton-content">
          <div className="skeleton-block skeleton-title" />
          <div className="skeleton-block skeleton-line" />
          <div className="skeleton-block skeleton-line skeleton-short" />
        </div>
      </div>
    ))}
  </div>
)
