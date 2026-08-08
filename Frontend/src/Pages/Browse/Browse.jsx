import React, { useEffect, useState } from 'react'
import api from '../../Services/api';
import ListingCard from '../../Components/ListingCard/ListingCard';

const Browse = ({ favorites, setFavorites }) => {

  const [animals, setAnimals] = useState([]);
  const [search, setSearch] = useState('');
  const [category, setCategory] = useState("All");

  useEffect(() => {
    fetchAnimals();
  }, [])

  const fetchAnimals = async () => {
    try {
      const res = await api.get('/animals')
      setAnimals(res.data.data)
    } catch (error) {
      console.log(error);

    }
  }
  return (
    <div className='p-8'>
      <h2 className='text-3xl font-bold text-center mb-8'>Browse Animals</h2>
      <input type="text" name="" value={search} onChange={(e) => setSearch(e.target.value)} id="" placeholder='Search animals...' className='border p-2 w-full rounded mb-4' />

      <select name="" value={category} onChange={(e) => setCategory(e.target.value)} className='border p-2 rounded mb-8' id="">
        <option>All</option>
        <option>Cow</option>
        <option>Goat</option>
        <option>Hen</option>
        <option>Pig</option>
      </select>
      <div className='grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6'>
        {
          animals.map((data) => (
            <ListingCard key={data._id} animal={data} favorites={favorites} setFavorites={setFavorites}>

            </ListingCard>
          ))
        }
      </div>
    </div>
  )
}

export default Browse



















