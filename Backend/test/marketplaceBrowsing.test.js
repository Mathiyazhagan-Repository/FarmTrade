import assert from "node:assert/strict";
import { afterEach, test } from "node:test";
import Animal from "../Models/Animal.js";
import Category from "../Models/Category.js";
import {
    getAnimals,
    getMarketplaceCategories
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

test("marketplace browsing returns paginated public listings and filters subcategories", async () => {
    let listingFilter;
    let countFilter;
    let listingProjection;
    let skip;
    let limit;
    let listingSort;
    const listing = { _id: listingId, title: "Dairy goat" };
    replaceMethod(Animal, "find", (filter, projection) => {
        listingFilter = filter;
        listingProjection = projection;
        return {
            populate() { return this; },
            sort(value) { listingSort = value; return this; },
            skip(value) { skip = value; return this; },
            limit(value) { limit = value; return this; },
            async lean() { return [listing]; }
        };
    });
    replaceMethod(Animal, "countDocuments", async (filter) => {
        countFilter = filter;
        return 13;
    });

    const res = response();
    await getAnimals({
        query: {
            page: "2",
            limit: "4",
            availability: "all",
            category: "Goat",
            subcategory: "Dairy",
            search: "Dairy goat",
            sort: "relevant",
            minPrice: "1000",
            maxPrice: "50000"
        }
    }, res);

    assert.equal(res.statusCode, 200);
    assert.equal(res.body.total, 13);
    assert.equal(res.body.page, 2);
    assert.equal(res.body.pages, 4);
    assert.deepEqual(res.body.data, [listing]);
    assert.equal(skip, 4);
    assert.equal(limit, 4);
    assert.deepEqual(listingFilter, countFilter);
    assert.equal(listingFilter.$and[0].category.test("goat"), true);
    assert.equal(listingFilter.$and[0].subcategory.test("dairy"), true);
    assert.deepEqual(listingFilter.$and[0].$text, { $search: "Dairy goat" });
    assert.equal(listingFilter.$and[0].price.$gte, 1000);
    assert.deepEqual(listingProjection, { score: { $meta: "textScore" } });
    assert.deepEqual(listingSort, { score: { $meta: "textScore" }, _id: -1 });
    assert.deepEqual(listingFilter.$and[2].$or, [
        { availability: { $in: ["available", "reserved", "sold"] } },
        { availability: { $exists: false } }
    ]);
});

test("marketplace browsing returns an empty page without falling back to unfiltered listings", async () => {
    let listingFilter;
    replaceMethod(Animal, "find", (filter) => {
        listingFilter = filter;
        return {
            populate() { return this; },
            sort() { return this; },
            skip() { return this; },
            limit() { return this; },
            async lean() { return []; }
        };
    });
    replaceMethod(Animal, "countDocuments", async () => 0);

    const res = response();
    await getAnimals({ query: { search: "no matching livestock" } }, res);

    assert.equal(res.statusCode, 200);
    assert.equal(res.body.total, 0);
    assert.deepEqual(res.body.data, []);
    assert.deepEqual(listingFilter.$and[0].$and[0].$text, { $search: "no matching livestock" });
});

test("marketplace categories reflect discovered listings and their subcategories", async () => {
    let pipeline;
    replaceMethod(Category, "find", () => ({
        sort() { return this; },
        async lean() {
            return [{
                _id: "goat-category",
                name: "Goat",
                slug: "goat",
                breeds: ["Boer"],
                active: true,
                sortOrder: 1
            }];
        }
    }));
    replaceMethod(Animal, "aggregate", async (stages) => {
        pipeline = stages;
        return [
            {
                _id: "goat",
                name: "Goat",
                listingCount: 4,
                subcategories: ["Dairy", "", "Meat"]
            },
            {
                _id: "camel",
                name: "Camel",
                listingCount: 1,
                subcategories: [""]
            }
        ];
    });

    const res = response();
    await getMarketplaceCategories({}, res);

    assert.equal(res.statusCode, 200);
    assert.equal(res.body.count, 2);
    assert.deepEqual(res.body.data[0], {
        _id: "goat-category",
        name: "Goat",
        slug: "goat",
        breeds: ["Boer"],
        listingCount: 4,
        subcategories: ["Dairy", "Meat"]
    });
    assert.equal(res.body.data[1].name, "Camel");
    assert.equal(res.body.data[1].slug, "camel");
    assert.equal(pipeline[0].$match.$and[1].$or[0].reviewStatus, "approved");
    assert.deepEqual(pipeline[0].$match.$and[2].$or, [
        { availability: { $in: ["available", "reserved", "sold"] } },
        { availability: { $exists: false } }
    ]);
});
