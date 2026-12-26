import assert from "node:assert/strict";
import { afterEach, test } from "node:test";
import Notification from "../Models/Notification.js";
import PurchaseRequest from "../Models/PurchaseRequest.js";
import TransactionReview from "../Models/TransactionReview.js";
import User from "../Models/User.js";
import {
    createPurchaseRequestReview,
    deleteReview,
    getAnimalReviews,
    getMySellerReviews,
    getMyReviews,
    getSellerReviews,
    updateReview
} from "../Controllers/reviewController.js";

const buyerId = "aaaaaaaaaaaaaaaaaaaaaaaa";
const sellerId = "bbbbbbbbbbbbbbbbbbbbbbbb";
const otherUserId = "cccccccccccccccccccccccc";
const animalId = "dddddddddddddddddddddddd";
const purchaseRequestId = "eeeeeeeeeeeeeeeeeeeeeeee";
const reviewId = "ffffffffffffffffffffffff";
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

const leanQuery = (value) => ({
    select() { return this; },
    populate() { return this; },
    sort() { return this; },
    skip() { return this; },
    limit() { return this; },
    async lean() { return value; }
});

const completedRequest = () => ({
    _id: purchaseRequestId,
    buyer: buyerId,
    seller: sellerId,
    animal: animalId,
    status: "completed",
    completionConfirmations: {
        buyerConfirmedAt: new Date("2026-12-23T10:00:00.000Z"),
        sellerConfirmedAt: new Date("2026-12-23T10:05:00.000Z")
    }
});

const sampleReview = (overrides = {}) => ({
    _id: reviewId,
    purchaseRequest: purchaseRequestId,
    buyer: buyerId,
    seller: sellerId,
    animal: animalId,
    rating: 5,
    text: "Healthy livestock and a smooth pickup.",
    createdAt: new Date("2026-12-23T10:10:00.000Z"),
    updatedAt: new Date("2026-12-23T10:10:00.000Z"),
    ...overrides
});

afterEach(() => {
    while (restoreMethods.length) restoreMethods.pop()();
});

test("reviews require an integer rating from one to five and valid review text", async () => {
    let requestLookupCalled = false;
    replaceMethod(PurchaseRequest, "findOne", () => {
        requestLookupCalled = true;
        return leanQuery(completedRequest());
    });

    const res = response();
    await createPurchaseRequestReview({
        params: { id: purchaseRequestId },
        body: { rating: 5.5, text: "Good" },
        user: { id: buyerId }
    }, res);

    assert.equal(res.statusCode, 400);
    assert.match(res.body.message, /whole-star rating/i);
    assert.equal(requestLookupCalled, false);

    const shortText = response();
    await createPurchaseRequestReview({
        params: { id: purchaseRequestId },
        body: { rating: 5, text: "Too short" },
        user: { id: buyerId }
    }, shortText);
    assert.equal(shortText.statusCode, 400);
    assert.match(shortText.body.message, /between 10 and 1500 characters/i);
});

test("reviews cannot be submitted before both parties confirm completion", async () => {
    let createCalled = false;
    replaceMethod(PurchaseRequest, "findOne", () => leanQuery({
        ...completedRequest(),
        status: "accepted",
        completionConfirmations: { buyerConfirmedAt: new Date(), sellerConfirmedAt: null }
    }));
    replaceMethod(TransactionReview, "create", async () => { createCalled = true; });

    const res = response();
    await createPurchaseRequestReview({
        params: { id: purchaseRequestId },
        body: { rating: 5, text: "A good transaction with clear communication." },
        user: { id: buyerId }
    }, res);

    assert.equal(res.statusCode, 409);
    assert.match(res.body.message, /both parties confirm/i);
    assert.equal(createCalled, false);
});

test("a legacy completed status without both confirmations is not review eligible", async () => {
    let createCalled = false;
    replaceMethod(PurchaseRequest, "findOne", () => leanQuery({
        ...completedRequest(),
        completionConfirmations: { buyerConfirmedAt: null, sellerConfirmedAt: null }
    }));
    replaceMethod(TransactionReview, "create", async () => { createCalled = true; });

    const res = response();
    await createPurchaseRequestReview({
        params: { id: purchaseRequestId },
        body: { rating: 5, text: "A good transaction with clear communication." },
        user: { id: buyerId }
    }, res);

    assert.equal(res.statusCode, 409);
    assert.equal(createCalled, false);
});

test("eligible buyers can submit one review for a completed purchase request", async () => {
    let createInput;
    let notificationOperations;
    replaceMethod(PurchaseRequest, "findOne", () => leanQuery(completedRequest()));
    replaceMethod(TransactionReview, "findOne", () => leanQuery(null));
    replaceMethod(TransactionReview, "create", async (input) => {
        createInput = input;
        return sampleReview(input);
    });
    replaceMethod(Notification, "bulkWrite", async (operations) => {
        notificationOperations = operations;
        return {};
    });

    const res = response();
    await createPurchaseRequestReview({
        params: { id: purchaseRequestId },
        body: { rating: 4, text: "The livestock matched the listing and pickup was smooth." },
        user: { id: buyerId }
    }, res);

    assert.equal(res.statusCode, 201);
    assert.deepEqual(createInput, {
        purchaseRequest: purchaseRequestId,
        buyer: buyerId,
        seller: sellerId,
        animal: animalId,
        rating: 4,
        text: "The livestock matched the listing and pickup was smooth."
    });
    assert.equal(res.body.data.review.rating, 4);
    assert.equal(notificationOperations[0].updateOne.update.$setOnInsert.type, "review.received");
    assert.equal(notificationOperations[0].updateOne.update.$setOnInsert.targetPath, `/sellers/${sellerId}`);
});

