import mongoose from "mongoose";
import Animal from "../Models/Animal.js";
import PurchaseRequest from "../Models/PurchaseRequest.js";
import User from "../Models/User.js";
import {
    NOTIFICATION_FAILURE_MESSAGE,
    publishNotifications
} from "../Utils/notifications.js";
import { syncSellerEnquiryOwners } from "../Utils/enquiryOwnership.js";
import { withPublicVisibility } from "../Utils/marketplaceQuery.js";
import {
    normalizePurchaseRequestStatus as normalizedStatus,
    populatePurchaseRequest as populateEnquiry,
    serializePurchaseRequest as serializeEnquiry
} from "../Utils/purchaseRequestSerialization.js";

const activeStatuses = ["new", "in_review", "pending", "responded", "accepted", "awaiting_payment", "confirmed"];
const completionEligibleStatuses = ["accepted", "awaiting_payment", "confirmed"];
const hasCompletionConfirmation = (request) => Boolean(
    request.completionConfirmations?.buyerConfirmedAt ||
    request.completionConfirmations?.sellerConfirmedAt
);
const transitions = {
    pending: ["responded", "accepted", "rejected"],
    responded: ["accepted", "rejected", "closed"],
    accepted: ["awaiting_payment", "closed", "cancelled"],
    awaiting_payment: ["closed", "cancelled"]
};

const validationError = (res, message) =>
    res.status(400).json({ success: false, message });
const escapeRegex = (value) => value.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");

const updateStatus = async ({ enquiry, status, actorId, actorRole, message, res }) => {
    const startsOrderTracking = actorRole === "seller" &&
        status === "accepted" &&
        !enquiry.fulfillmentStatus;
    const reopensUnstartedOrder = actorRole === "buyer" &&
        status === "pending" &&
        enquiry.status === "accepted" &&
        enquiry.fulfillmentStatus === "new";
    const updated = await PurchaseRequest.findOneAndUpdate(
        {
            _id: enquiry._id,
            status: enquiry.status,
            [actorRole === "seller" ? "seller" : "buyer"]: actorId
        },
        {
            $set: {
                status,
                ...(actorRole === "buyer" && status === "pending" ? { sellerResponse: "" } : {}),
                ...(actorRole === "seller" && message ? { sellerResponse: message } : {}),
                ...(startsOrderTracking ? { fulfillmentStatus: "new" } : {}),
                ...(reopensUnstartedOrder ? {
                    fulfillmentStatus: "new",
                    fulfillmentMethod: null,
                    agreedAmount: null,
                    pickupInstructions: "",
                    deliveryInfo: ""
                } : {})
            },
            $push: {
                statusHistory: {
                    status,
                    actor: actorId,
                    actorRole,
                    message
                },
                ...(startsOrderTracking ? {
                    fulfillmentHistory: {
                        status: "new",
                        actor: actorId,
                        actorRole,
                        message: "Seller accepted the request; fulfillment tracking is ready."
                    }
                } : {}),
                ...(reopensUnstartedOrder ? {
                    fulfillmentHistory: {
                        status: "new",
                        actor: actorId,
                        actorRole,
                        message: "Buyer follow-up reopened the request; fulfillment details must be confirmed again."
                    }
                } : {})
            }
        },
        { new: true, runValidators: true }
    );
    if (!updated) {
        return res.status(409).json({
            success: false,
            message: "This enquiry changed before your update was saved. Refresh and try again."
        });
    }
    const recipient = actorRole === "seller" ? updated.buyer : updated.seller;
    const eventTimestamp = new Date(updated.updatedAt || Date.now()).getTime();
    const eventType = status === "cancelled" ? "enquiry.cancelled" : "enquiry.updated";
    const buyerTargetPath = `/purchase-requests/${updated._id}`;
    const title = status === "cancelled"
        ? "A buyer cancelled an enquiry"
        : actorRole === "buyer" && status === "pending"
            ? "A buyer sent a follow-up"
        : status === "responded"
            ? "The seller replied to your enquiry"
            : status === "accepted"
                ? "Your enquiry was accepted"
                : status === "rejected"
                    ? "Your enquiry was declined"
                    : "Your enquiry was closed";
    const notificationDelivered = await publishNotifications([{
        user: recipient,
        eventKey: `enquiry:${updated._id}:${status}:${eventTimestamp}`,
        type: eventType,
        title,
        message: actorRole === "seller"
            ? "Open the enquiry to view the seller's latest update."
            : status === "cancelled"
                ? "The buyer cancelled their enquiry."
                : "The buyer sent a follow-up message.",
        targetPath: actorRole === "seller"
            ? buyerTargetPath
            : `/seller/purchase-requests/${updated._id}`
    }], "Enquiry update");
    return res.status(200).json({
        success: true,
        message: notificationDelivered
            ? "Enquiry updated."
            : `Enquiry updated. ${NOTIFICATION_FAILURE_MESSAGE}`,
        ...(!notificationDelivered ? { notificationWarning: NOTIFICATION_FAILURE_MESSAGE } : {}),
        data: serializeEnquiry(updated)
    });
};

