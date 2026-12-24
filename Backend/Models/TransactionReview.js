import mongoose from "mongoose";

const transactionReviewSchema = new mongoose.Schema(
    {
        purchaseRequest: {
            type: mongoose.Schema.Types.ObjectId,
            ref: "PurchaseRequest",
            required: true,
            immutable: true
        },
        buyer: {
            type: mongoose.Schema.Types.ObjectId,
            ref: "User",
            required: true,
            immutable: true
        },
        seller: {
            type: mongoose.Schema.Types.ObjectId,
            ref: "User",
            required: true,
            immutable: true
        },
        animal: {
            type: mongoose.Schema.Types.ObjectId,
            ref: "Animal",
            required: true,
            immutable: true
        },
        rating: {
            type: Number,
            required: true,
            min: 1,
            max: 5,
            validate: {
                validator: Number.isInteger,
                message: "Rating must be a whole number from 1 to 5."
            }
        },
        text: {
            type: String,
            required: true,
            trim: true,
            minlength: 10,
            maxlength: 1500
        }
    },
    { timestamps: true }
);

transactionReviewSchema.index(
    { purchaseRequest: 1 },
    { unique: true, name: "one_review_per_purchase_request" }
);
transactionReviewSchema.index({ seller: 1, createdAt: -1, _id: -1 });
transactionReviewSchema.index({ animal: 1, createdAt: -1, _id: -1 });
transactionReviewSchema.index({ buyer: 1, createdAt: -1, _id: -1 });

export default mongoose.model("TransactionReview", transactionReviewSchema);
