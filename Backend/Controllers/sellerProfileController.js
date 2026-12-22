import { unlink } from "node:fs/promises";
import path from "node:path";
import SellerProfile from "../Models/SellerProfile.js";
import User from "../Models/User.js";
import { normalizePhone, isValidName } from "../Utils/userValidation.js";
import { normalizeSellerInput } from "./sellerOnboardingController.js";
import { applySellerProfileChanges } from "../Utils/sellerProfileChanges.js";

const businessFields = [
    "businessName",
    "sellerType",
    "description",
    "livestockSpecializations",
    "yearsExperience",
    "businessPhone"
];
const locationFields = [
    "farmAddress",
    "locality",
    "district",
    "state",
    "pinCode"
];
const allBusinessFields = new Set([...businessFields, ...locationFields]);
const maximumBusinessImages = 5;

const validationError = (res, message) =>
    res.status(400).json({ success: false, message });

const safeAccount = (user) => ({
    name: user.name,
    email: user.email,
    phone: user.phone,
    profileImage: user.profileImage,
    role: user.role,
    createdAt: user.createdAt
});

const legacySellerProfile = (user) => {
    const application = user.sellerApplication || {};
    return {
        businessName: application.businessName || "",
        sellerType: "farm",
        farmAddress: application.address || "",
        locality: application.location || "",
        district: "",
        state: "",
        pinCode: "",
        businessPhone: application.phone || "",
        description: application.description || "",
        livestockSpecializations: [],
        yearsExperience: null,
        businessImages: [],
        status: user.role === "seller" ? "active" : application.status || "incomplete"
    };
};

const profileInput = (profile) => ({
    businessName: profile.businessName,
    sellerType: profile.sellerType,
    farmAddress: profile.farmAddress,
    locality: profile.locality,
    district: profile.district,
    state: profile.state,
    pinCode: profile.pinCode,
    businessPhone: profile.businessPhone,
    description: profile.description || "",
    livestockSpecializations: profile.livestockSpecializations || [],
    yearsExperience: profile.yearsExperience ?? null
});

const getOwnedProfile = (sellerId) =>
    SellerProfile.findOne({ userId: sellerId });

const validateFields = (body, allowedFields) => {
    if (!body || typeof body !== "object" || Array.isArray(body)) {
        return "Send seller profile details as an object.";
    }
    const unexpectedField = Object.keys(body).find((field) => !allowedFields.includes(field));
    return unexpectedField
        ? "Only the requested seller profile fields can be changed."
        : null;
};

const removeUploadedFiles = async (files) => {
    await Promise.all(files.map((file) => unlink(file.path)));
};

export const getSellerProfile = async (req, res) => {
    try {
        const [user, sellerProfile] = await Promise.all([
            User.findById(req.user.id).select("name email phone profileImage role createdAt sellerApplication"),
            getOwnedProfile(req.user.id)
        ]);
        if (!user) {
            return res.status(404).json({ success: false, message: "Seller account not found." });
        }

        return res.status(200).json({
            success: true,
            data: {
                account: safeAccount(user),
                sellerProfile: sellerProfile || legacySellerProfile(user),
                hasSellerProfile: Boolean(sellerProfile),
                businessReview: sellerProfile
                    ? {
                        status: sellerProfile.businessReviewStatus || "not_submitted",
                        submittedAt: sellerProfile.businessReviewSubmittedAt || null,
                        pendingChanges: sellerProfile.pendingBusinessChanges || null
                    }
                    : null
            }
        });
    } catch (error) {
        console.error("Seller profile retrieval failed:", error);
        return res.status(500).json({
            success: false,
            message: "Unable to load your seller profile right now."
        });
    }
};

export const updateSellerProfile = async (req, res) => {
    const body = req.body || {};
    if (Object.hasOwn(body, "email")) {
        return validationError(res, "Email changes are unavailable until email verification is supported.");
    }
    const fieldError = validateFields(body, ["name", "phone"]);
    if (fieldError) return validationError(res, fieldError);

    const name = typeof body.name === "string" ? body.name.trim() : "";
    const phone = normalizePhone(body.phone);
    if (!isValidName(name)) {
        return validationError(res, "Enter a name between 2 and 80 characters.");
    }
    if (!phone) {
        return validationError(res, "Enter a valid Indian mobile number.");
    }

    try {
        const user = await User.findById(req.user.id);
        if (!user) {
            return res.status(404).json({ success: false, message: "Seller account not found." });
        }
        user.name = name;
        user.phone = phone;
        await user.save();

        return res.status(200).json({
            success: true,
            message: "Personal information saved. Phone changes are not verified by FarmTrade yet.",
            data: safeAccount(user)
        });
    } catch (error) {
        console.error("Seller personal information update failed:", error);
        return res.status(500).json({
            success: false,
            message: "Unable to update your personal information right now."
        });
    }
};

