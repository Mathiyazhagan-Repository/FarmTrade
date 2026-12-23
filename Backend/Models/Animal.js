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
    subcategory: {
        type: String,
        trim: true,
        maxlength: 80,
        default: ""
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
    priceUnit: {
        type: String,
        enum: ["animal", "pair", "kg", "lot"],
        default: "animal"
    },
    quantity: {
        type: Number,
        min: 1,
        max: 9999,
        validate: {
            validator: Number.isInteger,
            message: "Quantity must be a whole number."
        },
        default: 1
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
    pinCode: {
        type: String,
        trim: true,
        maxlength: 6,
        validate: {
            validator: (value) => !value || /^[1-9]\d{5}$/.test(value),
            message: "Enter a valid six-digit PIN code."
        },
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
        enum: ["draft", "pending", "approved", "rejected"],
        default: "approved"
    },
    archivedAt: {
        type: Date,
        default: null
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
    feedingDetails: {
        type: String,
        trim: true,
        maxlength: 1000,
        default: ""
    },
    additionalDetails: {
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
animalSchema.index({ seller: 1, archivedAt: 1, updatedAt: -1 });
animalSchema.index({ reviewStatus: 1, availability: 1, createdAt: -1 });
animalSchema.index({ isFeatured: 1, availability: 1, createdAt: -1 });
animalSchema.index(
    { title: "text", category: "text", breed: "text", location: "text", description: "text" },
    {
        name: "marketplace_keyword_search",
        weights: { title: 10, category: 8, breed: 6, location: 4, description: 1 }
    }
);
animalSchema.index({ availability: 1, price: 1, _id: 1 });
animalSchema.index({ availability: 1, ageMonths: 1, _id: 1 });
animalSchema.index({ category: 1, subcategory: 1, availability: 1 });

const Animal = mongoose.model("Animal", animalSchema);

export default Animal;