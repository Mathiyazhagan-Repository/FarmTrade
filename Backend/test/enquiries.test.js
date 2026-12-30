import assert from "node:assert/strict";
import { afterEach, beforeEach, test } from "node:test";
import Animal from "../Models/Animal.js";
import Notification from "../Models/Notification.js";
import PurchaseRequest from "../Models/PurchaseRequest.js";
import User from "../Models/User.js";
import {
    cancelEnquiry,
    confirmPurchaseRequestCompletion,
    confirmPurchaseRequestReceipt,
    createEnquiry,
    getEnquiry,
    getMyEnquiries,
    getSellerEnquiries,
    getSellerPurchaseRequests,
    getSellerPurchaseRequest,
    replyToEnquiry,
    simulatePurchaseRequestPayment,
    updateSellerEnquiry,
    updateSellerPurchaseRequest
} from "../Controllers/enquiryController.js";
import { updateMarketplaceInboxStatus } from "../Controllers/inquiryController.js";

const buyerId = "aaaaaaaaaaaaaaaaaaaaaaaa";
const sellerId = "bbbbbbbbbbbbbbbbbbbbbbbb";
const otherUserId = "cccccccccccccccccccccccc";
const animalId = "dddddddddddddddddddddddd";
const enquiryId = "eeeeeeeeeeeeeeeeeeeeeeee";
const restoreMethods = [];

const replaceMethod = (object, key, replacement) => {
    const original = object[key];
    object[key] = replacement;
    restoreMethods.push(() => {
        object[key] = original;
    });
};

const response = () => ({
    statusCode: 200,
    body: null,
    status(code) {
        this.statusCode = code;
        return this;
    },
    json(body) {
        this.body = body;
        return this;
    }
});

const selectQuery = (value) => ({
    select: async () => value
});

const populatedQuery = (value) => ({
    populate() { return this; },
    sort() { return this; },
    skip() { return this; },
    limit() { return this; },
    then(resolve, reject) {
        return Promise.resolve(value).then(resolve, reject);
    }
});

afterEach(() => {
    while (restoreMethods.length) restoreMethods.pop()();
});

beforeEach(() => {
    replaceMethod(Notification, "bulkWrite", async () => ({}));
});

test("open enquiries have a partial unique buyer-listing index that excludes completed requests", () => {
    const uniqueIndex = PurchaseRequest.schema.indexes().find(([fields, options]) => (
        fields.animal === 1 &&
        fields.buyer === 1 &&
        options.unique === true &&
        options.partialFilterExpression.status.$in.includes("pending")
    ));
    assert.ok(uniqueIndex);
    assert.ok(uniqueIndex[1].partialFilterExpression.status.$in.includes("responded"));
    assert.ok(!uniqueIndex[1].partialFilterExpression.status.$in.includes("completed"));
    assert.ok(!uniqueIndex[1].partialFilterExpression.status.$in.includes("cancelled"));
    assert.ok(PurchaseRequest.schema.indexes().some(([fields]) => (
        fields.status === 1 && fields.negotiationExpiresAt === 1
    )));
});

test("creating an enquiry requires a public available listing and records the buyer status", async () => {
    let listingFilter;
    let duplicateFilter;
    let created;
    let notificationOperations;
    replaceMethod(Notification, "bulkWrite", async (operations) => {
        notificationOperations = operations;
        return {};
    });
    replaceMethod(Animal, "findOne", (filter) => {
        listingFilter = filter;
        return selectQuery({
            _id: animalId,
            seller: sellerId,
            title: "Jamunapari goat",
            price: 18000,
            priceUnit: "animal",
            priceNegotiable: true,
            quantity: 12
        });
    });
    replaceMethod(PurchaseRequest, "findOne", (filter) => {
        duplicateFilter = filter;
        return selectQuery(null);
    });
    replaceMethod(PurchaseRequest, "create", async (input) => {
        created = { _id: enquiryId, ...input, createdAt: new Date(), updatedAt: new Date() };
        return created;
    });

    const res = response();
    await createEnquiry({
        params: {},
        body: {
            animalId,
            message: "Could you share the animal's vaccination history?",
            requestedQuantity: 2,
            offeredAmount: 16500,
            price: 1,
            status: "accepted"
        },
        user: { id: buyerId }
    }, res);

    assert.equal(res.statusCode, 201);
    assert.equal(listingFilter.$and[0].availability, "available");
    assert.deepEqual(duplicateFilter, {
        animal: animalId,
        buyer: buyerId,
        status: { $in: ["new", "in_review", "pending", "responded", "accepted", "awaiting_payment", "confirmed"] }
    });
    assert.equal(created.status, "pending");
    assert.equal(created.askingPrice, 18000);
    assert.equal(created.askingPriceUnit, "animal");
    assert.equal(created.askingPriceNegotiable, true);
    assert.equal(created.requestedQuantity, 2);
    assert.equal(created.offeredAmount, 16500);
    assert.equal(created.reviewStatus, "new");
    assert.equal(created.statusHistory[0].actor, buyerId);
    assert.equal(created.statusHistory[0].actorRole, "buyer");
    assert.equal(res.body.data.status, "pending");
    assert.equal(notificationOperations[0].updateOne.filter.user, sellerId);
    assert.equal(notificationOperations[0].updateOne.update.$setOnInsert.type, "enquiry.received");
    assert.equal(notificationOperations[0].updateOne.update.$setOnInsert.targetPath, `/seller/purchase-requests/${enquiryId}`);
    const buyerNotification = notificationOperations.find(({ updateOne }) => (
        updateOne.filter.user === buyerId
    ));
    assert.equal(buyerNotification.updateOne.update.$setOnInsert.type, "enquiry.sent");
    assert.equal(
        buyerNotification.updateOne.update.$setOnInsert.targetPath,
        `/purchase-requests/${enquiryId}`
    );
});

test("the same buyer can create a new request after the previous request is completed", async () => {
    let duplicateFilter;
    let created;
    replaceMethod(Animal, "findOne", () => selectQuery({ _id: animalId, seller: sellerId }));
    replaceMethod(PurchaseRequest, "findOne", (filter) => {
        duplicateFilter = filter;
        return selectQuery(null);
    });
    replaceMethod(PurchaseRequest, "create", async (input) => {
        created = { _id: "ffffffffffffffffffffffff", ...input, createdAt: new Date(), updatedAt: new Date() };
        return created;
    });

    const res = response();
    await createEnquiry({
        params: {},
        body: { animalId, message: "I would like to know more about this listing." },
        user: { id: buyerId }
    }, res);

    assert.equal(res.statusCode, 201);
    assert.equal(created.buyer, buyerId);
    assert.equal(created.animal, animalId);
    assert.equal(created.status, "pending");
    assert.equal(created.completionConfirmations, undefined);
    assert.deepEqual(created.statusHistory.map(({ status }) => status), ["pending"]);
    assert.ok(!duplicateFilter.status.$in.includes("completed"));
});