export const removeSellerProfileImage = async (req, res) => {
    try {
        const user = await User.findById(req.user.id);
        if (!user) {
            return res.status(404).json({ success: false, message: "Seller account not found." });
        }

        const imagePath = user.profileImage;
        user.profileImage = "";
        await user.save();

        const managedImage = typeof imagePath === "string"
            ? /^\/uploads\/([a-f\d-]{36}\.(?:jpg|png|webp|gif))$/i.exec(imagePath)
            : null;
        if (managedImage) {
            try {
                await unlink(path.join(process.cwd(), "uploads", managedImage[1]));
            } catch (error) {
                if (error.code !== "ENOENT") {
                    console.error("Seller profile image file removal failed:", error);
                    return res.status(500).json({
                        success: false,
                        message: "Your profile photo was removed, but its stored image could not be deleted."
                    });
                }
            }
        }

        return res.status(200).json({
            success: true,
            message: "Profile photo removed.",
            data: safeAccount(user)
        });
    } catch (error) {
        console.error("Seller profile image removal failed:", error);
        return res.status(500).json({
            success: false,
            message: "Unable to remove your profile photo right now."
        });
    }
};

const updateSellerBusinessFields = async (req, res, allowedFields) => {
    const body = req.body || {};
    const fieldError = validateFields(body, allowedFields);
    if (fieldError) return validationError(res, fieldError);
    if (Object.keys(body).length === 0) {
        return validationError(res, "Add at least one detail before saving.");
    }

    try {
        const sellerProfile = await getOwnedProfile(req.user.id);
        if (!sellerProfile) {
            return res.status(409).json({
                success: false,
                code: "SELLER_PROFILE_INCOMPLETE",
                message: "Complete your farm information before editing business details."
            });
        }

        const parsed = normalizeSellerInput({ ...profileInput(sellerProfile), ...body });
        if (parsed.error) return validationError(res, parsed.error);

        const { reviewRequired } = applySellerProfileChanges(
            sellerProfile,
            parsed.data,
            Object.keys(body)
        );
        await sellerProfile.save();

        return res.status(200).json({
            success: true,
            message: reviewRequired
                ? "Sensitive business changes were sent for review. Your current approved details remain in use until a reviewer decides."
                : "Business information saved.",
            data: {
                sellerProfile,
                businessReview: {
                    status: sellerProfile.businessReviewStatus || "not_submitted",
                    submittedAt: sellerProfile.businessReviewSubmittedAt || null,
                    pendingChanges: sellerProfile.pendingBusinessChanges || null
                }
            }
        });
    } catch (error) {
        if (error.name === "ValidationError") return validationError(res, error.message);
        console.error("Seller business information update failed:", error);
        return res.status(500).json({
            success: false,
            message: "Unable to update your business information right now."
        });
    }
};

export const updateSellerBusiness = (req, res) =>
    updateSellerBusinessFields(req, res, businessFields);

export const updateSellerLocation = (req, res) =>
    updateSellerBusinessFields(req, res, locationFields);

export const addSellerBusinessImages = async (req, res) => {
    const files = [
        ...(req.files?.image || []),
        ...(req.files?.images || [])
    ];
    if (files.length === 0) {
        return validationError(res, "Choose at least one business image to upload.");
    }

    try {
        const sellerProfile = await SellerProfile.findOne({ userId: req.user.id }).select("_id");
        if (!sellerProfile) {
            await removeUploadedFiles(files);
            return res.status(409).json({
                success: false,
                code: "SELLER_PROFILE_INCOMPLETE",
                message: "Complete your farm information before adding business images."
            });
        }

        const imagePaths = files.map((file) => `/uploads/${file.filename}`);
        const updatedProfile = await SellerProfile.findOneAndUpdate(
            {
                _id: sellerProfile._id,
                $expr: {
                    $lte: [
                        { $size: { $ifNull: ["$businessImages", []] } },
                        maximumBusinessImages - files.length
                    ]
                }
            },
            { $push: { businessImages: { $each: imagePaths } } },
            { new: true, runValidators: true }
        );
        if (!updatedProfile) {
            await removeUploadedFiles(files);
            return res.status(409).json({
                success: false,
                message: "A farm profile can have up to five business images."
            });
        }

        return res.status(201).json({
            success: true,
            message: "Business images added.",
            data: { businessImages: updatedProfile.businessImages }
        });
    } catch (error) {
        await removeUploadedFiles(files);
        console.error("Seller business image upload failed:", error);
        return res.status(500).json({
            success: false,
            message: "Unable to save your business images right now."
        });
    }
};

export const removeSellerBusinessImage = async (req, res) => {
    const imagePath = req.body?.imagePath;
    if (typeof imagePath !== "string") {
        return validationError(res, "Choose a business image to remove.");
    }
    const managedImage = /^\/uploads\/([a-f\d-]{36}\.(?:jpg|png|webp|gif))$/i.exec(imagePath);
    if (!managedImage) {
        return validationError(res, "This business image cannot be removed.");
    }

    try {
        const sellerProfile = await getOwnedProfile(req.user.id);
        if (!sellerProfile || !sellerProfile.businessImages?.includes(imagePath)) {
            return res.status(404).json({
                success: false,
                message: "Business image not found."
            });
        }

        sellerProfile.businessImages.pull(imagePath);
        await sellerProfile.save();
        try {
            await unlink(path.join(process.cwd(), "uploads", managedImage[1]));
        } catch (error) {
            if (error.code !== "ENOENT") throw error;
        }

        return res.status(200).json({
            success: true,
            message: "Business image removed.",
            data: { businessImages: sellerProfile.businessImages }
        });
    } catch (error) {
        console.error("Seller business image removal failed:", error);
        return res.status(500).json({
            success: false,
            message: "Unable to remove this business image right now."
        });
    }
};
