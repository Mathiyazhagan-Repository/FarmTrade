import mongoose from "mongoose";

const contactInquirySchema = new mongoose.Schema(
    {
        type: {
            type: String,
            enum: ["support", "seller"],
            required: true
        },
        name: {
            type: String,
            required: true,
            trim: true,
            maxlength: 80
        },
        email: {
            type: String,
            required: true,
            lowercase: true,
            trim: true,
            maxlength: 254
        },
        phone: {
            type: String,
            trim: true,
            maxlength: 20,
            default: ""
        },
        message: {
            type: String,
            required: true,
            trim: true,
            minlength: 10,
            maxlength: 2000
        },
        seller: {
            type: mongoose.Schema.Types.ObjectId,
            ref: "User",
            default: null
        },
        animal: {
            type: mongoose.Schema.Types.ObjectId,
            ref: "Animal",
            default: null
        },
        status: {
            type: String,
            enum: ["new", "in_review", "closed"],
            default: "new"
        }
    },
    { timestamps: true }
);

contactInquirySchema.index({ status: 1, createdAt: -1 });
contactInquirySchema.index({ seller: 1, status: 1, createdAt: -1 });
contactInquirySchema.index({ seller: 1, type: 1, createdAt: -1 });
contactInquirySchema.index({ seller: 1, type: 1, animal: 1 });

export default mongoose.model("ContactInquiry", contactInquirySchema);
