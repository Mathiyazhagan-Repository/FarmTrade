import { useEffect } from 'react'
import { createPortal } from 'react-dom'
import { AlertCircle, CheckCircle2, Info, X } from 'lucide-react'

const icons = {
  success: CheckCircle2,
  error: AlertCircle,
  info: Info,
}

const Toast = ({ message, title, action, type = 'success', placement = 'corner', onDismiss }) => {
  useEffect(() => {
    if (!message) return undefined

    const timeout = window.setTimeout(onDismiss, 4500)
    return () => window.clearTimeout(timeout)
  }, [message, onDismiss])

  if (!message) return null

  const Icon = icons[type] || icons.info

  return createPortal(
    <div
      className={`toast toast-${type}${placement === 'center' ? ' toast-centered' : ''}`}
      role={type === 'error' ? 'alert' : 'status'}
      aria-atomic="true"
    >
      <Icon size={19} aria-hidden="true" />
      <div className="toast-copy">
        {title && <strong>{title}</strong>}
        <p>{message}</p>
        {action}
      </div>
      <button type="button" className="icon-button" onClick={onDismiss} aria-label="Dismiss notification">
        <X size={18} aria-hidden="true" />
      </button>
    </div>,
    document.body
  )
}

export default Toast
