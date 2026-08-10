import React from 'react'
import { useNavigate } from 'react-router-dom';
// import animals from '../../Data/animals';

const ListingCard = ({ animal, favorites, setFavorites }) => {
  
  const navigate=useNavigate()

   const isFaverite=favorites?.includes(animal._id)
   
  const toggleFavorite=()=>{
        
    // if(!setFavorites){
    //   return <h1>empty</h1>;
    // }
      if(isFaverite){
             setFavorites(favorites.filter((id)=> id !== animal._id))
         }else{
          setFavorites([...favorites,animal._id])
         }
  }
  return (
  <div className="bg-white border rounded-xl overflow-hidden shadow-sm hover:shadow-lg transition">

    <div className="relative w-full h-48">

      <img
        src={`http://localhost:5000${animal.image}`}
        alt={animal.title}
        className="w-full h-full object-cover"
      />

      <button
        onClick={toggleFavorite}
        className="absolute top-3 right-3 bg-white rounded-full w-10 h-10 shadow flex items-center justify-center text-xl"
      >
        {isFaverite ? "❤️" : "🤍"}
      </button>

    </div>

    <div className="p-4">

      <h3 className="text-xl font-bold text-gray-800">
        {animal.title}
      </h3>

      <p className="text-gray-600 mt-2">
        Category: {animal.category}
      </p>

      <p className="text-green-700 font-bold mt-2">
        Price: ₹{animal.price}
      </p>

      <p className="text-gray-600 mt-1">
        Location: {animal.location}
      </p>

      <button
        onClick={() => {
          navigate(`/details/${animal._id}`)
        }}
        className="mt-4 w-full bg-green-700 text-white py-2 rounded-lg hover:bg-green-800 transition"
      >
        View Details
      </button>

    </div>

  </div>
);
};

export default ListingCard;