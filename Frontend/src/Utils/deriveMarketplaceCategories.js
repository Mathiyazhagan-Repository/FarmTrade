const deriveMarketplaceCategories = (animals = []) => {
  const categories = new Map()

  animals.forEach((animal) => {
    if (typeof animal.category !== 'string' || !animal.category.trim()) return

    const name = animal.category.trim()
    const key = name.toLowerCase()
    const category = categories.get(key) || {
      _id: name,
      name,
      slug: name.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, ''),
      listingCount: 0,
      breeds: [],
      subcategories: [],
    }

    category.listingCount += 1
    if (typeof animal.breed === 'string' && animal.breed.trim() && !category.breeds.includes(animal.breed.trim())) {
      category.breeds.push(animal.breed.trim())
    }
    if (
      typeof animal.subcategory === 'string' &&
      animal.subcategory.trim() &&
      !category.subcategories.includes(animal.subcategory.trim())
    ) {
      category.subcategories.push(animal.subcategory.trim())
    }
    categories.set(key, category)
  })

  return [...categories.values()].sort((first, second) => first.name.localeCompare(second.name))
}

export default deriveMarketplaceCategories
