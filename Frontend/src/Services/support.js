import api from './api'

export const getSupportFAQs = () => api.get('/api/support/faqs')

export const createSupportRequest = (data) => api.post('/api/support/requests', data)

export const getMySupportRequests = (params) => api.get('/api/support/requests/my', { params })

export const getSupportRequest = (id) => api.get(`/api/support/requests/${id}`)

export const getAdminSupportRequests = () => api.get('/api/support/admin/requests')

export const updateAdminSupportRequestStatus = (id, status) => (
  api.patch(`/api/support/admin/requests/${id}/status`, { status })
)

export const addAdminSupportResponse = (id, message) => (
  api.post(`/api/support/admin/requests/${id}/responses`, { message })
)
