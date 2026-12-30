import api from './api'

export const getNotifications = async () => {
  const response = await api.get('/api/notifications')
  return response.data.data
}

export const getUnreadNotificationCount = async () => {
  const response = await api.get('/api/notifications/unread-count')
  return response.data.data.unreadCount
}

export const listenForNotificationUpdates = async ({ token, signal, onNotification }) => {
  const baseUrl = (import.meta.env.VITE_API_URL || '').replace(/\/+$/, '')
  const response = await fetch(`${baseUrl}/api/notifications/stream`, {
    headers: {
      Accept: 'text/event-stream',
      Authorization: `Bearer ${token}`,
    },
    signal,
  })

  if (!response.ok) {
    throw new Error(`Notification stream could not connect (HTTP ${response.status}).`)
  }
  if (!response.body) throw new Error('Notification streaming is not supported by this browser.')

  const reader = response.body.getReader()
  const decoder = new TextDecoder()
  let buffer = ''
  let eventType = ''

  while (true) {
    const { value, done } = await reader.read()
    if (done) break

    buffer += decoder.decode(value, { stream: true })
    const lines = buffer.split(/\r?\n/)
    buffer = lines.pop() || ''

    for (const line of lines) {
      if (line === '') {
        if (eventType === 'notification') onNotification()
        eventType = ''
      } else if (line.startsWith('event:')) {
        eventType = line.slice(6).trim()
      }
    }
  }
}

export const markNotificationRead = (notificationId) => (
  api.put(`/api/notifications/${notificationId}/read`)
)

export const markAllNotificationsRead = () => api.put('/api/notifications/read-all')

export const deleteNotification = (notificationId) => (
  api.delete(`/api/notifications/${notificationId}`)
)