test("a duplicate review race is rejected by the unique purchase-request constraint", async () => {
    replaceMethod(PurchaseRequest, "findOne", () => leanQuery(completedRequest()));
    replaceMethod(TransactionReview, "findOne", () => leanQuery(null));
    replaceMethod(TransactionReview, "create", async () => {
        const error = new Error("Duplicate review");
        error.code = 11000;
        throw error;
    });

    const res = response();
    await createPurchaseRequestReview({
        params: { id: purchaseRequestId },
        body: { rating: 4, text: "The livestock matched the listing and pickup was smooth." },
        user: { id: buyerId }
    }, res);

    assert.equal(res.statusCode, 409);
    assert.match(res.body.message, /already reviewed/i);
});

test("review edits and deletions are scoped to the owning buyer", async () => {
    let updateFilter;
    let deleteFilter;
    replaceMethod(TransactionReview, "findOneAndUpdate", async (filter) => {
        updateFilter = filter;
        return sampleReview({ rating: 4 });
    });
    replaceMethod(TransactionReview, "deleteOne", async (filter) => {
        deleteFilter = filter;
        return { deletedCount: 1 };
    });

    const updated = response();
    await updateReview({
        params: { id: reviewId },
        body: { rating: 4, text: "The livestock matched the listing and pickup was smooth." },
        user: { id: buyerId }
    }, updated);
    assert.equal(updated.statusCode, 200);
    assert.deepEqual(updateFilter, { _id: reviewId, buyer: buyerId });
    assert.equal(updated.body.data.review.rating, 4);

    const deleted = response();
    await deleteReview({
        params: { id: reviewId },
        user: { id: buyerId }
    }, deleted);
    assert.equal(deleted.statusCode, 200);
    assert.deepEqual(deleteFilter, { _id: reviewId, buyer: buyerId });
});

test("a different buyer cannot edit another buyer's review", async () => {
    let filter;
    replaceMethod(TransactionReview, "findOneAndUpdate", async (query) => {
        filter = query;
        return null;
    });

    const res = response();
    await updateReview({
        params: { id: reviewId },
        body: { rating: 4, text: "The livestock matched the listing and pickup was smooth." },
        user: { id: otherUserId }
    }, res);

    assert.equal(res.statusCode, 404);
    assert.deepEqual(filter, { _id: reviewId, buyer: otherUserId });
});

test("seller review history returns ratings and only approved seller feedback", async () => {
    let sellerFilter;
    let reviewFilter;
    let aggregatePipeline;
    replaceMethod(User, "findOne", (filter) => {
        sellerFilter = filter;
        return leanQuery({ _id: sellerId });
    });
    replaceMethod(TransactionReview, "find", (filter) => {
        reviewFilter = filter;
        return leanQuery([sampleReview({
            buyer: {
                _id: buyerId,
                name: "Asha Buyer",
                profileImage: "/uploads/asha.jpg",
                email: "asha@example.com",
                phone: "+919876543210"
            },
            seller: { _id: sellerId, name: "Ravi" },
            animal: {
                _id: animalId,
                title: "Healthy goat",
                category: "Goat",
                image: "/uploads/healthy-goat.jpg"
            }
        })]);
    });
    replaceMethod(TransactionReview, "countDocuments", async () => 2);
    replaceMethod(TransactionReview, "aggregate", async (pipeline) => {
        aggregatePipeline = pipeline;
        return [{ _id: sellerId, averageRating: 4.5, reviewCount: 2 }];
    });

    const res = response();
    await getSellerReviews({
        params: { sellerId },
        query: { page: "1", limit: "10" }
    }, res);

    assert.equal(res.statusCode, 200);
    assert.deepEqual(sellerFilter, {
        _id: sellerId,
        role: "seller",
        "sellerApplication.status": "approved"
    });
    assert.deepEqual(reviewFilter, { seller: sellerId });
    assert.equal(res.body.data.averageRating, 4.5);
    assert.equal(res.body.data.reviewCount, 2);
    assert.equal(res.body.data.reviews[0].reviewerLabel, "Asha Buyer");
    assert.deepEqual(res.body.data.reviews[0].reviewer, {
        name: "Asha Buyer",
        profileImage: "/uploads/asha.jpg"
    });
    assert.equal("email" in res.body.data.reviews[0].reviewer, false);
    assert.equal("phone" in res.body.data.reviews[0].reviewer, false);
    assert.equal(res.body.data.reviews[0].animal.title, "Healthy goat");
    assert.equal(res.body.data.reviews[0].animal.category, "Goat");
    assert.equal(res.body.data.reviews[0].animal.image, "/uploads/healthy-goat.jpg");
    assert.deepEqual(aggregatePipeline[1].$group.averageRating, { $avg: "$rating" });
    assert.deepEqual(aggregatePipeline[1].$group.reviewCount, { $sum: 1 });
});

