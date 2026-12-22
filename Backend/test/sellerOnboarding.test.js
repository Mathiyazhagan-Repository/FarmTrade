import assert from "node:assert/strict";
import { afterEach, test } from "node:test";
import SellerProfile from "../Models/SellerProfile.js";
import User from "../Models/User.js";
import {
    createSellerOnboarding,
    getSellerAccount,
    getSellerStatus,
    updateSellerAccount
} from "../Controllers/sellerOnboardingController.js";
import { submitSellerApplication } from "../Controllers/authController.js";
import { authorize } from "../Middlware/authMiddleware.js";

const userId = "aaaaaaaaaaaaaaaaaaaaaaaa";
const otherUserId = "bbbbbbbbbbbbbbbbbbbbbbbb";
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

const selected = (value) => ({ select: async () => value });
const sellerInput = {
    businessName: "  Green Acre Farm ",
    sellerType: "farm",
    farmAddress: "  12 River Road ",
    locality: "Attur",
    district: "Salem",
    state: "Tamil Nadu",
    pinCode: "636102",
    businessPhone: "98765 43210",
    description: "Family livestock farm",
    livestockSpecializations: ["Goats", "Goats", "Dairy cattle"],
    yearsExperience: "12"
};

afterEach(() => {
    while (restoreMethods.length) restoreMethods.pop()();
});

test("onboarding binds a unique pending profile to the authenticated user without changing their role", async () => {
    let created;
    replaceMethod(User, "findById", () => selected({ role: "user" }));
    replaceMethod(SellerProfile, "findOne", () => selected(null));
    replaceMethod(SellerProfile, "create", async (profile) => {
        created = profile;
        return profile;
    });

    const res = response();
    await createSellerOnboarding({
        user: { id: userId, role: "user" },
        body: { ...sellerInput, userId: otherUserId, role: "seller", status: "active" }
    }, res);

    assert.equal(res.statusCode, 201);
    assert.equal(created.userId, userId);
    assert.equal(created.status, "pending_verification");
    assert.equal(created.businessName, "Green Acre Farm");
    assert.equal(created.businessPhone, "+919876543210");
    assert.deepEqual(created.livestockSpecializations, ["Goats", "Dairy cattle"]);
    assert.equal(created.yearsExperience, 12);
});

test("onboarding rejects duplicate profiles and existing applications", async () => {
    replaceMethod(User, "findById", () => selected({ role: "user" }));
    replaceMethod(SellerProfile, "findOne", () => selected({ _id: "existing-profile" }));
    let res = response();
    await createSellerOnboarding({ user: { id: userId, role: "user" }, body: sellerInput }, res);
    assert.equal(res.statusCode, 409);

    replaceMethod(User, "findById", () => selected({
        role: "user",
        sellerApplication: { status: "pending" }
    }));
    replaceMethod(SellerProfile, "findOne", () => selected(null));
    res = response();
    await createSellerOnboarding({ user: { id: userId, role: "user" }, body: sellerInput }, res);
    assert.equal(res.statusCode, 409);
});

test("onboarding handles duplicate-key races and blocks the legacy application endpoint", async () => {
    replaceMethod(User, "findById", () => selected({ role: "user" }));
    replaceMethod(SellerProfile, "findOne", () => selected(null));
    replaceMethod(SellerProfile, "create", async () => {
        const duplicateError = new Error("duplicate key");
        duplicateError.code = 11000;
        throw duplicateError;
    });

    let res = response();
    await createSellerOnboarding({ user: { id: userId, role: "user" }, body: sellerInput }, res);
    assert.equal(res.statusCode, 409);

    const user = { _id: userId, role: "user", sellerApplication: null };
    replaceMethod(User, "findById", async () => user);
    replaceMethod(SellerProfile, "findOne", () => selected({ _id: "profile-1" }));
    res = response();
    await submitSellerApplication({
        user: { id: userId },
        body: {
            businessName: "Green Acre",
            phone: "9876543210",
            location: "Attur",
            address: "12 River Road"
        }
    }, res);

    assert.equal(res.statusCode, 409);
    assert.equal(user.sellerApplication, null);
});

test("onboarding validates the PIN code, contact number, experience and specialization inputs", async () => {
    const invalidInputs = [
        [{ ...sellerInput, pinCode: "123" }, /PIN code/i],
        [{ ...sellerInput, businessPhone: "123" }, /business mobile/i],
        [{ ...sellerInput, yearsExperience: "many" }, /experience/i],
        [{ ...sellerInput, livestockSpecializations: ["Goats", 3] }, /list of text/i]
    ];

    for (const [body, expectedMessage] of invalidInputs) {
        const res = response();
        await createSellerOnboarding({
            user: { id: userId, role: "user" },
            body
        }, res);
        assert.equal(res.statusCode, 400);
        assert.match(res.body.message, expectedMessage);
    }
});

