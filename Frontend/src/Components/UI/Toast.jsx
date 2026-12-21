import { useEffect } from 'react'
import { AlertCircle, CheckCircle2, Info, X } from 'lucide-react'

const icons = {
  success: CheckCircle2,
  error: AlertCircle,
  info: Info,
}

const Toast = ({ message, type = 'success', onDismiss }) => {
  useEffect(() => {
    if (!message) return undefined

    const timeout = window.setTimeout(onDismiss, 4500)
    return () => window.clearTimeout(timeout)
  }, [message, onDismiss])

  if (!message) return null

  const Icon = icons[type] || icons.info

  return (
    <div className={`toast toast-${type}`} role={type === 'error' ? 'alert' : 'status'}>
      <Icon size={19} aria-hidden="true" />
      <p>{message}</p>
      <button type="button" className="icon-button" onClick={onDismiss} aria-label="Dismiss notification">
        <X size={18} aria-hidden="true" />
      </button>
    </div>
  )
}

export default Toast
