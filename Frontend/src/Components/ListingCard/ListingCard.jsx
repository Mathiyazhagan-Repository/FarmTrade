import React from 'react'
import { useNavigate } from 'react-router-dom';
// import animals from '../../Data/animals';

const ListingCard = ({ animal, favorites, setFavorites }) => {
  
  const navigate=useNavigate()

   const isFaverite=favorites?.includes(animal._id)
   
  const toggleFavorite=()=>{

    console.log('clicked',animal.title);
    console.log('favorites :',favorites);
    
    
    if(!setFavorites){
      return;
    }
      if(isFaverite){
             setFavorites(favorites.filter((id)=> id !== animal._id))
         }else{
          setFavorites([...favorites,animal._id])
         }
  }
 
  return (

      <div className='bg-white rounded-xl shadow-md p-6 hover:shadow-xl hover:-translate-y-2 transition duration-300'>
        <div className='flex justify-end'>
          <button onClick={toggleFavorite} className='text-2xl'>{isFaverite ? "❤️": "🤍"}</button>
        </div>
        <div className='text-6xl text-center'>{animal.image}</div>
        <h3 className='text-xl font-bold mt-4'>{animal.title}</h3>
        <p className='inline-block mt-2 px-2 py-1 bg-green-100 text-green-700 rounded-full text-sm'>Category: {animal.category}</p>
        <p className='text-green-700 font-semibold mt-2'>Price: ₹{animal.price}</p>
        <p className='text-gray-600'>Location: {animal.location}</p>

        <button onClick={()=>{
              navigate(`/details/${animal._id}`)
              }} 
          className='mt-4 w-full bg-green-700 text-white py-2 rounded-lg hover:bg-green-800 transition'>
          View Details</button>
       </div>
  );
};

export default ListingCard;

