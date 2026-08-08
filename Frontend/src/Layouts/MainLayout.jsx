import React from 'react'
import { Outlet } from 'react-router-dom'
import Navbar from '../Components/Navbar/Navbar'

const MainLayout = ({favorites}) => {
  return (
    <>
      <Navbar favorites={favorites}></Navbar>
      <Outlet></Outlet>
    </>
  )
}

export default MainLayout
