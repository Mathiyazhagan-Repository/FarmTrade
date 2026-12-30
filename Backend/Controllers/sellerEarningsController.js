import mongoose from "mongoose";
import PurchaseRequest from "../Models/PurchaseRequest.js";
import { syncSellerEnquiryOwners } from "../Utils/enquiryOwnership.js";

const pageLimitMaximum = 50;
const eligibleStatuses = ["accepted", "awaiting_payment", "confirmed", "completed"];
const validFilters = ["all", "active", "awaiting_payment", "completed", "cancelled"];
const sendError = (res, status, message) => res.status(status).json({
    success: false,
    message
});

const transactionFilter = (sellerId) => ({
    seller: sellerId,
    $or: [
        { status: { $in: eligibleStatuses } },
        { status: "cancelled", "statusHistory.status": "accepted" }
    ]
});

const statusFilter = (status) => {
    if (status === "active") return { status: { $in: ["accepted", "confirmed"] } };
    if (status === "cancelled") {
        return { status: "cancelled", "statusHistory.status": "accepted" };
    }
    if (status !== "all") return { status };
    return null;
};

const serializeTransaction = (request) => {
    const id = request._id.toString();
    const animal = request.animal && typeof request.animal === "object"
        ? request.animal
        : null;
    const buyer = request.buyer && typeof request.buyer === "object"
        ? request.buyer
        : null;
    const confirmations = request.completionConfirmations || {};
    const completionDates = [
        confirmations.buyerConfirmedAt,
        confirmations.sellerConfirmedAt
    ].filter(Boolean).map((value) => new Date(value).getTime()).filter(Number.isFinite);

    return {
        id,
        reference: `FT-${id.slice(-8).toUpperCase()}`,
        animal: animal ? {
            title: animal.title || "Livestock listing",
            category: animal.category || "",
            image: animal.image || animal.images?.[0] || null
        } : null,
        buyer: { name: buyer?.name || "Buyer details unavailable" },
        status: request.status,
        agreedAmount: request.agreedAmount ?? null,
        amountSource: request.agreedAmount == null ? null : "seller_reported",
        paymentStatus: "off_platform_unverified",
        createdAt: request.createdAt,
        completedAt: request.status === "completed" && completionDates.length === 2
            ? new Date(Math.max(...completionDates))
            : null
    };
};

export const getSellerEarnings = async (req, res) => {
    const status = typeof req.query?.status === "string"
        ? req.query.status.trim().toLowerCase()
        : "all";
    if (!validFilters.includes(status)) {
        return sendError(res, 400, "Choose a valid transaction status.");
    }

    const page = Number(req.query?.page ?? 1);
    const limit = Number(req.query?.limit ?? 10);
    if (!Number.isInteger(page) || page < 1 ||
        !Number.isInteger(limit) || limit < 1 || limit > pageLimitMaximum) {
        return sendError(res, 400, `Page must be positive and limit must be between 1 and ${pageLimitMaximum}.`);
    }

    try {
        await syncSellerEnquiryOwners(req.user.id);
        const sellerId = new mongoose.Types.ObjectId(req.user.id);
        const ownershipFilter = transactionFilter(sellerId);
        const selectedStatus = statusFilter(status);
        const filter = selectedStatus
            ? { $and: [ownershipFilter, selectedStatus] }
            : ownershipFilter;

        const [summaryRows, total] = await Promise.all([
            PurchaseRequest.aggregate([
                { $match: ownershipFilter },
                {
                    $group: {
                        _id: null,
                        completedTransactions: {
                            $sum: { $cond: [{ $eq: ["$status", "completed"] }, 1, 0] }
                        },
                        completedReportedAmount: {
                            $sum: {
                                $cond: [
                                    { $eq: ["$status", "completed"] },
                                    { $ifNull: ["$agreedAmount", 0] },
                                    0
                                ]
                            }
                        },
                        completedTransactionsWithoutAmount: {
                            $sum: {
                                $cond: [
                                    {
                                        $and: [
                                            { $eq: ["$status", "completed"] },
                                            { $eq: [{ $ifNull: ["$agreedAmount", null] }, null] }
                                        ]
                                    },
                                    1,
                                    0
                                ]
                            }
                        },
                        activeTransactions: {
                            $sum: { $cond: [{ $in: ["$status", ["accepted", "confirmed"]] }, 1, 0] }
                        },
                        awaitingDirectPayment: {
                            $sum: { $cond: [{ $eq: ["$status", "awaiting_payment"] }, 1, 0] }
                        },
                        cancelledTransactions: {
                            $sum: { $cond: [{ $eq: ["$status", "cancelled"] }, 1, 0] }
                        }
                    }
                }
            ]),
            PurchaseRequest.countDocuments(filter)
        ]);

        const summary = summaryRows[0] || {
            completedTransactions: 0,
            completedReportedAmount: 0,
            completedTransactionsWithoutAmount: 0,
            activeTransactions: 0,
            awaitingDirectPayment: 0,
            cancelledTransactions: 0
        };
        const pages = Math.ceil(total / limit);
        const safePage = pages === 0 ? 1 : Math.min(page, pages);
        const requests = await PurchaseRequest.find(filter)
            .populate("animal", "title category image images")
            .populate("buyer", "name")
            .sort({ updatedAt: -1, _id: -1 })
            .skip((safePage - 1) * limit)
            .limit(limit);
        return res.status(200).json({
            success: true,
            data: {
                summary,
                capabilities: {
                    paymentProcessing: false,
                    paymentVerification: false,
                    refunds: false,
                    platformFees: false,
                    payouts: false
                },
                transactions: requests.map(serializeTransaction),
                pagination: {
                    page: safePage,
                    limit,
                    total,
                    pages
                }
            }
        });
    } catch (error) {
        console.error("Seller earnings could not be loaded:", error);
        return sendError(res, 500, "Your transaction records could not be loaded right now.");
    }
};
