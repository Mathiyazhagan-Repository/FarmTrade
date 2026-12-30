export const normalizePurchaseRequestStatus = (status) => (
    status === "new" || status === "in_review" ? "pending" : status
);

export const serializePurchaseRequest = (purchaseRequest) => {
    const data = typeof purchaseRequest.toObject === "function"
        ? purchaseRequest.toObject()
        : purchaseRequest;
    const listing = data.animal && typeof data.animal === "object" ? data.animal : null;
    return {
        id: data._id.toString(),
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
        offeredAmount: data.offeredAmount ?? null,
        requestType: data.requestType || "negotiation",
        negotiationExpiresAt: data.negotiationExpiresAt || null,
        deliveryAddress: data.deliveryAddress || null,
        deliveryFee: data.deliveryFee ?? null,
        fulfillmentMethod: data.fulfillmentMethod || null,
        paymentMethod: data.paymentMethod || null,
        demoPaymentStatus: data.demoPaymentStatus || "not_started",
        demoPaymentCompletedAt: data.demoPaymentCompletedAt || null,
        agreedAmount: data.agreedAmount ?? null,
        sellerTerms: data.sellerTerms || "",
        message: data.message,
        sellerResponse: data.sellerResponse || "",
        status: normalizePurchaseRequestStatus(data.status),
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
    .populate("animal", "title category price priceUnit priceNegotiable quantity image images availability location pickupLocation")
    .populate("seller", "name sellerApplication.businessName")
    .populate("buyer", "name email phone");
