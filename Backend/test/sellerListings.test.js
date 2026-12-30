import assert from "node:assert/strict";
import { afterEach, beforeEach, test } from "node:test";
import Animal from "../Models/Animal.js";
import Category from "../Models/Category.js";
import ContactInquiry from "../Models/ContactInquiry.js";
import Favorite from "../Models/Favorite.js";
import ListingReport from "../Models/ListingReport.js";
import Notification from "../Models/Notification.js";
import PurchaseRequest from "../Models/PurchaseRequest.js";
import User from "../Models/User.js";
import {
    createSellerAnimal,
    deleteSellerAnimal,
    getAnimalsById,
    getSellerAnimals,
    getSimilarAnimals,
    reviewSellerAnimal,
    updateSellerAnimal,
    updateSellerAnimalAvailability,
    updateSellerAnimalStatus
} from "../Controllers/animalController.js";

const sellerId = "aaaaaaaaaaaaaaaaaaaaaaaa";
const otherSellerId = "bbbbbbbbbbbbbbbbbbbbbbbb";
const listingId = "cccccccccccccccccccccccc";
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

const selectable = (value) => ({
    select: async () => value
});

afterEach(() => {
    while (restoreMethods.length) restoreMethods.pop()();
});

beforeEach(() => {
    replaceMethod(Notification, "bulkWrite", async () => ({}));
    replaceMethod(Favorite, "find", () => ({
        select() { return this; },
        async lean() { return []; }
    }));
});

test("seller creation binds ownership and moderation to the authenticated seller", async () => {
    let created;
    replaceMethod(Category, "findOne", () => selectable({ name: "Goat" }));
    replaceMethod(User, "findOne", () => selectable({ _id: sellerId }));
    replaceMethod(Animal, "create", async (input) => {
        created = input;
        return input;
    });

    const res = response();
    await createSellerAnimal({
        user: { id: sellerId },
        body: {
            title: "Healthy Jamunapari goat",
            category: "Goat",
            subcategory: "Dairy",
            quantity: "3",
            priceUnit: "animal",
            age: "2 years",
            price: "18000",
            state: "Tamil Nadu",
            district: "Salem",
            cityOrVillage: "Attur",
            pinCode: "636101",
            feedingDetails: "Grazes on pasture and receives fodder.",
            additionalDetails: "Produces approximately 2 litres of milk daily.",
            seller: otherSellerId,
            isFeatured: "true",
            reviewStatus: "approved",
            primaryImageIndex: "0"
        },
        files: { images: [{ filename: "first.png", path: "first.png" }] }
    }, res);

    assert.equal(res.statusCode, 201);
    assert.equal(created.seller, sellerId);
    assert.equal(created.isFeatured, false);
    assert.equal(created.reviewStatus, "pending");
    assert.equal(created.location, "Attur, Salem, Tamil Nadu");
    assert.equal(created.subcategory, "Dairy");
    assert.equal(created.quantity, 3);
    assert.equal(created.priceUnit, "animal");
    assert.equal(created.pinCode, "636101");
    assert.equal(created.feedingDetails, "Grazes on pasture and receives fodder.");
    assert.equal(created.additionalDetails, "Produces approximately 2 litres of milk daily.");
    assert.deepEqual(created.images, ["/uploads/first.png"]);
});

test("seller creation preserves uploaded photo order and selects the requested primary photo", async () => {
    let created;
    replaceMethod(Category, "findOne", () => selectable({ name: "Goat" }));
    replaceMethod(User, "findOne", () => selectable({ _id: sellerId }));
    replaceMethod(Animal, "create", async (input) => {
        created = input;
        return input;
    });

    const res = response();
    await createSellerAnimal({
        user: { id: sellerId },
        body: {
            title: "Healthy Jamunapari goat",
            category: "Goat",
            age: "2 years",
            price: "18000",
            state: "Tamil Nadu",
            district: "Salem",
            cityOrVillage: "Attur",
            pinCode: "636101",
            imageOrder: JSON.stringify([
                { type: "upload", index: 1 },
                { type: "upload", index: 0 }
            ]),
            primaryImageIndex: "0"
        },
        files: {
            images: [
                { filename: "first.png", path: "first.png" },
                { filename: "second.png", path: "second.png" }
            ]
        }
    }, res);

    assert.equal(res.statusCode, 201);
    assert.deepEqual(created.images, ["/uploads/second.png", "/uploads/first.png"]);
    assert.equal(created.image, "/uploads/second.png");
});

