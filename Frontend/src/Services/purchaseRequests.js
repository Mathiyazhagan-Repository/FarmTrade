import api from './api'

const withLegacyFallback = async (request, legacyRequest) => {
  try {
    return await request()
  } catch (requestError) {
    if (requestError.response?.status !== 404) throw requestError
    return legacyRequest()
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
    () => api.get('/api/enquiries/my')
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
    return await withLegacyFallback(
      () => api.get(`/api/purchase-requests/${id}`),
      () => api.get(`/api/enquiries/${id}`)
    )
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
