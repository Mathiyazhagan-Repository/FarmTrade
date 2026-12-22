import assert from "node:assert/strict";
import { createHash } from "node:crypto";
import { afterEach, beforeEach, test } from "node:test";
import bcrypt from "bcryptjs";
import jwt from "jsonwebtoken";
import AuthSession from "../Models/AuthSession.js";
import PasswordResetToken from "../Models/PasswordResetToken.js";
import SellerProfile from "../Models/SellerProfile.js";
import User from "../Models/User.js";
import {
    changePassword,
    forgotPassword,
    getMe,
    login,
    logout,
    register,
    resetPassword,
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
const originalPasswordResetEnv = Object.fromEntries([
    "PASSWORD_RESET_EMAIL_WEBHOOK_URL",
    "PASSWORD_RESET_EMAIL_WEBHOOK_SECRET",
    "FRONTEND_URL"
].map((key) => [key, process.env[key]]));
const originalFetch = globalThis.fetch;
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
    for (const [key, value] of Object.entries(originalPasswordResetEnv)) {
        if (value === undefined) delete process.env[key];
        else process.env[key] = value;
    }
    globalThis.fetch = originalFetch;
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
            termsAccepted: true,
            role: "admin"
        }
    }, response);

    assert.equal(response.statusCode, 201);
    assert.equal(createdUser.name, "Buyer One");
    assert.equal(createdUser.email, "buyer@example.com");
    assert.equal(createdUser.phone, "+919876543210");
    assert.ok(createdUser.termsAcceptedAt instanceof Date);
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
            password: "StrongPass9",
            termsAccepted: true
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
            password: "StrongPass9",
            termsAccepted: true
        }
    }, raceResponse);
    assert.equal(raceResponse.statusCode, 409);
});