test("seller creation can save a draft without trusting client ownership or review status", async () => {
    let created;
    replaceMethod(Category, "findOne", () => selectable({ name: "Goat" }));
    replaceMethod(User, "findOne", () => selectable({ _id: sellerId }));
    replaceMethod(Animal, "create", async (input) => {
        created = input;
        return input;
    });

    const res = response();
    await createSellerAnimal({
        user: { id: sellerId },
        body: {
            title: "Healthy Jamunapari goat",
            category: "Goat",
            age: "2 years",
            price: "18000",
            state: "Tamil Nadu",
            district: "Salem",
            cityOrVillage: "Attur",
            pinCode: "636101",
            seller: otherSellerId,
            reviewStatus: "approved",
            saveAsDraft: "true"
        },
        files: { images: [{ filename: "first.png", path: "first.png" }] }
    }, res);

    assert.equal(res.statusCode, 201);
    assert.equal(created.seller, sellerId);
    assert.equal(created.reviewStatus, "draft");
    assert.equal(created.availability, undefined);
    assert.match(res.body.message, /draft/i);
});

test("seller listings reject invalid quantity, price unit, and PIN code before persistence", async () => {
    let createCalled = false;
    replaceMethod(Category, "findOne", () => selectable({ name: "Goat" }));
    replaceMethod(User, "findOne", () => selectable({ _id: sellerId }));
    replaceMethod(Animal, "create", async () => {
        createCalled = true;
    });

    const baseBody = {
        title: "Healthy Jamunapari goat",
        category: "Goat",
        age: "2 years",
        price: "18000",
        state: "Tamil Nadu",
        district: "Salem",
        cityOrVillage: "Attur",
        pinCode: "636101"
    };

    for (const [changes, message] of [
        [{ quantity: "1.5" }, /whole number/],
        [{ priceUnit: "bag" }, /price unit/],
        [{ pinCode: "12345" }, /six-digit PIN/]
    ]) {
        const res = response();
        await createSellerAnimal({
            user: { id: sellerId },
            body: { ...baseBody, ...changes },
            files: { images: [{ filename: "first.png", path: "first.png" }] }
        }, res);

        assert.equal(res.statusCode, 400);
        assert.match(res.body.message, message);
    }

    assert.equal(createCalled, false);
});

test("seller edits are owner-scoped and an edit returns the listing to review", async () => {
    let ownerFilter;
    const animal = {
        _id: listingId,
        seller: sellerId,
        title: "Old title",
        image: "/uploads/current.png",
        images: ["/uploads/current.png"],
        state: "Tamil Nadu",
        district: "Salem",
        cityOrVillage: "Attur",
        reviewStatus: "approved",
        availability: "available",
        async save() {}
    };
    replaceMethod(Animal, "findOne", async (filter) => {
        ownerFilter = filter;
        return animal;
    });

    const res = response();
    await updateSellerAnimal({
        params: { id: listingId },
        user: { id: sellerId },
        body: {
            title: "Updated title",
            subcategory: "Meat",
            quantity: "5",
            priceUnit: "pair",
            feedingDetails: "Pasture-raised.",
            seller: otherSellerId,
            state: "Tamil Nadu",
            district: "Salem",
            cityOrVillage: "Attur",
            pinCode: "",
            existingImages: JSON.stringify(["/uploads/current.png"]),
            primaryImageIndex: "0"
        }
    }, res);

    assert.equal(res.statusCode, 200);
    assert.deepEqual(ownerFilter, { _id: listingId, seller: sellerId });
    assert.equal(animal.seller, sellerId);
    assert.equal(animal.title, "Updated title");
    assert.equal(animal.subcategory, "Meat");
    assert.equal(animal.quantity, 5);
    assert.equal(animal.priceUnit, "pair");
    assert.equal(animal.feedingDetails, "Pasture-raised.");
    assert.equal(animal.reviewStatus, "pending");
});