test("seller status reports incomplete and persists profile status without trusting client status", async () => {
    const account = {
        _id: userId,
        role: "user",
        name: "Farm Owner",
        email: "owner@example.com",
        phone: "+919876543210",
        profileImage: "",
        sellerApplication: undefined
    };
    replaceMethod(User, "findById", () => selected(account));
    replaceMethod(SellerProfile, "findOne", () => ({ lean: async () => null }));

    let res = response();
    await getSellerStatus({ user: { id: userId } }, res);
    assert.equal(res.body.data.status, "incomplete");

    const profile = {
        ...sellerInput,
        userId,
        status: "pending_verification",
        save: async () => profile
    };
    replaceMethod(User, "findById", () => selected({ role: "user" }));
    replaceMethod(SellerProfile, "findOne", async (filter) => {
        assert.deepEqual(filter, { userId });
        return profile;
    });
    res = response();
    await updateSellerAccount({
        user: { id: userId, role: "user" },
        body: { ...sellerInput, userId: otherUserId, status: "active", role: "seller" }
    }, res);

    assert.equal(res.statusCode, 200);
    assert.equal(profile.userId, userId);
    assert.equal(profile.status, "pending_verification");
    assert.equal(res.body.data.status, "pending_verification");
});

test("seller profile retrieval is scoped to the signed-in account", async () => {
    const profile = { userId, businessName: "Green Acre", status: "active" };
    replaceMethod(User, "findById", () => selected({
        name: "Farm Owner",
        email: "owner@example.com",
        phone: "+919876543210",
        profileImage: "",
        role: "seller"
    }));
    replaceMethod(SellerProfile, "findOne", () => ({ lean: async () => profile }));

    const res = response();
    await getSellerAccount({ user: { id: userId } }, res);

    assert.equal(res.statusCode, 200);
    assert.equal(res.body.data.sellerProfile, profile);
    assert.equal(res.body.data.status, "active");
});

test("rejected profiles can be resubmitted without client-controlled activation", async () => {
    const profile = {
        ...sellerInput,
        userId,
        status: "rejected",
        reviewedAt: new Date(),
        save: async () => profile
    };
    replaceMethod(User, "findById", () => selected({ role: "user" }));
    replaceMethod(SellerProfile, "findOne", async () => profile);

    const res = response();
    await updateSellerAccount({
        user: { id: userId, role: "user" },
        body: { ...sellerInput, status: "active" }
    }, res);

    assert.equal(res.statusCode, 200);
    assert.equal(profile.status, "pending_verification");
    assert.equal(profile.reviewedAt, null);
});

test("legacy active sellers keep access while newly submitted business details wait for review", async () => {
    const user = {
        role: "seller",
        sellerApplication: {
            status: "approved",
            businessName: "Green Acre Farm",
            phone: "+919876543210",
            location: "Attur",
            address: "12 River Road",
            description: "Family livestock farm"
        }
    };
    replaceMethod(User, "findById", () => selected(user));
    replaceMethod(SellerProfile, "findOne", async () => null);
    replaceMethod(SellerProfile.prototype, "save", async function save() { return this; });

    const res = response();
    await updateSellerAccount({
        user: { id: userId, role: "seller" },
        body: sellerInput
    }, res);

    assert.equal(res.statusCode, 200);
    assert.equal(res.body.data.status, "active");
    assert.equal(res.body.data.sellerProfile.businessName, "Green Acre Farm");
    assert.equal(res.body.data.sellerProfile.pendingBusinessChanges.district, "Salem");
    assert.equal(res.body.data.sellerProfile.pendingBusinessChanges.state, "Tamil Nadu");
    assert.equal(res.body.data.sellerProfile.pendingBusinessChanges.pinCode, "636102");
});

test("seller authorization denies buyers and non-active seller profiles", async () => {
    const res = response();
    let nextCalled = false;
    await authorize("seller")({ user: { id: userId, role: "user" } }, res, () => {
        nextCalled = true;
    });
    assert.equal(nextCalled, false);
    assert.equal(res.statusCode, 403);

    replaceMethod(SellerProfile, "findOne", () => selected({ status: "suspended" }));
    const suspendedResponse = response();
    await authorize("seller")({ user: { id: userId, role: "seller" } }, suspendedResponse, () => {
        nextCalled = true;
    });
    assert.equal(suspendedResponse.statusCode, 403);
    assert.equal(nextCalled, false);

    replaceMethod(SellerProfile, "findOne", () => selected({ status: "pending_verification" }));
    const pendingResponse = response();
    await authorize("seller")({ user: { id: userId, role: "seller" } }, pendingResponse, () => {
        nextCalled = true;
    });
    assert.equal(pendingResponse.statusCode, 403);
    assert.equal(nextCalled, false);

    replaceMethod(SellerProfile, "findOne", () => selected({ status: "active" }));
    const activeResponse = response();
    await authorize("seller")({ user: { id: userId, role: "seller" } }, activeResponse, () => {
        nextCalled = true;
    });
    assert.equal(activeResponse.statusCode, 200);
    assert.equal(nextCalled, true);

    replaceMethod(SellerProfile, "findOne", () => selected(null));
    const legacyResponse = response();
    await authorize("seller")({ user: { id: userId, role: "seller" } }, legacyResponse, () => {
        nextCalled = true;
    });
    assert.equal(legacyResponse.statusCode, 200);
    assert.equal(nextCalled, true);
});