export const createEnquiry = async (req, res) => {
    const animalId = req.params.animalId || req.body?.animalId;
    if (!mongoose.isValidObjectId(animalId)) {
        return validationError(res, "Listing ID is invalid.");
    }
    const message = typeof req.body?.message === "string" ? req.body.message.trim() : "";
    if (message.length > 1000) {
        return validationError(res, "Enquiry message must be 1,000 characters or fewer.");
    }
    if (!req.params.animalId && message.length < 10) {
        return validationError(res, "Write a message of at least 10 characters.");
    }
    const requestedQuantity = req.body?.requestedQuantity === undefined || req.body?.requestedQuantity === ""
        ? null
        : Number(req.body.requestedQuantity);
    const offeredAmount = req.body?.offeredAmount === undefined || req.body?.offeredAmount === ""
        ? null
        : Number(req.body.offeredAmount);
    if (requestedQuantity !== null &&
        (!Number.isInteger(requestedQuantity) || requestedQuantity < 1 || requestedQuantity > 100000)) {
        return validationError(res, "Requested quantity must be a whole number from 1 to 100000.");
    }
    if (offeredAmount !== null && (!Number.isFinite(offeredAmount) || offeredAmount < 1)) {
        return validationError(res, "Offered amount must be at least 1.");
    }

    try {
        const animal = await Animal.findOne(withPublicVisibility({
            _id: animalId,
            availability: "available"
        })).select("_id seller title price priceUnit priceNegotiable quantity");
        if (!animal) {
            return res.status(404).json({
                success: false,
                message: "This listing is no longer available."
            });
        }
        if (!animal.seller && !req.params.animalId) {
            return res.status(409).json({
                success: false,
                message: "This listing is not assigned to a seller who can respond."
            });
        }
        if (animal.seller?.toString() === req.user.id) {
            return res.status(403).json({
                success: false,
                message: "You cannot enquire about your own listing."
            });
        }
        if (requestedQuantity !== null && requestedQuantity > (animal.quantity || 1)) {
            return validationError(res, "Requested quantity exceeds the amount available in this listing.");
        }

        const existing = await PurchaseRequest.findOne({
            animal: animal._id,
            buyer: req.user.id,
            status: { $in: activeStatuses }
        }).select("_id seller status");
        if (existing) {
            const sellerId = animal.seller;
            if (sellerId && existing.seller?.toString() !== sellerId.toString()) {
                await PurchaseRequest.updateOne(
                    { _id: existing._id },
                    { $set: { seller: sellerId } }
                );
                existing.seller = sellerId;
            }
            if (sellerId && activeStatuses.includes(existing.status)) {
                await publishNotifications([{
                    user: sellerId,
                    eventKey: `enquiry:${existing._id}:received`,
                    type: "enquiry.received",
                    title: "A buyer sent an enquiry",
                    message: `A buyer is interested in ${animal.title}.`,
                    targetPath: `/seller/purchase-requests/${existing._id}`
                }], "Existing enquiry");
            }
            return res.status(409).json({
                success: false,
                message: "You already have an open enquiry for this listing. Open it to continue the conversation.",
                existingEnquiryId: existing._id.toString()
            });
        }

        const enquiry = await PurchaseRequest.create({
            animal: animal._id,
            seller: animal.seller || null,
            buyer: req.user.id,
            askingPrice: animal.price,
            askingPriceUnit: animal.priceUnit,
            askingPriceNegotiable: animal.priceNegotiable,
            requestedQuantity,
            offeredAmount,
            message,
            status: "pending",
            reviewStatus: "new",
            statusHistory: [{
                status: "pending",
                actor: req.user.id,
                actorRole: "buyer"
            }]
        });
        const notificationDelivered = await publishNotifications([
            ...(animal.seller ? [{
                user: animal.seller,
                eventKey: `enquiry:${enquiry._id}:received`,
                type: "enquiry.received",
                title: "A buyer sent an enquiry",
                message: `A buyer is interested in ${animal.title}.`,
                targetPath: `/seller/purchase-requests/${enquiry._id}`
            }] : []),
            {
                user: req.user.id,
                eventKey: `enquiry:${enquiry._id}:sent`,
                type: "enquiry.sent",
                title: "Your purchase request was sent",
                message: `Your request about ${animal.title} is with the seller.`,
                targetPath: `/purchase-requests/${enquiry._id}`
            }
        ], "New enquiry");
        return res.status(201).json({
            success: true,
            message: notificationDelivered
                ? "Your enquiry has been sent to the seller."
                : `Your enquiry was sent. ${NOTIFICATION_FAILURE_MESSAGE}`,
            ...(!notificationDelivered ? { notificationWarning: NOTIFICATION_FAILURE_MESSAGE } : {}),
            data: serializeEnquiry(enquiry)
        });
    } catch (error) {
        if (error.code === 11000) {
            let existingEnquiry;
            try {
                existingEnquiry = await PurchaseRequest.findOne({
                    animal: animalId,
                    buyer: req.user.id,
                    status: { $in: activeStatuses }
                }).select("_id");
            } catch (lookupError) {
                console.error("Existing enquiry could not be loaded after a duplicate submission:", lookupError);
            }
            return res.status(409).json({
                success: false,
                message: "You already have an open enquiry for this listing. Open it to continue the conversation.",
                ...(existingEnquiry ? { existingEnquiryId: existingEnquiry._id.toString() } : {})
            });
        }
        console.error("Enquiry submission failed:", error);
        return res.status(500).json({
            success: false,
            message: "Your enquiry could not be sent right now."
        });
    }
};

