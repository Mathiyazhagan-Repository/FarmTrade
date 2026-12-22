import assert from "node:assert/strict";
import { randomUUID } from "node:crypto";
import { afterEach, test } from "node:test";
import SellerProfile from "../Models/SellerProfile.js";
import User from "../Models/User.js";
import {
    removeSellerProfileImage,
    updateSellerBusiness,
    updateSellerLocation
} from "../Controllers/sellerProfileController.js";

const userId = "aaaaaaaaaaaaaaaaaaaaaaaa";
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

const activeProfile = () => ({
    userId,
    businessName: "Green Acre Farm",
    sellerType: "farm",
    farmAddress: "12 River Road",
    locality: "Attur",
    district: "Salem",
    state: "Tamil Nadu",
    pinCode: "636102",
    businessPhone: "+919876543210",
    description: "Family livestock farm",
    livestockSpecializations: ["Goats"],
    yearsExperience: 12,
    status: "active",
    save: async () => {}
});

afterEach(() => {
    while (restoreMethods.length) restoreMethods.pop()();
});

test("business updates reject client-supplied ownership fields", async () => {
    const profile = activeProfile();
    replaceMethod(SellerProfile, "findOne", async (filter) => {
        assert.deepEqual(filter, { userId });
        return profile;
    });

    const res = response();
    await updateSellerBusiness({
        user: { id: userId },
        body: { businessName: "New Green Acre", userId: "bbbbbbbbbbbbbbbbbbbbbbbb" }
    }, res);

    assert.equal(res.statusCode, 400);
    assert.equal(profile.businessName, "Green Acre Farm");
    assert.equal(profile.pendingBusinessChanges, undefined);
});

test("sensitive business edits are staged while approved details remain unchanged", async () => {
    const profile = activeProfile();
    replaceMethod(SellerProfile, "findOne", async (filter) => {
        assert.deepEqual(filter, { userId });
        return profile;
    });

    const res = response();
    await updateSellerBusiness({
        user: { id: userId },
        body: { businessName: "New Green Acre" }
    }, res);

    assert.equal(res.statusCode, 200);
    assert.equal(profile.businessName, "Green Acre Farm");
    assert.equal(profile.pendingBusinessChanges.businessName, "New Green Acre");
    assert.equal(profile.businessReviewStatus, "pending");
});

test("location edits validate the full location but stage each update for review", async () => {
    const profile = activeProfile();
    replaceMethod(SellerProfile, "findOne", async () => profile);

    const res = response();
    await updateSellerLocation({
        user: { id: userId },
        body: { pinCode: "636103" }
    }, res);

    assert.equal(res.statusCode, 200);
    assert.equal(profile.pinCode, "636102");
    assert.equal(profile.pendingBusinessChanges.pinCode, "636103");
});

test("profile photo removal clears only the authenticated seller's stored image", async () => {
    const user = {
        _id: userId,
        name: "Farm Owner",
        email: "owner@example.com",
        phone: "+919876543210",
        profileImage: `/uploads/${randomUUID()}.jpg`,
        role: "seller",
        save: async () => user
    };
    replaceMethod(User, "findById", async (requestedUserId) => {
        assert.equal(requestedUserId, userId);
        return user;
    });

    const res = response();
    await removeSellerProfileImage({ user: { id: userId } }, res);

    assert.equal(res.statusCode, 200);
    assert.equal(user.profileImage, "");
    assert.equal(res.body.data.profileImage, "");
});
