import TransactionReview from "../Models/TransactionReview.js";

export const getSellerRatingSummaries = async (sellerIds) => {
    if (!sellerIds.length) return new Map();

    const summaries = await TransactionReview.aggregate([
        { $match: { seller: { $in: sellerIds } } },
        {
            $group: {
                _id: "$seller",
                averageRating: { $avg: "$rating" },
                reviewCount: { $sum: 1 }
            }
        }
    ]);

    return new Map(summaries.map((summary) => [
        summary._id.toString(),
        {
            averageRating: Number(summary.averageRating.toFixed(1)),
            reviewCount: summary.reviewCount
        }
    ]));
};
