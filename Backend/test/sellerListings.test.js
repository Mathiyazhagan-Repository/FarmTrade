import assert from "node:assert/strict";
import { afterEach, test } from "node:test";
import Animal from "../Models/Animal.js";
import Category from "../Models/Category.js";
import User from "../Models/User.js";
import {
    createSellerAnimal,
    getAnimalsById,
    reviewSellerAnimal,
    updateSellerAnimal,
    updateSellerAnimalAvailability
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
            age: "2 years",
            price: "18000",
            state: "Tamil Nadu",
            district: "Salem",
            cityOrVillage: "Attur",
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
    assert.deepEqual(created.images, ["/uploads/first.png"]);
});

test("seller edits are owner-scoped and an edit returns the listing to review", async () => {
    let ownerFilter;
    const animal = {
        _id: listingId,
        seller: sellerId,
        title: "Old title",
        image: "/uploads/current.png",
        images: ["/uploads/current.png"],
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
            seller: otherSellerId,
            existingImages: JSON.stringify(["/uploads/current.png"]),
            primaryImageIndex: "0"
        }
    }, res);

    assert.equal(res.statusCode, 200);
    assert.deepEqual(ownerFilter, { _id: listingId, seller: sellerId });
    assert.equal(animal.seller, sellerId);
    assert.equal(animal.title, "Updated title");
    assert.equal(animal.reviewStatus, "pending");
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
        availability: "available",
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
    assert.deepEqual(publicFilter.$or, [
        { reviewStatus: "approved" },
        { reviewStatus: { $exists: false } }
    ]);
});

test("admin review atomically changes only listings awaiting review", async () => {
    let query;
    let update;
    replaceMethod(Animal, "findOneAndUpdate", (filter, changes) => {
        query = filter;
        update = changes;
        return {
            async populate() {
                return { _id: listingId, reviewStatus: "approved" };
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
    assert.deepEqual(update, { $set: { reviewStatus: "approved" } });
});