test("direct pickup orders reserve only requested stock and snapshot a listed-price total", async () => {
    let created;
    let inventoryFilter;
    let inventoryPipeline;
    let inventoryOptions;
    replaceMethod(Animal, "findOne", () => selectQuery({
        _id: animalId,
        seller: sellerId,
        title: "Healthy goat",
        price: 5000,
        priceUnit: "animal",
        priceNegotiable: false,
        quantity: 4
    }));
    replaceMethod(PurchaseRequest, "findOne", () => selectQuery(null));
    replaceMethod(Animal, "findOneAndUpdate", async (filter, update, options) => {
        inventoryFilter = filter;
        inventoryPipeline = update;
        inventoryOptions = options;
        return { _id: animalId };
    });
    replaceMethod(PurchaseRequest, "create", async (input) => {
        created = { _id: enquiryId, ...input, createdAt: new Date(), updatedAt: new Date() };
        return created;
    });

    const res = response();
    await createEnquiry({
        params: {},
        body: {
            animalId,
            requestType: "direct_purchase",
            requestedQuantity: 2,
            fulfillmentMethod: "pickup",
            paymentMethod: "demo_online"
        },
        user: { id: buyerId }
    }, res);

    assert.equal(res.statusCode, 201);
    assert.equal(created.status, "pending");
    assert.equal(created.requestType, "direct_purchase");
    assert.equal(created.fulfillmentMethod, "pickup");
    assert.equal(created.deliveryFee, 0);
    assert.equal(created.agreedAmount, 10000);
    assert.equal(created.inventoryReserved, true);
    assert.equal(created.demoPaymentStatus, "not_started");
    assert.equal(created.paymentStatus, "pending");
    assert.equal(created.paymentType, "demo");
    assert.equal(created.orderStatus, "pending");
    assert.equal(created.totalAmount, 10000);
    assert.deepEqual(inventoryFilter, {
        _id: animalId,
        availability: "available",
        reviewStatus: { $in: ["approved", null] },
        archivedAt: null,
        $or: [{ quantity: { $gte: 2 } }]
    });
    assert.equal(inventoryPipeline[0].$set.quantity.$subtract[1], 2);
    assert.deepEqual(inventoryOptions, { returnDocument: "after", updatePipeline: true });
});

test("direct orders reject a stock race without creating an order", async () => {
    let createCalled = false;
    replaceMethod(Animal, "findOne", () => selectQuery({
        _id: animalId,
        seller: sellerId,
        price: 5000,
        priceUnit: "animal",
        quantity: 1
    }));
    replaceMethod(PurchaseRequest, "findOne", () => selectQuery(null));
    replaceMethod(Animal, "findOneAndUpdate", async () => null);
    replaceMethod(PurchaseRequest, "create", async () => { createCalled = true; });

    const res = response();
    await createEnquiry({
        params: {},
        body: {
            animalId,
            requestType: "direct_purchase",
            requestedQuantity: 1,
            fulfillmentMethod: "pickup",
            paymentMethod: "cash_on_delivery"
        },
        user: { id: buyerId }
    }, res);

    assert.equal(res.statusCode, 409);
    assert.match(res.body.message, /quantity changed/i);
    assert.equal(createCalled, false);
});

test("delivery orders snapshot the buyer address and do not invent a delivery fee", async () => {
    let created;
    let notificationOperations;
    replaceMethod(Notification, "bulkWrite", async (operations) => {
        notificationOperations = operations;
        return {};
    });
    const savedAddress = {
        fullName: "Asha Buyer",
        phone: "+919876543210",
        addressLine: "12 Farm Road",
        locality: "Green Village",
        city: "Madurai",
        district: "Madurai",
        state: "Tamil Nadu",
        pinCode: "625001",
        landmark: "Near the market"
    };
    replaceMethod(Animal, "findOne", () => selectQuery({
        _id: animalId,
        seller: sellerId,
        title: "Healthy goat",
        price: 5000,
        priceUnit: "animal",
        quantity: 3
    }));
    replaceMethod(PurchaseRequest, "findOne", () => selectQuery(null));
    replaceMethod(User, "findById", () => ({
        select: async () => ({
            addresses: {
                id: (addressId) => addressId === "ffffffffffffffffffffffff"
                    ? savedAddress
                    : null
            }
        })
    }));
    replaceMethod(Animal, "findOneAndUpdate", async () => ({ _id: animalId }));
    replaceMethod(PurchaseRequest, "create", async (input) => {
        created = { _id: enquiryId, ...input, createdAt: new Date(), updatedAt: new Date() };
        return created;
    });

    const res = response();
    await createEnquiry({
        params: {},
        body: {
            animalId,
            requestType: "direct_purchase",
            requestedQuantity: 1,
            fulfillmentMethod: "delivery",
            deliveryAddressId: "ffffffffffffffffffffffff",
            paymentMethod: "cash_on_delivery"
        },
        user: { id: buyerId }
    }, res);

    assert.equal(res.statusCode, 201);
    assert.deepEqual(created.deliveryAddress, {
        fullName: "Asha Buyer",
        phone: "+919876543210",
        addressLine: "12 Farm Road",
        locality: "Green Village",
        city: "Madurai",
        district: "Madurai",
        state: "Tamil Nadu",
        pinCode: "625001",
        landmark: "Near the market"
    });
    assert.equal(created.deliveryFee, undefined);
    assert.equal(created.demoPaymentStatus, "cash_due_at_handover");
    assert.equal(created.paymentStatus, "cash_awaiting_payment");
    assert.equal(created.paymentType, "cash");
    assert.equal(created.orderStatus, "pending");
    assert.match(created.message, /delivered to my saved address/);
    const sellerNotification = notificationOperations.find(({ updateOne }) => (
        updateOne.filter.user === sellerId
    ));
    assert.equal(sellerNotification.updateOne.update.$setOnInsert.title, "A buyer placed a delivery order");
    assert.match(sellerNotification.updateOne.update.$setOnInsert.message, /with delivery/);
    const buyerNotification = notificationOperations.find(({ updateOne }) => (
        updateOne.filter.user === buyerId
    ));
    assert.equal(buyerNotification.updateOne.update.$setOnInsert.title, "Your delivery order was sent");
});

