import React, { useEffect, useState } from 'react'
// import animals from '../../Data/animals'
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
        <h1 className='text-center text-green-600 text-2xl'>Favorites</h1>
        {
            fList.map((data)=>(
                <ListingCard key={data._id} animal={data} favorites={favorites} setFavorites={setFavorites}></ListingCard>
            ))
        }
    </div>
  )
}
export default Favorites