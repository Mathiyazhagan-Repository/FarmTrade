import React, { useEffect, useState } from 'react'
import AppRoutes from './Routes/AppRoutes'



const App = () => {
  const [favorites, setFavorites] = useState(() => {
    const addedFavorites = localStorage.getItem('favorites')

    return addedFavorites ? JSON.parse(addedFavorites) : []
  });

  useEffect(()=>{
    localStorage.setItem('favorites',JSON.stringify(favorites))
  },[favorites])

  return <AppRoutes favorites={favorites} setFavorites={setFavorites} />
}

export default App