test("delivery orders with demo checkout reserve stock and keep payment explicitly unverified", async () => {
    let created;
    const savedAddress = {
        fullName: "Asha Buyer",
        phone: "+919876543210",
        addressLine: "12 Farm Road",
        locality: "Green Village",
        city: "Madurai",
        district: "Madurai",
        state: "Tamil Nadu",
        pinCode: "625001",
        landmark: ""
    };
    replaceMethod(Animal, "findOne", () => selectQuery({
        _id: animalId,
        seller: sellerId,
        title: "Healthy goat",
        price: 5000,
        priceUnit: "animal",
        quantity: 3
    }));
    replaceMethod(PurchaseRequest, "findOne", () => selectQuery(null));
    replaceMethod(User, "findById", () => ({
        select: async () => ({
            addresses: {
                id: (addressId) => addressId === "ffffffffffffffffffffffff" ? savedAddress : null
            }
        })
    }));
    replaceMethod(Animal, "findOneAndUpdate", async () => ({ _id: animalId }));
    replaceMethod(PurchaseRequest, "create", async (input) => {
        created = { _id: enquiryId, ...input, createdAt: new Date(), updatedAt: new Date() };
        return created;
    });

    const res = response();
    await createEnquiry({
        params: {},
        body: {
            animalId,
            requestType: "direct_purchase",
            requestedQuantity: 1,
            fulfillmentMethod: "delivery",
            deliveryAddressId: "ffffffffffffffffffffffff",
            paymentMethod: "demo_online"
        },
        user: { id: buyerId }
    }, res);

    assert.equal(res.statusCode, 201);
    assert.equal(created.fulfillmentMethod, "delivery");
    assert.equal(created.paymentMethod, "demo_online");
    assert.equal(created.demoPaymentStatus, "not_started");
    assert.equal(created.inventoryReserved, true);
    assert.equal(created.deliveryFee, undefined);
});

test("seller must quote delivery fee before accepting a delivery order", async () => {
    const request = {
        _id: enquiryId,
        animal: animalId,
        buyer: buyerId,
        seller: sellerId,
        status: "pending",
        requestType: "direct_purchase",
        fulfillmentMethod: "delivery",
        deliveryFee: null,
        agreedAmount: 5000,
        requestedQuantity: 1,
        askingPrice: 5000,
        askingPriceUnit: "animal",
        completionConfirmations: {}
    };
    let updateCalled = false;
    replaceMethod(PurchaseRequest, "findOne", async () => request);
    replaceMethod(PurchaseRequest, "findOneAndUpdate", async () => {
        updateCalled = true;
    });

    const res = response();
    await updateSellerPurchaseRequest({
        params: { id: enquiryId },
        body: { status: "accepted" },
        user: { id: sellerId }
    }, res);

    assert.equal(res.statusCode, 400);
    assert.match(res.body.message, /delivery fee/i);
    assert.equal(updateCalled, false);
});

test("seller rejection restores quantity reserved by a purchase request", async () => {
    let writeFilter;
    let writeUpdate;
    let inventoryUpdate;
    const request = {
        _id: enquiryId,
        animal: animalId,
        buyer: buyerId,
        seller: sellerId,
        status: "pending",
        requestType: "negotiation",
        fulfillmentMethod: "pickup",
        inventoryReserved: true,
        requestedQuantity: 2,
        completionConfirmations: {}
    };
    replaceMethod(PurchaseRequest, "findOne", async () => request);
    replaceMethod(PurchaseRequest, "findOneAndUpdate", async (filter, update) => {
        writeFilter = filter;
        writeUpdate = update;
        return { ...request, status: "rejected", inventoryReserved: false };
    });
    replaceMethod(Animal, "updateOne", async (_filter, update) => {
        inventoryUpdate = update;
    });

    const res = response();
    await updateSellerPurchaseRequest({
        params: { id: enquiryId },
        body: { status: "rejected" },
        user: { id: sellerId }
    }, res);

    assert.equal(res.statusCode, 200);
    assert.equal(writeFilter.inventoryReserved, true);
    assert.equal(writeUpdate.$set.inventoryReserved, false);
    assert.equal(inventoryUpdate[0].$set.quantity.$add[1], 2);
});

test("demo checkout is buyer-scoped and records no verified payment", async () => {
    let writeFilter;
    let writeUpdate;
    const request = {
        _id: enquiryId,
        buyer: buyerId,
        seller: sellerId,
        status: "accepted",
        requestType: "direct_purchase",
        fulfillmentMethod: "pickup",
        paymentMethod: "demo_online",
        paymentStatus: "pending",
        demoPaymentStatus: "not_started",
        agreedAmount: 10000,
        deliveryFee: 0,
        completionConfirmations: {},
        statusHistory: [],
        createdAt: new Date(),
        updatedAt: new Date()
    };
    replaceMethod(PurchaseRequest, "findOne", async () => request);
    replaceMethod(PurchaseRequest, "findOneAndUpdate", async (filter, update) => {
        writeFilter = filter;
        writeUpdate = update;
        return { ...request, ...update.$set };
    });

    const res = response();
    await simulatePurchaseRequestPayment({
        params: { id: enquiryId },
        user: { id: buyerId }
    }, res);

    assert.equal(res.statusCode, 200);
    assert.match(res.body.message, /no real money was charged/i);
    assert.equal(writeFilter.buyer, buyerId);
    assert.equal(writeFilter.paymentMethod, "demo_online");
    assert.equal(writeUpdate.$set.demoPaymentStatus, "simulated_success");
    assert.equal(writeUpdate.$set.paymentStatus, "paid_demo");
    assert.match(writeUpdate.$set.demoTransactionReference, /^FT-DEMO-[A-F0-9]{16}$/);
    assert.equal(res.body.data.demoPaymentStatus, "simulated_success");
});

test("buyer receipt confirmation is ownership-scoped and does not complete unpaid cash orders", async () => {
    let order = {
        _id: enquiryId,
        buyer: buyerId,
        seller: sellerId,
        status: "accepted",
        requestType: "direct_purchase",
        fulfillmentMethod: "delivery",
        fulfillmentStatus: "delivered",
        orderStatus: "delivered",
        paymentMethod: "cash",
        paymentStatus: "cash_awaiting_payment",
        deliveryAddress: { city: "Madurai" },
        buyerReceiptConfirmation: null,
        sellerPaymentConfirmation: null,
        completionConfirmations: {},
        statusHistory: [],
        fulfillmentHistory: []
    };
    let update;
    replaceMethod(PurchaseRequest, "findOne", async () => order);
    replaceMethod(PurchaseRequest, "findOneAndUpdate", async (_filter, changes) => {
        update = changes;
        order = { ...order, ...changes.$set };
        return order;
    });

    const res = response();
    await confirmPurchaseRequestReceipt({
        params: { id: enquiryId },
        user: { id: buyerId }
    }, res);

    assert.equal(res.statusCode, 200);
    assert.ok(update.$set.buyerReceiptConfirmation);
    assert.ok(res.body.data.buyerReceiptConfirmation);
    assert.equal(res.body.data.status, "accepted");
    assert.equal(res.body.data.orderStatus, "delivered");
    assert.match(res.body.message, /after payment is confirmed/i);
});

