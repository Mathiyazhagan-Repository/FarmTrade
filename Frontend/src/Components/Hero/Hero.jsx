import React from 'react'
import { useNavigate } from 'react-router-dom';

const Hero = () => {

  const nav=useNavigate();
  return (
    <section className='bg-green-50 py-20 px-8 text-center'>
      <h1 className='text-5xl font-bold text-green-800'>Your Trusted Digital Livestock Marketplace</h1>

      <p className='mt-6 text-lg text-gray-700 max-w-2xl mx-auto'>
        Buy and sell healthy cows, goats, hens and pigs with trusted farmers across India.
      </p>

      <button onClick={()=>{nav('browse')}} className=' cursor-pointer mt-8 bg-green-700 text-white px-8 py-3 rounded-lg hover:bg-green-800 transition'>Start Trading</button>
    </section>
  );
};

export default Hero;