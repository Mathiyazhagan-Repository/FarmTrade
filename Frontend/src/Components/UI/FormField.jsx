import { Children, cloneElement, isValidElement } from 'react'

const FormField = ({ id, label, hint, error, children }) => {
  const describedBy = [error && `${id}-error`, hint && !error && `${id}-hint`]
    .filter(Boolean)
    .join(' ')

  return (
    <div className="form-field">
      <label htmlFor={id} className="form-label">
        {label}
      </label>
      {Children.map(children, (child) => (
        isValidElement(child) && ['input', 'select', 'textarea'].includes(child.type)
          ? cloneElement(child, {
            'aria-describedby': [child.props['aria-describedby'], describedBy].filter(Boolean).join(' ') || undefined,
            'aria-invalid': error ? true : child.props['aria-invalid'],
          })
          : child
      ))}
      {hint && !error && <p className="form-hint" id={`${id}-hint`}>{hint}</p>}
      {error && <p className="form-error" id={`${id}-error`}>{error}</p>}
    </div>
  )
}

export default FormField