test("failed demo payments are recorded as retryable simulated failures", async () => {
    const request = {
        _id: enquiryId,
        buyer: buyerId,
        seller: sellerId,
        status: "accepted",
        requestType: "direct_purchase",
        fulfillmentMethod: "pickup",
        paymentMethod: "demo_online",
        paymentStatus: "pending",
        demoPaymentStatus: "not_started",
        agreedAmount: 10000,
        deliveryFee: 0,
        completionConfirmations: {},
        statusHistory: [],
        createdAt: new Date(),
        updatedAt: new Date()
    };
    let update;
    replaceMethod(PurchaseRequest, "findOne", async () => request);
    replaceMethod(PurchaseRequest, "findOneAndUpdate", async (_filter, changes) => {
        update = changes;
        return { ...request, ...changes.$set };
    });

    const res = response();
    await simulatePurchaseRequestPayment({
        params: { id: enquiryId },
        body: { outcome: "failure", paymentOption: "wallet" },
        user: { id: buyerId }
    }, res);

    assert.equal(res.statusCode, 200);
    assert.equal(update.$set.paymentStatus, "failed_demo");
    assert.equal(update.$set.demoPaymentStatus, "simulated_failure");
    assert.equal(update.$set.demoPaymentOption, "wallet");
    assert.match(update.$set.demoTransactionReference, /^FT-DEMO-[A-F0-9]{16}$/);
    assert.match(res.body.message, /failed as simulated/i);
});

test("duplicate submissions return the existing open request", async () => {
    let createCalled = false;
    let ownershipFilter;
    let ownershipUpdate;
    let notificationOperations;
    replaceMethod(Notification, "bulkWrite", async (operations) => {
        notificationOperations = operations;
        return {};
    });
    replaceMethod(Animal, "findOne", () => selectQuery({ _id: animalId, seller: sellerId }));
    const existingCreatedAt = new Date("2026-12-28T05:15:00.000Z");
    replaceMethod(PurchaseRequest, "findOne", () => selectQuery({
        _id: enquiryId,
        seller: otherUserId,
        status: "accepted",
        createdAt: existingCreatedAt
    }));
    replaceMethod(PurchaseRequest, "updateOne", async (filter, update) => {
        ownershipFilter = filter;
        ownershipUpdate = update;
    });
    replaceMethod(PurchaseRequest, "create", async () => { createCalled = true; });

    const res = response();
    await createEnquiry({
        params: {},
        body: { animalId, message: "I would like to know more about this listing." },
        user: { id: buyerId }
    }, res);

    assert.equal(res.statusCode, 409);
    assert.match(res.body.message, /already have an open purchase request/i);
    assert.match(res.body.message, /no new request was created/i);
    assert.equal(res.body.existingEnquiryId, enquiryId);
    assert.deepEqual(res.body.existingEnquiry, {
        id: enquiryId,
        status: "accepted",
        createdAt: existingCreatedAt
    });
    assert.equal(createCalled, false);
    assert.deepEqual(ownershipFilter, { _id: enquiryId });
    assert.deepEqual(ownershipUpdate, { $set: { seller: sellerId } });
    assert.equal(notificationOperations[0].updateOne.filter.user, sellerId);
    assert.equal(notificationOperations[0].updateOne.update.$setOnInsert.type, "enquiry.received");
});

test("duplicate-key races return a conflict instead of creating parallel enquiries", async () => {
    replaceMethod(Animal, "findOne", () => selectQuery({ _id: animalId, seller: sellerId }));
    replaceMethod(PurchaseRequest, "findOne", () => selectQuery(null));
    replaceMethod(PurchaseRequest, "create", async () => {
        const error = new Error("Duplicate open enquiry");
        error.code = 11000;
        throw error;
    });

    const res = response();
    await createEnquiry({
        params: {},
        body: { animalId, message: "I would like to know more about this listing." },
        user: { id: buyerId }
    }, res);

    assert.equal(res.statusCode, 409);
    assert.match(res.body.message, /already have an open purchase request/i);
});

test("enquiries reject an owner's own listing and short new messages", async () => {
    let listingLookups = 0;
    replaceMethod(Animal, "findOne", () => {
        listingLookups += 1;
        return selectQuery({ _id: animalId, seller: buyerId });
    });

    const ownListingResponse = response();
    await createEnquiry({
        params: {},
        body: { animalId, message: "I want to know more about this listing." },
        user: { id: buyerId }
    }, ownListingResponse);
    assert.equal(ownListingResponse.statusCode, 403);

    const shortMessageResponse = response();
    await createEnquiry({
        params: {},
        body: { animalId, message: "Hi" },
        user: { id: otherUserId }
    }, shortMessageResponse);
    assert.equal(shortMessageResponse.statusCode, 400);
    assert.equal(listingLookups, 1);
});

test("purchase requests reject quantities above listing availability", async () => {
    let createCalled = false;
    replaceMethod(Animal, "findOne", () => selectQuery({
        _id: animalId,
        seller: sellerId,
        quantity: 3
    }));
    replaceMethod(PurchaseRequest, "create", async () => { createCalled = true; });

    const res = response();
    await createEnquiry({
        params: {},
        body: {
            animalId,
            message: "I would like to purchase four of these animals.",
            requestedQuantity: 4
        },
        user: { id: buyerId }
    }, res);

    assert.equal(res.statusCode, 400);
    assert.match(res.body.message, /exceeds the amount available/i);
    assert.equal(createCalled, false);
});

test("buyer enquiry lists are scoped to the signed-in buyer", async () => {
    let buyerFilter;
    replaceMethod(PurchaseRequest, "find", (filter) => {
        buyerFilter = filter;
        return populatedQuery([{
            _id: enquiryId,
            animal: { _id: animalId, title: "Dairy cow" },
            seller: { _id: sellerId, name: "Farm seller" },
            buyer: buyerId,
            status: "new",
            createdAt: new Date(),
            updatedAt: new Date()
        }]);
    });

    const res = response();
    await getMyEnquiries({ user: { id: buyerId } }, res);

    assert.deepEqual(buyerFilter, { buyer: buyerId });
    assert.equal(res.statusCode, 200);
    assert.equal(res.body.data.length, 1);
    assert.equal(res.body.data[0].status, "pending");
    assert.equal(res.body.data[0].animal.title, "Dairy cow");
});

test("seller enquiry lists are scoped to the signed-in seller", async () => {
    let sellerFilter;
    let listingFilter;
    let ownershipFilter;
    replaceMethod(Animal, "find", (filter) => {
        listingFilter = filter;
        return { distinct: async () => [animalId] };
    });
    replaceMethod(PurchaseRequest, "updateMany", async (filter) => {
        ownershipFilter = filter;
        return { modifiedCount: 1 };
    });
    replaceMethod(PurchaseRequest, "find", (filter) => {
        sellerFilter = filter;
        return populatedQuery([]);
    });

    const res = response();
    await getSellerEnquiries({ user: { id: sellerId } }, res);

    assert.deepEqual(listingFilter, { seller: sellerId });
    assert.deepEqual(ownershipFilter, {
        animal: { $in: [animalId] },
        seller: { $ne: sellerId },
        status: { $in: ["new", "in_review", "pending", "responded", "accepted", "awaiting_payment", "confirmed"] }
    });
    assert.deepEqual(sellerFilter, { seller: sellerId });
    assert.equal(res.statusCode, 200);
    assert.deepEqual(res.body.data, []);
});

