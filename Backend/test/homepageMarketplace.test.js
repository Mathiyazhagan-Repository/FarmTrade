import assert from "node:assert/strict";
import { afterEach, test } from "node:test";
import Animal from "../Models/Animal.js";
import PurchaseRequest from "../Models/PurchaseRequest.js";
import {
    getMarketplaceLocations,
    getPopularAnimals
} from "../Controllers/animalController.js";

const listingId = "aaaaaaaaaaaaaaaaaaaaaaaa";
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

test("popular listings rank public available animals by unique recent buyers", async () => {
    let pipeline;
    replaceMethod(Animal, "aggregate", async (stages) => {
        pipeline = stages;
        return [{
            metadata: [{ total: 1 }],
            data: [{ _id: listingId, buyerInterest: 3 }]
        }];
    });
    replaceMethod(Animal, "populate", async (listings) => listings);

    const res = response();
    await getPopularAnimals({
        query: { limit: "4", category: "Goat", location: "Salem" }
    }, res);

    assert.equal(res.statusCode, 200);
    assert.equal(res.body.total, 1);
    assert.equal(res.body.data[0].buyerInterest, 3);
    const listingFilter = pipeline[0].$match.$and[0].$and;
    assert.equal(listingFilter[0].category.test("goat"), true);
    assert.equal(listingFilter[0].location.test("Salem, Tamil Nadu"), true);
    assert.deepEqual(listingFilter[1].$or, [
        { availability: "available" },
        { availability: { $exists: false } }
    ]);

    const lookup = pipeline.find((stage) => stage.$lookup).$lookup;
    assert.equal(lookup.from, PurchaseRequest.collection.name);
    assert.deepEqual(lookup.pipeline[1].$group, {
        _id: null,
        buyers: { $addToSet: "$buyer" }
    });
    const cutoff = lookup.pipeline[0].$match.$expr.$and[1].$gte[1];
    const ageInDays = (Date.now() - cutoff.getTime()) / (24 * 60 * 60 * 1000);
    assert.ok(ageInDays >= 89.99 && ageInDays <= 90.01);
});

test("location discovery aggregates locations from public available listings", async () => {
    let pipeline;
    replaceMethod(Animal, "aggregate", async (stages) => {
        pipeline = stages;
        return [{ location: "Salem, Tamil Nadu", listings: 6 }];
    });

    const res = response();
    await getMarketplaceLocations({ query: { limit: "6" } }, res);

    assert.equal(res.statusCode, 200);
    assert.equal(res.body.data[0].location, "Salem, Tamil Nadu");
    assert.deepEqual(pipeline[0].$match.$and[0].$and[1].$or, [
        { availability: "available" },
        { availability: { $exists: false } }
    ]);
    assert.deepEqual(pipeline[1].$group.listings, { $sum: 1 });
    assert.deepEqual(pipeline[4], { $limit: 6 });
});

test("location discovery rejects an invalid result limit", async () => {
    let aggregateCalled = false;
    replaceMethod(Animal, "aggregate", async () => {
        aggregateCalled = true;
        return [];
    });

    const res = response();
    await getMarketplaceLocations({ query: { limit: "13" } }, res);

    assert.equal(res.statusCode, 400);
    assert.match(res.body.message, /between 1 and 12/i);
    assert.equal(aggregateCalled, false);
});
