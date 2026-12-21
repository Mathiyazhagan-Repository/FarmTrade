const FormField = ({ id, label, hint, error, children }) => (
  <div className="form-field">
    <label htmlFor={id} className="form-label">
      {label}
    </label>
    {children}
    {hint && !error && <p className="form-hint">{hint}</p>}
    {error && <p className="form-error" id={`${id}-error`}>{error}</p>}
  </div>
)

export default FormField