test("seller enquiry filters search buyer and listing text and paginate results", async () => {
    replaceMethod(Animal, "find", () => ({
        distinct: async () => [animalId]
    }));
    replaceMethod(PurchaseRequest, "updateMany", async () => ({ modifiedCount: 0 }));
    replaceMethod(PurchaseRequest, "find", () => populatedQuery([
        {
            _id: enquiryId,
            animal: { _id: animalId, title: "Jamunapari goat" },
            seller: sellerId,
            buyer: { _id: buyerId, name: "Asha Buyer", email: "asha@example.com", phone: "9876543210" },
            message: "Is this goat vaccinated?",
            sellerResponse: "",
            status: "pending",
            statusHistory: [],
            createdAt: new Date(),
            updatedAt: new Date()
        },
        {
            _id: "ffffffffff",
            animal: { _id: "999999999999", title: "Dairy cow" },
            seller: sellerId,
            buyer: { _id: otherUserId, name: "Ravi Buyer", email: "ravi@example.com", phone: "" },
            message: "Can I visit the farm?",
            sellerResponse: "",
            status: "closed",
            statusHistory: [],
            createdAt: new Date(),
            updatedAt: new Date()
        }
    ]));

    const pendingResponse = response();
    await getSellerEnquiries({
        query: { status: "pending", search: "asha", page: "1", limit: "10" },
        user: { id: sellerId }
    }, pendingResponse);

    assert.equal(pendingResponse.statusCode, 200);
    assert.equal(pendingResponse.body.meta.total, 1);
    assert.equal(pendingResponse.body.data.length, 1);
    assert.equal(pendingResponse.body.data[0].buyer.email, "asha@example.com");
    assert.equal(pendingResponse.body.data[0].buyer.phone, "9876543210");

    const closedResponse = response();
    await getSellerEnquiries({
        query: { status: "closed", search: "cow", page: "1", limit: "1" },
        user: { id: sellerId }
    }, closedResponse);
    assert.equal(closedResponse.body.meta.total, 1);
    assert.equal(closedResponse.body.data[0].status, "closed");
});

test("seller purchase-request lists filter, search, paginate, and scope records to the seller", async () => {
    let requestFilter;
    replaceMethod(Animal, "find", () => ({
        distinct: async () => [animalId]
    }));
    replaceMethod(PurchaseRequest, "updateMany", async () => ({ modifiedCount: 0 }));
    replaceMethod(User, "find", () => ({
        distinct: async () => [buyerId]
    }));
    replaceMethod(PurchaseRequest, "find", (filter) => {
        requestFilter = filter;
        return populatedQuery([
            {
                _id: enquiryId,
                animal: { _id: animalId, title: "Jamunapari goat" },
                seller: sellerId,
                buyer: { _id: buyerId, name: "Asha Buyer", email: "asha@example.com", phone: "" },
                message: "Please confirm availability.",
                sellerResponse: "",
                sellerTerms: "",
                status: "pending",
                fulfillmentMethod: "delivery",
                deliveryFee: null,
                statusHistory: [],
                requestedQuantity: 2,
                offeredAmount: 16000,
                createdAt: new Date(),
                updatedAt: new Date()
            }
        ]);
    });
    replaceMethod(PurchaseRequest, "countDocuments", async () => 1);

    const res = response();
    await getSellerPurchaseRequests({
        query: { status: "pending", search: "asha", page: "1", limit: "1" },
        user: { id: sellerId }
    }, res);

    assert.equal(requestFilter.seller, sellerId);
    assert.deepEqual(requestFilter.status, { $in: ["new", "in_review", "pending"] });
    assert.deepEqual(requestFilter.$or[0], { animal: { $in: [animalId] } });
    assert.deepEqual(requestFilter.$or[1], { buyer: { $in: [buyerId] } });
    assert.equal(res.statusCode, 200);
    assert.equal(res.body.meta.total, 1);
    assert.equal(res.body.meta.page, 1);
    assert.equal(res.body.data.length, 1);
    assert.equal(res.body.data[0].requestedQuantity, 2);
    assert.equal(res.body.data[0].offeredAmount, 16000);
    assert.equal(res.body.data[0].fulfillmentMethod, "delivery");
    assert.equal(res.body.data[0].buyer.email, "asha@example.com");
});

test("seller purchase-request details are scoped to the signed-in seller", async () => {
    let accessFilter;
    replaceMethod(PurchaseRequest, "findOne", (filter) => {
        accessFilter = filter;
        return populatedQuery(null);
    });

    const res = response();
    await getSellerPurchaseRequest({
        params: { id: enquiryId },
        user: { id: otherUserId }
    }, res);

    assert.deepEqual(accessFilter, { _id: enquiryId, seller: otherUserId });
    assert.equal(res.statusCode, 404);
});

test("enquiry details are visible only to a buyer or the listing seller", async () => {
    let accessFilter;
    replaceMethod(PurchaseRequest, "findOne", (filter) => {
        accessFilter = filter;
        return populatedQuery(null);
    });

    const res = response();
    await getEnquiry({
        params: { id: enquiryId },
        user: { id: otherUserId }
    }, res);

    assert.deepEqual(accessFilter, {
        _id: enquiryId,
        $or: [{ buyer: otherUserId }, { seller: otherUserId }]
    });
    assert.equal(res.statusCode, 404);
});

test("buyers can cancel only their own pending enquiry", async () => {
    let updateFilter;
    let update;
    replaceMethod(PurchaseRequest, "findOne", async () => ({
        _id: enquiryId,
        animal: animalId,
        seller: sellerId,
        buyer: buyerId,
        status: "pending",
        statusHistory: []
    }));
    replaceMethod(PurchaseRequest, "findOneAndUpdate", async (filter, changes) => {
        updateFilter = filter;
        update = changes;
        return {
            _id: enquiryId,
            animal: animalId,
            seller: sellerId,
            buyer: buyerId,
            status: "cancelled",
            statusHistory: [changes.$push.statusHistory],
            createdAt: new Date(),
            updatedAt: new Date()
        };
    });

    const res = response();
    await cancelEnquiry({ params: { id: enquiryId }, user: { id: buyerId } }, res);

    assert.equal(res.statusCode, 200);
    assert.deepEqual(updateFilter, { _id: enquiryId, status: "pending", buyer: buyerId });
    assert.equal(update.$set.status, "cancelled");
    assert.equal(res.body.data.status, "cancelled");
    assert.equal(res.body.data.statusHistory[0].actorRole, "buyer");
});