test("requires server-validated terms acceptance during registration", async () => {
    let createCalled = false;
    replaceMethod(User, "create", async () => { createCalled = true; });
    const response = makeResponse();

    await register({
        body: {
            name: "Buyer One",
            email: "buyer@example.com",
            phone: "9876543210",
            password: "StrongPass9"
        }
    }, response);

    assert.equal(response.statusCode, 400);
    assert.equal(createCalled, false);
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

test("does not reveal reset tokens when email delivery is unconfigured", async () => {
    for (const key of Object.keys(originalPasswordResetEnv)) delete process.env[key];
    replaceMethod(User, "findOne", async () => assert.fail("Lookup must not run without configured delivery."));
    const response = makeResponse();

    await forgotPassword({ body: { email: "buyer@example.com" } }, response);

    assert.equal(response.statusCode, 503);
    assert.equal(JSON.stringify(response.body).includes("token"), false);
});

test("stores only a hashed reset token and sends a one-hour link through the configured integration", async () => {
    process.env.PASSWORD_RESET_EMAIL_WEBHOOK_URL = "https://mail.example.test/send";
    process.env.PASSWORD_RESET_EMAIL_WEBHOOK_SECRET = "test-secret";
    process.env.FRONTEND_URL = "https://farmtrade.example.test";
    replaceMethod(User, "findOne", () => ({
        select: async () => ({ _id: "buyer-reset", email: "buyer@example.com" })
    }));

    let storedQuery;
    let storedUpdate;
    let sentRequest;
    replaceMethod(PasswordResetToken, "findOneAndUpdate", async (query, update) => {
        storedQuery = query;
        storedUpdate = update;
    });
    globalThis.fetch = async (url, options) => {
        sentRequest = { url: url.toString(), options };
        return { ok: true, status: 202 };
    };

    const response = makeResponse();
    await forgotPassword({ body: { email: " BUYER@example.com " } }, response);

    assert.equal(response.statusCode, 200);
    assert.equal(response.body.data, undefined);
    assert.deepEqual(storedQuery, { user: "buyer-reset" });
    const tokenHash = storedUpdate.$set.tokenHash;
    const resetEmail = JSON.parse(sentRequest.options.body);
    const resetUrl = new URL(resetEmail.text.match(/https:\/\/\S+/)[0]);
    const rawToken = new URLSearchParams(resetUrl.hash.slice(1)).get("token");
    assert.match(rawToken, /^[\da-f]{64}$/);
    assert.notEqual(tokenHash, rawToken);
    assert.equal(tokenHash, createHash("sha256").update(rawToken).digest("hex"));
    assert.equal(resetUrl.pathname, "/reset-password");
    assert.equal(sentRequest.url, "https://mail.example.test/send");
    assert.equal(sentRequest.options.headers.authorization, "Bearer test-secret");
    assert.equal(JSON.stringify(response.body).includes(rawToken), false);
    assert.equal(storedUpdate.$set.expiresAt.getTime() - storedUpdate.$set.createdAt.getTime(), 60 * 60 * 1000);
});

test("returns the same reset response for an unknown account", async () => {
    process.env.PASSWORD_RESET_EMAIL_WEBHOOK_URL = "https://mail.example.test/send";
    process.env.PASSWORD_RESET_EMAIL_WEBHOOK_SECRET = "test-secret";
    process.env.FRONTEND_URL = "https://farmtrade.example.test";
    replaceMethod(User, "findOne", () => ({ select: async () => null }));
    replaceMethod(PasswordResetToken, "findOneAndUpdate", async () => {
        assert.fail("Unknown accounts must not create reset tokens.");
    });

    const response = makeResponse();
    await forgotPassword({ body: { email: "unknown@example.com" } }, response);

    assert.equal(response.statusCode, 200);
    assert.match(response.body.message, /If an account exists/);
});

test("keeps reset responses generic and removes the token when email delivery fails", async () => {
    process.env.PASSWORD_RESET_EMAIL_WEBHOOK_URL = "https://mail.example.test/send";
    process.env.PASSWORD_RESET_EMAIL_WEBHOOK_SECRET = "test-secret";
    process.env.FRONTEND_URL = "https://farmtrade.example.test";
    replaceMethod(User, "findOne", () => ({
        select: async () => ({ _id: "buyer-reset", email: "buyer@example.com" })
    }));

    let storedTokenHash;
    let deletedToken;
    replaceMethod(PasswordResetToken, "findOneAndUpdate", async (_query, update) => {
        storedTokenHash = update.$set.tokenHash;
    });
    replaceMethod(PasswordResetToken, "deleteOne", async (query) => {
        deletedToken = query;
    });
    globalThis.fetch = async () => {
        throw new Error("Email service unavailable.");
    };

    const response = makeResponse();
    await forgotPassword({ body: { email: "buyer@example.com" } }, response);

    assert.equal(response.statusCode, 200);
    assert.equal(response.body.success, true);
    assert.match(response.body.message, /If an account exists/);
    assert.deepEqual(deletedToken, { user: "buyer-reset", tokenHash: storedTokenHash });
    assert.equal(JSON.stringify(response.body).includes("buyer@example.com"), false);
});

test("reset links are one-time, update the password hash, and revoke active sessions", async () => {
    const rawToken = "a".repeat(64);
    let tokenAvailable = true;
    let updatedSessions;
    const user = {
        _id: "buyer-reset",
        password: "old-password-hash",
        save: async () => user
    };
    replaceMethod(PasswordResetToken, "findOneAndDelete", async (query) => {
        assert.equal(query.tokenHash, createHash("sha256").update(rawToken).digest("hex"));
        if (!tokenAvailable) return null;
        tokenAvailable = false;
        return { user: "buyer-reset" };
    });
    replaceMethod(User, "findById", async () => user);
    replaceMethod(AuthSession, "updateMany", async (query) => { updatedSessions = query; });

    const firstResponse = makeResponse();
    await resetPassword({ body: { token: rawToken, newPassword: "NewStrongPass9" } }, firstResponse);

    assert.equal(firstResponse.statusCode, 200);
    assert.equal(await bcrypt.compare("NewStrongPass9", user.password), true);
    assert.deepEqual(updatedSessions, { userId: "buyer-reset", revokedAt: null });

    const secondResponse = makeResponse();
    await resetPassword({ body: { token: rawToken, newPassword: "AnotherStrong9" } }, secondResponse);
    assert.equal(secondResponse.statusCode, 400);
});

test("change password verifies the current secret, hashes the replacement, and preserves the current session", async () => {
    const passwordHash = await bcrypt.hash("CurrentPass9", 4);
    const user = {
        _id: "buyer-change",
        password: passwordHash,
        save: async () => user
    };
    let revokedQuery;
    replaceMethod(User, "findById", async () => user);
    replaceMethod(AuthSession, "updateMany", async (query) => { revokedQuery = query; });

    const response = makeResponse();
    await changePassword({
        user: { id: "buyer-change", sessionId: "current-session" },
        body: { currentPassword: "CurrentPass9", newPassword: "NewStrongPass9" }
    }, response);

    assert.equal(response.statusCode, 200);
    assert.equal(await bcrypt.compare("NewStrongPass9", user.password), true);
    assert.deepEqual(revokedQuery, {
        userId: "buyer-change",
        tokenId: { $ne: "current-session" },
        revokedAt: null
    });
});

test("returns the authenticated user's profile without exposing the password", async () => {
    replaceMethod(User, "findById", async () => ({
        _id: "buyer-profile",
        name: "Buyer",
        email: "buyer@example.com",
        phone: "+919876543210",
        password: "private",
        role: "user",
        createdAt: new Date()
    }));

    const response = makeResponse();
    await getMe({ user: { id: "buyer-profile" } }, response);

    assert.equal(response.statusCode, 200);
    assert.equal(Object.hasOwn(response.body.data, "password"), false);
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

test("admin approval applies staged seller business changes without changing seller access", async () => {
    const user = {
        _id: "seller-7",
        role: "seller",
        sellerApplication: { status: "approved", businessName: "Green Acre Farm" },
        save: async () => user
    };
    const sellerProfile = {
        businessName: "Green Acre Farm",
        businessPhone: "+919876543210",
        farmAddress: "12 River Road",
        locality: "Attur",
        district: "Salem",
        state: "Tamil Nadu",
        pinCode: "636102",
        status: "active",
        businessReviewStatus: "pending",
        pendingBusinessChanges: {
            businessName: "New Green Acre",
            pinCode: "636103"
        },
        save: async () => sellerProfile
    };
    replaceMethod(User, "findById", async () => user);
    replaceMethod(SellerProfile, "findOne", async () => sellerProfile);

    const response = makeResponse();
    await reviewSellerApplication({
        user: { id: "admin-1" },
        params: { userId: "seller-7" },
        body: { decision: "approve" }
    }, response);

    assert.equal(response.statusCode, 200);
    assert.equal(user.role, "seller");
    assert.equal(sellerProfile.status, "active");
    assert.equal(sellerProfile.businessName, "New Green Acre");
    assert.equal(sellerProfile.pinCode, "636103");
    assert.equal(sellerProfile.pendingBusinessChanges, null);
    assert.equal(user.sellerApplication.businessName, "New Green Acre");
});
