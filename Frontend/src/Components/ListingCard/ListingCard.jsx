import React from 'react'
import { useNavigate } from 'react-router-dom';

const ListingCard = ({ animal, favorites, setFavorites }) => {
  
  const navigate=useNavigate()

   const isFaverite=favorites?.includes(animal._id)
   
  const toggleFavorite=()=>{
        
      if(isFaverite){
             setFavorites(favorites.filter((id)=> id !== animal._id))
         }else{
          setFavorites([...favorites,animal._id])
         }
  }
  return (
   <div className="bg-white rounded-xl overflow-hidden shadow-md border border-gray-200">

  <div className="relative w-full bg-gray-100">
    <img
      src={`${import.meta.env.VITE_API_URL}${animal.image}`}
      alt={animal.title}
      className="w-full h-43 object-cover rounded-lg"
    />

    <button onClick={toggleFavorite} className="absolute top-3 right-3 bg-white rounded-full p-2 shadow">
      {isFaverite ? "❤️" : "🤍"}
    </button>
  </div>

  <div className="p-4">
    <h2 className="text-xl font-bold">{animal.title}</h2>

    <p className="text-gray-600">
      Category: {animal.category}
    </p>

    <p className="text-green-700 font-bold">
      Price: ₹{animal.price}
    </p>

    <p className="text-gray-600">
      Location: {animal.location}
    </p>

    <button
      onClick={() => navigate(`/details/${animal._id}`)}
      className="mt-4 w-full bg-green-700 text-white py-2 rounded-lg hover:bg-green-800 transition"
    >
      View Details
    </button>
  </div>

</div>
);
};

export default ListingCard;