test("responded enquiries cannot be cancelled by the buyer", async () => {
    let updateCalled = false;
    replaceMethod(PurchaseRequest, "findOne", async () => ({
        _id: enquiryId,
        buyer: buyerId,
        status: "responded"
    }));
    replaceMethod(PurchaseRequest, "findOneAndUpdate", async () => { updateCalled = true; });

    const res = response();
    await cancelEnquiry({ params: { id: enquiryId }, user: { id: buyerId } }, res);

    assert.equal(res.statusCode, 409);
    assert.equal(updateCalled, false);
});

test("buyers can follow up on a seller response within the existing enquiry", async () => {
    let updateFilter;
    let update;
    let notificationOperation;
    const updatedAt = new Date();
    replaceMethod(Notification, "bulkWrite", async (operations) => {
        notificationOperation = operations[0];
        return {};
    });
    replaceMethod(PurchaseRequest, "findOne", async (filter) => {
        assert.deepEqual(filter, { _id: enquiryId, buyer: buyerId });
        return {
            _id: enquiryId,
            buyer: buyerId,
            seller: sellerId,
            status: "responded",
            sellerResponse: "The animal is vaccinated and available."
        };
    });
    replaceMethod(PurchaseRequest, "findOneAndUpdate", async (filter, changes) => {
        updateFilter = filter;
        update = changes;
        return {
            _id: enquiryId,
            animal: animalId,
            buyer: buyerId,
            seller: sellerId,
            status: "pending",
            sellerResponse: "",
            statusHistory: [changes.$push.statusHistory],
            createdAt: new Date(),
            updatedAt
        };
    });

    const res = response();
    await replyToEnquiry({
        params: { id: enquiryId },
        body: { message: "Could you confirm when I can visit the farm?" },
        user: { id: buyerId }
    }, res);

    assert.equal(res.statusCode, 200);
    assert.deepEqual(updateFilter, { _id: enquiryId, status: "responded", buyer: buyerId });
    assert.deepEqual(update.$set, { status: "pending", sellerResponse: "" });
    assert.equal(update.$push.statusHistory.actorRole, "buyer");
    assert.equal(update.$push.statusHistory.message, "Could you confirm when I can visit the farm?");
    assert.equal(res.body.data.status, "pending");
    assert.equal(notificationOperation.updateOne.filter.user, sellerId);
    assert.equal(
        notificationOperation.updateOne.update.$setOnInsert.eventKey,
        `enquiry:${enquiryId}:pending:${updatedAt.getTime()}`
    );
});

test("buyers can follow up after a seller accepts and reopen the conversation", async () => {
    let updateFilter;
    let update;
    replaceMethod(Notification, "bulkWrite", async () => ({}));
    replaceMethod(PurchaseRequest, "findOne", async () => ({
        _id: enquiryId,
        buyer: buyerId,
        seller: sellerId,
        status: "accepted",
        sellerResponse: "We can go with 1000."
    }));
    replaceMethod(PurchaseRequest, "findOneAndUpdate", async (filter, changes) => {
        updateFilter = filter;
        update = changes;
        return {
            _id: enquiryId,
            animal: animalId,
            buyer: buyerId,
            seller: sellerId,
            status: "pending",
            sellerResponse: "",
            statusHistory: [changes.$push.statusHistory],
            createdAt: new Date(),
            updatedAt: new Date()
        };
    });

    const res = response();
    await replyToEnquiry({
        params: { id: enquiryId },
        body: { message: "I agree to the amount. Please share pickup details." },
        user: { id: buyerId }
    }, res);

    assert.equal(res.statusCode, 200);
    assert.deepEqual(updateFilter, { _id: enquiryId, status: "accepted", buyer: buyerId });
    assert.deepEqual(update.$set, { status: "pending", sellerResponse: "" });
    assert.equal(update.$push.statusHistory.actorRole, "buyer");
    assert.equal(res.body.data.status, "pending");
});

test("buyer follow-up cannot reopen a request after seller fulfillment starts", async () => {
    let updateCalled = false;
    replaceMethod(PurchaseRequest, "findOne", async () => ({
        _id: enquiryId,
        buyer: buyerId,
        seller: sellerId,
        status: "accepted",
        fulfillmentStatus: "processing"
    }));
    replaceMethod(PurchaseRequest, "findOneAndUpdate", async () => { updateCalled = true; });

    const res = response();
    await replyToEnquiry({
        params: { id: enquiryId },
        body: { message: "Please change the pickup time if possible." },
        user: { id: buyerId }
    }, res);

    assert.equal(res.statusCode, 409);
    assert.match(res.body.message, /fulfillment has started/i);
    assert.equal(updateCalled, false);
});

test("buyers cannot follow up before a seller response or after another buyer owns the enquiry", async () => {
    let updateCalled = false;
    let lookupFilter;
    replaceMethod(PurchaseRequest, "findOne", async (filter) => {
        lookupFilter = filter;
        return filter.buyer === buyerId
            ? { _id: enquiryId, buyer: buyerId, status: "pending" }
            : null;
    });
    replaceMethod(PurchaseRequest, "findOneAndUpdate", async () => { updateCalled = true; });

    const res = response();
    await replyToEnquiry({
        params: { id: enquiryId },
        body: { message: "I would like to ask another question." },
        user: { id: otherUserId }
    }, res);

    assert.deepEqual(lookupFilter, { _id: enquiryId, buyer: otherUserId });
    assert.equal(res.statusCode, 404);

    await replyToEnquiry({
        params: { id: enquiryId },
        body: { message: "I would like to ask another question." },
        user: { id: buyerId }
    }, res);

    assert.equal(res.statusCode, 409);
    assert.equal(updateCalled, false);
});

test("another buyer cannot cancel an enquiry", async () => {
    let updateCalled = false;
    replaceMethod(PurchaseRequest, "findOne", async () => null);
    replaceMethod(PurchaseRequest, "findOneAndUpdate", async () => { updateCalled = true; });

    const res = response();
    await cancelEnquiry({ params: { id: enquiryId }, user: { id: otherUserId } }, res);

    assert.equal(res.statusCode, 404);
    assert.equal(updateCalled, false);
});

