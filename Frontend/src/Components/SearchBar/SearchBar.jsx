import React from 'react'

const SearchBar = ({searchTerm,setSearchTerm}) => {
  return (
    <div className='px-8 py-6'>
        <input type="text"
        value={searchTerm} 
        onChange={(e)=>setSearchTerm(e.target.value)}
        placeholder='Search livestock' 
        className='w-full border border-gray-300 rounded-lg px-4 py-3 focus:outline-none  focus:ring-2 focus:ring-green-600'
        />
    </div>
  )
}

export default SearchBar
