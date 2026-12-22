import mongoose from "mongoose";

const passwordResetTokenSchema = new mongoose.Schema({
    user: {
        type: mongoose.Schema.Types.ObjectId,
        ref: "User",
        required: true,
        unique: true
    },
    tokenHash: {
        type: String,
        required: true,
        unique: true
    },
    expiresAt: {
        type: Date,
        required: true,
        expires: 0
    },
    createdAt: {
        type: Date,
        default: Date.now
    }
});

export default mongoose.model("PasswordResetToken", passwordResetTokenSchema);
