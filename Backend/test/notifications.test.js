import assert from "node:assert/strict";
import { afterEach, test } from "node:test";
import Animal from "../Models/Animal.js";
import {
    deleteNotification,
    getNotifications,
    getUnreadNotificationCount,
    markAllNotificationsRead,
    markNotificationRead
} from "../Controllers/notificationController.js";
import Favorite from "../Models/Favorite.js";
import Notification from "../Models/Notification.js";
import PurchaseRequest from "../Models/PurchaseRequest.js";
import {
    notifyFavoriteOwnersListingUnavailable,
    publishNotifications,
    subscribeToNotificationUpdates
} from "../Utils/notifications.js";

const userId = "aaaaaaaaaaaaaaaaaaaaaaaa";
const otherUserId = "bbbbbbbbbbbbbbbbbbbbbbbb";
const notificationId = "cccccccccccccccccccccccc";
const listingId = "dddddddddddddddddddddddd";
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

test("new notifications are streamed only to their recipient", async () => {
    const userEvents = [];
    const otherUserEvents = [];
    const userStream = {
        destroyed: false,
        writableEnded: false,
        write: (event) => userEvents.push(event)
    };
    const otherUserStream = {
        destroyed: false,
        writableEnded: false,
        write: (event) => otherUserEvents.push(event)
    };
    const unsubscribeUser = subscribeToNotificationUpdates(userId, userStream);
    const unsubscribeOtherUser = subscribeToNotificationUpdates(otherUserId, otherUserStream);
    let insertNotifications = true;
    replaceMethod(Notification, "bulkWrite", async () => insertNotifications
        ? { upsertedCount: 1, upsertedIds: { 0: notificationId } }
        : { upsertedCount: 0, upsertedIds: {} });

    try {
        const entries = [
            { user: userId, eventKey: "first", title: "First update" },
            { user: otherUserId, eventKey: "second", title: "Second update" }
        ];
        assert.equal(await publishNotifications(entries, "Notification test"), true);
        assert.equal(userEvents.length, 1);
        assert.equal(otherUserEvents.length, 0);

        insertNotifications = false;
        assert.equal(await publishNotifications(entries, "Notification retry test"), true);
        assert.equal(userEvents.length, 1);
        assert.equal(otherUserEvents.length, 0);
    } finally {
        unsubscribeUser();
        unsubscribeOtherUser();
    }
});

test("notification history and unread count are scoped to the signed-in user", async () => {
    let listFilter;
    let countFilter;
    replaceMethod(PurchaseRequest, "find", () => ({
        select() { return this; },
        populate() { return this; },
        sort() { return this; },
        limit() { return this; },
        async lean() { return []; }
    }));
    replaceMethod(Notification, "bulkWrite", async () => ({}));
    replaceMethod(Notification, "find", (filter) => {
        listFilter = filter;
        return {
            sort() { return this; },
            limit() { return this; },
            async lean() {
                return [{
                    _id: notificationId,
                    type: "enquiry.received",
                    title: "A buyer sent an enquiry",
                    message: "A buyer is interested in this listing.",
                    targetPath: "/seller/purchase-requests/example",
                    readAt: null,
                    createdAt: new Date("2025-01-01T00:00:00.000Z")
                }];
            }
        };
    });
    replaceMethod(Notification, "countDocuments", async (filter) => {
        countFilter = filter;
        return 1;
    });

    const res = response();
    await getNotifications({ user: { id: userId, role: "user" } }, res);

    assert.equal(res.statusCode, 200);
    assert.deepEqual(listFilter, { user: userId });
    assert.deepEqual(countFilter, { user: userId, readAt: null });
    assert.equal(res.body.data.unreadCount, 1);
    assert.equal(res.body.data.notifications[0].id, notificationId);
    assert.equal("user" in res.body.data.notifications[0], false);
});

