import Animal from "../Models/Animal.js";
import PurchaseRequest from "../Models/PurchaseRequest.js";

const activeEnquiryStatuses = ["new", "in_review", "pending", "responded", "accepted", "awaiting_payment", "confirmed"];

export const syncSellerEnquiryOwners = async (sellerId) => {
    const animalIds = await Animal.find({ seller: sellerId }).distinct("_id");
    if (animalIds.length === 0) return 0;

    const result = await PurchaseRequest.updateMany(
        {
            animal: { $in: animalIds },
            seller: { $ne: sellerId },
            status: { $in: activeEnquiryStatuses }
        },
        { $set: { seller: sellerId } }
    );
    return result.modifiedCount;
};
