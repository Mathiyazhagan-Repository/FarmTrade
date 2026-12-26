import api from './api'

export const getUserDashboard = async () => {
  const response = await api.get('/api/users/me/dashboard')
  return response.data.data
}
