import assert from "node:assert/strict";
import { afterEach, beforeEach, test } from "node:test";
import Animal from "../Models/Animal.js";
import Notification from "../Models/Notification.js";
import PurchaseRequest from "../Models/PurchaseRequest.js";
import User from "../Models/User.js";
import {
    confirmSellerCashReceived,
    getSellerOrder,
    getSellerOrders,
    updateSellerOrder
} from "../Controllers/sellerOrderController.js";
import { updateSellerPurchaseRequest } from "../Controllers/enquiryController.js";

const sellerId = "bbbbbbbbbbbbbbbbbbbbbbbb";
const buyerId = "aaaaaaaaaaaaaaaaaaaaaaaa";
const otherSellerId = "cccccccccccccccccccccccc";
const animalId = "dddddddddddddddddddddddd";
const orderId = "eeeeeeeeeeeeeeeeeeeeeeee";
const restoreMethods = [];

const replaceMethod = (object, key, replacement) => {
    const original = object[key];
    object[key] = replacement;
    restoreMethods.push(() => { object[key] = original; });
};

const response = () => ({
    statusCode: 200,
    body: null,
    status(code) { this.statusCode = code; return this; },
    json(body) { this.body = body; return this; }
});

const query = (value) => ({
    populate() { return this; },
    sort() { return this; },
    skip() { return this; },
    limit() { return this; },
    then(resolve, reject) {
        return Promise.resolve(value).then(resolve, reject);
    }
});

const requestRecord = (overrides = {}) => ({
    _id: orderId,
    seller: sellerId,
    buyer: { _id: buyerId, name: "Asha Buyer", email: "asha@example.com", phone: "9876543210" },
    animal: { _id: animalId, title: "Healthy goat", category: "Goat", image: "/uploads/goat.jpg" },
    status: "accepted",
    fulfillmentStatus: "new",
    fulfillmentMethod: null,
    agreedAmount: null,
    pickupInstructions: "",
    deliveryInfo: "",
    fulfillmentHistory: [],
    statusHistory: [{ status: "accepted", actorRole: "seller", createdAt: new Date() }],
    message: "I would like to buy this goat.",
    sellerTerms: "",
    createdAt: new Date("2026-12-23T10:00:00.000Z"),
    updatedAt: new Date("2026-12-23T10:00:00.000Z"),
    ...overrides
});

afterEach(() => {
    while (restoreMethods.length) restoreMethods.pop()();
});

beforeEach(() => {
    replaceMethod(Notification, "bulkWrite", async () => ({}));
});

test("seller order listing is ownership-scoped and reports workflow counts", async () => {
    let queryFilter;
    replaceMethod(Animal, "find", () => ({ distinct: async () => [animalId] }));
    replaceMethod(PurchaseRequest, "updateMany", async () => ({ modifiedCount: 0 }));
    replaceMethod(PurchaseRequest, "find", (filter) => {
        queryFilter = filter;
        return query([requestRecord()]);
    });
    replaceMethod(PurchaseRequest, "countDocuments", async () => 1);
    replaceMethod(PurchaseRequest, "aggregate", async () => [
        { _id: "new", count: 1 },
        { _id: "completed", count: 2 }
    ]);

    const res = response();
    await getSellerOrders({
        query: { status: "new", page: "1", limit: "10" },
        user: { id: sellerId }
    }, res);

    assert.equal(res.statusCode, 200);
    assert.equal(queryFilter.$and[0].seller, sellerId);
    assert.deepEqual(queryFilter.$and[0].$or[0].fulfillmentStatus.$in, [
        "new", "processing", "ready_for_pickup", "in_transit", "delivered", "completed", "cancelled"
    ]);
    assert.equal(res.body.data.length, 1);
    assert.equal(res.body.data[0].paymentStatus, null);
    assert.equal(res.body.data[0].reference, `FT-${orderId.slice(-8).toUpperCase()}`);
    assert.equal(res.body.data[0].buyer.email, "asha@example.com");
    assert.equal(res.body.summary.new, 1);
    assert.equal(res.body.summary.completed, 2);
});

test("seller order details cannot be read by a different seller", async () => {
    let accessFilter;
    replaceMethod(Animal, "find", () => ({ distinct: async () => [animalId] }));
    replaceMethod(PurchaseRequest, "updateMany", async () => ({ modifiedCount: 0 }));
    replaceMethod(PurchaseRequest, "findOne", (filter) => {
        accessFilter = filter;
        return query(null);
    });

    const res = response();
    await getSellerOrder({
        params: { id: orderId },
        user: { id: otherSellerId }
    }, res);

    assert.equal(res.statusCode, 404);
    assert.equal(accessFilter.$and[1].seller, otherSellerId);
});

