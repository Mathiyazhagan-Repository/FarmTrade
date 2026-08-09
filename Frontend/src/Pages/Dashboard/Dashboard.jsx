import React, { useEffect, useState } from 'react'
// import animalsData from '../../Data/animals'
import { useNavigate, useParams } from 'react-router-dom'
import api from '../../Services/api'


const Dashboard = ({ favorites }) => {
  const nav = useNavigate();
  const [myAnimals, setMyAnimals] = useState([]);

  useEffect(() => {
    fetchAnimals()
  }, [])

  const fetchAnimals = async () => {
    try {
      const animalsData = await api.get('/animals');
      setMyAnimals(animalsData.data.data)
    } catch (error) {
      console.log(error);

    }
  }
  const [showModele, setShowModele] = useState(false);
  const [selectedAnimal, setSelectedAnimal] = useState(null);
    
  const handleDelete = async () => {

    try{
        await api.delete(`/animals/${selectedAnimal._id}`)
        setMyAnimals(myAnimals.filter(data=>data._id!== selectedAnimal._id))
        alert('Deleted Successfully')
    }catch(error){
      console.log(error);
      alert('Delete Failed')
    }

    setShowModele(false);
    setSelectedAnimal(null);
  }

  const role=localStorage.getItem('role')
  return (
    <>
      <div className='max-w-6xl mx-auto p-8'>
        <h3 className='text-3xl font-bold text-green-700 mb-8'>
          📊 Dashboard
        </h3>
      {
        role === "admin" && <div className='border rounded-lg mb-7 p-6 hover:bg-green-700 hover:text-white'>
          <button onClick={()=>{nav('/list-animal')}} className='w-full text-2xl'>➕ Add New Animal</button>
        </div>  
      }
        <div className='grid grid-cols-1 md:grid-cols-2 gap-6'>
          <div className='border bg-white shadow-md rounded-xl p-6'>
            <h3 className='text-center text-2xl'>🐄</h3>
            <h3 className='text-lg font-semibold mt-3'>Total Listings</h3>
            <p className='text-3xl font-bold text-green-700 mt-2'>{myAnimals.length}</p>
          </div>
          <div className='border bg-white shadow-md rounded-xl p-6'>
            <h3 className='text-center text-2xl'>❤️</h3>
            <h3 className='text-lg font-semibold mt-3'>Favorites</h3>
            <p className='text-3xl font-bold text-green-700 mt-2'>{favorites.length}</p>
          </div>
        </div>

        <h3 className='text-2xl font-bold mt-10 mb-5'>My Listings</h3>
        <div className='grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-5'>
          {
            myAnimals.length === 0 ? <p className='text-center text-gray-500'>No listings found</p> :
              myAnimals.map((data) => (
                <div key={data._id} className='border bg-white rounded-lg p-5 hover:shadow-lg transition'>
                  <img src={`http://localhost:5000${data.image}`} alt={data.title} className="w-full h-43 object-cover rounded-lg"/>
                  <h3 className='text-xl font bold mt-3'> {data.title}</h3>
                  <p className='mt-3 text-gray-600'>Category: {data.category}</p>
                  <p className='text-gray-600'>Location: {data.location}</p>
                  <p className='text-green-700 font-bold mt-2'>Price: ₹ {data.price}</p>
                  {
                    role === "admin" &&    <div className='flex gap-3 mt-5'>
                    <button onClick={() => { nav(`/editAnimal/${data._id}`) }} className='flex-1 bg-blue-600 text-white py-2 rounded-lg hover:bg-blue-800 transition'>✏️ Edit</button>
                    <button onClick={() => { setShowModele(true); setSelectedAnimal(data) }} className='flex-1 bg-blue-600 text-white py-2 rounded-lg hover:bg-blue-800 transition'>🗑 Delete</button>
                  </div>
                  }
                </div>
              ))
          }
        </div>
        {
          showModele && (
            <div className='fixed inset-0 bg-black/50 flex justify-center items-center'>
              <div className='bg-white rounded-lg p-5 w-96'>
                <p>Are you sure you want to delete</p>
                <p>
                  <span className='font-bold' >" {selectedAnimal?.title} " ?</span>
                </p>
                <div className='flex gap-3 mt-5'>
                  <button className='bg-gray-500 text-white rounded-lg p-2 flex-1 hover:bg-gray-600' type='button' onClick={() => { setShowModele(false); setSelectedAnimal(null) }}> Cancle </button>
                  <button onClick={handleDelete} className='bg-red-500 text-white rounded-lg p-2 flex-1 hover:bg-red-600' type='button'>Delete</button>
                </div>
              </div>
            </div>
          )
        }
      </div>
    </>
  )
}

export default Dashboard