test("sellers can respond to their buyer's pending enquiry with a recorded message", async () => {
    let updateFilter;
    let update;
    replaceMethod(PurchaseRequest, "findOne", async () => ({
        _id: enquiryId,
        animal: animalId,
        buyer: buyerId,
        seller: sellerId,
        status: "pending"
    }));
    replaceMethod(PurchaseRequest, "findOneAndUpdate", async (filter, changes) => {
        updateFilter = filter;
        update = changes;
        return {
            _id: enquiryId,
            animal: animalId,
            buyer: buyerId,
            seller: sellerId,
            status: "responded",
            sellerResponse: "The animal is vaccinated and available for a visit.",
            statusHistory: [changes.$push.statusHistory],
            createdAt: new Date(),
            updatedAt: new Date()
        };
    });

    const res = response();
    await updateSellerEnquiry({
        params: { id: enquiryId },
        body: { status: "responded", message: "The animal is vaccinated and available for a visit." },
        user: { id: sellerId }
    }, res);

    assert.equal(res.statusCode, 200);
    assert.deepEqual(updateFilter, { _id: enquiryId, status: "pending", seller: sellerId });
    assert.equal(update.$set.sellerResponse, "The animal is vaccinated and available for a visit.");
    assert.equal(update.$push.statusHistory.actorRole, "seller");
    assert.equal(res.body.data.status, "responded");
});

test("accepting an enquiry initializes seller order fulfillment tracking", async () => {
    let update;
    replaceMethod(PurchaseRequest, "findOne", async () => ({
        _id: enquiryId,
        buyer: buyerId,
        seller: sellerId,
        status: "pending"
    }));
    replaceMethod(PurchaseRequest, "findOneAndUpdate", async (_filter, changes) => {
        update = changes;
        return {
            _id: enquiryId,
            buyer: buyerId,
            seller: sellerId,
            status: "accepted",
            fulfillmentStatus: "new",
            fulfillmentHistory: [changes.$push.fulfillmentHistory],
            statusHistory: [changes.$push.statusHistory],
            createdAt: new Date(),
            updatedAt: new Date()
        };
    });

    const res = response();
    await updateSellerEnquiry({
        params: { id: enquiryId },
        body: { status: "accepted", message: "" },
        user: { id: sellerId }
    }, res);

    assert.equal(res.statusCode, 200);
    assert.equal(update.$set.fulfillmentStatus, "new");
    assert.equal(update.$push.fulfillmentHistory.status, "new");
    assert.equal(update.$push.fulfillmentHistory.actorRole, "seller");
});

test("seller purchase-request updates require allowed transitions and reject stale writes", async () => {
    let updateFilter;
    let update;
    const updatedAt = new Date();
    replaceMethod(PurchaseRequest, "findOne", async () => ({
        _id: enquiryId,
        animal: animalId,
        buyer: buyerId,
        seller: sellerId,
        status: "accepted"
    }));
    replaceMethod(PurchaseRequest, "findOneAndUpdate", async (filter, changes) => {
        updateFilter = filter;
        update = changes;
        return {
            _id: enquiryId,
            animal: animalId,
            buyer: buyerId,
            seller: sellerId,
            status: "awaiting_payment",
            sellerTerms: "The agreed price is 16000. Contact me to arrange pickup.",
            sellerResponse: "The agreed price is 16000. Contact me to arrange pickup.",
            statusHistory: [changes.$push.statusHistory],
            createdAt: new Date(),
            updatedAt
        };
    });

    const res = response();
    await updateSellerPurchaseRequest({
        params: { id: enquiryId },
        body: {
            status: "awaiting_payment",
            sellerTerms: "The agreed price is 16000. Contact me to arrange pickup."
        },
        user: { id: sellerId }
    }, res);

    assert.equal(res.statusCode, 200);
    assert.deepEqual(updateFilter, { _id: enquiryId, status: "accepted", seller: sellerId });
    assert.equal(update.$set.status, "awaiting_payment");
    assert.equal(update.$set.sellerTerms, "The agreed price is 16000. Contact me to arrange pickup.");
    assert.equal(update.$push.statusHistory.actorRole, "seller");
    assert.equal(res.body.data.status, "awaiting_payment");

    const confirmed = response();
    await updateSellerPurchaseRequest({
        params: { id: enquiryId },
        body: { status: "confirmed" },
        user: { id: sellerId }
    }, confirmed);
    assert.equal(confirmed.statusCode, 400);
});

test("seller purchase-request updates report concurrent status changes", async () => {
    replaceMethod(PurchaseRequest, "findOne", async () => ({
        _id: enquiryId,
        buyer: buyerId,
        seller: sellerId,
        status: "pending"
    }));
    replaceMethod(PurchaseRequest, "findOneAndUpdate", async () => null);

    const res = response();
    await updateSellerPurchaseRequest({
        params: { id: enquiryId },
        body: { status: "accepted" },
        user: { id: sellerId }
    }, res);

    assert.equal(res.statusCode, 409);
    assert.match(res.body.message, /changed before your update/i);
});

test("buyers cannot approve their own enquiries and sellers cannot skip an invalid transition", async () => {
    replaceMethod(PurchaseRequest, "findOne", async () => ({
        _id: enquiryId,
        buyer: buyerId,
        seller: buyerId,
        status: "pending"
    }));
    let updateCalled = false;
    replaceMethod(PurchaseRequest, "findOneAndUpdate", async () => { updateCalled = true; });

    const selfDecision = response();
    await updateSellerEnquiry({
        params: { id: enquiryId },
        body: { status: "accepted" },
        user: { id: buyerId }
    }, selfDecision);
    assert.equal(selfDecision.statusCode, 403);

    replaceMethod(PurchaseRequest, "findOne", async () => ({
        _id: enquiryId,
        buyer: otherUserId,
        seller: sellerId,
        status: "rejected"
    }));
    const terminalDecision = response();
    await updateSellerEnquiry({
        params: { id: enquiryId },
        body: { status: "accepted" },
        user: { id: sellerId }
    }, terminalDecision);
    assert.equal(terminalDecision.statusCode, 409);
    assert.equal(updateCalled, false);
});

test("admin review updates do not overwrite buyer and seller enquiry status", async () => {
    let update;
    replaceMethod(PurchaseRequest, "findByIdAndUpdate", async (_id, changes) => {
        update = changes;
        return { _id: enquiryId, status: "pending", reviewStatus: "in_review" };
    });

    const res = response();
    await updateMarketplaceInboxStatus({
        params: { type: "purchase", id: enquiryId },
        body: { status: "in_review" }
    }, res);

    assert.equal(res.statusCode, 200);
    assert.deepEqual(update, { $set: { reviewStatus: "in_review" } });
});

test("purchase request completion requires an accepted request", async () => {
    let updateCalled = false;
    replaceMethod(PurchaseRequest, "findOne", async () => ({
        _id: enquiryId,
        buyer: buyerId,
        seller: sellerId,
        status: "pending",
        completionConfirmations: {}
    }));
    replaceMethod(PurchaseRequest, "findOneAndUpdate", async () => {
        updateCalled = true;
        return null;
    });

    const res = response();
    await confirmPurchaseRequestCompletion({
        params: { id: enquiryId },
        user: { id: buyerId, role: "user" }
    }, res);

    assert.equal(res.statusCode, 409);
    assert.match(res.body.message, /after the seller accepts/i);
    assert.equal(updateCalled, false);
});

