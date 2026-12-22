const deriveMarketplaceCategories = (animals = []) => [...new Set(animals
  .map((animal) => animal.category)
  .filter((category) => typeof category === 'string' && category.trim()))]
  .map((name) => ({
    _id: name,
    name,
    slug: name.toLowerCase().trim().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, ''),
  }))
  .sort((first, second) => first.name.localeCompare(second.name))

export default deriveMarketplaceCategories
