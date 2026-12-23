import mongoose from "mongoose";

const listingReportSchema = new mongoose.Schema(
    {
        animal: {
            type: mongoose.Schema.Types.ObjectId,
            ref: "Animal",
            required: true
        },
        reporter: {
            type: mongoose.Schema.Types.ObjectId,
            ref: "User",
            required: true
        },
        reason: {
            type: String,
            enum: ["misleading", "sold", "inappropriate", "duplicate", "other"],
            required: true
        },
        details: {
            type: String,
            trim: true,
            maxlength: 1000,
            default: ""
        },
        status: {
            type: String,
            enum: ["new", "in_review", "resolved", "dismissed"],
            default: "new"
        }
    },
    { timestamps: true }
);

listingReportSchema.index({ status: 1, createdAt: -1 });
listingReportSchema.index({ animal: 1 });

export default mongoose.model("ListingReport", listingReportSchema);
