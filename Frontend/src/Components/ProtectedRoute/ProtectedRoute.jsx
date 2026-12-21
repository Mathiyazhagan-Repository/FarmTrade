import { useEffect, useState } from 'react'
import { Navigate } from 'react-router-dom'
import { clearSession, getSession } from '../../Services/authSession'

const ProtectedRoute = ({ children, allowedRoles }) => {
  const [session, setSession] = useState(getSession)
  const storedToken = localStorage.getItem('token')

  useEffect(() => {
    const refreshSession = () => setSession(getSession())
    window.addEventListener('farmtrade:session-changed', refreshSession)
    window.addEventListener('storage', refreshSession)
    if (storedToken && !session) clearSession()
    return () => {
      window.removeEventListener('farmtrade:session-changed', refreshSession)
      window.removeEventListener('storage', refreshSession)
    }
  }, [session, storedToken])

  if (!session) {
    return <Navigate to={storedToken ? "/login?session=expired" : "/login"} replace />
  }
  if (allowedRoles && !allowedRoles.includes(session.role)) {
    return <Navigate to="/" replace />
  }

  return children
}

export default ProtectedRoute