export const getMyEnquiries = async (req, res) => {
    try {
        const enquiries = await populateEnquiry(
            PurchaseRequest.find({ buyer: req.user.id })
                .sort({ updatedAt: -1, _id: -1 })
        );
        return res.status(200).json({
            success: true,
            data: enquiries.map(serializeEnquiry)
        });
    } catch (error) {
        console.error("Buyer enquiries could not be loaded:", error);
        return res.status(500).json({
            success: false,
            message: "Your enquiries could not be loaded right now."
        });
    }
};

export const getSellerEnquiries = async (req, res) => {
    try {
        await syncSellerEnquiryOwners(req.user.id);
        const rawStatus = typeof req.query?.status === "string" ? req.query.status.trim().toLowerCase() : "all";
        const statusFilter = rawStatus === "new" ? "pending" : rawStatus;
        if (!["all", "pending", "responded", "accepted", "rejected", "closed", "cancelled"].includes(statusFilter)) {
            return validationError(res, "Choose a valid enquiry status.");
        }
        const search = typeof req.query?.search === "string" ? req.query.search.trim().toLowerCase() : "";
        const requestedPage = Number.parseInt(req.query?.page, 10);
        const requestedLimit = Number.parseInt(req.query?.limit, 10);
        const page = Number.isInteger(requestedPage) && requestedPage > 0 ? requestedPage : 1;
        const limit = Number.isInteger(requestedLimit)
            ? Math.min(Math.max(requestedLimit, 1), 50)
            : 20;

        const enquiries = await populateEnquiry(
            PurchaseRequest.find({ seller: req.user.id })
                .sort({ updatedAt: -1, _id: -1 })
        );
        const filtered = enquiries.filter((enquiry) => {
            const status = normalizedStatus(enquiry.status);
            if (statusFilter !== "all" && status !== statusFilter) return false;
            if (!search) return true;
            const buyer = typeof enquiry.buyer?.name === "string" ? enquiry.buyer.name : "";
            const animalTitle = typeof enquiry.animal?.title === "string" ? enquiry.animal.title : "";
            const haystack = [
                buyer,
                animalTitle,
                enquiry.message,
                enquiry.sellerResponse
            ].filter(Boolean).join(" ").toLowerCase();
            return haystack.includes(search);
        });
        const totalPages = Math.max(1, Math.ceil(filtered.length / limit));
        const safePage = Math.min(page, totalPages);
        const start = (safePage - 1) * limit;
        const paged = filtered.slice(start, start + limit);
        return res.status(200).json({
            success: true,
            data: paged.map(serializeEnquiry),
            meta: {
                page: safePage,
                limit,
                total: filtered.length,
                totalPages
            }
        });
    } catch (error) {
        console.error("Seller enquiries could not be loaded:", error);
        return res.status(500).json({
            success: false,
            message: "Buyer enquiries could not be loaded right now."
        });
    }
};

