import React, { useEffect, useState } from 'react'
import { useNavigate, useParams } from 'react-router-dom'
import api from '../../Services/api'

const AnimalDetails = () => {
  const { id } = useParams()
  const nav = useNavigate()

  const [animal,setAnimal]=useState(null);
  const [error, setError] = useState("");

  useEffect(()=>{
    fetchAnimal();
  },[id])

  const fetchAnimal=async()=>{
    try{
      const res=await api.get(`/animals/${id}`)
      setAnimal(res.data.data)
    }catch(error){
      console.log(error);
      setError("Animal not found")
    }
  }
      if(error){
        return (
          <div className='text-center mt-10'>
            <h2 className='text-2xl font-bold text-red-600'>{error}</h2>

            <button onClick={()=>(nav('/browse'))}
              className=' cursor-pointer mt-4 bg-green-700 text-white px-6 py-2 rounded-lg'
              >
              Back to Browse
            </button> 
          </div>
        )
      }
    
      if (!animal) {
        return <h2 className="text-center mt-10">Loading...</h2>;
    }

return (
  <div className="max-w-5xl mx-auto px-4 py-8">

    <div className="bg-white rounded-xl overflow-hidden shadow-md border border-gray-200">

      <img
        src={`${import.meta.env.VITE_API_URL}${animal.image}`}
        alt={animal.title}
        className="w-full h-86 object-cover"
      />

      <div className="p-6">

        <h1 className="text-3xl font-bold text-gray-800">
          {animal.title}
        </h1>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 mt-6">

          <div>
            <p className="text-gray-500">Category</p>
            <p className="font-semibold text-gray-800">
              {animal.category}
            </p>
          </div>

          <div>
            <p className="text-gray-500">Price</p>
            <p className="font-bold text-green-700">
              ₹ {animal.price}
            </p>
          </div>

          <div>
            <p className="text-gray-500">Age</p>
            <p className="font-semibold text-gray-800">
              {animal.age}
            </p>
          </div>

          <div>
            <p className="text-gray-500">Location</p>
            <p className="font-semibold text-gray-800">
              {animal.location}
            </p>
          </div>

        </div>

        <div className="mt-6">

          <h2 className="text-xl font-bold text-gray-800">
            Description
          </h2>

          <p className="text-gray-600 mt-2 leading-relaxed">
            {animal.description}
          </p>

        </div>

        <button
          onClick={() => nav('/browse')}
          className="mt-8 px-6 py-3 bg-green-700 text-white rounded-lg hover:bg-green-800 transition"
        >
          ← Back to Browse
        </button>

      </div>

    </div>

  </div>
);
}
export default AnimalDetails