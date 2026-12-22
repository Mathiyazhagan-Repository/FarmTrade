import SellerProfile from "../Models/SellerProfile.js";
import User from "../Models/User.js";
import { normalizePhone } from "../Utils/userValidation.js";
import { applySellerProfileChanges } from "../Utils/sellerProfileChanges.js";

const sellerTypes = new Set(["individual", "farm", "business", "cooperative"]);
const validationError = (res, message) =>
    res.status(400).json({ success: false, message });

export const normalizeSellerInput = (body = {}) => {
    const businessName = typeof body.businessName === "string" ? body.businessName.trim() : "";
    const sellerType = typeof body.sellerType === "string" ? body.sellerType : "";
    const farmAddress = typeof body.farmAddress === "string" ? body.farmAddress.trim() : "";
    const locality = typeof body.locality === "string" ? body.locality.trim() : "";
    const district = typeof body.district === "string" ? body.district.trim() : "";
    const state = typeof body.state === "string" ? body.state.trim() : "";
    const pinCode = typeof body.pinCode === "string" ? body.pinCode.trim() : "";
    const businessPhone = normalizePhone(body.businessPhone);
    const description = typeof body.description === "string" ? body.description.trim() : "";
    if (body.livestockSpecializations !== undefined &&
        (!Array.isArray(body.livestockSpecializations) ||
            body.livestockSpecializations.some((value) => typeof value !== "string"))) {
        return { error: "Livestock specializations must be a list of text values." };
    }
    const specializations = body.livestockSpecializations || [];
    const livestockSpecializations = [...new Set(
        specializations
            .filter((value) => typeof value === "string")
            .map((value) => value.trim())
            .filter(Boolean)
    )];
    const rawYearsExperience = body.yearsExperience;
    const hasYearsExperience = rawYearsExperience !== "" &&
        rawYearsExperience !== null &&
        rawYearsExperience !== undefined;
    const validYearsExperienceType = typeof rawYearsExperience === "number" ||
        (typeof rawYearsExperience === "string" && /^\d+$/.test(rawYearsExperience.trim()));
    const yearsExperience = hasYearsExperience && validYearsExperienceType
        ? Number(rawYearsExperience)
        : hasYearsExperience
            ? Number.NaN
            : null;

    if (businessName.length < 2 || businessName.length > 100) {
        return { error: "Enter a business name between 2 and 100 characters." };
    }
    if (!sellerTypes.has(sellerType)) {
        return { error: "Choose a valid seller type." };
    }
    if (farmAddress.length < 5 || farmAddress.length > 300) {
        return { error: "Enter a farm address between 5 and 300 characters." };
    }
    if (locality.length < 2 || locality.length > 100) {
        return { error: "Enter a locality between 2 and 100 characters." };
    }
    if (district.length < 2 || district.length > 80) {
        return { error: "Enter a district between 2 and 80 characters." };
    }
    if (state.length < 2 || state.length > 80) {
        return { error: "Enter a state between 2 and 80 characters." };
    }
    if (!/^[1-9]\d{5}$/.test(pinCode)) {
        return { error: "Enter a valid six-digit PIN code." };
    }
    if (!businessPhone) {
        return { error: "Enter a valid Indian business mobile number." };
    }
    if (description.length > 1000) {
        return { error: "Keep the farm description under 1,000 characters." };
    }
    if (livestockSpecializations.length > 10 ||
        livestockSpecializations.some((value) => value.length > 60)) {
        return { error: "Add up to 10 livestock specializations, each 60 characters or fewer." };
    }
    if (yearsExperience !== null &&
        (!Number.isInteger(yearsExperience) || yearsExperience < 0 || yearsExperience > 80)) {
        return { error: "Years of experience must be a whole number from 0 to 80." };
    }

    return {
        data: {
            businessName,
            sellerType,
            farmAddress,
            locality,
            district,
            state,
            pinCode,
            businessPhone,
            description,
            livestockSpecializations,
            yearsExperience
        }
    };
};

const legacySellerStatus = (user) => {
    if (user.role === "seller") return "active";
    if (user.sellerApplication?.status === "pending") return "pending_verification";
    if (user.sellerApplication?.status === "rejected") return "rejected";
    return "incomplete";
};

const legacySellerProfile = (user) => {
    const application = user.sellerApplication;
    if (!application) return null;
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
        submittedAt: application.submittedAt || null,
        reviewedAt: application.reviewedAt || null
    };
};

const loadSellerAccount = async (userId) => {
    const [user, sellerProfile] = await Promise.all([
        User.findById(userId).select("name email phone profileImage role sellerApplication"),
        SellerProfile.findOne({ userId }).lean()
    ]);
    return { user, sellerProfile };
};

const sendSellerAccount = (res, user, sellerProfile) => {
    const legacy = !sellerProfile ? legacySellerProfile(user) : null;
    const status = sellerProfile?.status || legacySellerStatus(user);
    return res.status(200).json({
        success: true,
        data: {
            account: {
                name: user.name,
                email: user.email,
                phone: user.phone,
                profileImage: user.profileImage
            },
            status,
            sellerProfile: sellerProfile || legacy,
            isLegacy: Boolean(legacy)
        }
    });
};

export const getSellerAccount = async (req, res) => {
    try {
        const { user, sellerProfile } = await loadSellerAccount(req.user.id);
        if (!user) {
            return res.status(404).json({ success: false, message: "Account not found." });
        }
        return sendSellerAccount(res, user, sellerProfile);
    } catch (error) {
        console.error("Seller profile retrieval failed:", error);
        return res.status(500).json({
            success: false,
            message: "Unable to load your seller profile right now."
        });
    }
};

