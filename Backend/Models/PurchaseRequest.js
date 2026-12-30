import mongoose from "mongoose";

const deliveryAddressSchema = new mongoose.Schema({
    fullName: String,
    phone: String,
    addressLine: String,
    locality: String,
    city: String,
    district: String,
    state: String,
    pinCode: String,
    landmark: {
        type: String,
        default: ""
    }
}, { _id: false });

const animalDetailsSnapshotSchema = new mongoose.Schema({
    title: String,
    category: String,
    breed: String,
    price: Number,
    priceUnit: String,
    quantity: Number,
    weightKg: Number,
    image: String,
    images: {
        type: [String],
        default: []
    }
}, { _id: false });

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
        inventoryReserved: {
            type: Boolean,
            default: false
        },
        offeredAmount: {
            type: Number,
            min: 1
        },
        requestType: {
            type: String,
            enum: ["negotiation", "direct_purchase", "delivery_order"],
            default: "negotiation"
        },
        negotiationExpiresAt: {
            type: Date,
            default: null
        },
        deliveryAddress: {
            type: deliveryAddressSchema,
            default: null
        },
        deliveryFee: {
            type: Number,
            min: 0,
            default: null
        },
        paymentMethod: {
            type: String,
            enum: ["demo_online", "cash", "cash_on_delivery"]
        },
        paymentType: {
            type: String,
            enum: ["demo", "cash"],
            default: null
        },
        paymentStatus: {
            type: String,
            enum: [
                "pending",
                "paid_demo",
                "failed_demo",
                "cancelled",
                "cash_awaiting_payment",
                "cash_received"
            ],
            default: null
        },
        demoPaymentOption: {
            type: String,
            enum: ["upi", "debit_card", "credit_card", "net_banking", "wallet"],
            default: null
        },
        demoPaymentStatus: {
            type: String,
            enum: ["not_started", "simulated_success", "simulated_failure", "cash_due_at_handover"],
            default: "not_started"
        },
        demoPaymentCompletedAt: {
            type: Date,
            default: null
        },
        demoTransactionReference: {
            type: String,
            trim: true,
            maxlength: 80,
            default: ""
        },
        animalDetailsSnapshot: {
            type: animalDetailsSnapshotSchema,
            default: null
        },
        pickupAddress: {
            type: String,
            trim: true,
            maxlength: 300,
            default: ""
        },
        totalAmount: {
            type: Number,
            min: 0,
            default: null
        },
        orderStatus: {
            type: String,
            enum: [
                "pending",
                "confirmed",
                "rejected",
                "preparing",
                "ready_for_pickup",
                "out_for_delivery",
                "delivered",
                "completed",
                "cancelled"
            ],
            default: null
        },
        buyerReceiptConfirmation: {
            type: Date,
            default: null
        },
        sellerPaymentConfirmation: {
            type: Date,
            default: null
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
            enum: ["new", "processing", "ready_for_pickup", "in_transit", "delivered", "completed", "cancelled"]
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
                enum: ["new", "processing", "ready_for_pickup", "in_transit", "delivered", "completed", "cancelled"],
                required: true
            },
            actor: {
                type: mongoose.Schema.Types.ObjectId,
                ref: "User"
            },
            actorRole: {
                type: String,
                enum: ["buyer", "seller", "system"],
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
                ref: "User"
            },
            actorRole: {
                type: String,
                enum: ["buyer", "seller", "system"],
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
purchaseRequestSchema.index({ status: 1, negotiationExpiresAt: 1 });

export default mongoose.model("PurchaseRequest", purchaseRequestSchema);
