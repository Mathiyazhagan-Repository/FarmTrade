import { useState } from 'react'
import Categories from '../../Components/Categories/Categories'
import BrowseListings from '../../Components/FeaturedListings/BrowseListings'
import Hero from '../../Components/Hero/Hero'

const Home = ({ favorites, setFavorites }) => {
  const [selectedCategory, setSelectedCategory] = useState('All')
  const [searchTerm, setSearchTerm] = useState('')

  return (
    <>
      <Hero searchTerm={searchTerm} setSearchTerm={setSearchTerm} />
      <Categories selectedCategory={selectedCategory} setSelectedCategory={setSelectedCategory} />
      <BrowseListings
        selectedCategory={selectedCategory}
        searchTerm={searchTerm}
        favorites={favorites}
        setFavorites={setFavorites}
      />
    </>
  )
}

export default Home
