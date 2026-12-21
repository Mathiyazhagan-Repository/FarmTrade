import mongoose from "mongoose";

const sellerApplicationSchema = new mongoose.Schema(
    {
        businessName: {
            type: String,
            trim: true,
            maxlength: 100
        },
        phone: {
            type: String,
            trim: true
        },
        location: {
            type: String,
            trim: true,
            maxlength: 120
        },
        address: {
            type: String,
            trim: true,
            maxlength: 300
        },
        description: {
            type: String,
            trim: true,
            maxlength: 1000
        },
        status: {
            type: String,
            enum: ["pending", "approved", "rejected"],
            default: "pending"
        },
        submittedAt: Date,
        reviewedAt: Date,
        reviewedBy: {
            type: mongoose.Schema.Types.ObjectId,
            ref: "User"
        }
    },
    { _id: false }
);

const userSchema = new mongoose.Schema(
    {
        name: {
            type: String,
            required: true,
            trim: true,
            minlength: 2,
            maxlength: 80
        },

        email: {
            type: String,
            required: true,
            unique: true,
            lowercase: true,
            trim: true,
            maxlength: 254,
            match: /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/
        },

        phone: {
            type: String,
            trim: true,
            match: /^\+91[6-9]\d{9}$/,
            default: ""
        },

        profileImage: {
            type: String,
            default: ""
        },

        password: {
            type: String,
            required: true,
            minlength: 8
        },

        role: {
            type: String,
            enum: ["user", "admin", "seller"],
            default: "user"
        },

        sellerApplication: {
            type: sellerApplicationSchema,
            default: undefined
        }
    },
    {
        timestamps: true
    }
);

export default mongoose.model("User", userSchema);