test("restocking an approved reserved listing restores marketplace availability without review", async () => {
    const animal = {
        _id: listingId,
        seller: sellerId,
        title: "Healthy goat",
        image: "/uploads/current.png",
        images: ["/uploads/current.png"],
        quantity: 0,
        availability: "reserved",
        reviewStatus: "approved",
        async save() {}
    };
    replaceMethod(Animal, "findOne", async () => animal);

    const res = response();
    await updateSellerAnimal({
        params: { id: listingId },
        user: { id: sellerId },
        body: {
            title: "Healthy goat",
            quantity: "20",
            existingImages: JSON.stringify(["/uploads/current.png"]),
            imageOrder: JSON.stringify([{ type: "existing", url: "/uploads/current.png" }]),
            primaryImageIndex: "0",
            saveAsDraft: "false"
        }
    }, res);

    assert.equal(res.statusCode, 200);
    assert.equal(animal.quantity, 20);
    assert.equal(animal.availability, "available");
    assert.equal(animal.reviewStatus, "approved");
    assert.match(res.body.message, /available again/i);
});

test("seller edits preserve mixed upload order and keep the selected photo as primary", async () => {
    const animal = {
        _id: listingId,
        seller: sellerId,
        title: "Old title",
        image: "/uploads/first.png",
        images: ["/uploads/first.png", "/uploads/second.png"],
        category: "Goat",
        age: "2 years",
        price: 18000,
        state: "Tamil Nadu",
        district: "Salem",
        cityOrVillage: "Attur",
        reviewStatus: "pending",
        availability: "available",
        async save() {}
    };
    replaceMethod(Animal, "findOne", async () => animal);

    const res = response();
    await updateSellerAnimal({
        params: { id: listingId },
        user: { id: sellerId },
        body: {
            title: "Updated title",
            existingImages: JSON.stringify(["/uploads/first.png", "/uploads/second.png"]),
            imageOrder: JSON.stringify([
                { type: "upload", index: 0 },
                { type: "existing", url: "/uploads/second.png" },
                { type: "existing", url: "/uploads/first.png" }
            ]),
            primaryImageIndex: "1"
        },
        files: { images: [{ filename: "replacement.webp", path: "replacement.webp" }] }
    }, res);

    assert.equal(res.statusCode, 200);
    assert.deepEqual(animal.images, [
        "/uploads/replacement.webp",
        "/uploads/second.png",
        "/uploads/first.png"
    ]);
    assert.equal(animal.image, "/uploads/second.png");
});

test("seller edits reject a photo order that omits an uploaded file", async () => {
    let saveCalled = false;
    const animal = {
        _id: listingId,
        seller: sellerId,
        image: "/uploads/current.png",
        images: ["/uploads/current.png"],
        async save() {
            saveCalled = true;
        }
    };
    replaceMethod(Animal, "findOne", async () => animal);

    const res = response();
    await updateSellerAnimal({
        params: { id: listingId },
        user: { id: sellerId },
        body: {
            existingImages: JSON.stringify(["/uploads/current.png"]),
            imageOrder: JSON.stringify([{ type: "existing", url: "/uploads/current.png" }])
        },
        files: { images: [{ filename: "replacement.png", path: "replacement.png" }] }
    }, res);

    assert.equal(res.statusCode, 400);
    assert.match(res.body.message, /photo order is invalid/i);
    assert.equal(saveCalled, false);
});

test("seller image updates reject photo URLs that are not already attached", async () => {
    let saveCalled = false;
    const animal = {
        _id: listingId,
        seller: sellerId,
        image: "/uploads/current.png",
        images: ["/uploads/current.png"],
        async save() {
            saveCalled = true;
        }
    };
    replaceMethod(Animal, "findOne", async () => animal);

    const res = response();
    await updateSellerAnimal({
        params: { id: listingId },
        user: { id: sellerId },
        body: {
            existingImages: JSON.stringify(["/uploads/someone-elses.png"])
        }
    }, res);

    assert.equal(res.statusCode, 400);
    assert.match(res.body.message, /already attached/i);
    assert.equal(saveCalled, false);
});

