import React from 'react'
// import animals from '../../Data/animals'
import ListingCard from '../ListingCard/ListingCard'
import { useState } from 'react'
import { useEffect } from 'react'
import api from '../../Services/api'
const BrowseListings = ({ selectedCategory, searchTerm, favorites, setFavorites }) => {

  // Api data fetching

  const [animals, setAnimals] = useState([])

    const fetchAnimals = async () => {
    try {
      const res = await api.get('/animals')
       setAnimals(res.data.data)

    } catch (error) {
      console.log(error);

    }
  }
    useEffect(() => {
    fetchAnimals()
  }, [])

    let filteredAnimals = animals.filter((ani) => {
    const categoryMatch = selectedCategory === "All" || ani.category === selectedCategory
    const searchMatch = ani.title.toLowerCase()
      .includes(searchTerm.toLowerCase())
    return categoryMatch && searchMatch
  })

  return (
    <section className='py-16 px-8'>
      <h2 className='text-3xl font-bold text-center text-green-800 mb-10'>Featured Listings </h2>

      <div className='grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-6'>
        {
          filteredAnimals.length === 0 ? <div className='text-center py-10 col-span-full'>
            <h3 className='text-2xl font-bold text-gray-600'>😔 No animals found</h3>
            <p className='text-gray-500 mt-2'>Try another search or category</p>
          </div>
            : filteredAnimals.map((data) => (
              <ListingCard key={data._id} animal={data} favorites={favorites} setFavorites={setFavorites}></ListingCard>
            ))
        }
      </div>
    </section>
  )
}

export default BrowseListings
