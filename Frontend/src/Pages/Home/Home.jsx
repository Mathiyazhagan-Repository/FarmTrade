import React, { useState } from 'react'
import Hero from '../../Components/Hero/Hero'
import Categories from '../../Components/Categories/Categories'
import BrowseListings from '../../Components/FeaturedListings/BrowseListings'
import SearchBar from '../../Components/SearchBar/SearchBar'
// import Favorites from '../Favorites/Favorites'
// import ListAnimal from '../ListAnimal/ListAnimal'
// import Dashboard from '../Dashboard/Dashboard'
// import Browse from '../Browse/Browse'
// import Register from '../Register/Register'
// import Login from '../Login/Login'

const Home = ({favorites,setFavorites}) => {

  const [selectedCategory, setSelectedCategory]=useState('All')
  const [searchTerm,setSearchTerm]=useState("");
  
  return (
    < >
      {/* <Login></Login>
      <Register></Register> */}
      <Hero/>
      <SearchBar searchTerm={searchTerm} setSearchTerm={setSearchTerm}/>

      <Categories selectedCategory={selectedCategory} setSelectedCategory={setSelectedCategory}/>
      <BrowseListings selectedCategory={selectedCategory} searchTerm={searchTerm} favorites={favorites} setFavorites={setFavorites}/>     
      {/* <Favorites favorites={favorites} setFavorites={setFavorites}/> */}
      {/* <ListAnimal></ListAnimal> */}
      {/* <Dashboard favorites={favorites}/> */}
     </>  
  )
}

export default Home
