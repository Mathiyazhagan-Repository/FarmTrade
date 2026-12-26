import mongoose from "mongoose";
import PurchaseRequest from "../Models/PurchaseRequest.js";
import TransactionReview from "../Models/TransactionReview.js";
import User from "../Models/User.js";
import { NOTIFICATION_FAILURE_MESSAGE, publishNotifications } from "../Utils/notifications.js";
import { getSellerRatingSummaries } from "../Utils/reviewRatings.js";

const reviewMinimumLength = 10;
const reviewMaximumLength = 1500;
const pageLimitMaximum = 50;

const getPagination = (query) => {
    const page = Number(query.page ?? 1);
    const limit = Number(query.limit ?? 10);
    if (!Number.isInteger(page) || page < 1 || !Number.isInteger(limit) || limit < 1 || limit > pageLimitMaximum) {
        return { error: `Page must be positive and limit must be between 1 and ${pageLimitMaximum}.` };
    }
    return { page, limit };
};

const validateReviewInput = (body = {}) => {
    const rating = Number(body.rating);
    const text = typeof body.text === "string" ? body.text.trim() : "";
    if (!Number.isInteger(rating) || rating < 1 || rating > 5) {
        return { error: "Choose a whole-star rating from 1 to 5." };
    }
    if (text.length < reviewMinimumLength || text.length > reviewMaximumLength) {
        return { error: `Review text must be between ${reviewMinimumLength} and ${reviewMaximumLength} characters.` };
    }
    return { rating, text };
};

const objectId = (value) => value?._id?.toString() || value?.toString() || null;

const serializeReview = (review) => {
    const seller = review.seller && typeof review.seller === "object" ? review.seller : null;
    const animal = review.animal && typeof review.animal === "object" ? review.animal : null;
    return {
        id: objectId(review._id),
        purchaseRequestId: objectId(review.purchaseRequest),
        reviewerLabel: "Verified buyer",
        seller: {
            id: objectId(seller || review.seller),
            name: seller?.sellerApplication?.businessName || seller?.name || "Seller"
        },
        animal: {
            id: objectId(animal || review.animal),
            title: animal?.title || "Livestock listing",
            category: animal?.category || "",
            image: animal?.image || animal?.images?.[0] || null
        },
        rating: review.rating,
        text: review.text,
        createdAt: review.createdAt,
        updatedAt: review.updatedAt
    };
};

const serializePublicReview = (review) => {
    const buyer = review.buyer && typeof review.buyer === "object" ? review.buyer : null;
    const serialized = serializeReview(review);
    return {
        ...serialized,
        reviewerLabel: buyer?.name || serialized.reviewerLabel,
        reviewer: {
            name: buyer?.name || "",
            profileImage: buyer?.profileImage || ""
        }
    };
};

const isVerifiedCompletion = (request) => Boolean(
    request.status === "completed" &&
    request.completionConfirmations?.buyerConfirmedAt &&
    request.completionConfirmations?.sellerConfirmedAt
);

const sendError = (res, status, message) => res.status(status).json({
    success: false,
    message
});

export const getPurchaseRequestReview = async (req, res) => {
    if (!mongoose.isValidObjectId(req.params.id)) {
        return sendError(res, 400, "Purchase request ID is invalid.");
    }
    try {
        const request = await PurchaseRequest.findOne({
            _id: req.params.id,
            buyer: req.user.id
        }).lean();
        if (!request) return sendError(res, 404, "Purchase request not found.");

        const review = await TransactionReview.findOne({
            purchaseRequest: request._id,
            buyer: req.user.id
        })
            .populate("seller", "name sellerApplication.businessName")
            .populate("animal", "title category image images")
            .lean();
        return res.status(200).json({
            success: true,
            data: {
                eligible: isVerifiedCompletion(request),
                review: review ? serializeReview(review) : null
            }
        });
    } catch (error) {
        console.error("Purchase request review could not be loaded:", error);
        return sendError(res, 500, "This review could not be loaded right now.");
    }
};

