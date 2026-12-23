const priceUnitLabels = {
  animal: 'Per animal',
  pair: 'Per pair',
  kg: 'Per kilogram',
  lot: 'Total for lot',
}

const getAnimalPriceUnitLabel = (unit) => priceUnitLabels[unit] || 'Per animal'

export default getAnimalPriceUnitLabel
