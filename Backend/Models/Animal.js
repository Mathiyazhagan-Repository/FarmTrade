import mongoose from "mongoose";

const animalSchema = new mongoose.Schema({

    title: {
        type: String,
        required: true,
        trim: true
    },
    category: {
        type: String,
        required: true,
        enum:['Cow','Goat','Hen',"Pig"],
    },
    price: {
        type: Number,
        required: true,
        min:1
    },
    location: {
        type: String,
        required: true
    },
    age: {
        type: String,
        required: true
    },
    description: {
        type: String,
        maxlength:500
    },
    image:{
        type: String,
        required: true
    }
});
const Animal = mongoose.model('Animal', animalSchema);

export default Animal;