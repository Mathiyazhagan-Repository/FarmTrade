import React, { useState } from 'react'
import api from '../../Services/api';
import { useNavigate } from 'react-router-dom';

const ListAnimal = () => {
  const nav=useNavigate();
  const [formData, setFormData] = useState({
    title: "",
    category: "",
    age: "",
    price: "",
    location: "",
    description: "",
    image: null,
  });

  const [submitting,setSubmitting]=useState(false);
  const [error,setError]=useState("")

  const { title, category, age, price, location, description, image } = formData ;

  const handleChange = (e) => {

    let { name, value, files } = e.target

    setFormData({ ...formData, [name]: name === 'image' ? files[0] : value }) 
  } 

  const handleSubmit = async (e) => {
    e.preventDefault();
    try {
        setSubmitting(true)
        setError("")
        const data= new FormData();
      
        data.append('title',title);
        data.append('category',category);
        data.append('age',age)
        data.append('price',price)
        data.append('location',location)
        data.append('description',description)
        data.append('image',image)

      const res= await api.post(`/animals`, data);      
      alert('Added successfully')
      nav('/browse')
    } catch (error) {
      console.log(error);
      setError(error.response?.data?.message ||  "Unable to add animal. Please try again."
      )
    }finally{
      setSubmitting(false)
    }
  }
  return (
    <div className='max-w-2xl mx-auto bg-white shadow-lg rounded-xl p-8 mt-10'>
      <form action="" className='space-y-5' onSubmit={handleSubmit} >
        <h2 className='text-3xl font-bold text-center text-green-700 mb-8'>🐄 List Your Animal</h2>
        <div>
          <label className=' block font-semibold mb-2' htmlFor="title">Animal Title</label>
          <input required type="text" placeholder="Enter animal title" value={title} name="title" id="title" onChange={handleChange}
            className="w-full border rounded-lg p-3 focus:outline-none focus:ring-2 focus:ring-green-600" />
        </div>
        <div>
          <label htmlFor="Category" className='font-bold'>Category</label>
          <select required value={category} onChange={handleChange} name='category' className='w-full border rounded-lg p-4'>
            <option value="">Select Category</option>
            <option value="Cow">Cow</option>
            <option value="Goat">Goat</option>
            <option value="Hen">Hen</option>
            <option value="Pig">Pig</option>
          </select>
          {/* <label className=' block font-semibold mb-2' htmlFor="category">Category</label>
          <input type="text" value={category} name="category" id="category" onChange={handleChange}
          className="w-full border rounded-lg p-3 focus:outline-none focus:ring-2 focus:ring-green-600"/>  */}
        </div>
        <div>
          <label className=' block font-semibold mb-2' htmlFor="age">Age</label>
          <input required type="text" value={age} name="age" id="age" onChange={handleChange}
            className="w-full border rounded-lg p-3 focus:outline-none focus:ring-2 focus:ring-green-600" />
        </div>
        <div>
          <label className=' block font-semibold mb-2' htmlFor="price">Price</label>
          <input required type="number" value={price} name="price" id="price" onChange={handleChange}
            className="w-full border rounded-lg p-3 focus:outline-none focus:ring-2 focus:ring-green-600" />
        </div>
        <div>
          <label className=' block font-semibold mb-2' htmlFor="location">Location</label>
          <input required type="text" value={location} name="location" id="location" onChange={handleChange}
            className="w-full border rounded-lg p-3 focus:outline-none focus:ring-2 focus:ring-green-600" />
        </div>
        {/* <div>
          <label className=' block font-semibold mb-2' htmlFor="seller">Seller</label>
          <input type="text" value={ sellerName} name="sellerName" id="seller" onChange={handleChange}
          className="w-full border rounded-lg p-3 focus:outline-none focus:ring-2 focus:ring-green-600"/> 
        </div>
        <div>
          <label className=' block font-semibold mb-2' htmlFor="phone">Phone</label>
          <input type="number" value={ sellerPhone} name="sellerPhone" id="phone" onChange={handleChange}
          className="w-full border rounded-lg p-3 focus:outline-none focus:ring-2 focus:ring-green-600"/> 
        </div> */}
        <div>
          <label className=' block font-semibold mb-2' htmlFor="description">Description</label>
          <textarea required name="description" value={description} id="description" onChange={handleChange}
            className="w-full border rounded-lg p-3 focus:outline-none focus:ring-2 focus:ring-green-600"></textarea>
        </div>
        <div>
          <label className=' block font-semibold mb-2' htmlFor="image">Image</label>
          <input required type="file" name="image" id="image" accept='image/*' onChange={handleChange}
            className="w-full border rounded-lg p-3 focus:outline-none focus:ring-2 focus:ring-green-600" />
        </div>
        {
          error && <p className='text-red-600 text-center mb-4'>{error}</p>
        }
        <button className='w-full bg-green-700 py-3 text-white rounded-lg hover:bg-green-800 transition'>{submitting ? "Adding Animal..." : "Add Animal"}</button>
      </form>
    </div>
  )
}

export default ListAnimal
