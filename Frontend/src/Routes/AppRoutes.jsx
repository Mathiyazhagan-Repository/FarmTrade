import React from 'react'
import {Routes,Route} from 'react-router-dom'

import AnimalDetails from '../Pages/AnimalDetails/AnimalDetails'
import Browse from '../Pages/Browse/Browse'
import Dashboard from '../Pages/Dashboard/Dashboard'
import Home from '../Pages/Home/Home'
import ListAnimal from '../Pages/ListAnimal/ListAnimal'
import Login from '../Pages/Login/Login'
import NotFound from '../Pages/NotFound/NotFound'
import Register from '../Pages/Register/Register'
import MainLayout from '../Layouts/MainLayout'
import Favorites from '../Pages/Favorites/Favorites'
import EditAnimal from '../Pages/EditAnimal/EditAnimal'
import ProtectedRoute from '../Components/ProtectedRoute/ProtectedRoute'

const AppRoutes = ({favorites , setFavorites}) => {
  return (
    <Routes>
        <Route element={<MainLayout favorites={favorites}/>}> 
          <Route path='/' element={<Home favorites={favorites} setFavorites={setFavorites}/>}></Route>
          <Route path='/browse' element={<Browse favorites={favorites} setFavorites={setFavorites}/>}></Route>
          <Route path='/details/:id' element={<AnimalDetails/>}></Route>
          <Route path='/list-animal' 
              element={
                <ProtectedRoute>
                    <ListAnimal/>
                </ProtectedRoute>
              }>

          </Route>
          <Route path='/dashboard' 
              element={
                  <ProtectedRoute>
                    <Dashboard favorites={favorites}/>
                  </ProtectedRoute>
              }>
          </Route>
          <Route path='/favorites' element={<Favorites favorites={favorites} setFavorites={setFavorites}/>}></Route>
          <Route path='editAnimal/:id' 
              element={
                <ProtectedRoute>
                    <EditAnimal/>
                </ProtectedRoute>
              }>
           </Route>
        </Route>
        
        <Route path='/login' element={<Login/>}></Route>
        <Route path='/ragister' element={<Register/>}></Route>

        {/* 404 found */}
        <Route path="*" element={<NotFound/>}></Route>

    </Routes>
  )
}

export default AppRoutes
