import assert from "node:assert/strict";
import { afterEach, beforeEach, test } from "node:test";
import bcrypt from "bcryptjs";
import jwt from "jsonwebtoken";
import AuthSession from "../Models/AuthSession.js";
import User from "../Models/User.js";
import {
    login,
    logout,
    register,
    reviewSellerApplication,
    updateMe
} from "../Controllers/authController.js";
import { authorize, protect } from "../Middlware/authMiddleware.js";
import {
    isStrongPassword,
    isValidEmail,
    normalizeEmail,
    normalizePhone
} from "../Utils/userValidation.js";

const originalJwtSecret = process.env.JWT_SECRET;
process.env.JWT_SECRET = "test-only-farmtrade-jwt-secret";

const restoreMethods = [];
const replaceMethod = (object, key, replacement) => {
    const original = object[key];
    object[key] = replacement;
    restoreMethods.push(() => {
        object[key] = original;
    });
};

const makeResponse = () => ({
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

beforeEach(() => {
    process.env.JWT_SECRET = "test-only-farmtrade-jwt-secret";
});

afterEach(() => {
    while (restoreMethods.length) restoreMethods.pop()();
    if (originalJwtSecret === undefined) {
        delete process.env.JWT_SECRET;
    } else {
        process.env.JWT_SECRET = originalJwtSecret;
    }
});

test("normalizes Indian phone numbers and validates email and password strength", () => {
    assert.equal(normalizePhone("98765 43210"), "+919876543210");
    assert.equal(normalizePhone("+91 98765-43210"), "+919876543210");
    assert.equal(normalizePhone("919123456789"), "+919123456789");
    assert.equal(normalizePhone("12345"), null);
    assert.equal(normalizeEmail("  BUYER@EXAMPLE.COM "), "buyer@example.com");
    assert.equal(isValidEmail("buyer@example.com"), true);
    assert.equal(isValidEmail("buyer@invalid"), false);
    assert.equal(isStrongPassword("StrongPass9"), true);
    assert.equal(isStrongPassword("short1"), false);
    assert.equal(isStrongPassword("letters-only"), false);
});

test("registers a buyer with a normalized phone and ignores client-supplied roles", async () => {
    let createdUser;
    replaceMethod(User, "findOne", async () => null);
    replaceMethod(User, "create", async (user) => {
        createdUser = user;
        return { _id: "buyer-1", role: "user" };
    });

    const response = makeResponse();
    await register({
        body: {
            name: "  Buyer One ",
            email: " BUYER@example.com ",
            phone: "98765 43210",
            password: "StrongPass9",
            role: "admin"
        }
    }, response);

    assert.equal(response.statusCode, 201);
    assert.equal(createdUser.name, "Buyer One");
    assert.equal(createdUser.email, "buyer@example.com");
    assert.equal(createdUser.phone, "+919876543210");
    assert.equal(Object.hasOwn(createdUser, "role"), false);
    assert.equal(await bcrypt.compare("StrongPass9", createdUser.password), true);
});

test("rejects duplicate accounts, including a unique-index race", async () => {
    replaceMethod(User, "findOne", async () => ({ _id: "existing" }));
    const duplicateResponse = makeResponse();
    await register({
        body: {
            name: "Buyer One",
            email: "buyer@example.com",
            phone: "9876543210",
            password: "StrongPass9"
        }
    }, duplicateResponse);
    assert.equal(duplicateResponse.statusCode, 409);

    replaceMethod(User, "findOne", async () => null);
    replaceMethod(User, "create", async () => {
        const error = new Error("duplicate key");
        error.code = 11000;
        throw error;
    });
    const raceResponse = makeResponse();
    await register({
        body: {
            name: "Buyer One",
            email: "buyer@example.com",
            phone: "9876543210",
            password: "StrongPass9"
        }
    }, raceResponse);
    assert.equal(raceResponse.statusCode, 409);
});

test("creates an expiring server session on successful login", async () => {
    const passwordHash = await bcrypt.hash("StrongPass9", 4);
    const user = {
        _id: { toString: () => "buyer-2" },
        name: "Buyer Two",
        email: "buyer@example.com",
        phone: "+919876543210",
        profileImage: "",
        role: "user",
        password: passwordHash
    };
    let createdSession;
    replaceMethod(User, "findOne", async () => user);
    replaceMethod(AuthSession, "create", async (session) => {
        createdSession = session;
    });

    const response = makeResponse();
    await login({
        body: { email: " BUYER@example.com ", password: "StrongPass9" }
    }, response);

    assert.equal(response.statusCode, 200);
    const claims = jwt.verify(response.body.token, process.env.JWT_SECRET);
    assert.equal(claims.sub, "buyer-2");
    assert.equal(claims.role, undefined);
    assert.equal(createdSession.userId, "buyer-2");
    assert.equal(createdSession.tokenId, claims.jti);
    assert.equal(response.body.data.role, "user");
});

test("rejects an expired token and does not trust a role claim over the user record", async () => {
    const expiredToken = jwt.sign(
        { sub: "buyer-3", jti: "expired-session" },
        process.env.JWT_SECRET,
        { expiresIn: -1 }
    );
    const expiredResponse = makeResponse();
    await protect({
        headers: { authorization: `Bearer ${expiredToken}` }
    }, expiredResponse, () => assert.fail("Expired token must not pass."));
    assert.equal(expiredResponse.statusCode, 401);
    assert.equal(expiredResponse.body.code, "SESSION_INVALID");

    const token = jwt.sign(
        { sub: "buyer-3", jti: "buyer-session", role: "admin" },
        process.env.JWT_SECRET,
        { expiresIn: "1h" }
    );
    replaceMethod(AuthSession, "findOne", async () => ({ tokenId: "buyer-session" }));
    replaceMethod(User, "findById", () => ({
        select: async () => ({ _id: { toString: () => "buyer-3" }, role: "user" })
    }));

    const request = { headers: { authorization: `Bearer ${token}` } };
    const response = makeResponse();
    let nextCalled = false;
    await protect(request, response, () => { nextCalled = true; });
    assert.equal(nextCalled, true);
    assert.equal(request.user.role, "user");

    await authorize("admin")(request, response, () => assert.fail("Buyer must not pass admin authorization."));
    assert.equal(response.statusCode, 403);
});

test("updates only profile fields allowed by the API", async () => {
    const user = {
        _id: "buyer-4",
        name: "Buyer Four",
        email: "buyer@example.com",
        phone: "+919876543210",
        profileImage: "",
        role: "user",
        save: async () => user
    };
    replaceMethod(User, "findById", async () => user);

    const response = makeResponse();
    await updateMe({
        user: { id: "buyer-4" },
        body: {
            name: "Updated Buyer",
            phone: "9123456789",
            email: "attacker@example.com",
            role: "admin"
        }
    }, response);

    assert.equal(response.statusCode, 200);
    assert.equal(user.name, "Updated Buyer");
    assert.equal(user.phone, "+919123456789");
    assert.equal(user.email, "buyer@example.com");
    assert.equal(user.role, "user");
});

test("revokes the current server session on logout", async () => {
    let revokedQuery;
    replaceMethod(AuthSession, "updateOne", async (query) => {
        revokedQuery = query;
    });

    const response = makeResponse();
    await logout({ user: { id: "buyer-5", sessionId: "session-5" } }, response);

    assert.equal(response.statusCode, 200);
    assert.equal(revokedQuery.userId, "buyer-5");
    assert.equal(revokedQuery.tokenId, "session-5");
    assert.equal(revokedQuery.revokedAt, null);
});

test("admin approval is required before a seller role is assigned", async () => {
    const user = {
        _id: "buyer-6",
        role: "user",
        sellerApplication: { status: "pending" },
        save: async () => user
    };
    replaceMethod(User, "findById", async () => user);

    const response = makeResponse();
    await reviewSellerApplication({
        user: { id: "admin-1" },
        params: { userId: "buyer-6" },
        body: { decision: "approve", role: "admin" }
    }, response);

    assert.equal(response.statusCode, 200);
    assert.equal(user.role, "seller");
    assert.equal(user.sellerApplication.status, "approved");
    assert.equal(user.sellerApplication.reviewedBy, "admin-1");
});
