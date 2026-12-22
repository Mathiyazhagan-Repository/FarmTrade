import { Link } from 'react-router-dom'
import PasswordChangeForm from '../../Components/Auth/PasswordChangeForm'

const ChangePassword = () => (
  <div className="auth-shell">
    <section className="auth-card" aria-labelledby="change-password-heading">
      <h1 id="change-password-heading">Change your password</h1>
      <p className="auth-intro">Confirm your current password before choosing a new one.</p>
      <PasswordChangeForm initiallyOpen />
      <p className="auth-switch"><Link to="/account/security">Back to account security</Link></p>
    </section>
  </div>
)

export default ChangePassword
