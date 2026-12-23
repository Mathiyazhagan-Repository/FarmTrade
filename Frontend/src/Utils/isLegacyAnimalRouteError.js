const isLegacyAnimalRouteError = (error) => {
  if (error.response?.status === 404) return true

  const message = error.response?.data?.message || error.message || ''
  return (
    (error.response?.status === 400 && /Listing ID is invalid/i.test(message)) ||
    (error.response?.status === 500 && /Cast to ObjectId failed/i.test(message))
  )
}

export default isLegacyAnimalRouteError
