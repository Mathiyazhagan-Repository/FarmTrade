import dns from 'dns';
dns.setServers(['8.8.8.8']);
import mongoose from "mongoose";
 
// console.log(process.env.MONGO_URI);

const connectDB= async ()=>{
    try{
        await mongoose.connect(process.env.MONGO_URI);
        console.log("✅ MongoDB Connected");
   }catch(error){
        console.log("❌ MongoDB Connection Failed");
        console.log(error.message);
        console.log(error);
   }
}
export default connectDB;