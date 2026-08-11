import React, { useState } from 'react'
import Hero from '../../Components/Hero/Hero'
import Categories from '../../Components/Categories/Categories'
import BrowseListings from '../../Components/FeaturedListings/BrowseListings'
import SearchBar from '../../Components/SearchBar/SearchBar'
import Profile from '../Profile/Profile'


const Home = ({favorites,setFavorites}) => {

  const [selectedCategory, setSelectedCategory]=useState('All')
  const [searchTerm,setSearchTerm]=useState("");
  
  return (
    < >
      <Hero/>
      <SearchBar searchTerm={searchTerm} setSearchTerm={setSearchTerm}/>

      <Categories selectedCategory={selectedCategory} setSelectedCategory={setSelectedCategory}/>
      <BrowseListings selectedCategory={selectedCategory} searchTerm={searchTerm} favorites={favorites} setFavorites={setFavorites}/> 
     </>  
  )
}

export default Home;