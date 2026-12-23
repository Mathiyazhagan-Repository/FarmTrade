import mongoose from "mongoose";

const favoriteSchema = new mongoose.Schema(
    {
        user: {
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
        }
    },
    { timestamps: true }
);

favoriteSchema.index(
    { user: 1, animal: 1 },
    { unique: true, name: "unique_user_animal_favorite" }
);
favoriteSchema.index({ user: 1, createdAt: -1 });

export default mongoose.model("Favorite", favoriteSchema);
