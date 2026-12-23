import api from './api'

let animalCollectionRoute = '/api/animals'

const isPublicAvailableListing = ({ availability, reviewStatus }) => (
  (availability === undefined || availability === null || availability === 'available') &&
  (reviewStatus === undefined || reviewStatus === null || reviewStatus === 'approved')
)

const requestAnimals = async (params) => {
  const requestedRoute = animalCollectionRoute
  try {
    return await api.get(requestedRoute, { params })
  } catch (error) {
    if (error.response?.status !== 404 || requestedRoute !== '/api/animals') throw error

    const response = await api.get('/animals', { params })
    animalCollectionRoute = '/animals'
    return response
  }
}

const getAvailableAnimals = async (params = {}) => {
  const response = await requestAnimals(params)
  const animals = response.data.data
  const availability = params.availability || 'available'

  const page = Math.max(Number(params.page) || 1, 1)
  const limit = Math.min(Math.max(Number(params.limit) || 12, 1), 50)
  if (availability !== 'available' || animals.length >= limit) return response

  const legacyResponse = await requestAnimals({
    ...params,
    page: 1,
    limit: 50,
    availability: 'all',
  })
  const legacyAvailableAnimals = legacyResponse.data.data.filter(isPublicAvailableListing)
  if (legacyAvailableAnimals.length === 0) return response
  const start = (page - 1) * limit

  return {
    ...legacyResponse,
    data: {
      ...legacyResponse.data,
      count: legacyAvailableAnimals.length,
      total: legacyAvailableAnimals.length,
      page,
      pages: Math.ceil(legacyAvailableAnimals.length / limit),
      limit,
      data: legacyAvailableAnimals.slice(start, start + limit),
    },
  }
}

export default getAvailableAnimals
