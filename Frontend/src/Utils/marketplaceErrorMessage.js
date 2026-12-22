const marketplaceErrorMessage = (error, section) => {
  const resource = section.toLowerCase()

  if (!error.response) {
    return `We couldn't reach ${resource}. Check your connection and try again.`
  }
  return `We couldn't load ${resource} right now. Please try again later.`
}

export default marketplaceErrorMessage
