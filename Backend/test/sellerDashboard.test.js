import assert from "node:assert/strict";
import { afterEach, test } from "node:test";
import Animal from "../Models/Animal.js";
import ContactInquiry from "../Models/ContactInquiry.js";
import PurchaseRequest from "../Models/PurchaseRequest.js";
import SellerProfile from "../Models/SellerProfile.js";
import User from "../Models/User.js";
import { getSellerDashboard } from "../Controllers/sellerDashboardController.js";

const sellerId = "aaaaaaaaaaaaaaaaaaaaaaaa";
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

const query = (value) => ({
    select() { return this; },
    populate() { return this; },
    sort() { return this; },
    limit() { return this; },
    lean: async () => value
});

afterEach(() => {
    while (restoreMethods.length) restoreMethods.pop()();
});

test("seller dashboard aggregates only owned seller activity and marks unsupported metrics unavailable", async () => {
    const aggregateMatches = [];
    const ownerFilters = [];
    const today = new Date();
    today.setUTCHours(0, 0, 0, 0);
    const todayKey = today.toISOString().slice(0, 10);

    replaceMethod(Animal, "aggregate", async (pipeline) => {
        aggregateMatches.push(pipeline[0].$match);
        return [{
            summary: [{
                totalListings: 4,
                activeListings: 2,
                pendingListings: 1,
                soldListings: 1
            }],
            activity: [{ _id: todayKey, count: 2 }]
        }];
    });
    replaceMethod(ContactInquiry, "aggregate", async (pipeline) => {
        aggregateMatches.push(pipeline[0].$match);
        return [{ summary: [{ total: 3, pending: 2 }], activity: [{ _id: todayKey, count: 1 }] }];
    });
    replaceMethod(PurchaseRequest, "aggregate", async (pipeline) => {
        aggregateMatches.push(pipeline[0].$match);
        return [{ summary: [{ total: 2, pending: 1 }], activity: [{ _id: todayKey, count: 2 }] }];
    });
    replaceMethod(Animal, "find", (filter) => {
        ownerFilters.push(filter);
        return query([{ _id: "listing-1", title: "Dairy cow", category: "Cattle", price: 25000 }]);
    });
    replaceMethod(ContactInquiry, "find", (filter) => {
        ownerFilters.push(filter);
        return query([{
            _id: "inquiry-1",
            name: "Buyer",
            message: "I would like to know more.",
            status: "new",
            createdAt: new Date(),
            animal: { title: "Dairy cow" }
        }]);
    });
    replaceMethod(PurchaseRequest, "find", (filter) => {
        ownerFilters.push(filter);
        return query([{
            _id: "request-1",
            message: "Please call me.",
            status: "pending",
            createdAt: new Date(),
            buyer: { name: "Another buyer" },
            animal: { title: "Dairy cow" }
        }]);
    });
    replaceMethod(User, "findById", () => query({
        name: "Farm Owner",
        role: "seller",
        sellerApplication: null
    }));
    replaceMethod(SellerProfile, "findOne", () => ({ lean: async () => ({
        businessName: "Green Acre Farm",
        sellerType: "farm",
        farmAddress: "12 River Road",
        locality: "Attur",
        district: "Salem",
        state: "Tamil Nadu",
        pinCode: "636102",
        businessPhone: "+919876543210",
        status: "active"
    }) }));

    const res = response();
    await getSellerDashboard({ user: { id: sellerId } }, res);

    assert.equal(res.statusCode, 200);
    assert.equal(aggregateMatches[0].seller.toString(), sellerId);
    assert.equal(aggregateMatches[1].type, "seller");
    assert.equal(aggregateMatches[1].seller.toString(), sellerId);
    assert.equal(aggregateMatches[2].seller.toString(), sellerId);
    ownerFilters.forEach((filter) => assert.equal(filter.seller.toString(), sellerId));
    assert.equal(ownerFilters[1].type, "seller");

    assert.deepEqual(res.body.data.metrics, {
        totalListings: 4,
        activeListings: 2,
        pendingListings: 1,
        soldListings: 1,
        totalEnquiries: 5,
        pendingPurchaseRequests: 1,
        completedOrders: null,
        salesTotal: null
    });
    assert.deepEqual(res.body.data.seller.profileCompletion, {
        completed: 8,
        total: 8,
        percentage: 100
    });
    assert.equal(res.body.data.trends.listingActivity.length, 7);
    assert.equal(res.body.data.trends.enquiryTrend.find((entry) => entry.date === todayKey).count, 3);
    assert.deepEqual(res.body.data.availability, {
        orders: false,
        sales: false,
        notifications: false
    });
});
