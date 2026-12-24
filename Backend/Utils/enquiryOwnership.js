import Animal from "../Models/Animal.js";
import PurchaseRequest from "../Models/PurchaseRequest.js";

export const backfillMissingSellerEnquiryOwners = async (sellerId) => {
    const animalIds = await Animal.find({ seller: sellerId }).distinct("_id");
    if (animalIds.length === 0) return 0;

    const result = await PurchaseRequest.updateMany(
        { animal: { $in: animalIds }, seller: null },
        { $set: { seller: sellerId } }
    );
    return result.modifiedCount;
};
