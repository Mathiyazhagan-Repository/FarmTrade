 import React, { useState } from 'react'
import AppRoutes from './Routes/AppRoutes'
 
 

 const App = () => {
  const [favorites,setFavorites]=useState([]);

   return <AppRoutes favorites={favorites} setFavorites={setFavorites}/>
 }
 
 export default App