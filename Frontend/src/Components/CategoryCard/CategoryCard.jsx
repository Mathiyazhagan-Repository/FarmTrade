import { Beef, Bird, Grid2X2, PawPrint, PiggyBank } from 'lucide-react'

const categoryIcons = {
  Grid2X2,
  Beef,
  PawPrint,
  Bird,
  PiggyBank,
}

const CategoryCard = ({ icon, name, onClick, isSelected }) => {
  const Icon = categoryIcons[icon] || Grid2X2

  return (
    <button
      type="button"
      onClick={onClick}
      className={`category-card${isSelected ? ' is-selected' : ''}`}
      aria-pressed={isSelected}
    >
      <span className="category-icon"><Icon size={25} strokeWidth={1.7} aria-hidden="true" /></span>
      <span className="category-name">{name}</span>
    </button>
  )
}

export default CategoryCard
