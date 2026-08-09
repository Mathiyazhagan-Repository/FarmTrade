import React, { useState } from 'react'
import { useNavigate } from 'react-router-dom';

const Navbar = ({favorites}) => {
    const nav = useNavigate();

    const token = localStorage.getItem("token");
    const name = localStorage.getItem("name");

  const handleLogout = () => {

      localStorage.removeItem("token");
      alert("Logged out successfully");
      nav("/login");
    };

  const [menuOpen,setMenuOpen]=useState(false)
  return (
    <nav className="flex items-center justify-between px-8 py-4 bg-green-700 text-white shadow-md">
        <h2 className='text-2xl font-bold'>FarmTrad</h2>
<div className={`${menuOpen?"flex":"hidden"} flex-1 justify-end items-center flex-col absolute top-20 left-0 w-full bg-green-700 p-6 md:flex md:flex-row md:static md:w-auto md:bg-transparent `}>
          <ul className='flex flex-col gap-4 md:flex md:flex-row'>
            <li className='cursor-pointer hover:text-yellow-300' onClick={()=>{nav('/')}}>Home</li>
            <li className='cursor-pointer hover:text-yellow-300' onClick={()=>{nav('/browse')}}>Browse Livestock</li>
            <li className='cursor-pointer hover:text-yellow-300' onClick={()=>{nav('/list-animal')}}>List Animal</li>
            <li className='cursor-pointer hover:text-yellow-300' onClick={()=>{nav('/favorites')}}>❤️ Favorites ({favorites.length})</li>
            <li className='cursor-pointer hover:text-yellow-300' onClick={()=>{nav('/dashboard')}}>Dashboard</li>
        </ul>
        <div className='flex flex-col gap-3 mt-4 md:mt-0 md:flex-row md:items-center md:ml-6'>
            {
              !token && <div>
                <button onClick={()=>{nav('/login')}} className='px-4 py-2 border rounded-lg hover:bg-white hover:text-green-400 transition'>Login</button>
                <button onClick={()=>{nav('/register')}} className='px-4 py-2 border rounded-lg hover:bg-white hover:text-green-400 transition'>Register</button>
              </div>
            }
            {
              token && <div>
                            <span>👋 Welcome, {name}</span>
                            <button
                            onClick={handleLogout}
                            className="bg-red-600 text-white px-7 ml-5 py-2 rounded-lg hover:bg-red-700">
                            Logout
                          </button>
              </div>
            }
        </div>
</div>
        <button className='md:hidden text-3xl' onClick={()=>{setMenuOpen(!menuOpen)}}>{menuOpen ? "✖" : "☰"}</button>
    </nav>
  )
}

export default Navbar
