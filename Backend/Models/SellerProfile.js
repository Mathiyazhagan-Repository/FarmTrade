import mongoose from "mongoose";

const sellerProfileSchema = new mongoose.Schema(
    {
        userId: {
            type: mongoose.Schema.Types.ObjectId,
            ref: "User",
            required: true,
            unique: true
        },
        businessName: {
            type: String,
            required: true,
            trim: true,
            minlength: 2,
            maxlength: 100
        },
        sellerType: {
            type: String,
            required: true,
            enum: ["individual", "farm", "business", "cooperative"]
        },
        farmAddress: {
            type: String,
            required: true,
            trim: true,
            minlength: 5,
            maxlength: 300
        },
        locality: {
            type: String,
            required: true,
            trim: true,
            minlength: 2,
            maxlength: 100
        },
        district: {
            type: String,
            required: true,
            trim: true,
            minlength: 2,
            maxlength: 80
        },
        state: {
            type: String,
            required: true,
            trim: true,
            minlength: 2,
            maxlength: 80
        },
        pinCode: {
            type: String,
            required: true,
            match: /^[1-9]\d{5}$/
        },
        businessPhone: {
            type: String,
            required: true,
            match: /^\+91[6-9]\d{9}$/
        },
        description: {
            type: String,
            trim: true,
            maxlength: 1000,
            default: ""
        },
        livestockSpecializations: {
            type: [String],
            default: []
        },
        yearsExperience: {
            type: Number,
            min: 0,
            max: 80,
            default: null
        },
        status: {
            type: String,
            enum: ["pending_verification", "active", "rejected", "suspended"],
            default: "pending_verification",
            required: true
        },
        submittedAt: {
            type: Date,
            required: true,
            default: Date.now
        },
        reviewedAt: {
            type: Date,
            default: null
        }
    },
    { timestamps: true }
);

sellerProfileSchema.index({ status: 1, submittedAt: 1 });

export default mongoose.model("SellerProfile", sellerProfileSchema);
