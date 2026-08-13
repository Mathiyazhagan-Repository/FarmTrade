import React from 'react'
import { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import api from '../../Services/api';
import {Eye, EyeOff} from 'lucide-react'


const Login = () => {
  
  const nav=useNavigate()

  const [formData, setFormData] = useState({
                                          email: "",
                                          password: "",
                                        });
  const [showPassword,setShowPassword]=useState(false)
  const [error,setError]=useState("")
const{email,password}=formData

const handleChange = (e) => {
  const { name, value } = e.target;

  setFormData({...formData,[name]: value,});
};

const handleSubmit =async (e) => {
  e.preventDefault();
try{
    setError("")
    const res= await api.post('/api/auth/login',formData)
    
    localStorage.setItem("token",res.data.token)
    localStorage.setItem("role",res.data.role)
    localStorage.setItem("name",res.data.name)
    alert('Login Successfully')
    nav('/')
}catch(error){
  console.log(error);
  setError(error.response?.data?.message || "Unable to login. Please try again.")
}
};
  return (
    <div className='max-w-2xl mx-auto bg-white shadow-lg rounded-lg p-8'>
      <h1 className='font-bold text-3xl text-center mt-6 mb-8'>Login Form</h1>
      <form action="" onSubmit={handleSubmit}>
        <div className="">
          <label htmlFor="email">Email</label>
          <input type="email"
          className='border w-full mb-5 rounded-lg p-3 focus:outline-none focus:ring-2 focus:ring-green-600' value={email} name="email" id="email" onChange={handleChange}/>
        </div>
        <div className="relative">
          <label htmlFor="password">Password</label>
          <input type={showPassword ? "text" : 'password'}
          className='border w-full mb-5 rounded-lg p-3 focus:outline-none focus:ring-2 focus:ring-green-600' value={password} name="password" id="password" onChange={handleChange}/>
          <button onClick={()=>{setShowPassword(!showPassword)}}
            className='absolute right-5 top-9'>{showPassword ? <Eye size={20}/>: <EyeOff size={20}/>}</button>
        </div>
        {
          error && <p className='text-red-600 text-center mb-4'>{error}</p>
        }
        <div className="">
          <button type="submit"
          className='w-full border mt-6 p-3 rounded-lg bg-green-700 py-4 text-white shadow-lg hover:bg-green-800 transition'>Login</button>
        </div>
        <div className="">
          <button type='button' onClick={()=>{nav('/register')}}
          className='w-full mt-4'>"Doesn't have an account? Register"</button>
        </div>
      </form>
    </div>
  )
}

export default Login