test("a seller can retrieve only reviews associated with their own account", async () => {
    let sellerFilter;
    let reviewFilter;
    replaceMethod(User, "findOne", (filter) => {
        sellerFilter = filter;
        return leanQuery({ _id: sellerId });
    });
    replaceMethod(TransactionReview, "find", (filter) => {
        reviewFilter = filter;
        return leanQuery([sampleReview({
            buyer: { _id: buyerId, name: "Asha Buyer", profileImage: "/uploads/asha.jpg" },
            seller: { _id: sellerId, name: "Ravi" },
            animal: {
                _id: animalId,
                title: "Healthy goat",
                category: "Goat",
                image: "/uploads/healthy-goat.jpg"
            }
        })]);
    });
    replaceMethod(TransactionReview, "countDocuments", async () => 1);
    replaceMethod(TransactionReview, "aggregate", async () => [{
        _id: sellerId,
        averageRating: 5,
        reviewCount: 1
    }]);

    const res = response();
    await getMySellerReviews({
        query: { page: "1", limit: "10" },
        user: { id: sellerId }
    }, res);

    assert.equal(res.statusCode, 200);
    assert.deepEqual(sellerFilter, {
        _id: sellerId,
        role: "seller",
        "sellerApplication.status": "approved"
    });
    assert.deepEqual(reviewFilter, { seller: sellerId });
    assert.equal(res.body.data.reviews[0].reviewer.name, "Asha Buyer");
    assert.equal(res.body.data.reviews[0].animal.image, "/uploads/healthy-goat.jpg");
});

test("listing review history returns only reviews for the requested animal", async () => {
    let reviewFilter;
    let summaryPipeline;
    replaceMethod(TransactionReview, "find", (filter) => {
        reviewFilter = filter;
        return leanQuery([sampleReview({
            buyer: {
                _id: buyerId,
                name: "Asha Buyer",
                profileImage: "/uploads/asha.jpg"
            },
            seller: { _id: sellerId, name: "Ravi" },
            animal: {
                _id: animalId,
                title: "Healthy goat",
                category: "Goat",
                image: "/uploads/healthy-goat.jpg"
            }
        })]);
    });
    replaceMethod(TransactionReview, "countDocuments", async () => 1);
    replaceMethod(TransactionReview, "aggregate", async (pipeline) => {
        summaryPipeline = pipeline;
        return [{ averageRating: 4.5 }];
    });

    const res = response();
    await getAnimalReviews({
        params: { animalId },
        query: { page: "1", limit: "5" }
    }, res);

    assert.equal(res.statusCode, 200);
    assert.equal(reviewFilter.animal.toString(), animalId);
    assert.equal(summaryPipeline[0].$match.animal.toString(), animalId);
    assert.equal(res.body.data.reviews[0].animal.title, "Healthy goat");
    assert.equal(res.body.data.reviews[0].animal.image, "/uploads/healthy-goat.jpg");
    assert.equal(res.body.data.reviews[0].reviewer.name, "Asha Buyer");
    assert.equal(res.body.data.averageRating, 4.5);
    assert.equal(res.body.data.reviewCount, 1);
});

test("my reviews returns only reviews owned by the signed-in buyer", async () => {
    let reviewFilter;
    replaceMethod(TransactionReview, "find", (filter) => {
        reviewFilter = filter;
        return leanQuery([sampleReview()]);
    });
    replaceMethod(TransactionReview, "countDocuments", async () => 1);

    const res = response();
    await getMyReviews({
        query: { page: "1", limit: "10" },
        user: { id: buyerId }
    }, res);

    assert.equal(res.statusCode, 200);
    assert.deepEqual(reviewFilter, { buyer: buyerId });
    assert.equal(res.body.data.reviews[0].id, reviewId);
});

test("reviewed seller ratings are rounded to one decimal place", async () => {
    replaceMethod(TransactionReview, "aggregate", async () => [{
        _id: sellerId,
        averageRating: 4.6666666667,
        reviewCount: 3
    }]);

    const { getSellerRatingSummaries } = await import("../Utils/reviewRatings.js");
    const summaries = await getSellerRatingSummaries([sellerId]);
    assert.deepEqual(summaries.get(sellerId), {
        averageRating: 4.7,
        reviewCount: 3
    });
});

test("reviews enforce one entry per completed purchase request", () => {
    const uniqueIndex = TransactionReview.schema.indexes().find(([fields, options]) => (
        fields.purchaseRequest === 1 && options.unique === true
    ));
    assert.ok(uniqueIndex);
});

test("review notifications are supported by the notification model", () => {
    assert.ok(Notification.schema.path("type").enumValues.includes("review.received"));
});