test("seller cash confirmation completes only after buyer receipt is recorded", async () => {
    let order = requestRecord({
        fulfillmentStatus: "delivered",
        orderStatus: "delivered",
        paymentMethod: "cash",
        paymentStatus: "cash_awaiting_payment",
        buyerReceiptConfirmation: new Date("2026-12-30T06:00:00.000Z"),
        sellerPaymentConfirmation: null
    });
    let writes = 0;
    replaceMethod(PurchaseRequest, "findOne", async () => order);
    replaceMethod(PurchaseRequest, "findOneAndUpdate", async (_filter, update) => {
        writes += 1;
        order = {
            ...order,
            ...update.$set,
            ...(update.$set?.status === "completed" ? { status: "completed" } : {})
        };
        return order;
    });

    const res = response();
    await confirmSellerCashReceived({
        params: { id: orderId },
        user: { id: sellerId }
    }, res);

    assert.equal(res.statusCode, 200);
    assert.equal(writes, 2);
    assert.equal(res.body.data.status, "completed");
    assert.equal(res.body.data.paymentStatus, "cash_received");
    assert.ok(res.body.data.sellerPaymentConfirmation);
    assert.ok(res.body.data.buyerReceiptConfirmation);
});

test("seller fulfillment changes validate handover method and record updates atomically", async () => {
    let writeFilter;
    let writeUpdate;
    let findCalls = 0;
    const originalRequest = requestRecord();
    const updatedRequest = requestRecord({
        fulfillmentStatus: "processing",
        fulfillmentMethod: "pickup",
        agreedAmount: 20000,
        pickupInstructions: "Call before arriving.",
        fulfillmentHistory: [{
            status: "processing",
            actor: sellerId,
            actorRole: "seller",
            message: ""
        }]
    });
    replaceMethod(PurchaseRequest, "findOne", () => {
        findCalls += 1;
        return findCalls === 1 ? Promise.resolve(originalRequest) : query(updatedRequest);
    });
    replaceMethod(PurchaseRequest, "findOneAndUpdate", async (filter, update) => {
        writeFilter = filter;
        writeUpdate = update;
        return updatedRequest;
    });

    const res = response();
    await updateSellerOrder({
        params: { id: orderId },
        body: {
            status: "processing",
            fulfillmentMethod: "pickup",
            agreedAmount: "20000",
            pickupInstructions: "Call before arriving."
        },
        user: { id: sellerId }
    }, res);

    assert.equal(res.statusCode, 200);
    assert.deepEqual(writeFilter, {
        _id: orderId,
        seller: sellerId,
        status: "accepted",
        fulfillmentStatus: "new",
        "completionConfirmations.buyerConfirmedAt": null,
        "completionConfirmations.sellerConfirmedAt": null
    });
    assert.equal(writeUpdate.$set.fulfillmentStatus, "processing");
    assert.equal(writeUpdate.$set.fulfillmentMethod, "pickup");
    assert.equal(writeUpdate.$push.fulfillmentHistory.actorRole, "seller");
    assert.equal(res.body.data.fulfillmentStatus, "processing");
    assert.equal(res.body.data.paymentStatus, null);
});

test("sellers cannot set payment results or skip fulfillment transitions", async () => {
    let lookupCalled = false;
    let updateCalled = false;
    replaceMethod(PurchaseRequest, "findOne", async () => {
        lookupCalled = true;
        return requestRecord();
    });
    replaceMethod(PurchaseRequest, "findOneAndUpdate", async () => {
        updateCalled = true;
    });

    const payment = response();
    await updateSellerOrder({
        params: { id: orderId },
        body: { paymentStatus: "paid" },
        user: { id: sellerId }
    }, payment);
    assert.equal(payment.statusCode, 400);
    assert.equal(lookupCalled, false);

    const invalidTransition = response();
    await updateSellerOrder({
        params: { id: orderId },
        body: { status: "in_transit", fulfillmentMethod: "delivery" },
        user: { id: sellerId }
    }, invalidTransition);
    assert.equal(invalidTransition.statusCode, 409);
    assert.equal(updateCalled, false);

    const sellerCompletion = response();
    await updateSellerOrder({
        params: { id: orderId },
        body: { status: "completed" },
        user: { id: sellerId }
    }, sellerCompletion);
    assert.equal(sellerCompletion.statusCode, 400);
    assert.equal(updateCalled, false);
});