export const getSellerPurchaseRequests = async (req, res) => {
    try {
        await syncSellerEnquiryOwners(req.user.id);
        const rawStatus = typeof req.query?.status === "string" ? req.query.status.trim().toLowerCase() : "all";
        const statusFilter = rawStatus === "new" ? "pending" : rawStatus;
        const validStatuses = ["all", "pending", "responded", "accepted", "rejected", "awaiting_payment", "confirmed", "cancelled", "closed", "completed"];
        if (!validStatuses.includes(statusFilter)) {
            return validationError(res, "Choose a valid purchase request status.");
        }
        const search = typeof req.query?.search === "string" ? req.query.search.trim() : "";
        if (search.length > 100) {
            return validationError(res, "Search must be 100 characters or fewer.");
        }
        const requestedPage = Number.parseInt(req.query?.page, 10);
        const requestedLimit = Number.parseInt(req.query?.limit, 10);
        const page = Number.isInteger(requestedPage) && requestedPage > 0 ? requestedPage : 1;
        const limit = Number.isInteger(requestedLimit)
            ? Math.min(Math.max(requestedLimit, 1), 50)
            : 20;

        const filter = { seller: req.user.id };
        if (statusFilter !== "all") {
            filter.status = statusFilter === "pending"
                ? { $in: ["new", "in_review", "pending"] }
                : statusFilter;
        }
        if (search) {
            const pattern = new RegExp(escapeRegex(search), "i");
            const [animalIds, buyerIds] = await Promise.all([
                Animal.find({ seller: req.user.id, title: pattern }).distinct("_id"),
                User.find({ name: pattern }).distinct("_id")
            ]);
            filter.$or = [
                { animal: { $in: animalIds } },
                { buyer: { $in: buyerIds } },
                { message: pattern },
                { sellerResponse: pattern },
                { sellerTerms: pattern }
            ];
        }
        const total = await PurchaseRequest.countDocuments(filter);
        const totalPages = Math.max(1, Math.ceil(total / limit));
        const safePage = Math.min(page, totalPages);
        const requests = await populateEnquiry(
            PurchaseRequest.find(filter)
                .sort({ updatedAt: -1, _id: -1 })
                .skip((safePage - 1) * limit)
                .limit(limit)
        );
        return res.status(200).json({
            success: true,
            data: requests.map(serializeEnquiry),
            meta: {
                page: safePage,
                limit,
                total,
                totalPages
            }
        });
    } catch (error) {
        console.error("Seller purchase requests could not be loaded:", error);
        return res.status(500).json({
            success: false,
            message: "Purchase requests could not be loaded right now."
        });
    }
};

