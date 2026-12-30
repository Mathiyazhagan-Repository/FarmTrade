import mongoose from "mongoose";
import Animal from "../Models/Animal.js";
import PurchaseRequest from "../Models/PurchaseRequest.js";
import User from "../Models/User.js";
import { syncSellerEnquiryOwners } from "../Utils/enquiryOwnership.js";
import {
    NOTIFICATION_FAILURE_MESSAGE,
    publishNotifications
} from "../Utils/notifications.js";
import { releaseListingQuantity } from "../Utils/listingInventory.js";
import { completeOrderIfReady } from "../Utils/orderCompletion.js";
import {
    populatePurchaseRequest,
    serializePurchaseRequest
} from "../Utils/purchaseRequestSerialization.js";

const fulfillmentStatuses = [
    "new",
    "processing",
    "ready_for_pickup",
    "in_transit",
    "delivered",
    "completed",
    "cancelled"
];
const activeRequestStatuses = ["accepted", "awaiting_payment", "confirmed"];
const orderableRequestStatuses = [...activeRequestStatuses, "completed"];
const orderableSellerStatuses = [...orderableRequestStatuses, "cancelled"];
const transitions = {
    new: ["processing", "cancelled"],
    processing: ["ready_for_pickup", "in_transit", "cancelled"],
    ready_for_pickup: ["in_transit", "delivered", "cancelled"],
    in_transit: ["delivered"],
    delivered: []
};
const validMethods = ["pickup", "local_transport", "delivery"];
const validOrderFilters = ["all", ...fulfillmentStatuses];
const escapeRegex = (value) => value.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");

const sendError = (res, status, message) => res.status(status).json({
    success: false,
    message
});

const orderEligibilityFilter = (sellerId) => ({
    seller: sellerId,
    $or: [
        {
            fulfillmentStatus: { $in: fulfillmentStatuses },
            status: { $in: orderableSellerStatuses }
        },
        { status: { $in: orderableRequestStatuses } },
        { status: "cancelled", "statusHistory.status": "accepted" }
    ]
});

const orderStatusFilter = (status) => {
    if (status === "new") {
        return {
            $or: [
                { fulfillmentStatus: "new" },
                {
                    fulfillmentStatus: { $exists: false },
                    status: { $in: activeRequestStatuses }
                }
            ]
        };
    }
    if (status === "completed") {
        return {
            $or: [
                { status: "completed" },
                { fulfillmentStatus: "completed" },
            ]
        };
    }
    if (status === "cancelled") {
        return {
            $or: [
                { fulfillmentStatus: "cancelled" },
                { status: "cancelled", "statusHistory.status": "accepted" }
            ]
        };
    }
    return { fulfillmentStatus: status };
};

const orderStatusExpression = {
    $switch: {
        branches: [
            { case: { $eq: ["$status", "completed"] }, then: "completed" },
            { case: { $eq: ["$status", "cancelled"] }, then: "cancelled" }
        ],
        default: { $ifNull: ["$fulfillmentStatus", "new"] }
    }
};

const serializeSellerOrder = (purchaseRequest) => {
    const data = typeof purchaseRequest.toObject === "function"
        ? purchaseRequest.toObject()
        : purchaseRequest;
    const request = serializePurchaseRequest(data);
    const fallbackStatus = request.status === "completed"
        ? "completed"
        : request.status === "cancelled"
            ? "cancelled"
            : "new";
    const fulfillmentStatus = ["completed", "cancelled"].includes(request.status)
        ? request.status
        : data.fulfillmentStatus || fallbackStatus;
    return {
        ...request,
        reference: `FT-${request.id.slice(-8).toUpperCase()}`,
        fulfillmentStatus,
        fulfillmentMethod: data.fulfillmentMethod || null,
        agreedAmount: data.agreedAmount ?? null,
        amountSource: data.agreedAmount == null ? null : "seller_reported",
        paymentStatus: request.paymentStatus,
        paymentMethod: data.paymentMethod || null,
        demoPaymentStatus: data.demoPaymentStatus || "not_started",
        demoPaymentCompletedAt: data.demoPaymentCompletedAt || null,
        deliveryFee: data.deliveryFee ?? null,
        deliveryAddress: data.deliveryAddress || null,
        pickupInstructions: data.pickupInstructions || "",
        deliveryInfo: data.deliveryInfo || "",
        totalAmount: data.totalAmount ?? (
            data.agreedAmount != null && data.deliveryFee != null
                ? data.agreedAmount + data.deliveryFee
                : data.agreedAmount ?? null
        ),
        orderStatus: request.orderStatus,
        buyerReceiptConfirmation: data.buyerReceiptConfirmation || null,
        sellerPaymentConfirmation: data.sellerPaymentConfirmation || null,
        fulfillmentHistory: (data.fulfillmentHistory || []).map((entry) => ({
            status: entry.status,
            actorRole: entry.actorRole,
            message: entry.message || "",
            createdAt: entry.createdAt
        }))
    };
};

