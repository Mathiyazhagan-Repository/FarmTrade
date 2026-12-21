import categories from '../../Data/categories'
import CategoryCard from '../CategoryCard/CategoryCard'

const Categories = ({ selectedCategory, setSelectedCategory }) => {
  return (
    <section id="categories" className="section-shell category-section">
      <div className="section-heading">
        <div>
          <p className="section-kicker">Find your market</p>
          <h2>Browse by animal</h2>
        </div>
        <p>Start with the kind of livestock you are looking for.</p>
      </div>
      <div className="category-grid">
        {categories.map((item) => (
          <CategoryCard
            key={item.id}
            icon={item.icon}
            name={item.name}
            isSelected={
              selectedCategory === 'All' && item.name === 'All livestock'
              || selectedCategory === item.name
            }
            onClick={() => setSelectedCategory(item.name === 'All livestock' ? 'All' : item.name)}
          />
        ))}
      </div>
    </section>
  )
}

export default Categories