test("one completion confirmation leaves the request uncompleted", async () => {
    let request = {
        _id: enquiryId,
        buyer: buyerId,
        seller: sellerId,
        status: "accepted",
        completionConfirmations: { buyerConfirmedAt: null, sellerConfirmedAt: null },
        statusHistory: []
    };
    let notificationOperations;
    replaceMethod(PurchaseRequest, "findOne", async () => request);
    replaceMethod(PurchaseRequest, "findOneAndUpdate", async (_filter, update) => {
        const confirmedAt = update.$set["completionConfirmations.buyerConfirmedAt"];
        request = {
            ...request,
            completionConfirmations: { ...request.completionConfirmations, buyerConfirmedAt: confirmedAt }
        };
        return request;
    });
    replaceMethod(Notification, "bulkWrite", async (operations) => {
        notificationOperations = operations;
        return {};
    });

    const res = response();
    await confirmPurchaseRequestCompletion({
        params: { id: enquiryId },
        user: { id: buyerId, role: "user" }
    }, res);

    assert.equal(res.statusCode, 200);
    assert.equal(res.body.data.status, "accepted");
    assert.ok(res.body.data.completionConfirmations.buyerConfirmedAt);
    assert.equal(res.body.data.completionConfirmations.sellerConfirmedAt, null);
    assert.match(res.body.message, /after the other party confirms/i);
    assert.equal(notificationOperations[0].updateOne.filter.user, sellerId);
});

test("both transaction parties must confirm before a request becomes completed", async () => {
    const buyerConfirmedAt = new Date("2026-12-23T10:00:00.000Z");
    let request = {
        _id: enquiryId,
        buyer: buyerId,
        seller: sellerId,
        status: "accepted",
        completionConfirmations: { buyerConfirmedAt, sellerConfirmedAt: null },
        statusHistory: []
    };
    let completionUpdate;
    replaceMethod(PurchaseRequest, "findOne", async () => request);
    replaceMethod(PurchaseRequest, "findOneAndUpdate", async (filter, update) => {
        if (update.$set["completionConfirmations.sellerConfirmedAt"]) {
            request = {
                ...request,
                completionConfirmations: {
                    ...request.completionConfirmations,
                    sellerConfirmedAt: update.$set["completionConfirmations.sellerConfirmedAt"]
                }
            };
            return request;
        }
        completionUpdate = { filter, update };
        request = {
            ...request,
            status: "completed",
            statusHistory: [...request.statusHistory, update.$push.statusHistory]
        };
        return request;
    });
    replaceMethod(Notification, "bulkWrite", async () => ({}));

    const res = response();
    await confirmPurchaseRequestCompletion({
        params: { id: enquiryId },
        user: { id: sellerId, role: "seller" }
    }, res);

    assert.equal(res.statusCode, 200);
    assert.equal(res.body.data.status, "completed");
    assert.ok(res.body.data.completionConfirmations.buyerConfirmedAt);
    assert.ok(res.body.data.completionConfirmations.sellerConfirmedAt);
    assert.equal(completionUpdate.filter["completionConfirmations.buyerConfirmedAt"].$ne, null);
    assert.equal(completionUpdate.filter["completionConfirmations.sellerConfirmedAt"].$ne, null);
    assert.equal(completionUpdate.update.$push.statusHistory.status, "completed");
    assert.equal(completionUpdate.update.$push.statusHistory.actorRole, "seller");
    assert.equal(completionUpdate.update.$set.fulfillmentStatus, "completed");
    assert.equal(completionUpdate.update.$push.fulfillmentHistory.status, "completed");
});

test("a nonparticipant cannot confirm transaction completion", async () => {
    let updateCalled = false;
    replaceMethod(PurchaseRequest, "findOne", async () => null);
    replaceMethod(PurchaseRequest, "findOneAndUpdate", async () => {
        updateCalled = true;
        return null;
    });

    const res = response();
    await confirmPurchaseRequestCompletion({
        params: { id: enquiryId },
        user: { id: otherUserId, role: "user" }
    }, res);

    assert.equal(res.statusCode, 404);
    assert.equal(updateCalled, false);
});

test("seller accounts confirming as buyers use their purchase-request buyer ownership", async () => {
    const accountBuyerId = sellerId;
    let request = {
        _id: enquiryId,
        buyer: accountBuyerId,
        seller: otherUserId,
        status: "accepted",
        completionConfirmations: { buyerConfirmedAt: null, sellerConfirmedAt: null },
        statusHistory: []
    };
    let initialFilter;
    let confirmationFilter;
    replaceMethod(PurchaseRequest, "findOne", async (filter) => {
        initialFilter = filter;
        return request;
    });
    replaceMethod(PurchaseRequest, "findOneAndUpdate", async (filter, update) => {
        confirmationFilter = filter;
        request = {
            ...request,
            completionConfirmations: {
                ...request.completionConfirmations,
                buyerConfirmedAt: update.$set["completionConfirmations.buyerConfirmedAt"]
            }
        };
        return request;
    });
    replaceMethod(Notification, "bulkWrite", async () => ({}));

    const res = response();
    await confirmPurchaseRequestCompletion({
        params: { id: enquiryId },
        user: { id: accountBuyerId, role: "seller" }
    }, res);

    assert.equal(res.statusCode, 200);
    assert.deepEqual(initialFilter, {
        _id: enquiryId,
        $or: [{ buyer: accountBuyerId }, { seller: accountBuyerId }]
    });
    assert.equal(confirmationFilter.buyer, accountBuyerId);
    assert.equal(confirmationFilter.seller, undefined);
    assert.ok(res.body.data.completionConfirmations.buyerConfirmedAt);
});

test("a completion confirmation prevents reopening or changing the purchase request", async () => {
    const request = {
        _id: enquiryId,
        buyer: buyerId,
        seller: sellerId,
        status: "accepted",
        completionConfirmations: {
            buyerConfirmedAt: new Date(),
            sellerConfirmedAt: null
        }
    };
    let updateCalled = false;
    replaceMethod(PurchaseRequest, "findOne", async () => request);
    replaceMethod(PurchaseRequest, "findOneAndUpdate", async () => {
        updateCalled = true;
        return null;
    });

    const sellerUpdate = response();
    await updateSellerPurchaseRequest({
        params: { id: enquiryId },
        body: { status: "closed" },
        user: { id: sellerId, role: "seller" }
    }, sellerUpdate);
    assert.equal(sellerUpdate.statusCode, 409);
    assert.match(sellerUpdate.body.message, /after either party confirms/i);

    const buyerFollowUp = response();
    await replyToEnquiry({
        params: { id: enquiryId },
        body: { message: "Please reopen this request for another question." },
        user: { id: buyerId, role: "user" }
    }, buyerFollowUp);
    assert.equal(buyerFollowUp.statusCode, 409);
    assert.match(buyerFollowUp.body.message, /cannot be reopened/i);
    assert.equal(updateCalled, false);
});