export const getSellerStatus = async (req, res) => {
    try {
        const { user, sellerProfile } = await loadSellerAccount(req.user.id);
        if (!user) {
            return res.status(404).json({ success: false, message: "Account not found." });
        }
        const legacy = !sellerProfile ? legacySellerProfile(user) : null;
        return res.status(200).json({
            success: true,
            data: {
                status: sellerProfile?.status || legacySellerStatus(user),
                submittedAt: sellerProfile?.submittedAt || legacy?.submittedAt || null,
                reviewedAt: sellerProfile?.reviewedAt || legacy?.reviewedAt || null
            }
        });
    } catch (error) {
        console.error("Seller status retrieval failed:", error);
        return res.status(500).json({
            success: false,
            message: "Unable to load your seller status right now."
        });
    }
};

export const createSellerOnboarding = async (req, res) => {
    if (req.user.role !== "user") {
        return res.status(403).json({
            success: false,
            message: "Only a buyer account can start seller onboarding."
        });
    }

    const parsed = normalizeSellerInput(req.body);
    if (parsed.error) return validationError(res, parsed.error);

    try {
        const user = await User.findById(req.user.id).select("role sellerApplication");
        if (!user) {
            return res.status(404).json({ success: false, message: "Account not found." });
        }
        if (user.sellerApplication?.status === "pending") {
            return res.status(409).json({
                success: false,
                message: "Your seller application is already awaiting review."
            });
        }

        const existingProfile = await SellerProfile.findOne({ userId: req.user.id }).select("_id");
        if (existingProfile) {
            return res.status(409).json({
                success: false,
                message: "A seller profile already exists for this account."
            });
        }

        const sellerProfile = await SellerProfile.create({
            ...parsed.data,
            userId: req.user.id,
            status: "pending_verification",
            submittedAt: new Date()
        });
        return res.status(201).json({
            success: true,
            message: "Seller details saved. Your account remains a buyer while verification is pending.",
            data: {
                status: sellerProfile.status,
                sellerProfile
            }
        });
    } catch (error) {
        if (error.code === 11000) {
            return res.status(409).json({
                success: false,
                message: "A seller profile already exists for this account."
            });
        }
        if (error.name === "ValidationError") return validationError(res, error.message);
        console.error("Seller onboarding failed:", error);
        return res.status(500).json({
            success: false,
            message: "Unable to save your seller details right now."
        });
    }
};

export const updateSellerAccount = async (req, res) => {
    if (req.user.role === "admin") {
        return res.status(403).json({
            success: false,
            message: "Administrator accounts cannot update seller profiles."
        });
    }

    const parsed = normalizeSellerInput(req.body);
    if (parsed.error) return validationError(res, parsed.error);

    try {
        const user = await User.findById(req.user.id).select("role sellerApplication");
        if (!user) {
            return res.status(404).json({ success: false, message: "Account not found." });
        }

        let sellerProfile = await SellerProfile.findOne({ userId: req.user.id });
        if (!sellerProfile && user.sellerApplication?.status === "pending") {
            return res.status(409).json({
                success: false,
                message: "Your existing seller application is already awaiting review."
            });
        }
        if (!sellerProfile && user.role === "user" &&
            user.sellerApplication?.status !== "rejected") {
            return res.status(404).json({
                success: false,
                message: "Complete seller onboarding before updating your profile."
            });
        }

        if (!sellerProfile) {
            const approvedApplication = user.sellerApplication;
            const legacyIsComplete = approvedApplication?.status === "approved" &&
                typeof approvedApplication.businessName === "string" &&
                approvedApplication.businessName.trim().length >= 2 &&
                typeof approvedApplication.address === "string" &&
                approvedApplication.address.trim().length >= 5 &&
                typeof approvedApplication.location === "string" &&
                approvedApplication.location.trim().length >= 2 &&
                normalizePhone(approvedApplication.phone);
            if (user.role === "seller" && !legacyIsComplete) {
                return res.status(409).json({
                    success: false,
                    message: "Your older seller account needs support to set up a verified business profile."
                });
            }

            sellerProfile = new SellerProfile(user.role === "seller"
                ? {
                    userId: req.user.id,
                    businessName: approvedApplication.businessName.trim(),
                    sellerType: "farm",
                    farmAddress: approvedApplication.address.trim(),
                    locality: approvedApplication.location.trim(),
                    businessPhone: normalizePhone(approvedApplication.phone),
                    description: approvedApplication.description || "",
                    status: "active",
                    submittedAt: approvedApplication.reviewedAt || approvedApplication.submittedAt || new Date()
                }
                : {
                userId: req.user.id,
                status: "pending_verification",
                submittedAt: user.sellerApplication?.submittedAt || new Date()
                });
        }
        if (sellerProfile.status === "rejected") {
            sellerProfile.status = "pending_verification";
            sellerProfile.submittedAt = new Date();
            sellerProfile.reviewedAt = null;
            sellerProfile.reviewedBy = null;
        }
        const { reviewRequired } = applySellerProfileChanges(sellerProfile, parsed.data);
        await sellerProfile.save();

        return res.status(200).json({
            success: true,
            message: reviewRequired
                ? "Sensitive business changes were sent for review. Your current approved details remain in use until a reviewer decides."
                : sellerProfile.status === "pending_verification"
                    ? "Seller details saved. Seller access remains unavailable until verification."
                    : "Seller profile updated.",
            data: {
                status: sellerProfile.status,
                sellerProfile
            }
        });
    } catch (error) {
        if (error.code === 11000) {
            return res.status(409).json({
                success: false,
                message: "A seller profile already exists for this account."
            });
        }
        if (error.name === "ValidationError") return validationError(res, error.message);
        console.error("Seller profile update failed:", error);
        return res.status(500).json({
            success: false,
            message: "Unable to update your seller profile right now."
        });
    }
};
