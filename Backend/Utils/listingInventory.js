import Animal from "../Models/Animal.js";

export const reserveListingQuantity = async (animalId, quantity) => {
    const remaining = { $subtract: [{ $ifNull: ["$quantity", 1] }, quantity] };
    return Animal.findOneAndUpdate(
        {
            _id: animalId,
            availability: "available",
            reviewStatus: { $in: ["approved", null] },
            archivedAt: null,
            $or: [
                { quantity: { $gte: quantity } },
                ...(quantity === 1 ? [{ quantity: { $exists: false } }] : [])
            ]
        },
        [{
            $set: {
                quantity: remaining,
                availability: {
                    $cond: [{ $lte: [remaining, 0] }, "reserved", "available"]
                }
            }
        }],
        { returnDocument: "after", updatePipeline: true }
    );
};

export const releaseListingQuantity = async (animalId, quantity) => {
    if (!animalId || !Number.isInteger(quantity) || quantity < 1) return;
    const restored = { $add: [{ $ifNull: ["$quantity", 0] }, quantity] };
    await Animal.updateOne(
        { _id: animalId },
        [{
            $set: {
                quantity: restored,
                availability: {
                    $cond: [{ $eq: ["$availability", "reserved"] }, "available", "$availability"]
                }
            }
        }],
        { updatePipeline: true }
    );
};
