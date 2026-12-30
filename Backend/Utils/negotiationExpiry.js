import PurchaseRequest from "../Models/PurchaseRequest.js";
import { publishNotifications } from "./notifications.js";
import { releaseListingQuantity } from "./listingInventory.js";

const negotiationStatuses = ["pending", "responded"];

const isExpirableRequest = (request) => (
    negotiationStatuses.includes(request.status) &&
    ["negotiation", "delivery_order", "direct_purchase"].includes(request.requestType || "negotiation")
) || (
    request.status === "accepted" &&
    request.requestType === "direct_purchase" &&
    request.paymentMethod === "demo_online" &&
    request.demoPaymentStatus !== "simulated_success"
);

export const expireNegotiationRequest = async (request, now = new Date()) => {
    if (
        !request.negotiationExpiresAt ||
        request.negotiationExpiresAt > now ||
        !isExpirableRequest(request)
    ) {
        return null;
    }

    const expired = await PurchaseRequest.findOneAndUpdate(
        {
            _id: request._id,
            status: request.status,
            negotiationExpiresAt: { $lte: now },
            ...(request.inventoryReserved ? { inventoryReserved: true } : {})
        },
        {
            $set: {
                status: "closed",
                ...(request.inventoryReserved ? { inventoryReserved: false } : {}),
                ...(request.status === "accepted" ? { fulfillmentStatus: "cancelled" } : {})
            },
            $push: {
                statusHistory: {
                    status: "closed",
                    actorRole: "system",
                    message: request.status === "accepted"
                        ? "The demo checkout period ended without a simulated payment. This order was closed."
                        : "The three-day request period ended. This request was closed."
                },
                ...(request.status === "accepted" ? {
                    fulfillmentHistory: {
                        status: "cancelled",
                        actorRole: "system",
                        message: "The demo checkout period ended before payment simulation."
                    }
                } : {})
            }
        },
        { new: true, runValidators: true }
    );
    if (!expired) return null;
    if (request.inventoryReserved && request.requestedQuantity) {
        await releaseListingQuantity(request.animal, request.requestedQuantity);
    }

    await publishNotifications([
        {
            user: expired.buyer,
            eventKey: `purchase-request:${expired._id}:negotiation-expired`,
            type: "enquiry.updated",
            title: "The purchase-request period ended",
            message: "This request was closed after its three-day response or checkout period ended.",
            targetPath: `/purchase-requests/${expired._id}`
        },
        ...(expired.seller ? [{
            user: expired.seller,
            eventKey: `purchase-request:${expired._id}:negotiation-expired`,
            type: "enquiry.updated",
            title: "A purchase request closed",
            message: "The request was closed after its three-day response or checkout period ended.",
            targetPath: `/seller/purchase-requests/${expired._id}`
        }] : [])
    ], "Negotiation expiry");

    return expired;
};

export const expireExpiredNegotiations = async (now = new Date()) => {
    const requests = await PurchaseRequest.find({
        status: { $in: [...negotiationStatuses, "accepted"] },
        negotiationExpiresAt: { $lte: now }
    })
        .select("_id buyer seller animal status requestType negotiationExpiresAt inventoryReserved requestedQuantity paymentMethod demoPaymentStatus")
        .limit(100);

    for (const request of requests) {
        await expireNegotiationRequest(request, now);
    }
};

export const startNegotiationExpiryWorker = () => {
    const run = async () => {
        try {
            await expireExpiredNegotiations();
        } catch (error) {
            console.error("Expired purchase-request negotiations could not be closed:", error);
        }
    };
    void run();
    const timer = setInterval(run, 60_000);
    timer.unref();
    return timer;
};
