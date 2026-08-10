import React, { useEffect, useState } from 'react'
import api from '../../Services/api';
import ListingCard from '../../Components/ListingCard/ListingCard';

const Browse = ({ favorites, setFavorites }) => {

  const [animals, setAnimals] = useState([]);
  const [search, setSearch] = useState('');
  const [category, setCategory] = useState("All");

  const [loading, setLoading]= useState(true);
  const [error,setError] =useState("");

  console.log(category);
  
  useEffect(() => {
    fetchAnimals();
  }, [])

  const fetchAnimals = async () => {
    try {
      setLoading(true);
      setError("");

      const res = await api.get('/animals')
      setAnimals(res.data.data)
    } catch (error) {
      console.log(error);
      setError("Unable to load animals. Please try again.")
    }finally{
      setLoading(false)
    }
  }

    if(loading){
      return (
        <div className='text-center mt-10'>
            <p className='text-lg text-gray-500'> 
              Loading animals...
            </p>
        </div>
      )
    }

    if (error) {
      return (
        <div className="text-center mt-10">
          <p className="text-lg text-red-600">
            {error}
          </p>

          <button
            onClick={fetchAnimals}
            className="mt-4 bg-green-700 text-white px-6 py-2 rounded-lg hover:bg-green-800"
          >
            Try Again
          </button>
        </div>
      );
    }
  const filteredAnimals=animals.filter(data=>{
    const selectedCategory= category==='All' || data.category===category;
    const searchedAnimal= data.title.toLowerCase().includes(search.toLowerCase())
    return selectedCategory && searchedAnimal;
  })
  return (
    <div className='p-8'>
      <div className='max-w-7xl mx-auto px-4 py-8'>
        <h2 className='text-3xl font-bold text-center text-gray-800 mb-6'>Browse Animals</h2>
      <input type="text" name="" value={search} onChange={(e) => setSearch(e.target.value)} id="" placeholder='Search animals...' className='border p-2 w-full rounded mb-4' />
      <select name="" value={category} onChange={(e) => setCategory(e.target.value)} className='border p-2 rounded mb-8' id="">
        <option>All</option>
        <option>Cow</option>
        <option>Goat</option>
        <option>Hen</option>
        <option>Pig</option>
      </select>
      </div>

      {
        filteredAnimals.length===0? (  
            <div className="text-center py-12">
              <p className="text-xl text-gray-500">
                😔 No animals found
              </p>

              <p className="text-gray-400 mt-2">
                Try another search or category.
              </p>
            </div>
            ) 
            :      
            <div className='grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6'>
                {
                  filteredAnimals.map((data) => (
                    <ListingCard key={data._id} animal={data} favorites={favorites} setFavorites={setFavorites}>

                    </ListingCard>
                  ))
                }
            </div>
      }
    </div>
  )
}

export default Browse



















