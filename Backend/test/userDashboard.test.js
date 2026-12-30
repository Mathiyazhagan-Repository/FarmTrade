import assert from "node:assert/strict";
import { afterEach, test } from "node:test";
import Favorite from "../Models/Favorite.js";
import Notification from "../Models/Notification.js";
import PurchaseRequest from "../Models/PurchaseRequest.js";
import User from "../Models/User.js";
import { getUserDashboard } from "../Controllers/userDashboardController.js";

const userId = "aaaaaaaaaaaaaaaaaaaaaaaa";
const requestId = "bbbbbbbbbbbbbbbbbbbbbbbb";
const orderId = "cccccccccccccccccccccccc";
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

test("returns dashboard counts and recent activity only for the authenticated buyer", async () => {
    const completedAt = new Date("2026-12-20T10:00:00.000Z");
    const account = {
        _id: userId,
        name: "Buyer One",
        email: "buyer@example.com",
        phone: "+919876543210",
        profileImage: "/uploads/buyer.png",
        createdAt: new Date("2025-01-01T00:00:00.000Z"),
        password: "must not be returned"
    };
    const ownerFilters = {};
    let pipeline;
    replaceMethod(User, "findById", (id) => {
        ownerFilters.profile = id.toString();
        return query(account);
    });
    replaceMethod(Favorite, "countDocuments", async (filter) => {
        ownerFilters.favorites = filter.user.toString();
        return 4;
    });
    replaceMethod(PurchaseRequest, "aggregate", async (aggregation) => {
        pipeline = aggregation;
        return [{ purchaseRequests: 3, activeEnquiries: 1 }];
    });
    let orderFilter;
    replaceMethod(PurchaseRequest, "countDocuments", async (filter) => {
        orderFilter = filter;
        return 2;
    });
    replaceMethod(PurchaseRequest, "find", (filter) => {
        ownerFilters.requests = filter.buyer.toString();
        return query([
            {
                _id: requestId,
                status: "pending",
                updatedAt: new Date("2026-12-21T10:00:00.000Z"),
                animal: { title: "Dairy goat", image: "/uploads/goat.png" },
                seller: "private-seller-data"
            },
            {
                _id: "eeeeeeeeeeeeeeeeeeeeeeee",
                status: "accepted",
                fulfillmentStatus: "processing",
                updatedAt: new Date("2026-12-23T10:00:00.000Z"),
                animal: { title: "Sheep" }
            },
            {
                _id: orderId,
                status: "completed",
                updatedAt: completedAt,
                statusHistory: [{ status: "completed", createdAt: completedAt }],
                animal: { title: "Brown cow" }
            }
        ]);
    });
    replaceMethod(Notification, "countDocuments", async (filter) => {
        ownerFilters.unread = filter.user.toString();
        return 2;
    });
    replaceMethod(Notification, "find", (filter) => {
        ownerFilters.notifications = filter.user.toString();
        return query([{
            _id: "dddddddddddddddddddddddd",
            title: "Seller replied",
            message: "A seller responded to your request.",
            targetPath: "//external.example",
            readAt: null,
            createdAt: new Date("2026-12-22T10:00:00.000Z"),
            user: "private-user-data"
        }]);
    });

    const res = response();
    await getUserDashboard({ user: { id: userId } }, res);

    assert.equal(res.statusCode, 200);
    assert.deepEqual(ownerFilters, {
        profile: userId,
        favorites: userId,
        requests: userId,
        unread: userId,
        notifications: userId
    });
    assert.equal(pipeline[0].$match.buyer.toString(), userId);
    assert.equal(orderFilter.buyer.toString(), userId);
    assert.deepEqual(orderFilter.$or[0], { requestType: "direct_purchase" });
    assert.deepEqual(orderFilter.$or[1].fulfillmentStatus.$in, [
        "new", "processing", "ready_for_pickup", "in_transit", "delivered", "completed", "cancelled"
    ]);
    assert.deepEqual(orderFilter.$or[2].status.$in, [
        "accepted", "awaiting_payment", "confirmed", "completed"
    ]);
    assert.deepEqual(res.body.data.metrics, {
        favorites: 4,
        activeEnquiries: 1,
        purchaseRequests: 3,
        orders: 2,
        unreadNotifications: 2
    });
    assert.equal(Object.hasOwn(res.body.data.profile, "password"), false);
    const notification = res.body.data.recentActivity.find((item) => item.type === "notification");
    const processingOrder = res.body.data.recentActivity.find((item) => item.status === "processing");
    const completedOrder = res.body.data.recentActivity.find((item) => (
        item.type === "order" && item.status === "completed"
    ));
    assert.equal(Object.hasOwn(notification, "user"), false);
    assert.equal(Object.hasOwn(processingOrder, "seller"), false);
    assert.equal(notification.targetPath, "/notifications");
    assert.equal(processingOrder.type, "order");
    assert.equal(new Date(completedOrder.createdAt).getTime(), completedAt.getTime());
});

test("returns empty dashboard metrics when the buyer has no marketplace records", async () => {
    replaceMethod(User, "findById", () => query({
        _id: userId,
        name: "Buyer One",
        email: "buyer@example.com",
        createdAt: new Date()
    }));
    replaceMethod(Favorite, "countDocuments", async () => 0);
    replaceMethod(PurchaseRequest, "aggregate", async () => []);
    replaceMethod(PurchaseRequest, "countDocuments", async () => 0);
    replaceMethod(PurchaseRequest, "find", () => query([]));
    replaceMethod(Notification, "countDocuments", async () => 0);
    replaceMethod(Notification, "find", () => query([]));

    const res = response();
    await getUserDashboard({ user: { id: userId } }, res);

    assert.equal(res.statusCode, 200);
    assert.deepEqual(res.body.data.metrics, {
        favorites: 0,
        activeEnquiries: 0,
        purchaseRequests: 0,
        orders: 0,
        unreadNotifications: 0
    });
    assert.deepEqual(res.body.data.recentActivity, []);
});
