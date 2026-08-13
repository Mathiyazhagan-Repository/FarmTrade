import React from 'react'
import { useState } from 'react'
import { useNavigate } from 'react-router-dom'
import api from '../../Services/api'
import {Eye, EyeOff} from 'lucide-react'

const Register = () => {
  const nav=useNavigate()
  const [formData, setFormData] = useState({
    name: "",
    email: "",
    phone: "",
    password: "",
    confirmPassword: "",
  })

  const [showPassword,setShowPassword]=useState(false)
  const [showConsfirmPassword,setShowConfirmPassword]=useState(false)


  const [error, setError] = useState("");

  const{name,email,phone,password,confirmPassword}=formData;

  const handleChange = (e) => {
    const { name, value } = e.target
    setFormData({ ...formData, [name]: value })
  }
  const handleSubmit = async(e) => {
    e.preventDefault();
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
        <div className="relative">
          <label htmlFor="password">Password</label>
          <input type={showPassword ? "text" : 'password'}
          value={password}
          required minLength={6}
          className='border mb-5 w-full rounded-lg p-3 focus:outline-none focus:ring-2 focus:ring-green-600' onChange={handleChange} name="password" id="password" />
          <button onClick={()=>{setShowPassword(!showPassword)}}
            className='absolute right-5 top-9'>{showPassword ? <Eye size={20}/>: <EyeOff size={20}/>}</button>
        </div>
        <div className="relative">
          <label htmlFor="confirmPassword">ConfirmPassword</label>
          <input type={showConsfirmPassword ? "text" : 'password'}
          value={confirmPassword}
          required minLength={6}
          className='border mb-5 w-full rounded-lg p-3 focus:outline-none focus:ring-2 focus:ring-green-600' onChange={handleChange} name="confirmPassword" id="confirmPassword" />
          <button onClick={()=>{setShowConfirmPassword(!showConsfirmPassword)}}
            className='absolute right-5 top-9'>{showConsfirmPassword ? <Eye size={20}/>: <EyeOff size={20}/>}</button>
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
