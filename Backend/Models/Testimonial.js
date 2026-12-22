import mongoose from "mongoose";

const testimonialSchema = new mongoose.Schema(
    {
        name: {
            type: String,
            required: true,
            trim: true,
            maxlength: 80
        },
        role: {
            type: String,
            enum: ["buyer", "seller"],
            required: true
        },
        location: {
            type: String,
            trim: true,
            maxlength: 120,
            default: ""
        },
        quote: {
            type: String,
            required: true,
            trim: true,
            minlength: 20,
            maxlength: 500
        },
        approved: {
            type: Boolean,
            default: false
        }
    },
    { timestamps: true }
);

testimonialSchema.index({ approved: 1, createdAt: -1 });

export default mongoose.model("Testimonial", testimonialSchema);