const populateOrder = populatePurchaseRequest;

export const getSellerOrders = async (req, res) => {
    const status = typeof req.query?.status === "string"
        ? req.query.status.trim().toLowerCase()
        : "all";
    if (!validOrderFilters.includes(status)) {
        return sendError(res, 400, "Choose a valid order status.");
    }
    const search = typeof req.query?.search === "string" ? req.query.search.trim() : "";
    if (search.length > 100) {
        return sendError(res, 400, "Search must be 100 characters or fewer.");
    }
    const page = Number(req.query?.page ?? 1);
    const limit = Number(req.query?.limit ?? 20);
    if (!Number.isInteger(page) || page < 1 || !Number.isInteger(limit) || limit < 1 || limit > 50) {
        return sendError(res, 400, "Page must be positive and limit must be between 1 and 50.");
    }

    try {
        await syncSellerEnquiryOwners(req.user.id);
        const eligibility = orderEligibilityFilter(req.user.id);
        const clauses = [eligibility];
        if (status !== "all") clauses.push(orderStatusFilter(status));
        if (search) {
            const pattern = new RegExp(escapeRegex(search), "i");
            const [animalIds, buyerIds] = await Promise.all([
                Animal.find({ seller: req.user.id, title: pattern }).distinct("_id"),
                User.find({ name: pattern }).distinct("_id")
            ]);
            clauses.push({
                $or: [
                    { animal: { $in: animalIds } },
                    { buyer: { $in: buyerIds } },
                    { message: pattern },
                    { sellerTerms: pattern },
                    { sellerResponse: pattern }
                ]
            });
        }
        const filter = { $and: clauses };
        const [total, counts] = await Promise.all([
            PurchaseRequest.countDocuments(filter),
            PurchaseRequest.aggregate([
                { $match: eligibility },
                { $group: { _id: orderStatusExpression, count: { $sum: 1 } } }
            ])
        ]);
        const summary = Object.fromEntries(fulfillmentStatuses.map((value) => [value, 0]));
        for (const count of counts) summary[count._id] = count.count;
        const totalPages = Math.max(1, Math.ceil(total / limit));
        const safePage = Math.min(page, totalPages);
        const orders = await populateOrder(
            PurchaseRequest.find(filter)
                .sort({ updatedAt: -1, _id: -1 })
                .skip((safePage - 1) * limit)
                .limit(limit)
        );

        return res.status(200).json({
            success: true,
            data: orders.map(serializeSellerOrder),
            meta: {
                page: safePage,
                limit,
                total,
                totalPages
            },
            summary
        });
    } catch (error) {
        console.error("Seller orders could not be loaded:", error);
        return sendError(res, 500, "Your orders could not be loaded right now.");
    }
};

export const getSellerOrder = async (req, res) => {
    if (!mongoose.isValidObjectId(req.params.id)) {
        return sendError(res, 400, "Order reference is invalid.");
    }
    try {
        await syncSellerEnquiryOwners(req.user.id);
        const order = await populateOrder(PurchaseRequest.findOne({
            $and: [
                { _id: req.params.id },
                orderEligibilityFilter(req.user.id)
            ]
        }));
        if (!order) return sendError(res, 404, "Order not found.");
        return res.status(200).json({
            success: true,
            data: serializeSellerOrder(order)
        });
    } catch (error) {
        console.error("Seller order could not be loaded:", error);
        return sendError(res, 500, "Order details could not be loaded right now.");
    }
};

