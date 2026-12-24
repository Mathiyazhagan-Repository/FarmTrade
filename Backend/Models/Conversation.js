import mongoose from "mongoose";

const conversationSchema = new mongoose.Schema(
    {
        animal: {
            type: mongoose.Schema.Types.ObjectId,
            ref: "Animal",
            required: true
        },
        enquiry: {
            type: mongoose.Schema.Types.ObjectId,
            ref: "PurchaseRequest",
            default: null
        },
        buyer: {
            type: mongoose.Schema.Types.ObjectId,
            ref: "User",
            required: true
        },
        seller: {
            type: mongoose.Schema.Types.ObjectId,
            ref: "User",
            required: true
        },
        lastMessage: {
            type: String,
            trim: true,
            maxlength: 2000,
            default: ""
        },
        lastMessageAt: {
            type: Date,
            default: null
        },
        lastSender: {
            type: mongoose.Schema.Types.ObjectId,
            ref: "User",
            default: null
        },
        unreadBuyer: {
            type: Number,
            min: 0,
            default: 0
        },
        unreadSeller: {
            type: Number,
            min: 0,
            default: 0
        }
    },
    { timestamps: true }
);

conversationSchema.index({ buyer: 1, updatedAt: -1 });
conversationSchema.index({ seller: 1, updatedAt: -1 });
conversationSchema.index({ buyer: 1, seller: 1, animal: 1 }, { unique: true });

export default mongoose.model("Conversation", conversationSchema);
