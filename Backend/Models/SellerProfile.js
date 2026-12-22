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
            trim: true,
            minlength: 2,
            maxlength: 80
        },
        state: {
            type: String,
            trim: true,
            minlength: 2,
            maxlength: 80
        },
        pinCode: {
            type: String,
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
        businessImages: {
            type: [String],
            default: []
        },
        pendingBusinessChanges: {
            businessName: { type: String, trim: true, minlength: 2, maxlength: 100 },
            sellerType: { type: String, enum: ["individual", "farm", "business", "cooperative"] },
            farmAddress: { type: String, trim: true, minlength: 5, maxlength: 300 },
            locality: { type: String, trim: true, minlength: 2, maxlength: 100 },
            district: { type: String, trim: true, minlength: 2, maxlength: 80 },
            state: { type: String, trim: true, minlength: 2, maxlength: 80 },
            pinCode: { type: String, match: /^[1-9]\d{5}$/ },
            businessPhone: { type: String, match: /^\+91[6-9]\d{9}$/ },
            submittedAt: Date
        },
        businessReviewStatus: {
            type: String,
            enum: ["not_submitted", "pending", "approved", "rejected"],
            default: "not_submitted"
        },
        businessReviewSubmittedAt: {
            type: Date,
            default: null
        },
        businessReviewReviewedAt: {
            type: Date,
            default: null
        },
        businessReviewReviewedBy: {
            type: mongoose.Schema.Types.ObjectId,
            ref: "User",
            default: null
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
        },
        reviewedBy: {
            type: mongoose.Schema.Types.ObjectId,
            ref: "User",
            default: null
        }
    },
    { timestamps: true }
);

sellerProfileSchema.index({ status: 1, submittedAt: 1 });

export default mongoose.model("SellerProfile", sellerProfileSchema);
