import mongoose from "mongoose";
import Animal from "../Models/Animal.js";
import PurchaseRequest from "../Models/PurchaseRequest.js";
import User from "../Models/User.js";
import {
    NOTIFICATION_FAILURE_MESSAGE,
    publishNotifications
} from "../Utils/notifications.js";
import { syncSellerEnquiryOwners } from "../Utils/enquiryOwnership.js";
import { expireNegotiationRequest } from "../Utils/negotiationExpiry.js";
import {
    releaseListingQuantity,
    reserveListingQuantity
} from "../Utils/listingInventory.js";
import { withPublicVisibility } from "../Utils/marketplaceQuery.js";
import {
    demoPaymentOptions,
    simulateDemoPayment
} from "../Services/demoPaymentService.js";
import { completeOrderIfReady } from "../Utils/orderCompletion.js";
import {
    normalizePurchaseRequestStatus as normalizedStatus,
    populatePurchaseRequest as populateEnquiry,
    serializePurchaseRequest as serializeEnquiry
} from "../Utils/purchaseRequestSerialization.js";

const activeStatuses = ["new", "in_review", "pending", "responded", "accepted", "awaiting_payment", "confirmed"];
const completionEligibleStatuses = ["accepted", "awaiting_payment", "confirmed"];
const negotiationWindowMs = 3 * 24 * 60 * 60 * 1000;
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
const calculateListingAmount = (animal, quantity) => {
    if (animal.priceUnit === "kg") {
        return animal.weightKg > 0 ? animal.price * animal.weightKg * quantity : null;
    }
    if (animal.priceUnit === "lot") {
        return quantity === (animal.quantity || 1) ? animal.price : null;
    }
    if (animal.priceUnit === "pair") {
        return quantity % 2 === 0 ? animal.price * (quantity / 2) : null;
    }
    return animal.price * quantity;
};
const calculateRequestAmount = (request) => {
    if (request.askingPrice == null) return null;
    return calculateListingAmount({
        price: request.askingPrice,
        priceUnit: request.askingPriceUnit,
        quantity: request.animal?.quantity,
        weightKg: request.animal?.weightKg
    }, request.requestedQuantity || 1);
};
const addressSnapshot = (address) => ({
    fullName: address.fullName,
    phone: address.phone,
    addressLine: address.addressLine,
    locality: address.locality,
    city: address.city,
    district: address.district,
    state: address.state,
    pinCode: address.pinCode,
    landmark: address.landmark || ""
});

