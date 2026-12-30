import assert from "node:assert/strict";
import { afterEach, test } from "node:test";
import Animal from "../Models/Animal.js";
import Notification from "../Models/Notification.js";
import PurchaseRequest from "../Models/PurchaseRequest.js";
import { expireNegotiationRequest } from "../Utils/negotiationExpiry.js";

const requestId = "eeeeeeeeeeeeeeeeeeeeeeee";
const animalId = "dddddddddddddddddddddddd";
const buyerId = "aaaaaaaaaaaaaaaaaaaaaaaa";
const sellerId = "bbbbbbbbbbbbbbbbbbbbbbbb";
const restoreMethods = [];

const replaceMethod = (object, key, replacement) => {
    const original = object[key];
    object[key] = replacement;
    restoreMethods.push(() => { object[key] = original; });
};

afterEach(() => {
    while (restoreMethods.length) restoreMethods.pop()();
});

test("expired three-day negotiations close, release reserved stock, and notify both parties", async () => {
    const now = new Date("2026-12-29T12:00:00.000Z");
    const request = {
        _id: requestId,
        animal: animalId,
        buyer: buyerId,
        seller: sellerId,
        status: "pending",
        requestType: "negotiation",
        negotiationExpiresAt: new Date("2026-12-29T11:00:00.000Z"),
        inventoryReserved: true,
        requestedQuantity: 2
    };
    let updateFilter;
    let updateDocument;
    let inventoryUpdate;
    let inventoryOptions;
    let notificationOperations;
    replaceMethod(PurchaseRequest, "findOneAndUpdate", async (filter, update) => {
        updateFilter = filter;
        updateDocument = update;
        return { ...request, status: "closed", inventoryReserved: false };
    });
    replaceMethod(Animal, "updateOne", async (_filter, update, options) => {
        inventoryUpdate = update;
        inventoryOptions = options;
    });
    replaceMethod(Notification, "bulkWrite", async (operations) => {
        notificationOperations = operations;
        return {};
    });

    const expired = await expireNegotiationRequest(request, now);

    assert.equal(expired.status, "closed");
    assert.deepEqual(updateFilter, {
        _id: requestId,
        status: "pending",
        negotiationExpiresAt: { $lte: now },
        inventoryReserved: true
    });
    assert.equal(updateDocument.$set.inventoryReserved, false);
    assert.equal(updateDocument.$push.statusHistory.actorRole, "system");
    assert.equal(inventoryUpdate[0].$set.quantity.$add[1], 2);
    assert.deepEqual(inventoryOptions, { updatePipeline: true });
    assert.equal(notificationOperations.length, 2);
    assert.equal(notificationOperations[0].updateOne.filter.user, buyerId);
    assert.equal(notificationOperations[1].updateOne.filter.user, sellerId);
});

test("accepted requests do not expire even when the negotiation timestamp is old", async () => {
    let updateCalled = false;
    replaceMethod(PurchaseRequest, "findOneAndUpdate", async () => {
        updateCalled = true;
    });

    const expired = await expireNegotiationRequest({
        _id: requestId,
        status: "accepted",
        requestType: "negotiation",
        negotiationExpiresAt: new Date("2026-12-28T00:00:00.000Z")
    }, new Date("2026-12-29T00:00:00.000Z"));

    assert.equal(expired, null);
    assert.equal(updateCalled, false);
});

test("accepted online orders close and release stock when demo checkout is not completed", async () => {
    const now = new Date("2026-12-29T12:00:00.000Z");
    const request = {
        _id: requestId,
        animal: animalId,
        buyer: buyerId,
        seller: sellerId,
        status: "accepted",
        requestType: "direct_purchase",
        paymentMethod: "demo_online",
        demoPaymentStatus: "not_started",
        negotiationExpiresAt: new Date("2026-12-29T11:00:00.000Z"),
        fulfillmentStatus: "new",
        inventoryReserved: true,
        requestedQuantity: 1
    };
    let updateDocument;
    let inventoryUpdate;
    replaceMethod(PurchaseRequest, "findOneAndUpdate", async (_filter, update) => {
        updateDocument = update;
        return { ...request, status: "closed", fulfillmentStatus: "cancelled", inventoryReserved: false };
    });
    replaceMethod(Animal, "updateOne", async (_filter, update) => {
        inventoryUpdate = update;
    });
    replaceMethod(Notification, "bulkWrite", async () => ({}));

    await expireNegotiationRequest(request, now);

    assert.equal(updateDocument.$set.status, "closed");
    assert.equal(updateDocument.$set.fulfillmentStatus, "cancelled");
    assert.equal(updateDocument.$push.fulfillmentHistory.actorRole, "system");
    assert.equal(inventoryUpdate[0].$set.quantity.$add[1], 1);
});
