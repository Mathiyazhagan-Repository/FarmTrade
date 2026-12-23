import assert from "node:assert/strict";
import { afterEach, test } from "node:test";
import Animal from "../Models/Animal.js";
import ContactInquiry from "../Models/ContactInquiry.js";
import User from "../Models/User.js";
import {
    createContactInquiry,
    createPurchaseRequest
} from "../Controllers/inquiryController.js";

const sellerId = "aaaaaaaaaaaaaaaaaaaaaaaa";
const buyerId = "bbbbbbbbbbbbbbbbbbbbbbbb";
const animalId = "cccccccccccccccccccccccc";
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

afterEach(() => {
    while (restoreMethods.length) restoreMethods.pop()();
});

test("purchase requests query only available, approved, public listings", async () => {
    let listingFilter;
    replaceMethod(Animal, "findOne", (filter) => {
        listingFilter = filter;
        return { select: async () => null };
    });

    const res = response();
    await createPurchaseRequest({
        params: { animalId },
        body: {},
        user: { id: buyerId }
    }, res);

    assert.equal(res.statusCode, 404);
    assert.equal(listingFilter.$and[0].availability, "available");
    assert.deepEqual(listingFilter.$and[1].$or, [
        { reviewStatus: "approved" },
        { reviewStatus: { $exists: false } }
    ]);
    assert.deepEqual(listingFilter.$and[2].$or, [
        { availability: { $in: ["available", "reserved", "sold"] } },
        { availability: { $exists: false } }
    ]);
    assert.deepEqual(listingFilter.$and[3], { archivedAt: null });
});

test("listing enquiries cannot attach to unapproved or unavailable listings", async () => {
    let listingFilter;
    let inquiryCreated = false;
    replaceMethod(User, "findOne", () => ({
        select: async () => ({ _id: sellerId })
    }));
    replaceMethod(Animal, "findOne", (filter) => {
        listingFilter = filter;
        return { select: async () => null };
    });
    replaceMethod(ContactInquiry, "create", async () => {
        inquiryCreated = true;
    });

    const res = response();
    await createContactInquiry({
        body: {
            type: "seller",
            name: "Farm buyer",
            email: "buyer@example.com",
            message: "I would like details about this listing.",
            seller: sellerId,
            animal: animalId
        }
    }, res);

    assert.equal(res.statusCode, 404);
    assert.equal(listingFilter.$and[0].availability, "available");
    assert.deepEqual(listingFilter.$and[1].$or, [
        { reviewStatus: "approved" },
        { reviewStatus: { $exists: false } }
    ]);
    assert.deepEqual(listingFilter.$and[3], { archivedAt: null });
    assert.equal(inquiryCreated, false);
});