export const getSellerPurchaseRequest = async (req, res) => {
    if (!mongoose.isValidObjectId(req.params.id)) {
        return validationError(res, "Purchase request ID is invalid.");
    }
    try {
        const request = await populateEnquiry(PurchaseRequest.findOne({
            _id: req.params.id,
            seller: req.user.id
        }));
        if (!request) {
            return res.status(404).json({ success: false, message: "Purchase request not found." });
        }
        return res.status(200).json({
            success: true,
            data: serializeEnquiry(request),
            viewer: "seller"
        });
    } catch (error) {
        console.error("Seller purchase request could not be loaded:", error);
        return res.status(500).json({
            success: false,
            message: "Purchase request details could not be loaded right now."
        });
    }
};

export const updateSellerPurchaseRequest = async (req, res) => {
    if (!mongoose.isValidObjectId(req.params.id)) {
        return validationError(res, "Purchase request ID is invalid.");
    }
    const status = typeof req.body?.status === "string" ? req.body.status.trim().toLowerCase() : "";
    const sellerTerms = typeof req.body?.sellerTerms === "string"
        ? req.body.sellerTerms.trim()
        : typeof req.body?.message === "string"
            ? req.body.message.trim()
            : "";
    if (!["responded", "accepted", "rejected", "awaiting_payment", "closed", "cancelled"].includes(status)) {
        return validationError(res, "Choose a valid purchase request update.");
    }
    if (sellerTerms.length > 2000) {
        return validationError(res, "Seller terms must be 2,000 characters or fewer.");
    }
    if (["responded", "awaiting_payment"].includes(status) && sellerTerms.length < 10) {
        return validationError(res, "Add terms or a response of at least 10 characters.");
    }

    try {
        const request = await PurchaseRequest.findOne({
            _id: req.params.id,
            seller: req.user.id
        });
        if (!request) {
            return res.status(404).json({ success: false, message: "Purchase request not found." });
        }
        if (request.buyer?.toString() === req.user.id) {
            return res.status(403).json({
                success: false,
                message: "You cannot update your own purchase request."
            });
        }
        if (hasCompletionConfirmation(request)) {
            return res.status(409).json({
                success: false,
                message: "This purchase request cannot be changed after either party confirms completion."
            });
        }
        if (status === "cancelled" &&
            request.fulfillmentStatus &&
            !["new", "processing", "ready_for_pickup"].includes(request.fulfillmentStatus)) {
            return res.status(409).json({
                success: false,
                message: "This order can no longer be cancelled through purchase-request updates."
            });
        }
        const currentStatus = normalizedStatus(request.status);
        if (!transitions[currentStatus]?.includes(status)) {
            return res.status(409).json({
                success: false,
                message: `This purchase request cannot move from ${currentStatus} to ${status}.`
            });
        }
        const updated = await PurchaseRequest.findOneAndUpdate(
            {
                _id: request._id,
                status: request.status,
                seller: req.user.id
            },
            {
                $set: {
                    status,
                    sellerTerms: sellerTerms || request.sellerTerms || "",
                    ...(sellerTerms ? { sellerResponse: sellerTerms } : {}),
                    ...(status === "accepted" && !request.fulfillmentStatus
                        ? { fulfillmentStatus: "new" }
                        : {}),
                    ...(status === "cancelled" && request.fulfillmentStatus
                        ? { fulfillmentStatus: "cancelled" }
                        : {})
                },
                $push: {
                    statusHistory: {
                        status,
                        actor: req.user.id,
                        actorRole: "seller",
                        message: sellerTerms
                    },
                    ...(status === "accepted" && !request.fulfillmentStatus ? {
                        fulfillmentHistory: {
                            status: "new",
                            actor: req.user.id,
                            actorRole: "seller",
                            message: "Seller accepted the request; fulfillment tracking is ready."
                        }
                    } : {}),
                    ...(status === "cancelled" && request.fulfillmentStatus ? {
                        fulfillmentHistory: {
                            status: "cancelled",
                            actor: req.user.id,
                            actorRole: "seller",
                            message: sellerTerms || "Seller cancelled the order."
                        }
                    } : {})
                }
            },
            { new: true, runValidators: true }
        );
        if (!updated) {
            return res.status(409).json({
                success: false,
                message: "This purchase request changed before your update was saved. Refresh and try again."
            });
        }
        const notificationDelivered = await publishNotifications([{
            user: updated.buyer,
            eventKey: `purchase-request:${updated._id}:${status}:${updated.updatedAt?.getTime?.() || Date.now()}`,
            type: "enquiry.updated",
            title: status === "rejected"
                ? "Your purchase request was declined"
                : status === "accepted"
                    ? "Your purchase request was accepted"
                    : status === "awaiting_payment"
                        ? "Payment terms are awaiting payment"
                        : "Your purchase request was updated",
            message: "Open the purchase request to review the seller's latest terms.",
            targetPath: `/purchase-requests/${updated._id}`
        }], "Purchase request update");
        return res.status(200).json({
            success: true,
            message: notificationDelivered
                ? "Purchase request updated."
                : `Purchase request updated. ${NOTIFICATION_FAILURE_MESSAGE}`,
            ...(!notificationDelivered ? { notificationWarning: NOTIFICATION_FAILURE_MESSAGE } : {}),
            data: serializeEnquiry(updated)
        });
    } catch (error) {
        console.error("Seller purchase request update failed:", error);
        return res.status(500).json({
            success: false,
            message: "This purchase request could not be updated right now."
        });
    }
};

