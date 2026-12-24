import assert from "node:assert/strict";
import { afterEach, test } from "node:test";
import Conversation from "../Models/Conversation.js";
import Message from "../Models/Message.js";
import PurchaseRequest from "../Models/PurchaseRequest.js";
import Notification from "../Models/Notification.js";
import { getConversation, getConversations, sendMessage } from "../Controllers/messagingController.js";

const buyerId = "aaaaaaaaaaaaaaaaaaaaaaaa";
const sellerId = "bbbbbbbbbbbbbbbbbbbbbbbb";
const otherId = "cccccccccccccccccccccccc";
const animalId = "dddddddddddddddddddddddd";
const conversationId = "eeeeeeeeeeeeeeeeeeeeeeee";
const messageId = "fffffffffffffffffffffff";
const restoreMethods = [];

const replaceMethod = (object, key, replacement) => {
    const original = object[key];
    object[key] = replacement;
    restoreMethods.push(() => { object[key] = original; });
};

const response = () => ({
    statusCode: 200,
    body: null,
    status(code) { this.statusCode = code; return this; },
    json(body) { this.body = body; return this; }
});

afterEach(() => {
    while (restoreMethods.length) restoreMethods.pop()();
});

const populatedQuery = (value) => ({
    populate() { return this; },
    sort() { return this; },
    then(resolve, reject) {
        return Promise.resolve(value).then(resolve, reject);
    }
});

test("conversation retrieval is scoped to buyer or seller participation", async () => {
    let findFilter;
    replaceMethod(Conversation, "findOne", (filter) => {
        findFilter = filter;
        return populatedQuery(null);
    });

    const res = response();
    await getConversation({
        params: { id: conversationId },
        user: { id: sellerId }
    }, res);

    assert.equal(res.statusCode, 404);
    assert.deepEqual(findFilter, {
        _id: conversationId,
        $or: [{ buyer: sellerId }, { seller: sellerId }]
    });
});

test("conversation lists only enquiries for the signed-in participant", async () => {
    let participationFilter;
    replaceMethod(PurchaseRequest, "find", (filter) => {
        participationFilter = filter;
        return {
            select() { return this; },
            sort() { return this; },
            lean: async () => [{
                _id: "111111111111111111111111",
                animal: animalId,
                buyer: buyerId,
                seller: sellerId,
                message: "Is the animal vaccinated?"
            }]
        };
    });
    replaceMethod(Conversation, "findOneAndUpdate", async () => ({
        _id: conversationId,
        animal: animalId,
        buyer: buyerId,
        seller: sellerId,
        unreadSeller: 1,
        updatedAt: new Date()
    }));
    replaceMethod(Message, "exists", async () => null);
    replaceMethod(Message, "create", async (input) => ({ _id: messageId, ...input, createdAt: new Date() }));
    replaceMethod(Conversation, "updateOne", async () => ({ modifiedCount: 1 }));
    replaceMethod(Conversation, "find", () => populatedQuery([{
        _id: conversationId,
        animal: { _id: animalId, title: "Dairy cow" },
        buyer: { _id: buyerId, name: "Asha" },
        seller: { _id: sellerId, name: "Ravi" },
        unreadSeller: 1,
        updatedAt: new Date()
    }]));

    const res = response();
    await getConversations({ user: { id: sellerId, role: "seller" } }, res);

    assert.equal(res.statusCode, 200);
    assert.deepEqual(participationFilter, { seller: sellerId });
    assert.equal(res.body.data.length, 1);
    assert.equal(res.body.data[0].role, "seller");
    assert.equal(res.body.data[0].unreadCount, 1);
});

test("participants can send messages and unread counts go to the recipient", async () => {
    let sentInput;
    let unreadUpdate;
    let notificationOperations;
    replaceMethod(Conversation, "findOne", async () => ({
        _id: conversationId,
        buyer: buyerId,
        seller: sellerId
    }));
    replaceMethod(Message, "create", async (input) => {
        sentInput = input;
        return {
            _id: messageId,
            ...input,
            createdAt: new Date()
        };
    });
    replaceMethod(Conversation, "updateOne", async (filter, update) => {
        unreadUpdate = update;
        return { modifiedCount: 1 };
    });
    replaceMethod(Notification, "bulkWrite", async (operations) => {
        notificationOperations = operations;
        return {};
    });

    const res = response();
    await sendMessage({
        params: { id: conversationId },
        body: { body: "Can I visit the farm tomorrow?" },
        user: { id: buyerId, role: "user" }
    }, res);

    assert.equal(res.statusCode, 201);
    assert.equal(sentInput.body, "Can I visit the farm tomorrow?");
    assert.equal(sentInput.sender, buyerId);
    assert.equal(unreadUpdate.$inc.unreadSeller, 1);
    assert.equal(
        notificationOperations[0].updateOne.update.$setOnInsert.type,
        "message.received"
    );
});

test("unrelated users cannot send messages", async () => {
    replaceMethod(Conversation, "findOne", async () => null);
    replaceMethod(Message, "create", async () => {
        throw new Error("Message should not be created");
    });

    const res = response();
    await sendMessage({
        params: { id: conversationId },
        body: { body: "Hello" },
        user: { id: otherId, role: "user" }
    }, res);

    assert.equal(res.statusCode, 404);
});
