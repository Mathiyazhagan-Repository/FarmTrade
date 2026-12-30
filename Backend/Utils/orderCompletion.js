import PurchaseRequest from "../Models/PurchaseRequest.js";

export const isOrderPaymentConfirmed = (request) => (
    request.paymentMethod === "demo_online"
        ? request.paymentStatus === "paid_demo" || request.demoPaymentStatus === "simulated_success"
        : Boolean(request.sellerPaymentConfirmation) ||
            request.paymentStatus === "cash_received"
);

export const completeOrderIfReady = async (request, actorId, actorRole) => {
    if (
        request.fulfillmentStatus !== "delivered" ||
        !request.buyerReceiptConfirmation ||
        !isOrderPaymentConfirmed(request) ||
        request.status === "completed"
    ) {
        return request;
    }

    const completedAt = new Date();
    const paymentFilter = request.paymentMethod === "demo_online"
        ? {
            $or: [
                { paymentStatus: "paid_demo" },
                { demoPaymentStatus: "simulated_success" }
            ]
        }
        : { sellerPaymentConfirmation: { $ne: null } };
    const completed = await PurchaseRequest.findOneAndUpdate(
        {
            _id: request._id,
            status: { $in: ["accepted", "awaiting_payment", "confirmed"] },
            fulfillmentStatus: "delivered",
            buyerReceiptConfirmation: { $ne: null },
            ...paymentFilter
        },
        {
            $set: {
                status: "completed",
                orderStatus: "completed",
                fulfillmentStatus: "completed",
                "completionConfirmations.buyerConfirmedAt": request.buyerReceiptConfirmation,
                "completionConfirmations.sellerConfirmedAt": request.sellerPaymentConfirmation || completedAt
            },
            $push: {
                statusHistory: {
                    status: "completed",
                    actor: actorId,
                    actorRole,
                    message: "Livestock receipt and required payment confirmation were recorded."
                },
                fulfillmentHistory: {
                    status: "completed",
                    actor: actorId,
                    actorRole,
                    message: "Livestock receipt and required payment confirmation were recorded."
                }
            }
        },
        { new: true, runValidators: true }
    );
    return completed || request;
};
