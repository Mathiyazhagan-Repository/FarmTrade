import api from './api'

export const getNotifications = async () => {
  const response = await api.get('/api/notifications')
  return response.data.data
}

export const markNotificationRead = (notificationId) => (
  api.put(`/api/notifications/${notificationId}/read`)
)

export const markAllNotificationsRead = () => api.put('/api/notifications/read-all')

export const deleteNotification = (notificationId) => (
  api.delete(`/api/notifications/${notificationId}`)
)
