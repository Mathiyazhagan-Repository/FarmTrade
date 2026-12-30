import assert from "node:assert/strict";
import { afterEach, test } from "node:test";
import Animal from "../Models/Animal.js";
import PurchaseRequest from "../Models/PurchaseRequest.js";
import { getSellerEarnings } from "../Controllers/sellerEarningsController.js";

const sellerId = "bbbbbbbbbbbbbbbbbbbbbbbb";
const buyerId = "aaaaaaaaaaaaaaaaaaaaaaaa";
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

const completedRequest = {
    _id: orderId,
    animal: {
        _id: animalId,
        title: "Healthy goat",
        category: "Goat",
        image: "/uploads/goat.jpg"
    },
    buyer: { _id: buyerId, name: "Asha Buyer", email: "private@example.com" },
    status: "completed",
    agreedAmount: 20000,
    completionConfirmations: {
        buyerConfirmedAt: new Date("2026-12-23T10:00:00.000Z"),
        sellerConfirmedAt: new Date("2026-12-23T11:00:00.000Z")
    },
    createdAt: new Date("2026-12-22T10:00:00.000Z")
};

afterEach(() => {
    while (restoreMethods.length) restoreMethods.pop()();
});

test("seller earnings use server-side totals and return only the seller's transaction data", async () => {
    let aggregatePipeline;
    let listFilter;
    replaceMethod(Animal, "find", () => ({ distinct: async () => [animalId] }));
    replaceMethod(PurchaseRequest, "updateMany", async () => ({ modifiedCount: 0 }));
    replaceMethod(PurchaseRequest, "aggregate", async (pipeline) => {
        aggregatePipeline = pipeline;
        return [{
            completedTransactions: 1,
            completedReportedAmount: 20000,
            completedTransactionsWithoutAmount: 0,
            activeTransactions: 2,
            awaitingDirectPayment: 1,
            cancelledTransactions: 0
        }];
    });
    replaceMethod(PurchaseRequest, "countDocuments", async () => 1);
    replaceMethod(PurchaseRequest, "find", (filter) => {
        listFilter = filter;
        return query([completedRequest]);
    });

    const res = response();
    await getSellerEarnings({ query: {}, user: { id: sellerId } }, res);

    assert.equal(res.statusCode, 200);
    assert.equal(aggregatePipeline[0].$match.seller.toString(), sellerId);
    assert.deepEqual(
        aggregatePipeline[1].$group.completedReportedAmount.$sum.$cond,
        [
            { $eq: ["$status", "completed"] },
            { $ifNull: ["$agreedAmount", 0] },
            0
        ]
    );
    assert.equal(listFilter.seller.toString(), sellerId);
    assert.equal(res.body.data.summary.completedReportedAmount, 20000);
    assert.equal(res.body.data.summary.awaitingDirectPayment, 1);
    assert.equal(res.body.data.transactions[0].reference, `FT-${orderId.slice(-8).toUpperCase()}`);
    assert.equal(res.body.data.transactions[0].amountSource, "seller_reported");
    assert.equal(res.body.data.transactions[0].paymentStatus, "off_platform_unverified");
    assert.equal(res.body.data.transactions[0].completedAt.toISOString(), "2026-12-23T11:00:00.000Z");
    assert.deepEqual(res.body.data.transactions[0].buyer, { name: "Asha Buyer" });
    assert.equal("email" in res.body.data.transactions[0].buyer, false);
    assert.equal(res.body.data.capabilities.paymentVerification, false);
    assert.equal(res.body.data.capabilities.payouts, false);
});

test("seller earnings status filters stay scoped to the authenticated seller", async () => {
    let listFilter;
    replaceMethod(Animal, "find", () => ({ distinct: async () => [] }));
    replaceMethod(PurchaseRequest, "updateMany", async () => ({ modifiedCount: 0 }));
    replaceMethod(PurchaseRequest, "aggregate", async () => []);
    replaceMethod(PurchaseRequest, "countDocuments", async () => 0);
    replaceMethod(PurchaseRequest, "find", (filter) => {
        listFilter = filter;
        return query([]);
    });

    const res = response();
    await getSellerEarnings({
        query: { status: "completed" },
        user: { id: sellerId }
    }, res);

    assert.equal(res.statusCode, 200);
    assert.equal(listFilter.$and[0].seller.toString(), sellerId);
    assert.deepEqual(listFilter.$and[1], { status: "completed" });
    assert.equal(res.body.data.pagination.total, 0);
});

test("seller earnings reject invalid filters and pagination before database access", async () => {
    let databaseCalled = false;
    replaceMethod(Animal, "find", () => {
        databaseCalled = true;
        return { distinct: async () => [] };
    });

    const invalidStatus = response();
    await getSellerEarnings({
        query: { status: "refunded" },
        user: { id: sellerId }
    }, invalidStatus);
    assert.equal(invalidStatus.statusCode, 400);

    const invalidPage = response();
    await getSellerEarnings({
        query: { page: "0" },
        user: { id: sellerId }
    }, invalidPage);
    assert.equal(invalidPage.statusCode, 400);
    assert.equal(databaseCalled, false);
});