export const createPurchaseRequestReview = async (req, res) => {
    if (!mongoose.isValidObjectId(req.params.id)) {
        return sendError(res, 400, "Purchase request ID is invalid.");
    }
    const input = validateReviewInput(req.body);
    if (input.error) return sendError(res, 400, input.error);

    try {
        const request = await PurchaseRequest.findOne({
            _id: req.params.id,
            buyer: req.user.id
        }).lean();
        if (!request) return sendError(res, 404, "Purchase request not found.");
        if (!isVerifiedCompletion(request)) {
            return sendError(res, 409, "Reviews are available only after both parties confirm the transaction is complete.");
        }
        if (!request.seller || !request.animal) {
            return sendError(res, 409, "This completed request is missing its seller or listing details.");
        }

        const existingReview = await TransactionReview.findOne({
            purchaseRequest: request._id
        }).lean();
        if (existingReview) return sendError(res, 409, "You have already reviewed this transaction.");

        const review = await TransactionReview.create({
            purchaseRequest: request._id,
            buyer: request.buyer,
            seller: request.seller,
            animal: request.animal,
            rating: input.rating,
            text: input.text
        });
        const notificationDelivered = await publishNotifications([{
            user: request.seller,
            eventKey: `review:${review._id}:received`,
            type: "review.received",
            title: "A buyer reviewed your transaction",
            message: `A buyer left a ${input.rating}-star review.`,
            targetPath: `/sellers/${request.seller}`
        }], "Buyer transaction review");

        return res.status(201).json({
            success: true,
            message: notificationDelivered
                ? "Your review was published."
                : `Your review was published. ${NOTIFICATION_FAILURE_MESSAGE}`,
            ...(!notificationDelivered ? { notificationWarning: NOTIFICATION_FAILURE_MESSAGE } : {}),
            data: { review: serializeReview(review) }
        });
    } catch (error) {
        if (error?.code === 11000) {
            return sendError(res, 409, "You have already reviewed this transaction.");
        }
        if (error instanceof mongoose.Error.ValidationError) {
            return sendError(res, 400, error.message);
        }
        console.error("Transaction review could not be created:", error);
        return sendError(res, 500, "Your review could not be published right now.");
    }
};

const loadSellerReviews = async (sellerId, query, res) => {
    if (!mongoose.isValidObjectId(sellerId)) {
        return sendError(res, 400, "Seller ID is invalid.");
    }
    const pagination = getPagination(query);
    if (pagination.error) return sendError(res, 400, pagination.error);

    try {
        const seller = await User.findOne({
            _id: sellerId,
            role: "seller",
            "sellerApplication.status": "approved"
        }).select("_id").lean();
        if (!seller) return sendError(res, 404, "Seller not found.");

        const [reviews, total, ratingSummaries] = await Promise.all([
            TransactionReview.find({ seller: seller._id })
                .populate("seller", "name sellerApplication.businessName")
                .populate("buyer", "name profileImage")
                .populate("animal", "title category image images")
                .sort({ createdAt: -1, _id: -1 })
                .skip((pagination.page - 1) * pagination.limit)
                .limit(pagination.limit)
                .lean(),
            TransactionReview.countDocuments({ seller: seller._id }),
            getSellerRatingSummaries([seller._id])
        ]);
        const summary = ratingSummaries.get(seller._id.toString()) || {
            averageRating: null,
            reviewCount: 0
        };
        return res.status(200).json({
            success: true,
            data: {
                reviews: reviews.map(serializePublicReview),
                ...summary,
                page: pagination.page,
                limit: pagination.limit,
                total,
                pages: Math.ceil(total / pagination.limit)
            }
        });
    } catch (error) {
        console.error("Seller reviews could not be loaded:", error);
        return sendError(res, 500, "Seller reviews could not be loaded right now.");
    }
};

export const getSellerReviews = async (req, res) => (
    loadSellerReviews(req.params.sellerId, req.query, res)
);

export const getMySellerReviews = async (req, res) => (
    loadSellerReviews(req.user.id, req.query, res)
);