test("availability updates accept inactive and cannot target another seller's listing", async () => {
    let ownerFilter;
    const animal = {
        _id: listingId,
        availability: "available",
        reviewStatus: "approved",
        title: "Healthy goat",
        async save() {}
    };
    replaceMethod(Animal, "findOne", async (filter) => {
        ownerFilter = filter;
        return animal;
    });

    const res = response();
    await updateSellerAnimalAvailability({
        params: { id: listingId },
        user: { id: sellerId },
        body: { availability: "inactive" }
    }, res);

    assert.equal(res.statusCode, 200);
    assert.deepEqual(ownerFilter, { _id: listingId, seller: sellerId });
    assert.equal(animal.availability, "inactive");
});

test("seller listing search, status, and sorting stay scoped to the signed-in seller", async () => {
    let listingFilter;
    let listingSort;
    const listing = { _id: listingId, title: "Boer goat" };
    replaceMethod(Animal, "find", (filter) => {
        listingFilter = filter;
        return {
            populate() { return this; },
            sort(value) { listingSort = value; return this; },
            skip() { return this; },
            limit() { return this; },
            async lean() { return [listing]; }
        };
    });
    replaceMethod(Animal, "countDocuments", async () => 1);
    replaceMethod(ContactInquiry, "aggregate", async () => [
        { _id: listingId, count: 2 }
    ]);
    replaceMethod(PurchaseRequest, "aggregate", async () => [
        { _id: listingId, count: 1 }
    ]);
    replaceMethod(ListingReport, "aggregate", async () => []);

    const res = response();
    await getSellerAnimals({
        user: { id: sellerId },
        query: {
            status: "active",
            search: "goat.*",
            sort: "price_desc",
            page: "1",
            limit: "20"
        }
    }, res);

    assert.equal(res.statusCode, 200);
    assert.deepEqual(listingSort, { price: -1, _id: -1 });
    assert.deepEqual(listingFilter.$and[0], { seller: sellerId });
    assert.deepEqual(listingFilter.$and[1].$and[0].$or, [
        { reviewStatus: "approved" },
        { reviewStatus: { $exists: false } }
    ]);
    assert.equal(listingFilter.$and[2].$or[0].title.source, "goat\\.\\*");
    assert.deepEqual(res.body.data[0], {
        ...listing,
        enquiryCount: 3,
        canDelete: false
    });
    assert.equal(res.body.summary.all, 1);
});

test("seller status endpoint archives and restores only the owner's listing", async () => {
    let ownerFilter;
    const animal = {
        _id: listingId,
        seller: sellerId,
        availability: "sold",
        reviewStatus: "approved",
        archivedAt: null,
        async save() {}
    };
    replaceMethod(Animal, "findOne", async (filter) => {
        ownerFilter = filter;
        return animal;
    });

    const archiveResponse = response();
    await updateSellerAnimalStatus({
        params: { id: listingId },
        user: { id: sellerId },
        body: { status: "archived" }
    }, archiveResponse);

    assert.equal(archiveResponse.statusCode, 200);
    assert.deepEqual(ownerFilter, { _id: listingId, seller: sellerId });
    assert.ok(animal.archivedAt instanceof Date);
    assert.equal(animal.availability, "sold");

    const restoreResponse = response();
    await updateSellerAnimalStatus({
        params: { id: listingId },
        user: { id: sellerId },
        body: { status: "restore" }
    }, restoreResponse);

    assert.equal(restoreResponse.statusCode, 200);
    assert.equal(animal.archivedAt, null);
    assert.equal(animal.availability, "sold");
});

test("seller cannot delete a listing with buyer activity or reports", async () => {
    let deleteCalled = false;
    const animal = {
        _id: listingId,
        seller: sellerId,
        async deleteOne() { deleteCalled = true; }
    };
    replaceMethod(Animal, "findOne", async () => animal);
    replaceMethod(ContactInquiry, "countDocuments", async () => 0);
    replaceMethod(PurchaseRequest, "countDocuments", async () => 1);
    replaceMethod(ListingReport, "countDocuments", async () => 0);

    const res = response();
    await deleteSellerAnimal({
        params: { id: listingId },
        user: { id: sellerId }
    }, res);

    assert.equal(res.statusCode, 409);
    assert.match(res.body.message, /archive it instead/i);
    assert.equal(deleteCalled, false);
});

