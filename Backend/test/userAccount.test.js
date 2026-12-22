import assert from "node:assert/strict";
import { afterEach, test } from "node:test";
import bcrypt from "bcryptjs";
import jwt from "jsonwebtoken";
import AuthSession from "../Models/AuthSession.js";
import User from "../Models/User.js";
import {
    createMyAddress,
    deactivateMyAccount,
    deleteMyAddress,
    getMyAddresses,
    getMyProfile,
    setMyDefaultAddress,
    updateMyAddress,
    updateMyProfile,
    updateMyProfileImage
} from "../Controllers/userController.js";
import { login } from "../Controllers/authController.js";
import { authorize, protect } from "../Middlware/authMiddleware.js";

const restoreMethods = [];
const replaceMethod = (object, key, replacement) => {
    const original = object[key];
    object[key] = replacement;
    restoreMethods.push(() => { object[key] = original; });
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

const makeUser = (extra = {}) => {
    const user = new User({
        name: "Buyer One",
        email: "buyer@example.com",
        phone: "+919876543210",
        password: "password-hash",
        role: "user",
        ...extra
    });
    user.save = async () => user;
    return user;
};

const addressInput = (overrides = {}) => ({
    fullName: "Buyer One",
    phone: "9876543210",
    addressLine: "12 Farm Road",
    locality: "Green Village",
    city: "Mysuru",
    district: "Mysuru",
    state: "Karnataka",
    pinCode: "570001",
    landmark: "Near the market",
    isDefault: false,
    ...overrides
});

afterEach(() => {
    while (restoreMethods.length) restoreMethods.pop()();
});

test("returns only safe account profile fields for the authenticated user", async () => {
    const user = makeUser({ createdAt: new Date("2025-01-01T00:00:00.000Z") });
    let requestedUserId;
    replaceMethod(User, "findById", async (userId) => {
        requestedUserId = userId;
        return user;
    });

    const response = makeResponse();
    await getMyProfile({ user: { id: "buyer-owned-id" } }, response);

    assert.equal(requestedUserId, "buyer-owned-id");
    assert.equal(response.statusCode, 200);
    assert.equal(response.body.data.email, "buyer@example.com");
    assert.equal(response.body.data.isActive, true);
    assert.equal(Object.hasOwn(response.body.data, "password"), false);
});

test("updates only name and phone and does not accept an email change", async () => {
    const user = makeUser();
    replaceMethod(User, "findById", async () => user);

    const response = makeResponse();
    await updateMyProfile({
        user: { id: "buyer-owned-id" },
        body: { name: "Buyer Updated", phone: "9123456789", role: "admin" }
    }, response);

    assert.equal(response.statusCode, 200);
    assert.equal(user.name, "Buyer Updated");
    assert.equal(user.phone, "+919123456789");
    assert.equal(user.role, "user");

    const emailResponse = makeResponse();
    await updateMyProfile({
        user: { id: "buyer-owned-id" },
        body: { name: "Buyer Updated", phone: "9123456789", email: "new@example.com" }
    }, emailResponse);

    assert.equal(emailResponse.statusCode, 400);
    assert.equal(user.email, "buyer@example.com");
});

test("supports address creation, editing, default selection, listing, and deletion", async () => {
    const user = makeUser();
    let requestedUserId;
    replaceMethod(User, "findById", async (userId) => {
        requestedUserId = userId;
        return user;
    });

    const firstResponse = makeResponse();
    await createMyAddress({
        user: { id: "buyer-owned-id" },
        body: addressInput({ isDefault: true, locality: "First Village" })
    }, firstResponse);
    assert.equal(firstResponse.statusCode, 201);
    const firstId = firstResponse.body.data.id;

    const secondResponse = makeResponse();
    await createMyAddress({
        user: { id: "buyer-owned-id" },
        body: addressInput({ isDefault: true, locality: "Second Village" })
    }, secondResponse);
    assert.equal(secondResponse.statusCode, 201);
    const secondId = secondResponse.body.data.id;
    assert.equal(user.addresses.id(firstId).isDefault, false);
    assert.equal(user.addresses.id(secondId).isDefault, true);

    const updateResponse = makeResponse();
    await updateMyAddress({
        user: { id: "buyer-owned-id" },
        params: { addressId: firstId },
        body: addressInput({ locality: "Updated Village", isDefault: false })
    }, updateResponse);
    assert.equal(updateResponse.statusCode, 200);
    assert.equal(updateResponse.body.data.locality, "Updated Village");
    assert.equal(requestedUserId, "buyer-owned-id");

    const defaultResponse = makeResponse();
    await setMyDefaultAddress({
        user: { id: "buyer-owned-id" },
        params: { addressId: firstId }
    }, defaultResponse);
    assert.equal(defaultResponse.statusCode, 200);
    assert.equal(user.addresses.id(firstId).isDefault, true);
    assert.equal(user.addresses.id(secondId).isDefault, false);

    const listResponse = makeResponse();
    await getMyAddresses({ user: { id: "buyer-owned-id" } }, listResponse);
    assert.equal(listResponse.body.data.length, 2);

    const deleteResponse = makeResponse();
    await deleteMyAddress({
        user: { id: "buyer-owned-id" },
        params: { addressId: firstId }
    }, deleteResponse);
    assert.equal(deleteResponse.statusCode, 200);
    assert.equal(user.addresses.id(firstId), null);
});

test("rejects malformed or unavailable address IDs and invalid address data", async () => {
    const user = makeUser();
    replaceMethod(User, "findById", async () => user);

    const invalidAddress = makeResponse();
    await createMyAddress({
        user: { id: "buyer-owned-id" },
        body: addressInput({ pinCode: "123" })
    }, invalidAddress);
    assert.equal(invalidAddress.statusCode, 400);

    const invalidId = makeResponse();
    await updateMyAddress({
        user: { id: "buyer-owned-id" },
        params: { addressId: "not-an-id" },
        body: addressInput()
    }, invalidId);
    assert.equal(invalidId.statusCode, 400);

    const foreignId = makeResponse();
    await deleteMyAddress({
        user: { id: "buyer-owned-id" },
        params: { addressId: "507f1f77bcf86cd799439011" }
    }, foreignId);
    assert.equal(foreignId.statusCode, 404);
});

test("saves a profile image for the authenticated buyer", async () => {
    const user = makeUser();
    replaceMethod(User, "findById", async () => user);

    const response = makeResponse();
    await updateMyProfileImage({
        user: { id: "buyer-owned-id" },
        file: { filename: "123e4567-e89b-12d3-a456-426614174000.png", path: "missing-test-upload.png" }
    }, response);

    assert.equal(response.statusCode, 200);
    assert.equal(user.profileImage, "/uploads/123e4567-e89b-12d3-a456-426614174000.png");
});

test("requires the current password and deactivates only the authenticated regular account", async () => {
    const passwordHash = await bcrypt.hash("CurrentPass9", 4);
    const user = makeUser({ password: passwordHash });
    let revokedQuery;
    replaceMethod(User, "findById", async () => user);
    replaceMethod(AuthSession, "updateMany", async (query) => { revokedQuery = query; });

    const invalidResponse = makeResponse();
    await deactivateMyAccount({
        user: { id: "buyer-owned-id" },
        body: { password: "WrongPass9" }
    }, invalidResponse);
    assert.equal(invalidResponse.statusCode, 401);
    assert.equal(user.isActive, true);
    assert.equal(revokedQuery, undefined);

    const response = makeResponse();
    await deactivateMyAccount({
        user: { id: "buyer-owned-id" },
        body: { password: "CurrentPass9" }
    }, response);

    assert.equal(response.statusCode, 200);
    assert.equal(user.isActive, false);
    assert.equal(revokedQuery.userId, user._id);
    assert.equal(revokedQuery.revokedAt, null);
});

test("blocks sign-in after a regular account has been deactivated", async () => {
    const passwordHash = await bcrypt.hash("CurrentPass9", 4);
    replaceMethod(User, "findOne", async () => ({
        email: "buyer@example.com",
        password: passwordHash,
        role: "user",
        isActive: false
    }));

    const response = makeResponse();
    await login({
        body: { email: "buyer@example.com", password: "CurrentPass9" }
    }, response);

    assert.equal(response.statusCode, 403);
    assert.match(response.body.message, /deactivated/i);
});

test("rejects active sessions after a regular account is deactivated", async () => {
    const previousJwtSecret = process.env.JWT_SECRET;
    process.env.JWT_SECRET = "test-only-user-account-secret";
    try {
        const token = jwt.sign(
            { sub: "buyer-owned-id", jti: "buyer-session" },
            process.env.JWT_SECRET,
            { expiresIn: "1h" }
        );
        replaceMethod(AuthSession, "findOne", async () => ({ tokenId: "buyer-session" }));
        replaceMethod(User, "findById", () => ({
            select: async () => ({
                _id: { toString: () => "buyer-owned-id" },
                role: "user",
                isActive: false
            })
        }));

        const response = makeResponse();
        let nextCalled = false;
        await protect(
            { headers: { authorization: `Bearer ${token}` } },
            response,
            () => { nextCalled = true; }
        );

        assert.equal(response.statusCode, 401);
        assert.equal(response.body.code, "SESSION_INVALID");
        assert.equal(nextCalled, false);
    } finally {
        if (previousJwtSecret === undefined) delete process.env.JWT_SECRET;
        else process.env.JWT_SECRET = previousJwtSecret;
    }
});

test("buyer account routes reject users in other roles", async () => {
    const response = makeResponse();
    let nextCalled = false;
    await authorize("user")(
        { user: { id: "seller-id", role: "seller" } },
        response,
        () => { nextCalled = true; }
    );

    assert.equal(response.statusCode, 403);
    assert.equal(nextCalled, false);
});