export const confirmPurchaseRequestCompletion = async (req, res) => {
    if (!mongoose.isValidObjectId(req.params.id)) {
        return validationError(res, "Purchase request ID is invalid.");
    }

    try {
        let request = await PurchaseRequest.findOne({
            _id: req.params.id,
            $or: [{ buyer: req.user.id }, { seller: req.user.id }]
        });
        if (!request) {
            return res.status(404).json({
                success: false,
                message: "Purchase request not found."
            });
        }

        const actorRole = request.seller?.toString() === req.user.id ? "seller" : "buyer";
        const ownerField = actorRole === "seller" ? "seller" : "buyer";
        const confirmationField = actorRole === "seller"
            ? "completionConfirmations.sellerConfirmedAt"
            : "completionConfirmations.buyerConfirmedAt";
        const confirmationKey = actorRole === "seller" ? "sellerConfirmedAt" : "buyerConfirmedAt";
        const confirmations = request.completionConfirmations || {};
        if (request.status === "completed") {
            if (confirmations.buyerConfirmedAt && confirmations.sellerConfirmedAt) {
                return res.status(200).json({
                    success: true,
                    message: "This transaction is already confirmed as completed.",
                    data: serializeEnquiry(request)
                });
            }
            return res.status(409).json({
                success: false,
                message: "This request cannot be verified as a completed transaction."
            });
        }
        if (!completionEligibleStatuses.includes(request.status)) {
            return res.status(409).json({
                success: false,
                message: "Both parties can confirm completion only after the seller accepts the request."
            });
        }

        const alreadyConfirmed = Boolean(confirmations[confirmationKey]);
        if (!alreadyConfirmed) {
            const confirmedAt = new Date();
            const updatedRequest = await PurchaseRequest.findOneAndUpdate(
                {
                    _id: req.params.id,
                    [ownerField]: req.user.id,
                    status: { $in: completionEligibleStatuses },
                    [confirmationField]: null
                },
                { $set: { [confirmationField]: confirmedAt } },
                { new: true, runValidators: true }
            );
            if (updatedRequest) {
                request = updatedRequest;
            } else {
                request = await PurchaseRequest.findOne({
                    _id: req.params.id,
                    [ownerField]: req.user.id
                });
            }
        }

        if (!request || !request.completionConfirmations?.[confirmationKey]) {
            return res.status(409).json({
                success: false,
                message: "This request changed before your confirmation was saved. Refresh and try again."
            });
        }

        const bothConfirmed = Boolean(
            request.completionConfirmations.buyerConfirmedAt &&
            request.completionConfirmations.sellerConfirmedAt
        );
        if (bothConfirmed && request.status !== "completed") {
            const completedRequest = await PurchaseRequest.findOneAndUpdate(
                {
                    _id: request._id,
                    status: { $in: completionEligibleStatuses },
                    "completionConfirmations.buyerConfirmedAt": { $ne: null },
                    "completionConfirmations.sellerConfirmedAt": { $ne: null }
                },
                {
                    $set: {
                        status: "completed",
                        fulfillmentStatus: "completed"
                    },
                    $push: {
                        statusHistory: {
                            status: "completed",
                            actor: req.user.id,
                            actorRole,
                            message: "The buyer and seller both confirmed that the transaction was completed."
                        },
                        fulfillmentHistory: {
                            status: "completed",
                            actor: req.user.id,
                            actorRole,
                            message: "Both parties confirmed the offline transaction as complete."
                        }
                    }
                },
                { new: true, runValidators: true }
            );
            if (completedRequest) {
                request = completedRequest;
            } else {
                request = await PurchaseRequest.findOne({
                    _id: req.params.id,
                    [ownerField]: req.user.id
                });
            }
        }

        if (!request) {
            return res.status(404).json({
                success: false,
                message: "Purchase request not found."
            });
        }
        if (bothConfirmed && request.status !== "completed") {
            return res.status(409).json({
                success: false,
                message: "Both confirmations were recorded, but the request could not be marked complete. Refresh and try again."
            });
        }

        const otherParty = actorRole === "seller" ? request.buyer : request.seller;
        const targetPath = actorRole === "seller"
            ? `/purchase-requests/${request._id}`
            : `/seller/purchase-requests/${request._id}`;
        const notificationDelivered = await publishNotifications([{
            user: otherParty,
            eventKey: `purchase-request:${request._id}:completion:${actorRole}:${request.completionConfirmations?.[confirmationKey]?.getTime?.() || Date.now()}`,
            type: "enquiry.updated",
            title: request.status === "completed"
                ? "The transaction is confirmed complete"
                : `${actorRole === "seller" ? "The seller" : "The buyer"} confirmed completion`,
            message: request.status === "completed"
                ? "Both parties confirmed the transaction. The buyer can now leave a review."
                : "Confirm completion after the livestock has been handed over and payment has been handled directly.",
            targetPath
        }], "Purchase request completion");

        return res.status(200).json({
            success: true,
            message: request.status === "completed"
                ? "Both parties confirmed the transaction as complete."
                : "Your confirmation is saved. The transaction will be marked complete after the other party confirms.",
            ...(!notificationDelivered ? { notificationWarning: NOTIFICATION_FAILURE_MESSAGE } : {}),
            data: serializeEnquiry(request)
        });
    } catch (error) {
        console.error("Purchase request completion confirmation failed:", error);
        return res.status(500).json({
            success: false,
            message: "Your completion confirmation could not be saved right now."
        });
    }
};

