import React from 'react'

const CategoryCard = ({icon,name,onClick}) => {
  return (
    <div onClick={onClick} className='bg-white round-xl shadow-md p-6 text-center cursor-pointer hover:shadow-2xl hover:-translate-y-2 transition duration-300'>
      <div className='text-6xl'>{icon}</div>
      <h3 className='mt-4 text-xl font-semibold text-gray-800'>{name}</h3>
    </div>
  )
}

export default CategoryCard