export const getAnimalReviews = async (req, res) => {
    if (!mongoose.isValidObjectId(req.params.animalId)) {
        return sendError(res, 400, "Animal ID is invalid.");
    }
    const pagination = getPagination(req.query);
    if (pagination.error) return sendError(res, 400, pagination.error);

    try {
        const animalId = new mongoose.Types.ObjectId(req.params.animalId);
        const filter = { animal: animalId };
        const [reviews, total, summaries] = await Promise.all([
            TransactionReview.find(filter)
                .populate("seller", "name sellerApplication.businessName")
                .populate("buyer", "name profileImage")
                .populate("animal", "title category image images")
                .sort({ createdAt: -1, _id: -1 })
                .skip((pagination.page - 1) * pagination.limit)
                .limit(pagination.limit)
                .lean(),
            TransactionReview.countDocuments(filter),
            TransactionReview.aggregate([
                { $match: filter },
                {
                    $group: {
                        _id: null,
                        averageRating: { $avg: "$rating" }
                    }
                }
            ])
        ]);
        const averageRating = summaries[0]?.averageRating;
        return res.status(200).json({
            success: true,
            data: {
                reviews: reviews.map(serializePublicReview),
                averageRating: averageRating == null
                    ? null
                    : Math.round(averageRating * 10) / 10,
                reviewCount: total,
                page: pagination.page,
                limit: pagination.limit,
                total,
                pages: Math.ceil(total / pagination.limit)
            }
        });
    } catch (error) {
        console.error("Livestock reviews could not be loaded:", error);
        return sendError(res, 500, "Reviews for this livestock could not be loaded right now.");
    }
};

export const getMyReviews = async (req, res) => {
    const pagination = getPagination(req.query);
    if (pagination.error) return sendError(res, 400, pagination.error);
    try {
        const [reviews, total] = await Promise.all([
            TransactionReview.find({ buyer: req.user.id })
                .populate("seller", "name sellerApplication.businessName")
                .populate("animal", "title")
                .sort({ createdAt: -1, _id: -1 })
                .skip((pagination.page - 1) * pagination.limit)
                .limit(pagination.limit)
                .lean(),
            TransactionReview.countDocuments({ buyer: req.user.id })
        ]);
        return res.status(200).json({
            success: true,
            data: {
                reviews: reviews.map(serializeReview),
                page: pagination.page,
                limit: pagination.limit,
                total,
                pages: Math.ceil(total / pagination.limit)
            }
        });
    } catch (error) {
        console.error("Your reviews could not be loaded:", error);
        return sendError(res, 500, "Your reviews could not be loaded right now.");
    }
};

export const updateReview = async (req, res) => {
    if (!mongoose.isValidObjectId(req.params.id)) {
        return sendError(res, 400, "Review ID is invalid.");
    }
    const input = validateReviewInput(req.body);
    if (input.error) return sendError(res, 400, input.error);
    try {
        const review = await TransactionReview.findOneAndUpdate(
            { _id: req.params.id, buyer: req.user.id },
            { $set: { rating: input.rating, text: input.text } },
            { new: true, runValidators: true }
        );
        if (!review) return sendError(res, 404, "Review not found.");
        return res.status(200).json({
            success: true,
            message: "Your review was updated.",
            data: { review: serializeReview(review) }
        });
    } catch (error) {
        if (error instanceof mongoose.Error.ValidationError) {
            return sendError(res, 400, error.message);
        }
        console.error("Transaction review could not be updated:", error);
        return sendError(res, 500, "Your review could not be updated right now.");
    }
};

export const deleteReview = async (req, res) => {
    if (!mongoose.isValidObjectId(req.params.id)) {
        return sendError(res, 400, "Review ID is invalid.");
    }
    try {
        const result = await TransactionReview.deleteOne({
            _id: req.params.id,
            buyer: req.user.id
        });
        if (result.deletedCount === 0) return sendError(res, 404, "Review not found.");
        return res.status(200).json({
            success: true,
            message: "Your review was deleted.",
            data: { id: req.params.id }
        });
    } catch (error) {
        console.error("Transaction review could not be deleted:", error);
        return sendError(res, 500, "Your review could not be deleted right now.");
    }
};
