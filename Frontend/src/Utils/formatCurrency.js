const inrFormatter = new Intl.NumberFormat('en-IN', { maximumFractionDigits: 0 })

const formatCurrency = (amount) => `₹${inrFormatter.format(Number(amount))}`

export default formatCurrency
