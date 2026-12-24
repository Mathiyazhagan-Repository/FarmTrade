import mongoose from "mongoose";

const notificationSchema = new mongoose.Schema(
    {
        user: {
            type: mongoose.Schema.Types.ObjectId,
            ref: "User",
            required: true,
            immutable: true
        },
        eventKey: {
            type: String,
            required: true,
            maxlength: 200
        },
        type: {
            type: String,
            enum: [
                "enquiry.received",
                "enquiry.sent",
                "enquiry.cancelled",
                "enquiry.updated",
                "listing.review",
                "favorite.unavailable",
                "message.received",
                "review.received"
            ],
            required: true
        },
        title: {
            type: String,
            required: true,
            maxlength: 100
        },
        message: {
            type: String,
            required: true,
            maxlength: 240
        },
        targetPath: {
            type: String,
            required: true,
            maxlength: 300
        },
        readAt: {
            type: Date,
            default: null
        }
    },
    { timestamps: true }
);

notificationSchema.index({ user: 1, createdAt: -1 });
notificationSchema.index({ user: 1, eventKey: 1 }, { unique: true });

export default mongoose.model("Notification", notificationSchema);
