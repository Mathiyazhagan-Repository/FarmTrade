import React, { useEffect, useState } from 'react'
import { useNavigate, useParams } from 'react-router-dom'
// import animals from '../../Data/animals'
// import ListingCard from '../../Components/ListingCard/ListingCard'
import api from '../../Services/api'

const AnimalDetails = () => {
  const { id } = useParams()
  const nav = useNavigate()


  // const animal = animals.find((data) => (data.id === Number(id)))
  
  //   const relatedAnimals = animals.filter((rela) => (animal.category === rela.category && animal.id !== rela.id))
  // if (!relatedAnimals) {
  //   return <h3> No related animals found.</h3>
  // }

  const [animal,setAnimal]=useState(null);
  // const [relatedAnimals,setRelatedAnimals]=useState([]);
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
      if (!animal) {
        return <h2 className="text-center mt-10">Loading...</h2>;
    }

      if(error){
        return (
          <div className='text-center mt-10'>
            <h2 className='text-2xl font-bold text-red-600'>{error}</h2>

            <button onClick={()=>('/browse')}
              className='mt-4 bg-green-700 text-white px-6 py-2 rounded-lg'
              >
              Back to Browse
            </button> 
          </div>
        )
      }

  return (
    <div className='bg-white rounded-xl shadow-lg p-8 max-w-2xl mx-auto'>
      {/* <h2 className='text-center text-5xl'>{animal.image}</h2> */}
      <img src={`http://localhost:5000${animal.image}` } alt={animal.title} className='w-full h-80 object-cover rounded-lg'/>
      <h3><span className='mt-4 text-3xl font-bold text-center'>{animal.title}</span></h3>
      <p ><span className='font-semibold'>Catgory : {animal.category}</span> </p>
      <p><span className='font-semibold'>Price   : ₹ {animal.price}</span> </p>
      <p ><span className='font-semibold'>Location   : {animal.location}</span> </p>
      <p className='mt-5'><span className='font-semibold'>Description:</span>
        {" "}
        {animal.description}
      </p>
      {/* <p className='mt-3'><span className='font-semibold'>Seller:</span>
        {" "}
        {animal.seller.name}
      </p>
      <p className='mt-3'><span className='font-semibold'>Number:</span>
        {" "}
        {animal.seller.number}
      </p> */}
      {/* <a href={`tel:${animal.seller.number}`} className='block text-center w-full mt-6 bg-green-700 text-white py-3 rounded-lg hover:bg-green-800 transition'>
        Contact Seller
      </a> */}

      <button onClick={() => { nav('/browse') }} className='mt-2 px-6 py-2 border border-green-700 text-green-700 rounded-lg hover:bg-green-700 hover:text-white transition'>← Back </button>
      {/* <h3 className='text-2xl font-bold mt-10 mb-4'>Ralated Animals</h3>

      <div className='grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-6'>
        {relatedAnimals.length === 0 ? <h3 className='text-gray-700'>animal not found </h3>
          : relatedAnimals.map((data) => (
            <ListingCard key={data.id} animal={data} ></ListingCard>
          ))
        }
      </div> */}
    </div>
  )
}

export default AnimalDetails