test("seller notification reads backfill pending enquiries that were not notified earlier", async () => {
    let enquiryFilter;
    let animalFilter;
    let ownershipFilter;
    let notificationOperations;
    replaceMethod(Animal, "find", (filter) => {
        animalFilter = filter;
        return { distinct: async () => [listingId] };
    });
    replaceMethod(PurchaseRequest, "updateMany", async (filter) => {
        ownershipFilter = filter;
        return { modifiedCount: 1 };
    });
    replaceMethod(PurchaseRequest, "find", (filter) => {
        enquiryFilter = filter;
        return {
            select() { return this; },
            populate() { return this; },
            sort() { return this; },
            limit() { return this; },
            async lean() {
                return [{
                    _id: notificationId,
                    animal: { title: "Healthy goat" }
                }];
            }
        };
    });
    replaceMethod(Notification, "bulkWrite", async (operations) => {
        notificationOperations = operations;
        return {};
    });
    replaceMethod(Notification, "find", () => ({
        sort() { return this; },
        limit() { return this; },
        async lean() { return []; }
    }));
    replaceMethod(Notification, "countDocuments", async () => 1);

    const res = response();
    await getNotifications({ user: { id: userId, role: "seller" } }, res);

    assert.deepEqual(animalFilter, { seller: userId });
    assert.deepEqual(ownershipFilter, {
        animal: { $in: [listingId] },
        seller: { $ne: userId },
        status: { $in: ["new", "in_review", "pending", "responded", "accepted", "awaiting_payment", "confirmed"] }
    });
    assert.deepEqual(enquiryFilter, {
        seller: userId,
        status: { $in: ["new", "in_review", "pending", "responded", "accepted", "awaiting_payment", "confirmed"] }
    });
    assert.equal(notificationOperations.length, 1);
    assert.equal(
        notificationOperations[0].updateOne.update.$setOnInsert.eventKey,
        `enquiry:${notificationId}:received`
    );
    assert.equal(
        notificationOperations[0].updateOne.update.$setOnInsert.message,
        "A buyer is interested in Healthy goat."
    );
    assert.equal(res.statusCode, 200);
});

test("buyer notification reads recover active enquiries whose confirmation was missed", async () => {
    let enquiryFilter;
    let notificationOperations;
    replaceMethod(PurchaseRequest, "find", (filter) => {
        enquiryFilter = filter;
        return {
            select() { return this; },
            populate() { return this; },
            sort() { return this; },
            limit() { return this; },
            async lean() {
                return [{
                    _id: notificationId,
                    animal: { title: "Healthy goat" }
                }];
            }
        };
    });
    replaceMethod(Notification, "bulkWrite", async (operations) => {
        notificationOperations = operations;
        return {};
    });
    replaceMethod(Notification, "find", () => ({
        sort() { return this; },
        limit() { return this; },
        async lean() { return []; }
    }));
    replaceMethod(Notification, "countDocuments", async () => 1);

    const res = response();
    await getNotifications({ user: { id: userId, role: "user" } }, res);

    assert.deepEqual(enquiryFilter, {
        buyer: userId,
        status: { $in: ["new", "in_review", "pending", "responded", "accepted", "awaiting_payment", "confirmed"] }
    });
    assert.equal(notificationOperations.length, 1);
    assert.equal(
        notificationOperations[0].updateOne.update.$setOnInsert.type,
        "enquiry.sent"
    );
    assert.equal(
        notificationOperations[0].updateOne.update.$setOnInsert.targetPath,
        `/purchase-requests/${notificationId}`
    );
    assert.equal(res.statusCode, 200);
});

test("a user cannot mark another account's notification as read", async () => {
    let lookupFilter;
    let updateCalled = false;
    replaceMethod(Notification, "findOne", (filter) => {
        lookupFilter = filter;
        return { async lean() { return null; } };
    });
    replaceMethod(Notification, "updateOne", async () => { updateCalled = true; });

    const res = response();
    await markNotificationRead({
        params: { id: notificationId },
        user: { id: userId }
    }, res);

    assert.equal(res.statusCode, 404);
    assert.deepEqual(lookupFilter, { _id: notificationId, user: userId });
    assert.equal(updateCalled, false);
});

