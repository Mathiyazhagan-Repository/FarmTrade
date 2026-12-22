import bcrypt from "bcryptjs";
import mongoose from "mongoose";
import { unlink } from "node:fs/promises";
import path from "node:path";
import AuthSession from "../Models/AuthSession.js";
import User from "../Models/User.js";
import { isValidName, normalizePhone } from "../Utils/userValidation.js";

const validationError = (res, message) =>
    res.status(400).json({ success: false, message });

const serializeAddress = (address) => ({
    id: address._id.toString(),
    fullName: address.fullName,
    phone: address.phone,
    addressLine: address.addressLine,
    locality: address.locality,
    city: address.city,
    district: address.district,
    state: address.state,
    pinCode: address.pinCode,
    landmark: address.landmark || "",
    isDefault: address.isDefault === true
});

const serializeProfile = (user) => ({
    id: user._id.toString(),
    name: user.name,
    email: user.email,
    phone: user.phone,
    profileImage: user.profileImage,
    role: user.role,
    createdAt: user.createdAt,
    isActive: user.isActive !== false
});

const addressText = (value) => typeof value === "string" ? value.trim() : "";

const parseAddress = (body, defaultWhenMissing = false) => {
    const fullName = addressText(body.fullName);
    const phone = normalizePhone(body.phone);
    const addressLine = addressText(body.addressLine);
    const locality = addressText(body.locality);
    const city = addressText(body.city);
    const district = addressText(body.district);
    const state = addressText(body.state);
    const pinCode = addressText(body.pinCode);
    const landmark = addressText(body.landmark);
    const isDefault = body.isDefault === undefined
        ? defaultWhenMissing
        : body.isDefault;

    if (
        !isValidName(fullName) ||
        !phone ||
        addressLine.length < 5 ||
        addressLine.length > 200 ||
        locality.length < 2 ||
        locality.length > 100 ||
        city.length < 2 ||
        city.length > 100 ||
        district.length < 2 ||
        district.length > 100 ||
        state.length < 2 ||
        state.length > 100 ||
        !/^\d{6}$/.test(pinCode) ||
        landmark.length > 120 ||
        typeof isDefault !== "boolean"
    ) {
        return null;
    }

    return {
        fullName,
        phone,
        addressLine,
        locality,
        city,
        district,
        state,
        pinCode,
        landmark,
        isDefault
    };
};

const findUser = (userId) => User.findById(userId);

const addressIdIsValid = (addressId) =>
    mongoose.Types.ObjectId.isValid(addressId);

const removeUploadedFile = async (filePath, action) => {
    if (!filePath) return;
    try {
        await unlink(filePath);
    } catch (error) {
        if (error.code !== "ENOENT") {
            console.error(`${action} failed:`, error);
        }
    }
};

const removeManagedProfileImage = async (imagePath) => {
    const match = /^\/uploads\/([a-f\d-]{36}\.(?:jpg|png|webp|gif))$/i.exec(imagePath || "");
    if (!match) return;
    await removeUploadedFile(
        path.join(process.cwd(), "uploads", match[1]),
        "Previous profile image cleanup"
    );
};

export const getMyProfile = async (req, res) => {
    try {
        const user = await findUser(req.user.id);
        if (!user) {
            return res.status(404).json({ success: false, message: "Account not found." });
        }
        return res.status(200).json({ success: true, data: serializeProfile(user) });
    } catch (error) {
        console.error("User profile retrieval failed:", error);
        return res.status(500).json({
            success: false,
            message: "Unable to load your profile right now."
        });
    }
};

export const updateMyProfile = async (req, res) => {
    const body = req.body || {};
    if (Object.hasOwn(body, "email")) {
        return validationError(res, "Email changes are unavailable until email verification is supported.");
    }

    const name = typeof body.name === "string" ? body.name.trim() : "";
    const phone = normalizePhone(body.phone);
    if (!isValidName(name)) {
        return validationError(res, "Enter a name between 2 and 80 characters.");
    }
    if (!phone) {
        return validationError(res, "Enter a valid Indian mobile number.");
    }

    try {
        const user = await findUser(req.user.id);
        if (!user) {
            return res.status(404).json({ success: false, message: "Account not found." });
        }

        user.name = name;
        user.phone = phone;
        await user.save();

        return res.status(200).json({
            success: true,
            message: "Profile updated.",
            data: serializeProfile(user)
        });
    } catch (error) {
        console.error("User profile update failed:", error);
        return res.status(500).json({
            success: false,
            message: "Unable to update your profile right now."
        });
    }
};

export const updateMyProfileImage = async (req, res) => {
    if (!req.file) {
        return validationError(res, "Choose an image to upload.");
    }

    let saved = false;
    try {
        const user = await findUser(req.user.id);
        if (!user) {
            await removeUploadedFile(req.file.path, "Unowned profile image cleanup");
            return res.status(404).json({ success: false, message: "Account not found." });
        }

        const previousImage = user.profileImage;
        user.profileImage = `/uploads/${req.file.filename}`;
        await user.save();
        saved = true;
        await removeManagedProfileImage(previousImage);

        return res.status(200).json({
            success: true,
            message: "Profile photo updated.",
            data: serializeProfile(user)
        });
    } catch (error) {
        if (!saved) {
            await removeUploadedFile(req.file.path, "Uncommitted profile image cleanup");
        }
        console.error("User profile image update failed:", error);
        return res.status(500).json({
            success: false,
            message: "Unable to update your profile photo right now."
        });
    }
};

