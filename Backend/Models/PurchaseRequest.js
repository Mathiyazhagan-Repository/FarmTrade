import mongoose from "mongoose";

const purchaseRequestSchema = new mongoose.Schema(
    {
        animal: {
            type: mongoose.Schema.Types.ObjectId,
            ref: "Animal",
            required: true
        },
        seller: {
            type: mongoose.Schema.Types.ObjectId,
            ref: "User",
            default: null
        },
        buyer: {
            type: mongoose.Schema.Types.ObjectId,
            ref: "User",
            required: true
        },
        message: {
            type: String,
            trim: true,
            maxlength: 1000,
            default: ""
        },
        status: {
            type: String,
            enum: ["new", "in_review", "closed"],
            default: "new"
        }
    },
    { timestamps: true }
);

purchaseRequestSchema.index({ status: 1, createdAt: -1 });
purchaseRequestSchema.index({ animal: 1, buyer: 1 });
purchaseRequestSchema.index({ seller: 1, status: 1, createdAt: -1 });

export default mongoose.model("PurchaseRequest", purchaseRequestSchema);