export const getEnquiry = async (req, res) => {
    if (!mongoose.isValidObjectId(req.params.id)) {
        return validationError(res, "Enquiry ID is invalid.");
    }
    try {
        const enquiry = await populateEnquiry(PurchaseRequest.findOne({
            _id: req.params.id,
            $or: [{ buyer: req.user.id }, { seller: req.user.id }]
        }));
        if (!enquiry) {
            return res.status(404).json({
                success: false,
                message: "Enquiry not found."
            });
        }
        return res.status(200).json({
            success: true,
            data: serializeEnquiry(enquiry),
            viewer: enquiry.buyer?._id?.toString() === req.user.id ? "buyer" : "seller"
        });
    } catch (error) {
        console.error("Enquiry details could not be loaded:", error);
        return res.status(500).json({
            success: false,
            message: "Enquiry details could not be loaded right now."
        });
    }
};

export const cancelEnquiry = async (req, res) => {
    if (!mongoose.isValidObjectId(req.params.id)) {
        return validationError(res, "Enquiry ID is invalid.");
    }
    try {
        const enquiry = await PurchaseRequest.findOne({
            _id: req.params.id,
            buyer: req.user.id
        });
        if (!enquiry) {
            return res.status(404).json({ success: false, message: "Enquiry not found." });
        }
        if (normalizedStatus(enquiry.status) !== "pending") {
            return res.status(409).json({
                success: false,
                message: "Only pending enquiries can be cancelled."
            });
        }
        return await updateStatus({
            enquiry,
            status: "cancelled",
            actorId: req.user.id,
            actorRole: "buyer",
            message: "",
            res
        });
    } catch (error) {
        console.error("Enquiry cancellation failed:", error);
        return res.status(500).json({
            success: false,
            message: "This enquiry could not be cancelled right now."
        });
    }
};

