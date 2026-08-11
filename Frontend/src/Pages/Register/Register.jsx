import React from 'react'
import { useState } from 'react'
import { useNavigate } from 'react-router-dom'
import api from '../../Services/api'

const Register = () => {
  const nav=useNavigate()
  const [formData, setFormData] = useState({
    name: "",
    email: "",
    phone: "",
    password: "",
    confirmPassword: "",
  })

  const [error, setError] = useState("");

  const{name,email,phone,password,confirmPassword}=formData;

  const handleChange = (e) => {
    const { name, value } = e.target
    setFormData({ ...formData, [name]: value })
  }
  const handleSubmit = async(e) => {
    e.preventDefault();
    console.log(formData);
        if(password!==confirmPassword)
          {
            alert('Passwords do not match')
            return;
          }
    try{
      setError("")
      await api.post('/api/auth/register',formData)
      alert('Register Successfully')
      nav('/login')
    }catch(error){
      console.log(error);
      setError(error.response?.data?.message ||"Unable to register. Please try again."
    ); 
    }
  }
  return (
    <div className='max-w-2xl mx-auto bg-white shadow-lg rounded-lg p-8 mt-10'>
      <h1 className='font-bold text-3xl text-center mb-8'>🌾 Register</h1>
      <form action="" onSubmit={handleSubmit}>
        <div className="">
          <label htmlFor="name">Name</label>
          <input value={name} required
          className='border mb-5 w-full rounded-lg p-3 focus:outline-none focus:ring-2 focus:ring-green-600' onChange={handleChange} type="text" name="name" id="name" />
        </div>
        <div className="">
          <label htmlFor="email">Email</label>
          <input value={email} required
          className='border mb-5 w-full rounded-lg p-3 focus:outline-none focus:ring-2 focus:ring-green-600' onChange={handleChange} type="email" name="email" id="email" />
        </div>
        <div className="">
          <label htmlFor="phone">Phone</label>
          <input value={phone} required
          className='border mb-5 w-full rounded-lg p-3 focus:outline-none focus:ring-2 focus:ring-green-600' onChange={handleChange} type="number" name="phone" id="phone" />
        </div>
        <div className="">
          <label htmlFor="password">Password</label>
          <input value={password} required minLength={6}
          className='border mb-5 w-full rounded-lg p-3 focus:outline-none focus:ring-2 focus:ring-green-600' onChange={handleChange} type="password" name="password" id="password" />
        </div>
        <div className="">
          <label htmlFor="confirmPassword">ConfirmPassword</label>
          <input value={confirmPassword} required minLength={6}
          className='border mb-5 w-full rounded-lg p-3 focus:outline-none focus:ring-2 focus:ring-green-600' onChange={handleChange} type="password" name="confirmPassword" id="confirmPassword" />
        </div>
        {
          error && <p className='text-red-600 text-center mb-4'>{error}</p>
        }
        <div className="">
          <button type='submit'
          className='w-full  border mt-6 p-3 rounded-lg bg-green-700 text-white py-3 shadow-lg hover:bg-green-800 transition'>Register</button>
        </div>
        <div className="">
          <button type='button' onClick={()=>{nav('/login')}}
          className='w-full mt-4'>"Already have an account? Login"</button>
        </div>
      </form>

    </div>
  )
}

export default Register
