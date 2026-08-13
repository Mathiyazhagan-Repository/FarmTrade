import React, { useEffect, useState } from 'react'
import ListingCard from '../../Components/ListingCard/ListingCard'
import api from '../../Services/api'
const Favorites = ({favorites, setFavorites}) => {

    const[animals,setAnimals]=useState([])
    useEffect(()=>{
        fetchData()
    },[])
    const fetchData=async()=>{
        try{
            const aniData=await api.get('/animals')
            setAnimals(aniData.data.data)
        }catch(error){
            console.log(error);
        }
    }
    const fList= animals.filter(data=>(favorites.includes(data._id)))
    
  return (
    <div className='max-w-2xl mx-auto'>

        <h1 className='text-center text-green-600 text-2xl mt-10 pb-10'>Favorites</h1>
        {
          fList.length >0 ?   fList.map((data)=>(
                <ListingCard key={data._id} animal={data} favorites={favorites} setFavorites={setFavorites}></ListingCard>
            ))
            :
            <p className='text-center text-gray-400 mt-10'>No favorites found</p>

            }       
    </div>
  )
}
export default Favorites