test("mark read preserves the notification owner and stores a read timestamp", async () => {
    let lookupFilter;
    let updateFilter;
    replaceMethod(Notification, "findOne", (filter) => {
        lookupFilter = filter;
        return {
            async lean() {
                return { _id: notificationId, user: userId, readAt: null };
            }
        };
    });
    replaceMethod(Notification, "updateOne", async (filter) => {
        updateFilter = filter;
        return { modifiedCount: 1 };
    });

    const res = response();
    await markNotificationRead({
        params: { id: notificationId },
        user: { id: userId }
    }, res);

    assert.equal(res.statusCode, 200);
    assert.deepEqual(lookupFilter, { _id: notificationId, user: userId });
    assert.deepEqual(updateFilter, { _id: notificationId, user: userId, readAt: null });
    assert.ok(res.body.data.readAt instanceof Date);
});

test("mark all read updates only the signed-in user's unread notifications", async () => {
    let filter;
    replaceMethod(Notification, "updateMany", async (query) => {
        filter = query;
        return { modifiedCount: 2 };
    });

    const res = response();
    await markAllNotificationsRead({ user: { id: userId } }, res);

    assert.equal(res.statusCode, 200);
    assert.deepEqual(filter, { user: userId, readAt: null });
    assert.equal(res.body.data.updatedCount, 2);
});

test("unread-count endpoint counts only the signed-in user's notifications", async () => {
    let filter;
    replaceMethod(Notification, "countDocuments", async (query) => {
        filter = query;
        return 3;
    });

    const res = response();
    await getUnreadNotificationCount({ user: { id: userId } }, res);

    assert.equal(res.statusCode, 200);
    assert.deepEqual(filter, { user: userId, readAt: null });
    assert.equal(res.body.data.unreadCount, 3);
});

test("a user can delete only their own notification", async () => {
    let filter;
    replaceMethod(Notification, "deleteOne", async (query) => {
        filter = query;
        return { deletedCount: 1 };
    });

    const res = response();
    await deleteNotification({
        params: { id: notificationId },
        user: { id: userId }
    }, res);

    assert.equal(res.statusCode, 200);
    assert.deepEqual(filter, { _id: notificationId, user: userId });
    assert.equal(res.body.data.id, notificationId);
});

test("a user cannot delete another account's notification", async () => {
    let filter;
    replaceMethod(Notification, "deleteOne", async (query) => {
        filter = query;
        return { deletedCount: 0 };
    });

    const res = response();
    await deleteNotification({
        params: { id: notificationId },
        user: { id: userId }
    }, res);

    assert.equal(res.statusCode, 404);
    assert.deepEqual(filter, { _id: notificationId, user: userId });
});

test("unavailable saved listings notify only users who favorited that listing", async () => {
    let favoriteFilter;
    let operations;
    replaceMethod(Favorite, "find", (filter) => {
        favoriteFilter = filter;
        return {
            select() { return this; },
            async lean() {
                return [{ user: userId }, { user: otherUserId }];
            }
        };
    });
    replaceMethod(Notification, "bulkWrite", async (updates) => {
        operations = updates;
        return {};
    });

    const delivered = await notifyFavoriteOwnersListingUnavailable({
        _id: listingId,
        title: "Healthy goat"
    }, "sold");

    assert.equal(delivered, true);
    assert.deepEqual(favoriteFilter, { animal: listingId });
    assert.equal(operations.length, 2);
    assert.deepEqual(
        operations.map(({ updateOne }) => updateOne.filter.user),
        [userId, otherUserId]
    );
    assert.equal(
        operations[0].updateOne.update.$setOnInsert.targetPath,
        "/favorites"
    );
    assert.match(
        operations[0].updateOne.update.$setOnInsert.message,
        /Healthy goat is now sold/
    );
});

test("notification records have a per-user event uniqueness constraint", () => {
    const uniqueIndex = Notification.schema.indexes().find(([fields, options]) => (
        fields.user === 1 &&
        fields.eventKey === 1 &&
        options.unique === true
    ));
    assert.ok(uniqueIndex);
});

test("notification records accept new marketplace message events", () => {
    assert.ok(Notification.schema.path("type").enumValues.includes("message.received"));
});
