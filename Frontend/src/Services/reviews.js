import api from './api'

export const confirmPurchaseRequestCompletion = (id) => (
  api.put(`/api/purchase-requests/${id}/confirm-completion`)
)

export const getPurchaseRequestReview = (id) => (
  api.get(`/api/purchase-requests/${id}/review`)
)

export const submitPurchaseRequestReview = (id, data) => (
  api.post(`/api/purchase-requests/${id}/review`, data)
)

export const getSellerReviews = (sellerId, params = {}) => (
  api.get(`/api/reviews/sellers/${sellerId}`, { params })
)

export const getMySellerReviews = (params = {}) => (
  api.get('/api/reviews/seller/me', { params })
)

export const getAnimalReviews = (animalId, params = {}) => (
  api.get(`/api/reviews/animals/${animalId}`, { params })
)

export const getMyReviews = (params = {}) => api.get('/api/reviews/my', { params })

export const updateReview = (id, data) => api.put(`/api/reviews/${id}`, data)

export const deleteReview = (id) => api.delete(`/api/reviews/${id}`)
