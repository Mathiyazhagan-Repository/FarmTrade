import mongoose from "mongoose";

const animalSchema = new mongoose.Schema({
    title: {
        type: String,
        required: true,
        trim: true,
        maxlength: 120
    },
    category: {
        type: String,
        required: true,
        trim: true,
        maxlength: 80
    },
    breed: {
        type: String,
        trim: true,
        maxlength: 100,
        default: ""
    },
    color: {
        type: String,
        trim: true,
        maxlength: 80,
        default: ""
    },
    price: {
        type: Number,
        required: true,
        min: 1
    },
    priceNegotiable: {
        type: Boolean,
        default: false
    },
    location: {
        type: String,
        required: true,
        trim: true,
        maxlength: 120
    },
    state: {
        type: String,
        trim: true,
        maxlength: 80,
        default: ""
    },
    district: {
        type: String,
        trim: true,
        maxlength: 80,
        default: ""
    },
    cityOrVillage: {
        type: String,
        trim: true,
        maxlength: 100,
        default: ""
    },
    pickupLocation: {
        type: String,
        trim: true,
        maxlength: 200,
        default: ""
    },
    age: {
        type: String,
        required: true,
        trim: true,
        maxlength: 50
    },
    ageMonths: {
        type: Number,
        min: 0,
        default: null
    },
    gender: {
        type: String,
        enum: ["male", "female", "pair", "unspecified"],
        default: "unspecified"
    },
    weightKg: {
        type: Number,
        min: 0,
        default: null
    },
    availability: {
        type: String,
        enum: ["available", "reserved", "sold", "inactive"],
        default: "available"
    },
    reviewStatus: {
        type: String,
        enum: ["pending", "approved", "rejected"],
        default: "approved"
    },
    description: {
        type: String,
        trim: true,
        maxlength: 2000,
        default: ""
    },
    healthDetails: {
        type: String,
        trim: true,
        maxlength: 1000,
        default: ""
    },
    vaccinationDetails: {
        type: String,
        trim: true,
        maxlength: 1000,
        default: ""
    },
    image: {
        type: String,
        required: true
    },
    images: {
        type: [String],
        default: []
    },
    seller: {
        type: mongoose.Schema.Types.ObjectId,
        ref: "User",
        default: null
    },
    isFeatured: {
        type: Boolean,
        default: false
    }
}, { timestamps: true });

animalSchema.index({ availability: 1, createdAt: -1 });
animalSchema.index({ category: 1, availability: 1 });
animalSchema.index({ seller: 1, availability: 1 });
animalSchema.index({ seller: 1, createdAt: -1 });
animalSchema.index({ reviewStatus: 1, availability: 1, createdAt: -1 });
animalSchema.index({ isFeatured: 1, availability: 1, createdAt: -1 });

const Animal = mongoose.model("Animal", animalSchema);

export default Animal;