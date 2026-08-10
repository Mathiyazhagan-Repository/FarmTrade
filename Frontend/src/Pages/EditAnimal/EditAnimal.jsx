import React, { useEffect, useState } from 'react'
// import animals from '../../Data/animals'
import { useNavigate, useParams } from 'react-router-dom'
import api from '../../Services/api';
 
const EditAnimal = () => {
            const {id}=useParams();
            let nav=useNavigate()
            
            const fetchAnimal=async()=>{
              try{                
                  const aniData=await api.get(`/animals/${id}`);

                  setFormData(aniData.data.data)
              }catch(error){
                  console.log(error);                  
              }
            }
            useEffect(()=>{
                          if(id){
                            fetchAnimal();
                          }
            },[id])    
    // console.log(id);
    
    // const animal=animals.find((data)=>(data.id===Number(id)))

    // if(!animal){
    //     return <h2>Animal not Found</h2>
    // }

    const [formData, setFormData] = useState(null);

    const [updating, setUpdating] = useState(false);
    const [error, setError] = useState("");

    if (!formData) {
        return <h2 className="text-center mt-10">Loading...</h2>;
      }
      const{title,category,price,age,location,description,image}=formData

        const handleChange=(e)=>{
            let{name,value}=e.target
            setFormData({...formData,[name]:value})
        }
    
        const handleSubmit=async (e)=>{
          e.preventDefault()
          try{
                setUpdating(true);
                setError("");
                
            await api.put(`/animals/${id}`, formData)
            alert("Animal updated successfully");
            nav('/dashboard')
          }catch (error) {
              setError(error.response?.data?.message ||  "Unable to update animal.")
              alert("Update failed");
            }
            finally{
              setUpdating(false)
            }
         }

return (
<div className='max-w-2xl mx-auto bg-white shadow-lg rounded-xl p-8 mt-10'>
      <form action=""  className='max-w-2xl mx-auto bg-white shadow-lg rounded-lg p-8' onSubmit={handleSubmit} >
        <h1 className='text-3xl font-bold text-center text-green-700 mb-8'>🐄 Edit Animal</h1>
        <div>
          <label className=' block font-semibold mb-2' htmlFor="title">Animal Title</label>
          <input type="text" placeholder="Enter animal title" value={title} name="title" id="title" onChange={handleChange}
           className="w-full border rounded-lg p-3 focus:outline-none focus:ring-2 focus:ring-green-600"/> 
        </div>
        <div className="mb-5">
          <label className="block font-semibold mb-2">
            Category
          </label>

          <select
            name="category"
            value={category}
            onChange={handleChange}
            className="w-full border rounded-lg p-3"
          >
            <option value="Cow">Cow</option>
            <option value="Goat">Goat</option>
            <option value="Hen">Hen</option>
            <option value="Pig">Pig</option>
          </select>
        </div>
        <div>
            <label className=' block font-semibold mb-2' htmlFor="price">Price</label>
            <input type="number" value={price} name="price" id="price" onChange={handleChange}
            className="w-full border rounded-lg p-3 focus:outline-none focus:ring-2 focus:ring-green-600"/> 
        </div>
        <div>
          <label className=' block font-semibold mb-2' htmlFor="location">Location</label>
          <input type="text" value={location} name="location" id="location" onChange={handleChange}
          className="w-full border rounded-lg p-3 focus:outline-none focus:ring-2 focus:ring-green-600"/> 
        </div>
        {/* <div>
          <label className=' block font-semibold mb-2' htmlFor="seller">Seller</label>
          <input type="text" value={seller.name} readOnly name="sellerName" id="seller" onChange={handleChange}
          className="w-full border rounded-lg p-3 focus:outline-none focus:ring-2 focus:ring-green-600"/> 
        </div>
        <div>
          <label className=' block font-semibold mb-2' htmlFor="phone">Phone</label>
          <input type="number" value={seller.number} readOnly name="sellerPhone" id="phone" onChange={handleChange}
          className="w-full border rounded-lg p-3 focus:outline-none focus:ring-2 focus:ring-green-600"/> 
        </div> */}
        <div className="mb-5">
          <label className="block font-semibold mb-2">
            Age
          </label>

          <input
            type="text"
            name="age"
            value={age}
            onChange={handleChange}
            className="w-full border rounded-lg p-3 focus:outline-none focus:ring-2 focus:ring-green-600"
          />
        </div>
        <div>
          <label className=' block font-semibold mb-2' htmlFor="description">Description</label>
          <textarea name="description" value={description} id="description" onChange={handleChange}
          className="w-full border rounded-lg p-3 focus:outline-none focus:ring-2 focus:ring-green-600"></textarea> 
        </div>
        {/* <div>
          <label className=' block font-semibold mb-2' htmlFor="image">Current Image</label>
          <input type="text" name="image" value={image} id="image" onChange={handleChange}
          className="w-full border rounded-lg p-3 focus:outline-none focus:ring-2 focus:ring-green-600"/> 
        </div> */}
        <div className="mb-5">
          <p className="font-semibold mb-2">
            Current Image
          </p>

          <img
            src={`http://localhost:5000${image}`}
            alt={title}
            className="w-full h-48 object-cover rounded-lg"
          />
        </div>
        <div className='flex gap-4'>
            <button type='submit' className='flex-1 bg-green-700 py-3 text-white rounded-lg disabled:opacity-50 hover:bg-green-800'>{updating ? "Updating..." : "Update Animal"}</button>        
            <button type='button' onClick={()=>{nav('/dashboard')}} className='flex-1 bg-red-700 py-3 text-white rounded-lg hover:bg-red-800 transition'>Cancel</button>        
        </div>
       </form>
    </div>

  )
}

export default EditAnimal
