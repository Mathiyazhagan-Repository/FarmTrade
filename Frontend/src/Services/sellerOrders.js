import api from './api'

export const getSellerOrders = (params = {}) => api.get('/api/seller/orders', { params })

export const getSellerOrder = (id) => api.get(`/api/seller/orders/${id}`)

export const updateSellerOrder = (id, data) => api.patch(`/api/seller/orders/${id}`, data)

export const confirmSellerCashReceived = (id) => api.put(`/api/seller/orders/${id}/confirm-cash`)

export const getSellerEarnings = (params = {}) => api.get('/api/seller/earnings', { params })
