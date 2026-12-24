import mongoose from "mongoose";

const supportResponseSchema = new mongoose.Schema(
    {
        admin: {
            type: mongoose.Schema.Types.ObjectId,
            ref: "User",
            required: true,
            immutable: true
        },
        message: {
            type: String,
            required: true,
            trim: true,
            minlength: 5,
            maxlength: 2000
        }
    },
    { timestamps: true }
);

const supportRequestSchema = new mongoose.Schema(
    {
        user: {
            type: mongoose.Schema.Types.ObjectId,
            ref: "User",
            required: true,
            immutable: true
        },
        subject: {
            type: String,
            required: true,
            trim: true,
            minlength: 5,
            maxlength: 120
        },
        category: {
            type: String,
            enum: ["account", "buying", "selling", "listing", "payment", "safety", "other"],
            required: true
        },
        description: {
            type: String,
            required: true,
            trim: true,
            minlength: 20,
            maxlength: 5000
        },
        status: {
            type: String,
            enum: ["open", "in_review", "answered", "resolved", "closed"],
            default: "open"
        },
        responses: {
            type: [supportResponseSchema],
            default: []
        }
    },
    { timestamps: true }
);

supportRequestSchema.index({ user: 1, createdAt: -1 });
supportRequestSchema.index({ status: 1, createdAt: -1 });

export default mongoose.model("SupportRequest", supportRequestSchema);
