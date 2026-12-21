import mongoose from "mongoose";

const authSessionSchema = new mongoose.Schema({
    userId: {
        type: mongoose.Schema.Types.ObjectId,
        ref: "User",
        required: true,
        index: true
    },
    tokenId: {
        type: String,
        required: true,
        unique: true
    },
    expiresAt: {
        type: Date,
        required: true,
        expires: 0
    },
    revokedAt: {
        type: Date,
        default: null
    }
});

export default mongoose.model("AuthSession", authSessionSchema);
