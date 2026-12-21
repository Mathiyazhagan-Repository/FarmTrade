const sessionChangeEvent = 'farmtrade:session-changed'

export const clearSession = () => {
  localStorage.removeItem('token')
  localStorage.removeItem('role')
  localStorage.removeItem('name')
  localStorage.removeItem('profileImage')
  window.dispatchEvent(new Event(sessionChangeEvent))
}

export const getSessionExpiration = (token) => {
  try {
    const payload = JSON.parse(window.atob(token.split('.')[1].replace(/-/g, '+').replace(/_/g, '/')))
    return Number.isFinite(payload.exp) ? payload.exp * 1000 : null
  } catch {
    return null
  }
}

export const getSession = () => {
  const token = localStorage.getItem('token')
  if (!token) return null

  const expiresAt = getSessionExpiration(token)
  if (!expiresAt || expiresAt <= Date.now()) return null

  return {
    token,
    role: localStorage.getItem('role') || 'user',
    name: localStorage.getItem('name') || '',
    profileImage: localStorage.getItem('profileImage') || '',
  }
}

export const saveSession = (user, token) => {
  localStorage.setItem('token', token)
  updateSessionUser(user)
}

export const updateSessionUser = (user) => {
  if (typeof user.role === 'string') localStorage.setItem('role', user.role)
  if (typeof user.name === 'string') localStorage.setItem('name', user.name)
  if (typeof user.profileImage === 'string') localStorage.setItem('profileImage', user.profileImage)
  window.dispatchEvent(new Event(sessionChangeEvent))
}