export const updateSellerOrder = async (req, res) => {
    if (!mongoose.isValidObjectId(req.params.id)) {
        return sendError(res, 400, "Order reference is invalid.");
    }
    const body = req.body && typeof req.body === "object" && !Array.isArray(req.body)
        ? req.body
        : {};
    const allowedFields = new Set([
        "status",
        "fulfillmentMethod",
        "agreedAmount",
        "deliveryFee",
        "pickupInstructions",
        "deliveryInfo",
        "note"
    ]);
    if (Object.keys(body).some((field) => !allowedFields.has(field))) {
        return sendError(res, 400, "This order update includes a field sellers cannot change.");
    }
    if (Object.keys(body).length === 0) {
        return sendError(res, 400, "Add an order update before saving.");
    }

    const nextStatus = body.status === undefined
        ? undefined
        : typeof body.status === "string" ? body.status.trim().toLowerCase() : "";
    if (nextStatus !== undefined &&
        !["processing", "ready_for_pickup", "in_transit", "delivered", "cancelled"].includes(nextStatus)) {
        return sendError(res, 400, "Only permitted fulfillment updates can be selected.");
    }
    const method = body.fulfillmentMethod === undefined
        ? undefined
        : typeof body.fulfillmentMethod === "string" ? body.fulfillmentMethod.trim().toLowerCase() : "";
    if (method !== undefined && method !== "" && !validMethods.includes(method)) {
        return sendError(res, 400, "Choose pickup, local transport, or seller-arranged delivery.");
    }
    const amount = body.agreedAmount === undefined
        ? undefined
        : body.agreedAmount === "" || body.agreedAmount === null
            ? null
            : Number(body.agreedAmount);
    const deliveryFee = body.deliveryFee === undefined
        ? undefined
        : body.deliveryFee === "" || body.deliveryFee === null
            ? null
            : Number(body.deliveryFee);
    if (amount !== undefined && amount !== null &&
        (!Number.isFinite(amount) || amount < 1 || amount > 1000000000000)) {
        return sendError(res, 400, "The seller-reported agreed amount must be a positive amount.");
    }
    if (deliveryFee !== undefined && deliveryFee !== null &&
        (!Number.isFinite(deliveryFee) || deliveryFee < 0 || deliveryFee > 1000000000000)) {
        return sendError(res, 400, "The delivery fee must be zero or a positive amount.");
    }
    const pickupInstructions = body.pickupInstructions === undefined
        ? undefined
        : typeof body.pickupInstructions === "string" ? body.pickupInstructions.trim() : null;
    const deliveryInfo = body.deliveryInfo === undefined
        ? undefined
        : typeof body.deliveryInfo === "string" ? body.deliveryInfo.trim() : null;
    const note = body.note === undefined
        ? ""
        : typeof body.note === "string" ? body.note.trim() : null;
    if (pickupInstructions === null || pickupInstructions?.length > 1000) {
        return sendError(res, 400, "Pickup instructions must be 1,000 characters or fewer.");
    }
    if (deliveryInfo === null || deliveryInfo?.length > 1000) {
        return sendError(res, 400, "Delivery information must be 1,000 characters or fewer.");
    }
    if (note === null || note.length > 500) {
        return sendError(res, 400, "Order history notes must be 500 characters or fewer.");
    }

    try {
        const request = await PurchaseRequest.findOne({
            _id: req.params.id,
            seller: req.user.id
        });
        if (!request) return sendError(res, 404, "Order not found.");
        if (
            ["completed", "cancelled"].includes(request.status) ||
            request.completionConfirmations?.buyerConfirmedAt ||
            request.completionConfirmations?.sellerConfirmedAt
        ) {
            return sendError(res, 409, "This order cannot be changed after cancellation or a completion confirmation.");
        }
        if (!orderableRequestStatuses.includes(request.status) ||
            !fulfillmentStatuses.includes(request.fulfillmentStatus || "new")) {
            return sendError(res, 409, "This purchase request is not available for seller fulfillment updates.");
        }

        const currentStatus = request.fulfillmentStatus || (
            request.status === "completed" ? "completed" : "new"
        );
        if (["completed", "cancelled"].includes(currentStatus)) {
            return sendError(res, 409, "Completed or cancelled orders cannot be changed.");
        }
        const nextMethod = method === undefined
            ? request.fulfillmentMethod || null
            : method || null;
        if (
            request.paymentMethod &&
            request.fulfillmentMethod &&
            nextMethod !== request.fulfillmentMethod
        ) {
            return sendError(res, 409, "This buyer-selected handover method cannot be changed in seller fulfillment.");
        }
        if (
            request.paymentMethod &&
            ((amount !== undefined && amount !== request.agreedAmount) ||
                (deliveryFee !== undefined && deliveryFee !== request.deliveryFee))
        ) {
            return sendError(res, 409, "The buyer-confirmed price and delivery fee cannot be changed after order acceptance.");
        }
        if (method !== undefined && currentStatus !== "new") {
            return sendError(res, 409, "Choose the fulfillment method before processing begins.");
        }
        if (amount !== undefined && currentStatus !== "new") {
            return sendError(res, 409, "The seller-reported amount can only be set before processing begins.");
        }
        if (deliveryFee !== undefined && currentStatus !== "new") {
            return sendError(res, 409, "The delivery fee can only be set before processing begins.");
        }
        if (nextStatus && !transitions[currentStatus]?.includes(nextStatus)) {
            return sendError(res, 409, `This order cannot move from ${currentStatus} to ${nextStatus}.`);
        }
        if (nextStatus === "processing" && !nextMethod) {
            return sendError(res, 409, "Choose pickup or a transport method before processing begins.");
        }
        if (
            nextStatus === "processing" &&
            request.paymentMethod === "demo_online" &&
            request.demoPaymentStatus !== "simulated_success"
        ) {
            return sendError(res, 409, "The buyer must finish the demo online payment step before processing starts.");
        }
        if (
            nextStatus === "processing" &&
            request.fulfillmentMethod === "delivery" &&
            request.deliveryFee == null &&
            deliveryFee == null
        ) {
            return sendError(res, 409, "Add the delivery fee before processing this order.");
        }
        if (nextStatus === "ready_for_pickup" &&
            !["pickup", "local_transport"].includes(nextMethod)) {
            return sendError(res, 409, "Only pickup or local-transport orders can be marked ready for pickup.");
        }
        if (nextStatus === "in_transit" &&
            !["local_transport", "delivery"].includes(nextMethod)) {
            return sendError(res, 409, "In-transit updates are only available for seller-arranged transport.");
        }
        if (nextStatus === "delivered" && (
            (nextMethod === "pickup" && currentStatus !== "ready_for_pickup") ||
            (["local_transport", "delivery"].includes(nextMethod) && currentStatus !== "in_transit")
        )) {
            return sendError(res, 409, "Mark an order delivered only after it is ready for pickup or in transit.");
        }
        if (deliveryInfo?.length && !["local_transport", "delivery"].includes(nextMethod)) {
            return sendError(res, 409, "Delivery information is only available for seller-arranged transport.");
        }
        if (nextStatus === "cancelled" && !["accepted", "awaiting_payment"].includes(request.status)) {
            return sendError(res, 409, "This request can no longer be cancelled through seller order management.");
        }

        const set = {};
        const releasesInventory = nextStatus === "cancelled" &&
            request.inventoryReserved &&
            Number.isInteger(request.requestedQuantity);
        if (releasesInventory) set.inventoryReserved = false;
        if (method !== undefined) set.fulfillmentMethod = nextMethod;
        if (amount !== undefined) set.agreedAmount = amount;
        if (nextMethod === "pickup") set.deliveryFee = 0;
        else if (deliveryFee !== undefined) set.deliveryFee = deliveryFee;
        const nextAmount = amount === undefined ? request.agreedAmount : amount;
        const nextFee = nextMethod === "pickup"
            ? 0
            : deliveryFee === undefined ? request.deliveryFee : deliveryFee;
        if (nextAmount != null && nextFee != null) {
            set.totalAmount = nextAmount + nextFee;
        }
        if (pickupInstructions !== undefined) set.pickupInstructions = pickupInstructions;
        if (deliveryInfo !== undefined) set.deliveryInfo = deliveryInfo;
        if (nextStatus) {
            set.fulfillmentStatus = nextStatus;
            set.orderStatus = ({
                new: "confirmed",
                processing: "preparing",
                ready_for_pickup: "ready_for_pickup",
                in_transit: "out_for_delivery",
                delivered: "delivered",
                cancelled: "cancelled"
            })[nextStatus];
            if (nextStatus === "cancelled") {
                set.status = "cancelled";
                set.paymentStatus = "cancelled";
            }
        }
        const update = { $set: set };
        if (nextStatus) {
            update.$push = {
                fulfillmentHistory: {
                    status: nextStatus,
                    actor: req.user.id,
                    actorRole: "seller",
                    message: note || (nextStatus === "cancelled" ? "Seller cancelled the order." : "")
                }
            };

            if (nextStatus === "cancelled") {
                update.$push.statusHistory = {
                    status: "cancelled",
                    actor: req.user.id,
                    actorRole: "seller",
                    message: note || "Seller cancelled the order."
                };
            }
        }
        const updated = await PurchaseRequest.findOneAndUpdate(
            {
                _id: request._id,
                seller: req.user.id,
                status: request.status,
                fulfillmentStatus: request.fulfillmentStatus ?? null,
                "completionConfirmations.buyerConfirmedAt": null,
                "completionConfirmations.sellerConfirmedAt": null,
                ...(releasesInventory ? { inventoryReserved: true } : {})
            },
            update,
            { new: true, runValidators: true }
        );
        if (!updated) {
            return sendError(res, 409, "This order changed before your update was saved. Refresh and try again.");
        }
        if (releasesInventory) {
            await releaseListingQuantity(updated.animal, updated.requestedQuantity);
        }
        const populated = await populateOrder(PurchaseRequest.findOne({
            _id: updated._id,
            seller: req.user.id
        }));
        const notificationDelivered = await publishNotifications([{
            user: updated.buyer,
            eventKey: `purchase-request:${updated._id}:seller-order:${updated.updatedAt?.getTime?.() || Date.now()}`,
            type: "enquiry.updated",
            title: nextStatus
                ? `Order updated: ${nextStatus.replaceAll("_", " ")}`
                : "The seller updated your order details",
            message: "Open your purchase request to review the latest handover and delivery details.",
            targetPath: `/purchase-requests/${updated._id}`
        }], "Seller order update");
        return res.status(200).json({
            success: true,
            message: notificationDelivered
                ? nextStatus
                    ? `Order updated to ${nextStatus.replaceAll("_", " ")}.`
                    : "Order details saved."
                : `Order updated. ${NOTIFICATION_FAILURE_MESSAGE}`,
            ...(!notificationDelivered ? { notificationWarning: NOTIFICATION_FAILURE_MESSAGE } : {}),
            data: serializeSellerOrder(populated || updated)
        });
    } catch (error) {
        if (error instanceof mongoose.Error.ValidationError) {
            return sendError(res, 400, error.message);
        }
        console.error("Seller order update failed:", error);
        return sendError(res, 500, "This order could not be updated right now.");
    }
};

