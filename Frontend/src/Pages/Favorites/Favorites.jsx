import React from 'react'
import animals from '../../Data/animals'
import ListingCard from '../../Components/ListingCard/ListingCard'
const Favorites = ({favorites, setFavorites}) => {

    const fList= animals.filter((data)=>(favorites.includes(data.id)))
    
  return (
    <div>
        <h1 className='text-center text-green-600 text-2xl'>Favorites</h1>
        {
            fList.map((data)=>(
                <ListingCard key={data.id} animal={data} favorites={favorites} setFavorites={setFavorites}></ListingCard>
            ))
        }
    </div>
  )
}

export default Favorites