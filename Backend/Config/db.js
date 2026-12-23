import mongoose from "mongoose";

const connectDB = async () => {
   if (!process.env.MONGO_URI) {
       throw new Error("MONGO_URI is required to connect to the database.");
   }

   await mongoose.connect(process.env.MONGO_URI, {
       serverSelectionTimeoutMS: 15000
   });
   console.log("MongoDB connected.");
};

export default connectDB;