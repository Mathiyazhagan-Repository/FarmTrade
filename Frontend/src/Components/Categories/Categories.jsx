import React from 'react'
import categories from '../../Data/categories'
import CategoryCard from '../CategoryCard/CategoryCard'
const Categories = ({selectedCategory,setSelectedCategory}) => {
  return (
    <section className='px-8'>
        <h2 className='text-3xl font-bold text-center text-green-800 mb-10'>Browse by Category</h2>
      <div className='grid grid-cols-1 sm:grid-cols-2  lg:grid-cols-4 gap-6'> 
            {categories.map((data)=>(
               <CategoryCard key={data.id} icon={data.icon} name={data.name} onClick={()=>{setSelectedCategory(data.name)}}></CategoryCard>
            ))}
      </div>
    </section>
  )
}
export default Categories