import assert from "node:assert/strict";
import { afterEach, test } from "node:test";
import SupportRequest from "../Models/SupportRequest.js";
import {
    addSupportResponse,
    createSupportRequest,
    getMySupportRequests,
    getSupportFAQs,
    getSupportRequest,
    updateSupportRequestStatus
} from "../Controllers/supportController.js";

const buyerId = "aaaaaaaaaaaaaaaaaaaaaaaa";
const otherUserId = "bbbbbbbbbbbbbbbbbbbbbbbb";
const requestId = "cccccccccccccccccccccccc";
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

const queryResult = (value) => ({
    sort() { return this; },
    skip() { return this; },
    limit() { return this; },
    async lean() { return value; }
});

afterEach(() => {
    while (restoreMethods.length) restoreMethods.pop()();
});

test("public FAQs support topic filtering and text search", () => {
    const res = response();
    getSupportFAQs({ query: { category: "payment", q: "payment" } }, res);

    assert.equal(res.statusCode, 200);
    assert.equal(res.body.data.faqs.length, 1);
    assert.equal(res.body.data.faqs[0].id, "online-payment");
    assert.ok(res.body.data.categories.some((category) => category.id === "all"));
});

test("support requests validate content and assign ownership from the signed-in user", async () => {
    let createInput;
    replaceMethod(SupportRequest, "create", async (input) => {
        createInput = input;
        return {
            _id: requestId,
            ...input,
            status: "open",
            createdAt: new Date("2026-12-24T09:00:00.000Z"),
            updatedAt: new Date("2026-12-24T09:00:00.000Z"),
            responses: []
        };
    });

    const res = response();
    await createSupportRequest({
        body: {
            subject: "Help with my account",
            category: "account",
            description: "I cannot update the email address on my account.",
            user: otherUserId
        },
        user: { id: buyerId }
    }, res);

    assert.equal(res.statusCode, 201);
    assert.equal(createInput.user, buyerId);
    assert.equal(createInput.user === otherUserId, false);
    assert.equal(res.body.data.request.id, requestId);

    const invalid = response();
    let invalidCreateCalled = false;
    replaceMethod(SupportRequest, "create", async () => { invalidCreateCalled = true; });
    await createSupportRequest({
        body: { subject: "Help", category: "account", description: "Too short" },
        user: { id: buyerId }
    }, invalid);
    assert.equal(invalid.statusCode, 400);
    assert.equal(invalidCreateCalled, false);
});

test("My Support Requests queries only the signed-in user's records", async () => {
    let filter;
    replaceMethod(SupportRequest, "find", (value) => {
        filter = value;
        return queryResult([{
            _id: requestId,
            subject: "Help with my account",
            category: "account",
            description: "I cannot update the email address on my account.",
            status: "open",
            createdAt: new Date(),
            updatedAt: new Date(),
            responses: []
        }]);
    });
    replaceMethod(SupportRequest, "countDocuments", async () => 1);

    const res = response();
    await getMySupportRequests({ query: {}, user: { id: buyerId } }, res);

    assert.deepEqual(filter, { user: buyerId });
    assert.equal(res.statusCode, 200);
    assert.equal(res.body.data.requests[0].id, requestId);
    assert.equal(res.body.data.requests[0].requester, undefined);
});

test("support request details are private to their owner", async () => {
    let filter;
    replaceMethod(SupportRequest, "findOne", (value) => {
        filter = value;
        return queryResult(null);
    });

    const res = response();
    await getSupportRequest({
        params: { id: requestId },
        user: { id: otherUserId }
    }, res);

    assert.deepEqual(filter, { _id: requestId, user: otherUserId });
    assert.equal(res.statusCode, 404);
    assert.equal(res.body.message, "Support request not found.");
});

test("admin replies are recorded without exposing admin identity to the requester", async () => {
    const request = {
        _id: requestId,
        subject: "Help with my account",
        category: "account",
        description: "I cannot update the email address on my account.",
        status: "open",
        createdAt: new Date(),
        updatedAt: new Date(),
        responses: [],
        async save() {},
        async populate() {
            this.user = { name: "FarmTrade buyer", email: "buyer@example.com", role: "user" };
            return this;
        }
    };
    replaceMethod(SupportRequest, "findById", async () => request);

    const res = response();
    await addSupportResponse({
        params: { id: requestId },
        body: { message: "Please try updating your email from Account settings." },
        user: { id: buyerId }
    }, res);

    assert.equal(res.statusCode, 201);
    assert.equal(request.status, "answered");
    assert.equal(res.body.data.request.responses.length, 1);
    assert.equal(res.body.data.request.responses[0].admin, undefined);
    assert.equal(res.body.data.request.requester.email, "buyer@example.com");
});

test("support request status accepts only the defined workflow states", async () => {
    let updateCalled = false;
    replaceMethod(SupportRequest, "findByIdAndUpdate", async () => { updateCalled = true; });

    const res = response();
    await updateSupportRequestStatus({
        params: { id: requestId },
        body: { status: "approved" }
    }, res);

    assert.equal(res.statusCode, 400);
    assert.equal(updateCalled, false);
});