export const getMyAddresses = async (req, res) => {
    try {
        const user = await findUser(req.user.id);
        if (!user) {
            return res.status(404).json({ success: false, message: "Account not found." });
        }
        return res.status(200).json({
            success: true,
            data: (user.addresses || []).map(serializeAddress)
        });
    } catch (error) {
        console.error("User address retrieval failed:", error);
        return res.status(500).json({
            success: false,
            message: "Unable to load your addresses right now."
        });
    }
};

export const createMyAddress = async (req, res) => {
    const address = parseAddress(req.body || {});
    if (!address) {
        return validationError(res, "Check the address details and try again.");
    }

    try {
        const user = await findUser(req.user.id);
        if (!user) {
            return res.status(404).json({ success: false, message: "Account not found." });
        }

        user.addresses ||= [];
        address.isDefault = address.isDefault || user.addresses.length === 0;
        if (address.isDefault) {
            user.addresses.forEach((savedAddress) => { savedAddress.isDefault = false; });
        }
        user.addresses.push(address);
        await user.save();

        return res.status(201).json({
            success: true,
            message: "Address added.",
            data: serializeAddress(user.addresses[user.addresses.length - 1])
        });
    } catch (error) {
        console.error("User address creation failed:", error);
        return res.status(500).json({
            success: false,
            message: "Unable to add this address right now."
        });
    }
};

export const updateMyAddress = async (req, res) => {
    const { addressId } = req.params;
    if (!addressIdIsValid(addressId)) {
        return validationError(res, "This address could not be found.");
    }

    try {
        const user = await findUser(req.user.id);
        if (!user) {
            return res.status(404).json({ success: false, message: "Account not found." });
        }
        const savedAddress = user.addresses?.id(addressId);
        if (!savedAddress) {
            return res.status(404).json({ success: false, message: "Address not found." });
        }

        const address = parseAddress(req.body || {}, savedAddress.isDefault);
        if (!address) {
            return validationError(res, "Check the address details and try again.");
        }
        if (address.isDefault) {
            user.addresses.forEach((item) => {
                item.isDefault = item._id.toString() === addressId;
            });
        }
        Object.assign(savedAddress, address);
        await user.save();

        return res.status(200).json({
            success: true,
            message: "Address updated.",
            data: serializeAddress(savedAddress)
        });
    } catch (error) {
        console.error("User address update failed:", error);
        return res.status(500).json({
            success: false,
            message: "Unable to update this address right now."
        });
    }
};

export const deleteMyAddress = async (req, res) => {
    const { addressId } = req.params;
    if (!addressIdIsValid(addressId)) {
        return validationError(res, "This address could not be found.");
    }

    try {
        const user = await findUser(req.user.id);
        if (!user) {
            return res.status(404).json({ success: false, message: "Account not found." });
        }
        const savedAddress = user.addresses?.id(addressId);
        if (!savedAddress) {
            return res.status(404).json({ success: false, message: "Address not found." });
        }

        user.addresses.pull(addressId);
        await user.save();
        return res.status(200).json({ success: true, message: "Address removed." });
    } catch (error) {
        console.error("User address removal failed:", error);
        return res.status(500).json({
            success: false,
            message: "Unable to remove this address right now."
        });
    }
};

export const setMyDefaultAddress = async (req, res) => {
    const { addressId } = req.params;
    if (!addressIdIsValid(addressId)) {
        return validationError(res, "This address could not be found.");
    }

    try {
        const user = await findUser(req.user.id);
        if (!user) {
            return res.status(404).json({ success: false, message: "Account not found." });
        }
        const savedAddress = user.addresses?.id(addressId);
        if (!savedAddress) {
            return res.status(404).json({ success: false, message: "Address not found." });
        }

        user.addresses.forEach((address) => {
            address.isDefault = address._id.toString() === addressId;
        });
        await user.save();
        return res.status(200).json({
            success: true,
            message: "Default address updated.",
            data: serializeAddress(savedAddress)
        });
    } catch (error) {
        console.error("Default address update failed:", error);
        return res.status(500).json({
            success: false,
            message: "Unable to set this address as your default right now."
        });
    }
};

export const deactivateMyAccount = async (req, res) => {
    const { password } = req.body || {};
    if (typeof password !== "string" || password.length === 0) {
        return validationError(res, "Enter your password to deactivate your account.");
    }

    try {
        const user = await findUser(req.user.id);
        if (!user) {
            return res.status(404).json({ success: false, message: "Account not found." });
        }
        if (user.role !== "user") {
            return res.status(403).json({
                success: false,
                message: "Only regular user accounts can be deactivated here."
            });
        }

        const passwordMatches = await bcrypt.compare(password, user.password);
        if (!passwordMatches) {
            return res.status(401).json({
                success: false,
                message: "Your password is incorrect."
            });
        }

        await AuthSession.updateMany(
            { userId: user._id, revokedAt: null },
            { $set: { revokedAt: new Date() } }
        );
        user.isActive = false;
        await user.save();

        return res.status(200).json({
            success: true,
            message: "Account deactivated. Contact FarmTrade support to restore access."
        });
    } catch (error) {
        console.error("User account deactivation failed:", error);
        return res.status(500).json({
            success: false,
            message: "Unable to deactivate your account right now."
        });
    }
};
