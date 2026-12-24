import api from './api'

const withLegacyFallback = async (request, legacyRequest) => {
  try {
    return await request()
  } catch (requestError) {
    if (requestError.response?.status !== 404) throw requestError
    return legacyRequest()
  }
}

export const createPurchaseRequest = (data) => withLegacyFallback(
  () => api.post('/api/purchase-requests', data),
  () => api.post('/api/enquiries', data)
)

export const getMyPurchaseRequests = () => withLegacyFallback(
  () => api.get('/api/purchase-requests/my'),
  () => api.get('/api/enquiries/my')
)

export const getPurchaseRequest = (id) => withLegacyFallback(
  () => api.get(`/api/purchase-requests/${id}`),
  () => api.get(`/api/enquiries/${id}`)
)

export const cancelPurchaseRequest = (id) => withLegacyFallback(
  () => api.put(`/api/purchase-requests/${id}/cancel`),
  () => api.put(`/api/enquiries/${id}/cancel`)
)

export const followUpPurchaseRequest = (id, data) => withLegacyFallback(
  () => api.put(`/api/purchase-requests/${id}/follow-up`, data),
  () => api.put(`/api/enquiries/${id}/follow-up`, data)
)