export const confirmSellerCashReceived = async (req, res) => {
    if (!mongoose.isValidObjectId(req.params.id)) {
        return sendError(res, 400, "Order reference is invalid.");
    }

    try {
        let order = await PurchaseRequest.findOne({
            _id: req.params.id,
            seller: req.user.id
        });
        if (!order) return sendError(res, 404, "Order not found.");
        if (!["cash", "cash_on_delivery"].includes(order.paymentMethod)) {
            return sendError(res, 409, "Cash received can only be confirmed for a cash order.");
        }
        if (order.fulfillmentStatus !== "delivered") {
            return sendError(res, 409, "Confirm cash after the livestock has been handed over.");
        }
        if (order.sellerPaymentConfirmation) {
            return res.status(200).json({
                success: true,
                message: "Cash receipt was already confirmed.",
                data: serializeSellerOrder(order)
            });
        }

        const confirmedAt = new Date();
        const updated = await PurchaseRequest.findOneAndUpdate(
            {
                _id: order._id,
                seller: req.user.id,
                fulfillmentStatus: "delivered",
                sellerPaymentConfirmation: null,
                status: { $in: activeRequestStatuses }
            },
            {
                $set: {
                    sellerPaymentConfirmation: confirmedAt,
                    paymentStatus: "cash_received"
                }
            },
            { new: true, runValidators: true }
        );
        if (!updated) {
            return sendError(res, 409, "This order changed before cash receipt could be recorded. Refresh and try again.");
        }
        order = await completeOrderIfReady(updated, req.user.id, "seller");
        const notificationDelivered = await publishNotifications([{
            user: order.buyer,
            eventKey: `purchase-request:${order._id}:cash-received:${confirmedAt.getTime()}`,
            type: "enquiry.updated",
            title: order.status === "completed" ? "Order completed" : "Seller confirmed cash received",
            message: order.status === "completed"
                ? "The livestock receipt and cash payment are both confirmed."
                : "The seller confirmed cash receipt. Confirm livestock receipt to complete the order.",
            targetPath: `/purchase-requests/${order._id}`
        }], "Seller cash receipt confirmation");

        return res.status(200).json({
            success: true,
            message: order.status === "completed"
                ? "Cash received and the order is complete."
                : "Cash receipt confirmed. The order will complete after the buyer confirms receipt.",
            ...(!notificationDelivered ? { notificationWarning: NOTIFICATION_FAILURE_MESSAGE } : {}),
            data: serializeSellerOrder(order)
        });
    } catch (error) {
        console.error("Seller cash receipt confirmation failed:", error);
        return sendError(res, 500, "Cash receipt could not be confirmed right now.");
    }
};
