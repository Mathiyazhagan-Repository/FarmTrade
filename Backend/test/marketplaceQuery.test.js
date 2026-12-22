import assert from "node:assert/strict";
import { test } from "node:test";
import { parseMarketplaceQuery } from "../Utils/marketplaceQuery.js";

test("builds safe server-side marketplace filters and sort options", () => {
    const result = parseMarketplaceQuery({
        search: "cow.*",
        category: "Cow",
        breed: "Jersey",
        location: "Salem",
        minPrice: "1000",
        maxPrice: "50000",
        minAgeMonths: "6",
        maxAgeMonths: "36",
        gender: "female",
        minWeight: "100",
        maxWeight: "600",
        availability: "available",
        sort: "price_asc",
        page: "2",
        limit: "8"
    });

    assert.equal(result.error, undefined);
    assert.equal(result.page, 2);
    assert.equal(result.limit, 8);
    assert.equal(result.filter.availability, "available");
    assert.equal(result.filter.category.test("cow"), true);
    assert.equal(result.filter.breed.test("Jersey"), true);
    assert.equal(result.filter.price.$gte, 1000);
    assert.equal(result.filter.price.$lte, 50000);
    assert.equal(result.filter.ageMonths.$gte, 6);
    assert.equal(result.filter.weightKg.$lte, 600);
    assert.equal(result.filter.$or[0].title.test("cow.*"), true);
    assert.equal(result.filter.$or[0].title.test("cowABC"), false);
    assert.deepEqual(result.sort, { price: 1, _id: 1 });
});

test("uses newest available listings by default and supports availability all", () => {
    const defaults = parseMarketplaceQuery();
    assert.equal(defaults.filter.availability, "available");
    assert.deepEqual(defaults.sort, { createdAt: -1, _id: -1 });

    const allAvailability = parseMarketplaceQuery({ availability: "all" });
    assert.equal(Object.hasOwn(allAvailability.filter, "availability"), false);
});

test("rejects invalid pagination, ranges, ids, and sort values", () => {
    assert.match(parseMarketplaceQuery({ page: "0" }).error, /positive whole number/i);
    assert.match(parseMarketplaceQuery({ limit: "51" }).error, /between 1 and 50/i);
    assert.match(parseMarketplaceQuery({ minPrice: "500", maxPrice: "100" }).error, /cannot exceed/i);
    assert.match(parseMarketplaceQuery({ minAgeMonths: "not-a-number" }).error, /must be a number/i);
    assert.match(parseMarketplaceQuery({ seller: "not-an-object-id" }).error, /seller id/i);
    assert.match(parseMarketplaceQuery({ sort: "price_random" }).error, /sort order/i);
    assert.match(parseMarketplaceQuery({ availability: "unknown" }).error, /availability/i);
});