export const replyToEnquiry = async (req, res) => {
    if (!mongoose.isValidObjectId(req.params.id)) {
        return validationError(res, "Enquiry ID is invalid.");
    }
    const message = typeof req.body?.message === "string" ? req.body.message.trim() : "";
    if (message.length < 10 || message.length > 1000) {
        return validationError(res, "Follow-up message must be between 10 and 1,000 characters.");
    }

    try {
        const enquiry = await PurchaseRequest.findOne({
            _id: req.params.id,
            buyer: req.user.id
        });
        if (!enquiry) {
            return res.status(404).json({ success: false, message: "Enquiry not found." });
        }
        if (hasCompletionConfirmation(enquiry)) {
            return res.status(409).json({
                success: false,
                message: "This request cannot be reopened after either party confirms completion."
            });
        }
        if (!["responded", "accepted"].includes(normalizedStatus(enquiry.status))) {
            return res.status(409).json({
                success: false,
                message: "You can send a follow-up after the seller responds or accepts the request."
            });
        }
        if (enquiry.fulfillmentStatus && enquiry.fulfillmentStatus !== "new") {
            return res.status(409).json({
                success: false,
                message: "This request can no longer be reopened after order fulfillment has started."
            });
        }
        return await updateStatus({
            enquiry,
            status: "pending",
            actorId: req.user.id,
            actorRole: "buyer",
            message,
            res
        });
    } catch (error) {
        console.error("Buyer follow-up could not be sent:", error);
        return res.status(500).json({
            success: false,
            message: "Your follow-up could not be sent right now."
        });
    }
};

export const updateSellerEnquiry = async (req, res) => {
    if (!mongoose.isValidObjectId(req.params.id)) {
        return validationError(res, "Enquiry ID is invalid.");
    }
    const status = req.body?.status;
    const message = typeof req.body?.message === "string" ? req.body.message.trim() : "";
    if (!["responded", "accepted", "rejected", "closed"].includes(status)) {
        return validationError(res, "Choose a valid enquiry update.");
    }
    if (message.length > 1000) {
        return validationError(res, "Response must be 1,000 characters or fewer.");
    }
    if (status === "responded" && message.length < 10) {
        return validationError(res, "Write a response of at least 10 characters.");
    }

    try {
        const enquiry = await PurchaseRequest.findOne({
            _id: req.params.id,
            seller: req.user.id
        });
        if (!enquiry) {
            return res.status(404).json({ success: false, message: "Enquiry not found." });
        }
        if (enquiry.buyer?.toString() === req.user.id) {
            return res.status(403).json({
                success: false,
                message: "You cannot respond to or decide your own enquiry."
            });
        }
        if (hasCompletionConfirmation(enquiry)) {
            return res.status(409).json({
                success: false,
                message: "This enquiry cannot be changed after either party confirms completion."
            });
        }
        const currentStatus = normalizedStatus(enquiry.status);
        if (!transitions[currentStatus]?.includes(status)) {
            return res.status(409).json({
                success: false,
                message: `An enquiry cannot move from ${currentStatus} to ${status}.`
            });
        }
        return await updateStatus({
            enquiry,
            status,
            actorId: req.user.id,
            actorRole: "seller",
            message,
            res
        });
    } catch (error) {
        console.error("Seller enquiry update failed:", error);
        return res.status(500).json({
            success: false,
            message: "This enquiry could not be updated right now."
        });
    }
};