test("sellers cannot change buyer-selected handover or accepted price terms", async () => {
    let updateCalled = false;
    replaceMethod(PurchaseRequest, "findOne", async () => requestRecord({
        paymentMethod: "demo_online",
        fulfillmentMethod: "pickup",
        agreedAmount: 10000,
        deliveryFee: 0
    }));
    replaceMethod(PurchaseRequest, "findOneAndUpdate", async () => {
        updateCalled = true;
    });

    const changedMethod = response();
    await updateSellerOrder({
        params: { id: orderId },
        body: { fulfillmentMethod: "delivery" },
        user: { id: sellerId }
    }, changedMethod);
    assert.equal(changedMethod.statusCode, 409);
    assert.match(changedMethod.body.message, /buyer-selected handover/i);

    const changedAmount = response();
    await updateSellerOrder({
        params: { id: orderId },
        body: { agreedAmount: 11000 },
        user: { id: sellerId }
    }, changedAmount);
    assert.equal(changedAmount.statusCode, 409);
    assert.match(changedAmount.body.message, /buyer-confirmed price/i);
    assert.equal(updateCalled, false);
});

test("completion status takes precedence over stale fulfillment status", async () => {
    const completedRequest = requestRecord({
        status: "completed",
        fulfillmentStatus: "processing"
    });
    replaceMethod(Animal, "find", () => ({ distinct: async () => [] }));
    replaceMethod(PurchaseRequest, "updateMany", async () => ({ modifiedCount: 0 }));
    replaceMethod(PurchaseRequest, "find", () => query([completedRequest]));
    replaceMethod(PurchaseRequest, "countDocuments", async () => 1);
    replaceMethod(PurchaseRequest, "aggregate", async () => [
        { _id: "completed", count: 1 }
    ]);

    const res = response();
    await getSellerOrders({
        query: { status: "completed" },
        user: { id: sellerId }
    }, res);

    assert.equal(res.statusCode, 200);
    assert.equal(res.body.data[0].fulfillmentStatus, "completed");
    assert.equal(res.body.summary.completed, 1);
});

test("seller updates are blocked after a completion confirmation or terminal request", async () => {
    let updateCalled = false;
    let lookupCount = 0;
    replaceMethod(PurchaseRequest, "findOne", async () => {
        lookupCount += 1;
        return lookupCount === 1
            ? requestRecord({
                completionConfirmations: { buyerConfirmedAt: new Date(), sellerConfirmedAt: null }
            })
            : requestRecord({ status: "completed", fulfillmentStatus: "processing" });
    });
    replaceMethod(PurchaseRequest, "findOneAndUpdate", async () => {
        updateCalled = true;
    });

    for (let index = 0; index < 2; index += 1) {
        const res = response();
        await updateSellerOrder({
            params: { id: orderId },
            body: { pickupInstructions: "Call before arriving." },
            user: { id: sellerId }
        }, res);

        assert.equal(res.statusCode, 409);
    }
    assert.equal(updateCalled, false);
});

test("accepting a request starts seller fulfillment tracking", async () => {
    let update;
    replaceMethod(Notification, "bulkWrite", async () => ({}));
    replaceMethod(PurchaseRequest, "findOne", async () => ({
        _id: orderId,
        animal: animalId,
        seller: sellerId,
        buyer: buyerId,
        status: "pending",
        fulfillmentStatus: undefined
    }));
    replaceMethod(PurchaseRequest, "findOneAndUpdate", async (_filter, changes) => {
        update = changes;
        return requestRecord({
            status: "accepted",
            fulfillmentStatus: "new",
            fulfillmentHistory: [changes.$push.fulfillmentHistory]
        });
    });

    const res = response();
    await updateSellerPurchaseRequest({
        params: { id: orderId },
        body: { status: "accepted", sellerTerms: "I can accept your request." },
        user: { id: sellerId }
    }, res);

    assert.equal(res.statusCode, 200);
    assert.equal(update.$set.fulfillmentStatus, "new");
    assert.equal(update.$push.fulfillmentHistory.status, "new");
    assert.equal(update.$push.fulfillmentHistory.actorRole, "seller");
});

test("order schema declares fulfillment fields and seller queue index", () => {
    assert.deepEqual(PurchaseRequest.schema.path("fulfillmentStatus").enumValues, [
        "new", "processing", "ready_for_pickup", "in_transit", "delivered", "completed", "cancelled"
    ]);
    assert.ok(PurchaseRequest.schema.indexes().some(([fields]) => (
        fields.seller === 1 && fields.fulfillmentStatus === 1 && fields.createdAt === -1
    )));
});