const updateStatus = async ({ enquiry, status, actorId, actorRole, message, res }) => {
    const releasesInventory = Boolean(
        enquiry.inventoryReserved && ["rejected", "cancelled", "closed"].includes(status)
    );
    const startsOrderTracking = actorRole === "seller" &&
        status === "accepted" &&
        !enquiry.fulfillmentStatus;
    const reopensUnstartedOrder = actorRole === "buyer" &&
        status === "pending" &&
        enquiry.status === "accepted" &&
        enquiry.fulfillmentStatus === "new" &&
        enquiry.requestType !== "direct_purchase";
    const updated = await PurchaseRequest.findOneAndUpdate(
        {
            _id: enquiry._id,
            status: enquiry.status,
            [actorRole === "seller" ? "seller" : "buyer"]: actorId,
            ...(releasesInventory ? { inventoryReserved: true } : {})
        },
        {
            $set: {
                status,
                ...(actorRole === "buyer" && status === "pending" ? { sellerResponse: "" } : {}),
                ...(reopensUnstartedOrder ? {
                    negotiationExpiresAt: new Date(Date.now() + negotiationWindowMs)
                } : {}),
                ...(actorRole === "seller" && message ? { sellerResponse: message } : {}),
                ...(startsOrderTracking ? { fulfillmentStatus: "new" } : {}),
                ...(enquiry.requestType === "direct_purchase" && status === "accepted"
                    ? { orderStatus: "confirmed" }
                    : {}),
                ...(enquiry.requestType === "direct_purchase" && status === "rejected"
                    ? { orderStatus: "rejected", paymentStatus: "cancelled" }
                    : {}),
                ...(enquiry.requestType === "direct_purchase" && ["cancelled", "closed"].includes(status)
                    ? { orderStatus: "cancelled", paymentStatus: "cancelled" }
                    : {}),
                ...(reopensUnstartedOrder ? {
                    fulfillmentStatus: "new",
                    agreedAmount: null,
                    ...(enquiry.fulfillmentMethod === "delivery" ? { deliveryFee: null } : {})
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
    if (releasesInventory && updated.requestedQuantity) {
        await releaseListingQuantity(updated.animal, updated.requestedQuantity);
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
    let reservedQuantity = null;
    let reservedAnimalId = null;
    const animalId = req.params.animalId || req.body?.animalId;
    if (!mongoose.isValidObjectId(animalId)) {
        return validationError(res, "Listing ID is invalid.");
    }
    const requestType = typeof req.body?.requestType === "string"
        ? req.body.requestType.trim().toLowerCase()
        : "negotiation";
    if (!["negotiation", "direct_purchase", "delivery_order"].includes(requestType)) {
        return validationError(res, "Choose direct purchase, delivery order, or negotiation.");
    }
    const fulfillmentMethod = typeof req.body?.fulfillmentMethod === "string"
        ? req.body.fulfillmentMethod.trim().toLowerCase()
        : "";
    const paymentMethod = typeof req.body?.paymentMethod === "string"
        ? req.body.paymentMethod.trim().toLowerCase()
        : "";
    const deliveryAddressId = req.body?.deliveryAddressId;
    if (fulfillmentMethod && !["pickup", "delivery"].includes(fulfillmentMethod)) {
        return validationError(res, "Choose seller pickup or delivery.");
    }
    if (paymentMethod && !["demo_online", "cash", "cash_on_delivery"].includes(paymentMethod)) {
        return validationError(res, "Choose demo online payment or cash at handover.");
    }
    if (requestType === "direct_purchase" &&
        (!["pickup", "delivery"].includes(fulfillmentMethod) || !paymentMethod)) {
        return validationError(res, "Direct purchase requires a handover method and payment method.");
    }
    if (requestType === "delivery_order" &&
        (fulfillmentMethod !== "delivery" || !paymentMethod || !mongoose.isValidObjectId(deliveryAddressId))) {
        return validationError(res, "Delivery requests need a saved delivery address and payment method.");
    }
    const submittedMessage = typeof req.body?.message === "string" ? req.body.message.trim() : "";
    const message = submittedMessage || (
        requestType === "direct_purchase"
            ? fulfillmentMethod === "delivery"
                ? "I would like to buy this listing at the listed price and have it delivered to my saved address."
                : "I would like to buy this listing at the listed price and collect it from your farm."
            : requestType === "delivery_order"
                ? "I would like delivery to my saved address. Please share the delivery fee and arrangements."
                : ""
    );
    const directOrderHandover = fulfillmentMethod === "delivery" ? "delivery" : "pickup";
    if (message.length > 1000) {
        return validationError(res, "Enquiry message must be 1,000 characters or fewer.");
    }
    if (requestType === "negotiation" && !req.params.animalId && message.length < 10) {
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
    if (requestType !== "negotiation" && requestedQuantity === null) {
        return validationError(res, "Choose the quantity you want to purchase.");
    }
    if (offeredAmount !== null && (!Number.isFinite(offeredAmount) || offeredAmount < 1)) {
        return validationError(res, "Offered amount must be at least 1.");
    }

    try {
        const animal = await Animal.findOne(withPublicVisibility({
            _id: animalId,
            availability: "available"
        })).select("_id seller title category breed price priceUnit priceNegotiable quantity weightKg image images location pickupLocation");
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
        let deliveryAddress = null;
        if (fulfillmentMethod === "delivery") {
            const buyer = await User.findById(req.user.id).select("addresses");
            const savedAddress = buyer?.addresses?.id(deliveryAddressId);
            if (!savedAddress) {
                return validationError(res, "Choose a delivery address saved to your account.");
            }
            deliveryAddress = addressSnapshot(savedAddress);
        }

        let existing = await PurchaseRequest.findOne({
            animal: animal._id,
            buyer: req.user.id,
            status: { $in: activeStatuses }
        }).select("_id seller status createdAt requestType negotiationExpiresAt animal requestedQuantity inventoryReserved");
        if (existing && await expireNegotiationRequest(existing)) {
            existing = null;
        }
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
                message: "You already have an open purchase request for this listing. No new request was created. Continue the existing request or resolve it before starting another.",
                existingEnquiryId: existing._id.toString(),
                existingEnquiry: {
                    id: existing._id.toString(),
                    status: normalizedStatus(existing.status),
                    createdAt: existing.createdAt || null
                }
            });
        }

        const amountQuantity = requestedQuantity || 1;
        const agreedAmount = requestType === "direct_purchase"
            ? calculateListingAmount(animal, amountQuantity)
            : null;
        if (requestType === "direct_purchase" && agreedAmount === null) {
            return validationError(res, "The selected quantity cannot be priced from this listing. Ask the seller for a quote first.");
        }
        const shouldReserveInventory = Boolean(fulfillmentMethod && requestedQuantity);
        if (shouldReserveInventory) {
            const reservedListing = await reserveListingQuantity(animal._id, requestedQuantity);
            if (!reservedListing) {
                return res.status(409).json({
                    success: false,
                    message: "The available quantity changed. Refresh the listing and choose an available quantity."
                });
            }
            reservedQuantity = requestedQuantity;
            reservedAnimalId = animal._id;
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
            requestType,
            negotiationExpiresAt: new Date(Date.now() + negotiationWindowMs),
            ...(fulfillmentMethod ? { fulfillmentMethod } : {}),
            ...(deliveryAddress ? { deliveryAddress } : {}),
            ...(fulfillmentMethod === "pickup" ? { deliveryFee: 0 } : {}),
            ...(paymentMethod ? {
                paymentMethod,
                paymentType: paymentMethod === "demo_online" ? "demo" : "cash",
                paymentStatus: paymentMethod === "demo_online" ? "pending" : "cash_awaiting_payment",
                demoPaymentStatus: paymentMethod !== "demo_online"
                    ? "cash_due_at_handover"
                    : "not_started"
            } : {}),
            ...(agreedAmount !== null ? { agreedAmount } : {}),
            ...(requestType === "direct_purchase" ? {
                animalDetailsSnapshot: {
                    title: animal.title,
                    category: animal.category,
                    breed: animal.breed || "",
                    price: animal.price,
                    priceUnit: animal.priceUnit,
                    quantity: requestedQuantity,
                    weightKg: animal.weightKg ?? null,
                    image: animal.image || "",
                    images: animal.images || []
                },
                pickupAddress: animal.pickupLocation || animal.location || "",
                totalAmount: fulfillmentMethod === "pickup" ? agreedAmount : null,
                orderStatus: "pending"
            } : {}),
            ...(shouldReserveInventory ? { inventoryReserved: true } : {}),
            message,
            status: "pending",
            reviewStatus: "new",
            statusHistory: [{
                status: "pending",
                actor: req.user.id,
                actorRole: "buyer"
            }]
        });
        reservedQuantity = null;
        reservedAnimalId = null;
        const notificationDelivered = await publishNotifications([
            ...(animal.seller ? [{
                user: animal.seller,
                eventKey: `enquiry:${enquiry._id}:received`,
                type: "enquiry.received",
                title: requestType === "direct_purchase"
                    ? `A buyer placed a ${directOrderHandover} order`
                    : requestType === "delivery_order" ? "A buyer requested delivery" : "A buyer sent an enquiry",
                message: requestType === "direct_purchase"
                    ? `A buyer wants to purchase ${animal.title} at the listed price with ${directOrderHandover}.`
                    : requestType === "delivery_order"
                        ? `A buyer wants delivery of ${animal.title} to their saved address.`
                    : `A buyer is interested in ${animal.title}.`,
                targetPath: `/seller/purchase-requests/${enquiry._id}`
            }] : []),
            {
                user: req.user.id,
                eventKey: `enquiry:${enquiry._id}:sent`,
                type: "enquiry.sent",
                title: requestType === "direct_purchase"
                    ? `Your ${directOrderHandover} order was sent`
                    : requestType === "delivery_order" ? "Your delivery request was sent" : "Your purchase request was sent",
                message: requestType === "direct_purchase"
                    ? `Your ${directOrderHandover} order for ${animal.title} is with the seller.`
                    : requestType === "delivery_order"
                        ? `Your delivery request for ${animal.title} is with the seller.`
                    : `Your request about ${animal.title} is with the seller.`,
                targetPath: `/purchase-requests/${enquiry._id}`
            }
        ], "New enquiry");
        return res.status(201).json({
            success: true,
            message: notificationDelivered
                ? requestType === "direct_purchase"
                    ? `Your ${directOrderHandover} order request has been sent to the seller.`
                    : requestType === "delivery_order"
                        ? "Your delivery request has been sent to the seller."
                        : "Your enquiry has been sent to the seller."
                : `Your enquiry was sent. ${NOTIFICATION_FAILURE_MESSAGE}`,
            ...(!notificationDelivered ? { notificationWarning: NOTIFICATION_FAILURE_MESSAGE } : {}),
            data: serializeEnquiry(enquiry)
        });
    } catch (error) {
        if (reservedQuantity && reservedAnimalId) {
            try {
                await releaseListingQuantity(reservedAnimalId, reservedQuantity);
            } catch (releaseError) {
                console.error("Reserved listing quantity could not be restored after a failed purchase request:", releaseError);
            }
        }
        if (error.code === 11000) {
            let existingEnquiry;
            try {
                existingEnquiry = await PurchaseRequest.findOne({
                    animal: animalId,
                    buyer: req.user.id,
                    status: { $in: activeStatuses }
                }).select("_id status createdAt");
            } catch (lookupError) {
                console.error("Existing enquiry could not be loaded after a duplicate submission:", lookupError);
            }
            return res.status(409).json({
                success: false,
                message: "You already have an open purchase request for this listing. No new request was created. Continue the existing request or resolve it before starting another.",
                ...(existingEnquiry ? {
                    existingEnquiryId: existingEnquiry._id.toString(),
                    existingEnquiry: {
                        id: existingEnquiry._id.toString(),
                        status: normalizedStatus(existingEnquiry.status),
                        createdAt: existingEnquiry.createdAt || null
                    }
                } : {})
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
    const agreedAmount = req.body?.agreedAmount === undefined || req.body?.agreedAmount === ""
        ? undefined
        : Number(req.body.agreedAmount);
    const deliveryFee = req.body?.deliveryFee === undefined || req.body?.deliveryFee === ""
        ? undefined
        : Number(req.body.deliveryFee);
    if (!["responded", "accepted", "rejected", "awaiting_payment", "closed", "cancelled"].includes(status)) {
        return validationError(res, "Choose a valid purchase request update.");
    }
    if (sellerTerms.length > 2000) {
        return validationError(res, "Seller terms must be 2,000 characters or fewer.");
    }
    if (agreedAmount !== undefined &&
        (!Number.isFinite(agreedAmount) || agreedAmount < 1 || agreedAmount > 1000000000000)) {
        return validationError(res, "The agreed amount must be a positive amount.");
    }
    if (deliveryFee !== undefined &&
        (!Number.isFinite(deliveryFee) || deliveryFee < 0 || deliveryFee > 1000000000000)) {
        return validationError(res, "The delivery fee must be zero or a positive amount.");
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
        if (await expireNegotiationRequest(request)) {
            return res.status(409).json({
                success: false,
                message: "The three-day negotiation period ended. This request is now closed."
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
        const amountToAgree = request.requestType === "direct_purchase"
            ? request.agreedAmount ?? agreedAmount
            : agreedAmount ?? request.agreedAmount ?? request.offeredAmount ??
                calculateRequestAmount(request);
        const feeToQuote = request.fulfillmentMethod === "pickup"
            ? 0
            : deliveryFee ?? request.deliveryFee;
        if (status === "accepted" &&
            request.fulfillmentMethod === "delivery" &&
            feeToQuote == null) {
            return validationError(res, "Add the delivery fee before accepting this delivery request.");
        }
        const releasesInventory = Boolean(
            request.inventoryReserved && ["rejected", "cancelled", "closed"].includes(status)
        );
        const updated = await PurchaseRequest.findOneAndUpdate(
            {
                _id: request._id,
                status: request.status,
                seller: req.user.id,
                ...(releasesInventory ? { inventoryReserved: true } : {})
            },
            {
                $set: {
                    status,
                    ...(releasesInventory ? { inventoryReserved: false } : {}),
                    sellerTerms: sellerTerms || request.sellerTerms || "",
                    ...(sellerTerms ? { sellerResponse: sellerTerms } : {}),
                    ...(request.requestType === "direct_purchase" && status === "accepted" ? {
                        orderStatus: "confirmed",
                        totalAmount: amountToAgree + (feeToQuote ?? 0)
                    } : {}),
                    ...(request.requestType === "direct_purchase" && status === "rejected" ? {
                        orderStatus: "rejected",
                        paymentStatus: "cancelled"
                    } : {}),
                    ...(request.requestType === "direct_purchase" && ["cancelled", "closed"].includes(status) ? {
                        orderStatus: "cancelled",
                        paymentStatus: "cancelled"
                    } : {}),
                    ...(amountToAgree != null
                        ? { agreedAmount: amountToAgree }
                        : {}),
                    ...(request.fulfillmentMethod === "pickup" || deliveryFee !== undefined
                        ? { deliveryFee: feeToQuote }
                        : {}),
                    ...(status === "accepted" && !request.fulfillmentStatus
                        ? { fulfillmentStatus: "new" }
                        : {}),
                    ...(status === "accepted"
                        ? {
                            negotiationExpiresAt: request.paymentMethod === "demo_online"
                                ? new Date(Date.now() + negotiationWindowMs)
                                : null
                        }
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
        if (releasesInventory && updated.requestedQuantity) {
            await releaseListingQuantity(updated.animal, updated.requestedQuantity);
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
        if (request.requestType === "direct_purchase" && request.fulfillmentMethod) {
            return res.status(409).json({
                success: false,
                message: "Confirm livestock receipt after the seller marks the order delivered."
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

export const confirmPurchaseRequestReceipt = async (req, res) => {
    if (!mongoose.isValidObjectId(req.params.id)) {
        return validationError(res, "Purchase request ID is invalid.");
    }

    try {
        let request = await PurchaseRequest.findOne({
            _id: req.params.id,
            buyer: req.user.id
        });
        if (!request) {
            return res.status(404).json({
                success: false,
                message: "Order not found."
            });
        }
        if (request.requestType !== "direct_purchase" || !request.fulfillmentMethod) {
            return res.status(409).json({
                success: false,
                message: "Livestock receipt confirmation is only available for confirmed orders."
            });
        }
        if (!["delivered", "completed"].includes(request.fulfillmentStatus)) {
            return res.status(409).json({
                success: false,
                message: "Confirm receipt after the seller marks the order delivered."
            });
        }

        if (!request.buyerReceiptConfirmation) {
            const confirmedAt = new Date();
            const updated = await PurchaseRequest.findOneAndUpdate(
                {
                    _id: request._id,
                    buyer: req.user.id,
                    fulfillmentStatus: "delivered",
                    buyerReceiptConfirmation: null
                },
                { $set: { buyerReceiptConfirmation: confirmedAt } },
                { new: true, runValidators: true }
            );
            request = updated || await PurchaseRequest.findOne({
                _id: request._id,
                buyer: req.user.id
            });
        }
        if (!request?.buyerReceiptConfirmation) {
            return res.status(409).json({
                success: false,
                message: "This order changed before receipt could be confirmed. Refresh and try again."
            });
        }

        request = await completeOrderIfReady(request, req.user.id, "buyer");
        const notificationDelivered = await publishNotifications([{
            user: request.seller,
            eventKey: `purchase-request:${request._id}:receipt:${request.buyerReceiptConfirmation.getTime?.() || Date.now()}`,
            type: "enquiry.updated",
            title: request.status === "completed" ? "Order completed" : "Buyer confirmed livestock receipt",
            message: request.status === "completed"
                ? "The buyer confirmed receipt and the payment requirements are complete."
                : "The buyer confirmed receipt. The order will complete when payment confirmation is recorded.",
            targetPath: `/seller/orders/${request._id}`
        }], "Buyer order receipt");

        return res.status(200).json({
            success: true,
            message: request.status === "completed"
                ? "Receipt confirmed and the order is complete."
                : "Receipt confirmed. The order will complete after payment is confirmed.",
            ...(!notificationDelivered ? { notificationWarning: NOTIFICATION_FAILURE_MESSAGE } : {}),
            data: serializeEnquiry(request)
        });
    } catch (error) {
        console.error("Buyer order receipt confirmation failed:", error);
        return res.status(500).json({
            success: false,
            message: "Livestock receipt could not be confirmed right now."
        });
    }
};

export const simulatePurchaseRequestPayment = async (req, res) => {
    if (!mongoose.isValidObjectId(req.params.id)) {
        return validationError(res, "Purchase request ID is invalid.");
    }
    const outcome = typeof req.body?.outcome === "string"
        ? req.body.outcome.trim().toLowerCase()
        : "success";
    const paymentOption = typeof req.body?.paymentOption === "string"
        ? req.body.paymentOption.trim().toLowerCase()
        : "upi";
    if (!["success", "failure"].includes(outcome)) {
        return validationError(res, "Choose a valid demo payment result.");
    }
    if (!demoPaymentOptions.includes(paymentOption)) {
        return validationError(res, "Choose a valid demo payment option.");
    }

    try {
        let request = await PurchaseRequest.findOne({
            _id: req.params.id,
            buyer: req.user.id
        });
        if (!request) {
            return res.status(404).json({
                success: false,
                message: "Purchase request not found."
            });
        }
        if (request.demoPaymentStatus === "simulated_success" || request.paymentStatus === "paid_demo") {
            return res.status(200).json({
                success: true,
                message: "Demo payment was already simulated. No money was collected.",
                data: serializeEnquiry(request)
            });
        }
        if (
            !completionEligibleStatuses.includes(request.status) ||
            request.paymentMethod !== "demo_online" ||
            !(request.agreedAmount > 0) ||
            (request.fulfillmentMethod === "delivery" &&
                (request.deliveryFee == null || !request.deliveryAddress))
        ) {
            return res.status(409).json({
                success: false,
                message: "The seller must accept the order and confirm the final price and delivery fee before the demo checkout can run."
            });
        }

        const completedAt = new Date();
        const demoPaymentUpdate = simulateDemoPayment(outcome, paymentOption, completedAt);
        let updated = await PurchaseRequest.findOneAndUpdate(
            {
                _id: request._id,
                buyer: req.user.id,
                status: { $in: completionEligibleStatuses },
                paymentMethod: "demo_online",
                paymentStatus: { $ne: "paid_demo" },
                demoPaymentStatus: { $ne: "simulated_success" },
                agreedAmount: { $gt: 0 },
                ...(request.fulfillmentMethod === "delivery"
                    ? { deliveryFee: { $gte: 0 }, deliveryAddress: { $ne: null } }
                    : {})
            },
            {
                $set: {
                    ...demoPaymentUpdate,
                    ...(outcome === "success" ? { negotiationExpiresAt: null } : {})
                }
            },
            { new: true, runValidators: true }
        );
        if (!updated) {
            return res.status(409).json({
                success: false,
                message: "This order changed before the demo payment could be recorded. Refresh and try again."
            });
        }
        if (outcome === "success") {
            updated = await completeOrderIfReady(updated, req.user.id, "buyer");
        }

        const notificationDelivered = outcome === "success"
            ? await publishNotifications([{
                user: updated.seller,
                eventKey: `purchase-request:${updated._id}:demo-payment:${completedAt.getTime()}`,
                type: "enquiry.updated",
                title: "Buyer completed the demo checkout",
                message: "This is a simulated payment only. No money was collected or verified.",
                targetPath: `/seller/orders/${updated._id}`
            }], "Demo purchase payment")
            : true;

        return res.status(200).json({
            success: true,
            message: outcome === "success"
                ? notificationDelivered
                    ? "Demo payment simulated successfully. No real money was charged."
                    : `Demo payment was simulated. No real money was charged. ${NOTIFICATION_FAILURE_MESSAGE}`
                : "Demo payment failed as simulated. No real money was charged.",
            ...(!notificationDelivered ? { notificationWarning: NOTIFICATION_FAILURE_MESSAGE } : {}),
            data: serializeEnquiry(updated)
        });
    } catch (error) {
        console.error("Demo purchase payment could not be simulated:", error);
        return res.status(500).json({
            success: false,
            message: "The demo checkout could not be completed right now."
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
        if (await expireNegotiationRequest(enquiry)) {
            return res.status(409).json({
                success: false,
                message: "The three-day negotiation period ended. This request is now closed."
            });
        }
        if (hasCompletionConfirmation(enquiry)) {
            return res.status(409).json({
                success: false,
                message: "This request cannot be reopened after either party confirms completion."
            });
        }
        if (enquiry.requestType === "direct_purchase" && enquiry.status === "accepted") {
            return res.status(409).json({
                success: false,
                message: "This is a fixed-price order. Contact the seller directly about changes before fulfillment starts."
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
