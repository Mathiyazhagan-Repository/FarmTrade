export const normalizePurchaseRequestStatus = (status) => (
    status === "new" || status === "in_review" ? "pending" : status
);

export const serializePurchaseRequest = (purchaseRequest) => {
    const data = typeof purchaseRequest.toObject === "function"
        ? purchaseRequest.toObject()
        : purchaseRequest;
    const listing = data.animal && typeof data.animal === "object" ? data.animal : null;
    const requestStatus = normalizePurchaseRequestStatus(data.status);
    const orderStatus = data.orderStatus ||
        (requestStatus === "rejected" || requestStatus === "cancelled" || requestStatus === "completed"
            ? requestStatus
            : data.fulfillmentStatus === "completed" || data.fulfillmentStatus === "cancelled"
                ? data.fulfillmentStatus
                : ({
                    new: "confirmed",
                    processing: "preparing",
                    ready_for_pickup: "ready_for_pickup",
                    in_transit: "out_for_delivery",
                    delivered: "delivered"
                }[data.fulfillmentStatus] ||
                    (requestStatus === "accepted" && data.fulfillmentStatus ? "confirmed" : null) ||
                    (data.requestType === "direct_purchase" ? "pending" : null)));
    const paymentStatus = data.paymentStatus ||
        (data.paymentMethod === "demo_online"
            ? data.demoPaymentStatus === "simulated_success"
                ? "paid_demo"
                : data.demoPaymentStatus === "simulated_failure" ? "failed_demo" : "pending"
            : data.paymentMethod ? "cash_awaiting_payment" : null);
    return {
        id: data._id.toString(),
        reference: `FT-${data._id.toString().slice(-8).toUpperCase()}`,
        animalId: data.animal?.title
            ? data.animal._id.toString()
            : data.animal?.toString() || null,
        animal: data.animal && typeof data.animal.title === "string"
            ? data.animal
            : null,
        seller: data.seller && typeof data.seller.name === "string"
            ? data.seller
            : null,
        buyer: data.buyer && typeof data.buyer.name === "string"
            ? {
                id: data.buyer._id?.toString() || null,
                name: data.buyer.name,
                email: data.buyer.email || "",
                phone: data.buyer.phone || ""
            }
            : null,
        askingPrice: data.askingPrice ?? listing?.price ?? null,
        askingPriceUnit: data.askingPriceUnit || listing?.priceUnit || null,
        askingPriceNegotiable: data.askingPriceNegotiable ?? listing?.priceNegotiable ?? false,
        requestedQuantity: data.requestedQuantity ?? null,
        animalDetailsSnapshot: data.animalDetailsSnapshot || (listing ? {
            title: listing.title || "",
            category: listing.category || "",
            breed: listing.breed || "",
            price: data.askingPrice ?? listing.price ?? null,
            priceUnit: data.askingPriceUnit || listing.priceUnit || null,
            quantity: data.requestedQuantity ?? null,
            weightKg: listing.weightKg ?? null,
            image: listing.image || "",
            images: listing.images || []
        } : null),
        pickupAddress: data.pickupAddress || listing?.pickupLocation || listing?.location || "",
        offeredAmount: data.offeredAmount ?? null,
        requestType: data.requestType || "negotiation",
        negotiationExpiresAt: data.negotiationExpiresAt || null,
        deliveryAddress: data.deliveryAddress || null,
        deliveryFee: data.deliveryFee ?? null,
        fulfillmentMethod: data.fulfillmentMethod || null,
        paymentMethod: data.paymentMethod || null,
        paymentType: data.paymentType || (
            data.paymentMethod === "demo_online" ? "demo" : data.paymentMethod ? "cash" : null
        ),
        paymentStatus,
        demoPaymentOption: data.demoPaymentOption || null,
        demoPaymentStatus: data.demoPaymentStatus || "not_started",
        demoPaymentCompletedAt: data.demoPaymentCompletedAt || null,
        demoTransactionReference: data.demoTransactionReference || "",
        totalAmount: data.totalAmount ?? (
            data.agreedAmount != null && data.deliveryFee != null
                ? data.agreedAmount + data.deliveryFee
                : data.agreedAmount ?? null
        ),
        agreedAmount: data.agreedAmount ?? null,
        orderStatus,
        fulfillmentStatus: data.fulfillmentStatus || null,
        fulfillmentHistory: (data.fulfillmentHistory || []).map((entry) => ({
            status: entry.status,
            actorRole: entry.actorRole,
            message: entry.message || "",
            createdAt: entry.createdAt
        })),
        buyerReceiptConfirmation: data.buyerReceiptConfirmation || null,
        sellerPaymentConfirmation: data.sellerPaymentConfirmation || null,
        sellerTerms: data.sellerTerms || "",
        message: data.message,
        sellerResponse: data.sellerResponse || "",
        status: requestStatus,
        completionConfirmations: {
            buyerConfirmedAt: data.completionConfirmations?.buyerConfirmedAt || null,
            sellerConfirmedAt: data.completionConfirmations?.sellerConfirmedAt || null
        },
        statusHistory: (data.statusHistory || []).map((entry) => ({
            status: entry.status,
            actorRole: entry.actorRole,
            message: entry.message || "",
            createdAt: entry.createdAt
        })),
        createdAt: data.createdAt,
        updatedAt: data.updatedAt
    };
};

export const populatePurchaseRequest = (query) => query
    .populate("animal", "title category breed price priceUnit priceNegotiable quantity weightKg image images availability location pickupLocation")
    .populate("seller", "name sellerApplication.businessName")
    .populate("buyer", "name email phone");
