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
        askingPrice: {
            type: Number,
            min: 1
        },
        askingPriceUnit: {
            type: String,
            enum: ["animal", "pair", "kg", "lot"]
        },
        askingPriceNegotiable: {
            type: Boolean
        },
        requestedQuantity: {
            type: Number,
            min: 1,
            max: 100000
        },
        offeredAmount: {
            type: Number,
            min: 1
        },
        sellerTerms: {
            type: String,
            trim: true,
            maxlength: 2000,
            default: ""
        },
        message: {
            type: String,
            trim: true,
            maxlength: 1000,
            default: ""
        },
        sellerResponse: {
            type: String,
            trim: true,
            maxlength: 2000,
            default: ""
        },
        status: {
            type: String,
            enum: ["new", "in_review", "pending", "responded", "accepted", "rejected", "awaiting_payment", "confirmed", "cancelled", "closed", "completed"],
            default: "pending"
        },
        completionConfirmations: {
            buyerConfirmedAt: {
                type: Date,
                default: null
            },
            sellerConfirmedAt: {
                type: Date,
                default: null
            }
        },
        fulfillmentStatus: {
            type: String,
            enum: ["new", "processing", "ready_for_pickup", "in_transit", "completed", "cancelled"]
        },
        fulfillmentMethod: {
            type: String,
            enum: ["pickup", "local_transport", "delivery"]
        },
        agreedAmount: {
            type: Number,
            min: 1
        },
        pickupInstructions: {
            type: String,
            trim: true,
            maxlength: 1000,
            default: ""
        },
        deliveryInfo: {
            type: String,
            trim: true,
            maxlength: 1000,
            default: ""
        },
        fulfillmentHistory: [{
            status: {
                type: String,
                enum: ["new", "processing", "ready_for_pickup", "in_transit", "completed", "cancelled"],
                required: true
            },
            actor: {
                type: mongoose.Schema.Types.ObjectId,
                ref: "User",
                required: true
            },
            actorRole: {
                type: String,
                enum: ["buyer", "seller"],
                required: true
            },
            message: {
                type: String,
                trim: true,
                maxlength: 500,
                default: ""
            },
            createdAt: {
                type: Date,
                default: Date.now
            }
        }],
        reviewStatus: {
            type: String,
            enum: ["new", "in_review", "closed"]
        },
        statusHistory: [{
            status: {
                type: String,
                enum: ["pending", "responded", "accepted", "rejected", "awaiting_payment", "confirmed", "cancelled", "closed", "completed"],
                required: true
            },
            actor: {
                type: mongoose.Schema.Types.ObjectId,
                ref: "User",
                required: true
            },
            actorRole: {
                type: String,
                enum: ["buyer", "seller"],
                required: true
            },
            message: {
                type: String,
                trim: true,
                maxlength: 2000,
                default: ""
            },
            createdAt: {
                type: Date,
                default: Date.now
            }
        }]
    },
    { timestamps: true }
);

purchaseRequestSchema.index(
    { animal: 1, buyer: 1 },
    {
        unique: true,
        name: "unique_open_enquiry_per_buyer_listing",
        partialFilterExpression: {
            status: { $in: ["new", "in_review", "pending", "responded", "accepted", "awaiting_payment", "confirmed"] }
        }
    }
);
purchaseRequestSchema.index({ status: 1, createdAt: -1 });
purchaseRequestSchema.index({ reviewStatus: 1, createdAt: -1 });
purchaseRequestSchema.index({ animal: 1, createdAt: -1 });
purchaseRequestSchema.index({ seller: 1, status: 1, createdAt: -1 });
purchaseRequestSchema.index({ seller: 1, fulfillmentStatus: 1, createdAt: -1 });
purchaseRequestSchema.index({ buyer: 1, createdAt: -1 });
purchaseRequestSchema.index({ seller: 1, animal: 1 });

export default mongoose.model("PurchaseRequest", purchaseRequestSchema);
