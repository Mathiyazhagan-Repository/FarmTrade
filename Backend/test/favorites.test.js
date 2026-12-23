import assert from "node:assert/strict";
import { afterEach, test } from "node:test";
import Animal from "../Models/Animal.js";
import Favorite from "../Models/Favorite.js";
import {
    addFavorite,
    getFavorites,
    removeFavorite
} from "../Controllers/favoriteController.js";

const userId = "aaaaaaaaaaaaaaaaaaaaaaaa";
const otherUserId = "bbbbbbbbbbbbbbbbbbbbbbbb";
const animalId = "cccccccccccccccccccccccc";
const favoriteId = "dddddddddddddddddddddddd";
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

const animalQuery = (animals) => ({
    projection: "",
    populatePath: "",
    select(fields) {
        this.projection = fields;
        return this;
    },
    populate(path, fields) {
        this.populatePath = path;
        this.sellerProjection = fields;
        return this;
    },
    lean: async () => animals
});

const findFavoriteQuery = (favorite) => ({
    lean: async () => favorite
});

afterEach(() => {
    while (restoreMethods.length) restoreMethods.pop()();
});

test("favorite records enforce one saved listing per user at the database index", () => {
    const uniqueFavoriteIndex = Favorite.schema.indexes().find(([fields, options]) => (
        fields.user === 1 && fields.animal === 1 && options.unique === true
    ));

    assert.ok(uniqueFavoriteIndex);
});

test("favorite retrieval is scoped to the authenticated user and preserves deleted listing IDs", async () => {
    const favoriteRows = [
        { _id: favoriteId, animal: animalId, createdAt: new Date("2026-01-02T00:00:00.000Z") },
        { _id: otherUserId, animal: otherUserId, createdAt: new Date("2026-01-01T00:00:00.000Z") }
    ];
    let ownerFilter;
    let listingFilter;
    replaceMethod(Favorite, "find", (filter) => {
        ownerFilter = filter;
        return {
            sort(value) {
                assert.deepEqual(value, { createdAt: -1, _id: -1 });
                return this;
            },
            lean: async () => favoriteRows
        };
    });
    replaceMethod(Animal, "find", (filter) => {
        listingFilter = filter;
        return animalQuery([{ _id: animalId, title: "Dairy goat" }]);
    });

    const res = response();
    await getFavorites({ user: { id: userId } }, res);

    assert.equal(res.statusCode, 200);
    assert.deepEqual(ownerFilter, { user: userId });
    assert.ok(listingFilter.$and);
    assert.deepEqual(res.body.data.map((entry) => entry.animalId), [animalId, otherUserId]);
    assert.equal(res.body.data[0].animal.title, "Dairy goat");
    assert.equal(res.body.data[1].animal, null);
});

test("adding a favorite uses authenticated ownership and returns an existing record idempotently", async () => {
    const existing = { _id: favoriteId, animal: animalId, createdAt: new Date() };
    let ownerFilter;
    let animalLookupCount = 0;
    replaceMethod(Favorite, "findOne", (filter) => {
        ownerFilter = filter;
        return findFavoriteQuery(existing);
    });
    replaceMethod(Animal, "find", () => {
        animalLookupCount += 1;
        return animalQuery([{ _id: animalId, title: "Dairy goat" }]);
    });

    const res = response();
    await addFavorite({
        user: { id: userId },
        params: { animalId },
        body: { user: otherUserId }
    }, res);

    assert.equal(res.statusCode, 200);
    assert.deepEqual(ownerFilter, { user: userId, animal: animalId });
    assert.equal(animalLookupCount, 1);
    assert.equal(res.body.data.animal.title, "Dairy goat");
});

test("adding a new available listing creates an owned favorite", async () => {
    let createdFavorite;
    replaceMethod(Favorite, "findOne", () => findFavoriteQuery(null));
    replaceMethod(Favorite, "create", async (input) => {
        createdFavorite = { _id: favoriteId, ...input, createdAt: new Date() };
        return createdFavorite;
    });
    replaceMethod(Animal, "find", () => animalQuery([{ _id: animalId, title: "Dairy goat" }]));

    const res = response();
    await addFavorite({ user: { id: userId }, params: { animalId } }, res);

    assert.equal(res.statusCode, 201);
    assert.deepEqual(createdFavorite, {
        _id: favoriteId,
        user: userId,
        animal: animalId,
        createdAt: createdFavorite.createdAt
    });
    assert.equal(res.body.data.animal.title, "Dairy goat");
});

test("adding an unavailable listing fails without creating a favorite", async () => {
    let createCalled = false;
    replaceMethod(Favorite, "findOne", () => findFavoriteQuery(null));
    replaceMethod(Favorite, "create", async () => { createCalled = true; });
    replaceMethod(Animal, "find", () => animalQuery([]));

    const res = response();
    await addFavorite({ user: { id: userId }, params: { animalId } }, res);

    assert.equal(res.statusCode, 404);
    assert.match(res.body.message, /no longer available/i);
    assert.equal(createCalled, false);
});

test("concurrent duplicate requests recover from the unique-index conflict", async () => {
    const existing = { _id: favoriteId, animal: animalId, createdAt: new Date() };
    let lookup = 0;
    replaceMethod(Favorite, "findOne", () => findFavoriteQuery(++lookup === 1 ? null : existing));
    replaceMethod(Favorite, "create", async () => {
        const error = new Error("Duplicate favorite");
        error.code = 11000;
        throw error;
    });
    replaceMethod(Animal, "find", () => animalQuery([{ _id: animalId, title: "Dairy goat" }]));

    const res = response();
    await addFavorite({ user: { id: userId }, params: { animalId } }, res);

    assert.equal(res.statusCode, 200);
    assert.equal(res.body.data.id, favoriteId);
    assert.equal(lookup, 2);
});

test("favorite removal only targets the authenticated user's record and is idempotent", async () => {
    let ownerFilter;
    replaceMethod(Favorite, "findOneAndDelete", (filter) => {
        ownerFilter = filter;
        return findFavoriteQuery(null);
    });

    const res = response();
    await removeFavorite({
        user: { id: userId },
        params: { animalId },
        body: { user: otherUserId }
    }, res);

    assert.equal(res.statusCode, 200);
    assert.deepEqual(ownerFilter, { user: userId, animal: animalId });
    assert.deepEqual(res.body.data, { animalId, removed: false });
});
