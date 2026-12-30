import api from './api'

const withLegacyFallback = async (request, legacyRequest) => {
  try {
    return await request()
  } catch (requestError) {
    if (requestError.response?.status !== 404) throw requestError
    return legacyRequest()
  }
}

const withLegacySellerFallback = async (request, legacyRequest) => {
  try {
    return await request()
  } catch (requestError) {
    if (requestError.response?.status !== 404) throw requestError
    const response = await legacyRequest()
    return { ...response, legacySellerApi: true }
  }
}

const normalizePurchaseRequestId = (purchaseRequest) => {
  const id = purchaseRequest?.id ?? purchaseRequest?._id
  return id == null ? purchaseRequest : { ...purchaseRequest, id: String(id) }
}

export const createPurchaseRequest = (data) => withLegacyFallback(
  () => api.post('/api/purchase-requests', data),
  () => api.post('/api/enquiries', data)
)

export const getMyPurchaseRequests = async () => {
  const response = await withLegacyFallback(
    () => api.get('/api/purchase-requests/my'),
    async () => ({ ...(await api.get('/api/enquiries/my')), legacyPurchaseApi: true })
  )
  if (Array.isArray(response.data?.data)) {
    return {
      ...response,
      data: {
        ...response.data,
        data: response.data.data.map(normalizePurchaseRequestId),
      },
    }
  }
  return response
}

export const getPurchaseRequest = async (id) => {
  try {
    const response = await withLegacyFallback(
      () => api.get(`/api/purchase-requests/${id}`),
      async () => ({ ...(await api.get(`/api/enquiries/${id}`)), legacyPurchaseApi: true })
    )
    return response
  } catch (requestError) {
    if (requestError.response?.status !== 404) throw requestError

    const response = await getMyPurchaseRequests()
    const requests = response.data?.data
    if (!Array.isArray(requests)) {
      throw new Error('The purchase requests service returned an invalid response.')
    }

    const purchaseRequest = requests.find((request) => request.id === String(id))
    if (!purchaseRequest) {
      throw new Error('This purchase request could not be found in your account.')
    }

    return {
      ...response,
      data: { ...response.data, data: purchaseRequest, viewer: 'buyer' },
      legacyPurchaseApi: true,
    }
  }
}

export const cancelPurchaseRequest = (id) => withLegacyFallback(
  () => api.put(`/api/purchase-requests/${id}/cancel`),
  () => api.put(`/api/enquiries/${id}/cancel`)
)

export const followUpPurchaseRequest = (id, data) => withLegacyFallback(
  () => api.put(`/api/purchase-requests/${id}/follow-up`, data),
  () => api.put(`/api/enquiries/${id}/follow-up`, data)
)

export const simulatePurchaseRequestPayment = (id, data = {}) => api.put(`/api/purchase-requests/${id}/demo-payment`, data)

export const confirmPurchaseRequestReceipt = (id) => api.put(`/api/purchase-requests/${id}/confirm-receipt`)

export const getSellerPurchaseRequests = (config) => withLegacySellerFallback(
  () => api.get('/api/seller/purchase-requests', config),
  () => api.get('/api/seller/enquiries', config)
)

export const getSellerPurchaseRequest = (id) => withLegacySellerFallback(
  () => api.get(`/api/seller/purchase-requests/${id}`),
  () => api.get(`/api/seller/enquiries/${id}`)
)

export const updateSellerPurchaseRequest = (id, data) => withLegacySellerFallback(
  () => api.post(`/api/seller/purchase-requests/${id}/respond`, data),
  () => api.post(`/api/seller/enquiries/${id}/respond`, {
    status: data.status,
    message: data.message || data.sellerTerms || '',
  })
)