test("public listing details include moderation visibility in the query", async () => {
    let publicFilter;
    replaceMethod(Animal, "findOne", (filter) => {
        publicFilter = filter;
        return {
            populate() {
                return this;
            },
            async lean() {
                return null;
            }
        };
    });

    const res = response();
    await getAnimalsById({ params: { id: listingId } }, res);

    assert.equal(res.statusCode, 404);
    assert.deepEqual(publicFilter.$and[0], { _id: listingId });
    assert.deepEqual(publicFilter.$and[1].$or, [
        { reviewStatus: "approved" },
        { reviewStatus: { $exists: false } }
    ]);
    assert.deepEqual(publicFilter.$and[2].$or, [
        { availability: { $in: ["available", "reserved", "sold"] } },
        { availability: { $exists: false } }
    ]);
    assert.deepEqual(publicFilter.$and[3], { archivedAt: null });
    assert.deepEqual(publicFilter.$and[3], { archivedAt: null });
});

test("public listing details reject invalid IDs before querying MongoDB", async () => {
    let queryCalled = false;
    replaceMethod(Animal, "findOne", () => {
        queryCalled = true;
        return null;
    });

    const res = response();
    await getAnimalsById({ params: { id: "invalid" } }, res);

    assert.equal(res.statusCode, 400);
    assert.equal(queryCalled, false);
});

test("similar listings exclude the current listing and match its category, breed, or location", async () => {
    let currentListingFields;
    let similarFilter;
    let similarLimit;
    const similarListing = { _id: otherSellerId, title: "Boer goat" };
    replaceMethod(Animal, "findOne", () => ({
        async select(fields) {
            currentListingFields = fields;
            return {
                _id: listingId,
                category: "Goat",
                breed: "Boer",
                location: "Salem"
            };
        }
    }));
    replaceMethod(Animal, "find", (filter) => {
        similarFilter = filter;
        return {
            populate() { return this; },
            sort() { return this; },
            limit(value) { similarLimit = value; return this; },
            async lean() { return [similarListing]; }
        };
    });

    const res = response();
    await getSimilarAnimals({
        params: { id: listingId },
        query: { limit: "20" }
    }, res);

    assert.equal(res.statusCode, 200);
    assert.equal(res.body.count, 1);
    assert.deepEqual(res.body.data, [similarListing]);
    assert.equal(currentListingFields, "category breed location");
    assert.equal(similarLimit, 12);
    assert.equal(similarFilter.$and[0].$and[0]._id.$ne, listingId);
    assert.deepEqual(similarFilter.$and[0].$and[0].$or, [
        { category: "Goat" },
        { breed: "Boer" },
        { location: "Salem" }
    ]);
    assert.deepEqual(similarFilter.$and[2].$or, [
        { availability: { $in: ["available", "reserved", "sold"] } },
        { availability: { $exists: false } }
    ]);
    assert.deepEqual(similarFilter.$and[3], { archivedAt: null });
});

test("admin review atomically changes only listings awaiting review", async () => {
    let query;
    let update;
    let updateOptions;
    let notificationOperations;
    replaceMethod(Notification, "bulkWrite", async (operations) => {
        notificationOperations = operations;
        return {};
    });
    replaceMethod(Animal, "findOneAndUpdate", (filter, changes, options) => {
        query = filter;
        update = changes;
        updateOptions = options;
        return {
            async populate() {
                return {
                    _id: listingId,
                    seller: sellerId,
                    title: "Healthy goat",
                    reviewStatus: "approved"
                };
            }
        };
    });

    const res = response();
    await reviewSellerAnimal({
        params: { id: listingId },
        body: { status: "approved" }
    }, res);

    assert.equal(res.statusCode, 200);
    assert.equal(query.reviewStatus, "pending");
    assert.deepEqual(update[0].$set.reviewStatus, "approved");
    assert.deepEqual(update[0].$set.availability.$cond, [
        {
            $and: [
                { $eq: ["$availability", "reserved"] },
                { $gt: [{ $ifNull: ["$quantity", 0] }, 0] }
            ]
        },
        "available",
        "$availability"
    ]);
    assert.deepEqual(updateOptions, { returnDocument: "after", updatePipeline: true });
    assert.equal(notificationOperations[0].updateOne.filter.user, sellerId);
    assert.equal(notificationOperations[0].updateOne.update.$setOnInsert.type, "listing.review");
});
