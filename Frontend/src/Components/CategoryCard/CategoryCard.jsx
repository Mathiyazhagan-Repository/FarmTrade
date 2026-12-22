import { Beef, Bird, Grid2X2, PawPrint, PiggyBank, Wheat } from 'lucide-react'
import { Link } from 'react-router-dom'

const categoryIcons = {
  cattle: Beef,
  cow: Beef,
  buffalo: Beef,
  goat: PawPrint,
  sheep: PawPrint,
  poultry: Bird,
  hen: Bird,
  pig: PiggyBank,
  other: Wheat,
}

const CategoryCard = ({ category }) => {
  const Icon = categoryIcons[category.slug] || Grid2X2

  return (
    <Link to={`/categories/${category.slug}`} className="category-card">
      <span className="category-icon"><Icon size={25} strokeWidth={1.7} aria-hidden="true" /></span>
      <span className="category-name">{category.name}</span>
    </Link>
  )
}

export default CategoryCard
