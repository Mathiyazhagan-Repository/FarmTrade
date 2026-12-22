import { createHash, randomBytes, randomUUID } from "node:crypto";
import bcrypt from "bcryptjs";
import jwt from "jsonwebtoken";
import AuthSession from "../Models/AuthSession.js";
import PasswordResetToken from "../Models/PasswordResetToken.js";
import SellerProfile from "../Models/SellerProfile.js";
import User from "../Models/User.js";
import { isPasswordResetEmailConfigured, sendPasswordResetEmail } from "../Services/passwordResetEmail.js";
import {
    isStrongPassword,
    isValidEmail,
    isValidName,
    normalizeEmail,
    normalizePhone
} from "../Utils/userValidation.js";

const sessionDurationMs = 24 * 60 * 60 * 1000;

const publicUser = (user) => ({
    id: user._id,
    name: user.name,
    email: user.email,
    phone: user.phone,
    profileImage: user.profileImage,
    role: user.role,
    sellerApplication: user.sellerApplication
        ? {
            businessName: user.sellerApplication.businessName,
            phone: user.sellerApplication.phone,
            location: user.sellerApplication.location,
            address: user.sellerApplication.address,
            description: user.sellerApplication.description,
            status: user.sellerApplication.status,
            submittedAt: user.sellerApplication.submittedAt,
            reviewedAt: user.sellerApplication.reviewedAt
        }
        : null,
    createdAt: user.createdAt
});

const validationError = (res, message) =>
    res.status(400).json({ success: false, message });

export const register = async (req, res) => {
    const body = req.body || {};
    const name = typeof body.name === "string" ? body.name.trim() : "";
    const email = normalizeEmail(body.email);
    const phone = normalizePhone(body.phone);
    const { password } = body;

    if (body.termsAccepted !== true) {
        return validationError(res, "Accept the terms and privacy policy to create your account.");
    }
    if (!isValidName(name)) {
        return validationError(res, "Enter a name between 2 and 80 characters.");
    }
    if (!isValidEmail(email)) {
        return validationError(res, "Enter a valid email address.");
    }
    if (!phone) {
        return validationError(res, "Enter a valid Indian mobile number.");
    }
    if (!isStrongPassword(password)) {
        return validationError(res, "Use 8–72 characters with at least one letter and one number.");
    }

    try {
        const existingUser = await User.findOne({ email });
        if (existingUser) {
            return res.status(409).json({
                success: false,
                message: "An account with this email already exists."
            });
        }

        const hashedPassword = await bcrypt.hash(password, 12);
        const user = await User.create({
            name,
            email,
            phone,
            password: hashedPassword,
            termsAcceptedAt: new Date()
        });

        return res.status(201).json({
            success: true,
            message: "Account created. You can now sign in.",
            data: { id: user._id, role: user.role }
        });
    } catch (error) {
        if (error.code === 11000) {
            return res.status(409).json({
                success: false,
                message: "An account with this email already exists."
            });
        }
        console.error("Account registration failed:", error);
        return res.status(500).json({
            success: false,
            message: "Unable to create your account right now."
        });
    }
};

export const login = async (req, res) => {
    const body = req.body || {};
    const email = normalizeEmail(body.email);
    const { password } = body;

    if (!isValidEmail(email) || typeof password !== "string" || password.length === 0) {
        return validationError(res, "Enter a valid email and password.");
    }

    try {
        const user = await User.findOne({ email });
        const passwordMatches = user && await bcrypt.compare(password, user.password);

        if (!passwordMatches) {
            return res.status(401).json({
                success: false,
                message: "Email or password is incorrect."
            });
        }

        if (user.role === "user" && user.isActive === false) {
            return res.status(403).json({
                success: false,
                message: "This account is deactivated. Contact FarmTrade support to restore access."
            });
        }

        if (!process.env.JWT_SECRET) {
            throw new Error("JWT_SECRET is not configured.");
        }

        const tokenId = randomUUID();
        const expiresAt = new Date(Date.now() + sessionDurationMs);
        const userId = user._id.toString();
        const token = jwt.sign(
            { sub: userId, jti: tokenId },
            process.env.JWT_SECRET,
            { expiresIn: "1d" }
        );

        await AuthSession.create({ userId, tokenId, expiresAt });

        return res.status(200).json({
            success: true,
            message: "Sign in successful.",
            token,
            expiresAt: expiresAt.toISOString(),
            data: publicUser(user)
        });
    } catch (error) {
        console.error("Account sign in failed:", error);
        return res.status(500).json({
            success: false,
            message: "Unable to sign in right now."
        });
    }
};

const passwordResetTokenHash = (token) => createHash("sha256").update(token).digest("hex");
const passwordResetTokenDurationMs = 60 * 60 * 1000;
const passwordResetRequestMessage = "If an account exists for that email, a password reset link will be sent.";

export const forgotPassword = async (req, res) => {
    const email = normalizeEmail(req.body?.email);
    if (!isValidEmail(email)) {
        return validationError(res, "Enter a valid email address.");
    }
    if (!isPasswordResetEmailConfigured()) {
        return res.status(503).json({
            success: false,
            message: "Password recovery is unavailable until email delivery is configured."
        });
    }

    try {
        const user = await User.findOne({ email }).select("_id email");
        if (!user) {
            return res.status(200).json({
                success: true,
                message: passwordResetRequestMessage
            });
        }

        const token = randomBytes(32).toString("hex");
        const tokenHash = passwordResetTokenHash(token);
        const now = new Date();
        const expiresAt = new Date(now.getTime() + passwordResetTokenDurationMs);
        await PasswordResetToken.findOneAndUpdate(
            { user: user._id },
            { $set: { tokenHash, expiresAt, createdAt: now } },
            { upsert: true, new: true, runValidators: true, setDefaultsOnInsert: true }
        );

        const frontendUrl = new URL(process.env.FRONTEND_URL);
        frontendUrl.pathname = "/reset-password";
        frontendUrl.search = "";
        frontendUrl.hash = `token=${token}`;

        try {
            await sendPasswordResetEmail({ email: user.email, resetUrl: frontendUrl.toString() });
        } catch {
            console.error("Password reset email delivery failed.");
            try {
                await PasswordResetToken.deleteOne({ user: user._id, tokenHash });
            } catch (cleanupError) {
                console.error("Unable to remove the undelivered password reset token:", cleanupError);
            }
        }

        return res.status(200).json({
            success: true,
            message: passwordResetRequestMessage
        });
    } catch (error) {
        console.error("Password reset request failed:", error);
        return res.status(500).json({
            success: false,
            message: "Unable to process the password reset request right now."
        });
    }
};

export const resetPassword = async (req, res) => {
    const { token, newPassword } = req.body || {};
    if (typeof token !== "string" || !/^[\da-f]{64}$/i.test(token)) {
        return validationError(res, "This password reset link is invalid or has expired.");
    }
    if (!isStrongPassword(newPassword)) {
        return validationError(res, "Use 8–72 characters with at least one letter and one number.");
    }

    try {
        const resetRecord = await PasswordResetToken.findOneAndDelete({
            tokenHash: passwordResetTokenHash(token),
            expiresAt: { $gt: new Date() }
        });
        if (!resetRecord) {
            return res.status(400).json({
                success: false,
                message: "This password reset link is invalid or has expired."
            });
        }

        const user = await User.findById(resetRecord.user);
        if (!user) {
            return res.status(400).json({
                success: false,
                message: "This password reset link is invalid or has expired."
            });
        }

        user.password = await bcrypt.hash(newPassword, 12);
        await user.save();
        await AuthSession.updateMany(
            { userId: user._id, revokedAt: null },
            { $set: { revokedAt: new Date() } }
        );

        return res.status(200).json({
            success: true,
            message: "Password reset. Sign in with your new password."
        });
    } catch (error) {
        console.error("Password reset failed:", error);
        return res.status(500).json({
            success: false,
            message: "Unable to reset your password right now."
        });
    }
};

export const getMe = async (req, res) => {
    try {
        const user = await User.findById(req.user.id);
        if (!user) {
            return res.status(404).json({
                success: false,
                message: "Account not found."
            });
        }

        return res.status(200).json({ success: true, data: publicUser(user) });
    } catch (error) {
        console.error("Profile retrieval failed:", error);
        return res.status(500).json({
            success: false,
            message: "Unable to load your profile right now."
        });
    }
};

export const updateMe = async (req, res) => {
    const body = req.body || {};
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
            return res.status(404).json({
                success: false,
                message: "Account not found."
            });
        }

        user.name = name;
        user.phone = phone;
        await user.save();

        return res.status(200).json({
            success: true,
            message: "Profile updated.",
            data: publicUser(user)
        });
    } catch (error) {
        console.error("Profile update failed:", error);
        return res.status(500).json({
            success: false,
            message: "Unable to update your profile right now."
        });
    }
};

export const updateProfileImage = async (req, res) => {
    if (!req.file) {
        return validationError(res, "Choose an image to upload.");
    }

    try {
        const user = await User.findById(req.user.id);
        if (!user) {
            return res.status(404).json({
                success: false,
                message: "Account not found."
            });
        }

        user.profileImage = `/uploads/${req.file.filename}`;
        await user.save();

        return res.status(200).json({
            success: true,
            message: "Profile photo updated.",
            data: publicUser(user)
        });
    } catch (error) {
        console.error("Profile image update failed:", error);
        return res.status(500).json({
            success: false,
            message: "Unable to update your profile photo right now."
        });
    }
};

export const changePassword = async (req, res) => {
    const { currentPassword, newPassword } = req.body || {};
    if (typeof currentPassword !== "string" || !currentPassword) {
        return validationError(res, "Enter your current password.");
    }
    if (!isStrongPassword(newPassword)) {
        return validationError(res, "Use 8–72 characters with at least one letter and one number.");
    }
    if (currentPassword === newPassword) {
        return validationError(res, "Choose a new password different from your current one.");
    }

    try {
        const user = await User.findById(req.user.id);
        if (!user) {
            return res.status(404).json({
                success: false,
                message: "Account not found."
            });
        }

        const passwordMatches = await bcrypt.compare(currentPassword, user.password);
        if (!passwordMatches) {
            return res.status(401).json({
                success: false,
                message: "Current password is incorrect."
            });
        }

        user.password = await bcrypt.hash(newPassword, 12);
        await user.save();
        await AuthSession.updateMany(
            { userId: user._id, tokenId: { $ne: req.user.sessionId }, revokedAt: null },
            { $set: { revokedAt: new Date() } }
        );

        return res.status(200).json({
            success: true,
            message: "Password changed. Other active sessions have been signed out."
        });
    } catch (error) {
        console.error("Password update failed:", error);
        return res.status(500).json({
            success: false,
            message: "Unable to change your password right now."
        });
    }
};

export const logout = async (req, res) => {
    try {
        await AuthSession.updateOne(
            { userId: req.user.id, tokenId: req.user.sessionId, revokedAt: null },
            { $set: { revokedAt: new Date() } }
        );
        return res.status(200).json({ success: true, message: "Signed out." });
    } catch (error) {
        console.error("Session revocation failed:", error);
        return res.status(500).json({
            success: false,
            message: "Unable to end your server session right now."
        });
    }
};

export const submitSellerApplication = async (req, res) => {
    const body = req.body || {};
    const businessName = typeof body.businessName === "string" ? body.businessName.trim() : "";
    const phone = normalizePhone(body.phone);
    const location = typeof body.location === "string" ? body.location.trim() : "";
    const address = typeof body.address === "string" ? body.address.trim() : "";
    const description = typeof body.description === "string" ? body.description.trim() : "";

    if (businessName.length < 2 || businessName.length > 100) {
        return validationError(res, "Enter a business name between 2 and 100 characters.");
    }
    if (!phone) return validationError(res, "Enter a valid Indian mobile number.");
    if (location.length < 2 || location.length > 120) {
        return validationError(res, "Enter a location between 2 and 120 characters.");
    }
    if (address.length < 5 || address.length > 300) {
        return validationError(res, "Enter an address between 5 and 300 characters.");
    }
    if (description.length > 1000) {
        return validationError(res, "Keep the business description under 1,000 characters.");
    }

    try {
        const user = await User.findById(req.user.id);
        if (!user) {
            return res.status(404).json({
                success: false,
                message: "Account not found."
            });
        }
        if (user.role === "admin" || user.role === "seller") {
            return res.status(409).json({
                success: false,
                message: "This account cannot submit a seller application."
            });
        }
        if (user.sellerApplication?.status === "pending") {
            return res.status(409).json({
                success: false,
                message: "Your seller application is already awaiting review."
            });
        }
        const existingSellerProfile = await SellerProfile.findOne({ userId: user._id }).select("_id");
        if (existingSellerProfile) {
            return res.status(409).json({
                success: false,
                message: "A seller profile already exists for this account."
            });
        }

        user.sellerApplication = {
            businessName,
            phone,
            location,
            address,
            description,
            status: "pending",
            submittedAt: new Date()
        };
        await user.save();

        return res.status(201).json({
            success: true,
            message: "Seller application submitted for review.",
            data: { sellerApplication: user.sellerApplication }
        });
    } catch (error) {
        console.error("Seller application submission failed:", error);
        return res.status(500).json({
            success: false,
            message: "Unable to submit your seller application right now."
        });
    }
};

export const getSellerApplications = async (req, res) => {
    try {
        const [legacyApplications, sellerProfiles] = await Promise.all([
            User.find({ "sellerApplication.status": "pending" })
                .select("name email phone sellerApplication")
                .sort({ "sellerApplication.submittedAt": 1 })
                .lean(),
            SellerProfile.find({
                $or: [
                    { status: "pending_verification" },
                    { businessReviewStatus: "pending" }
                ]
            })
                .populate("userId", "name email phone sellerApplication")
                .sort({ submittedAt: 1, businessReviewSubmittedAt: 1 })
                .lean()
        ]);
        const legacyIds = new Set(legacyApplications.map((application) => application._id.toString()));
        const profileApplications = sellerProfiles
            .filter((profile) => profile.userId && !legacyIds.has(profile.userId._id.toString()))
            .map((profile) => {
                const isBusinessUpdate = profile.businessReviewStatus === "pending";
                const details = isBusinessUpdate
                    ? { ...profile, ...(profile.pendingBusinessChanges || {}) }
                    : profile;
                const user = profile.userId;
                return {
                    _id: user._id,
                    name: user.name,
                    email: user.email,
                    phone: user.phone,
                    reviewType: isBusinessUpdate ? "business_update" : "onboarding",
                    sellerProfileId: profile._id,
                    sellerApplication: {
                        businessName: details.businessName,
                        phone: details.businessPhone,
                        location: [details.locality, details.district, details.state].filter(Boolean).join(", "),
                        address: details.farmAddress,
                        description: details.description || "",
                        submittedAt: isBusinessUpdate
                            ? profile.businessReviewSubmittedAt
                            : profile.submittedAt
                    },
                    currentBusiness: isBusinessUpdate
                        ? {
                            businessName: profile.businessName,
                            phone: profile.businessPhone,
                            location: [profile.locality, profile.district, profile.state]
                                .filter(Boolean)
                                .join(", "),
                            address: profile.farmAddress
                        }
                        : null
                };
            });
        const applications = [
            ...legacyApplications.map((application) => ({
                ...application,
                reviewType: "onboarding"
            })),
            ...profileApplications
        ].sort((first, second) =>
            new Date(first.sellerApplication.submittedAt || 0) -
            new Date(second.sellerApplication.submittedAt || 0)
        );

        return res.status(200).json({
            success: true,
            count: applications.length,
            data: applications
        });
    } catch (error) {
        console.error("Seller applications retrieval failed:", error);
        return res.status(500).json({
            success: false,
            message: "Unable to load seller applications right now."
        });
    }
};

export const reviewSellerApplication = async (req, res) => {
    const { decision } = req.body || {};
    if (!["approve", "reject"].includes(decision)) {
        return validationError(res, "Choose whether to approve or reject the application.");
    }

    try {
        const user = await User.findById(req.params.userId);
        if (!user) {
            return res.status(404).json({
                success: false,
                message: "Account not found."
            });
        }

        const approved = decision === "approve";
        const now = new Date();
        const sellerProfile = user.sellerApplication?.status === "pending"
            ? null
            : await SellerProfile.findOne({ userId: user._id });
        if (sellerProfile?.businessReviewStatus === "pending" &&
            sellerProfile.pendingBusinessChanges) {
            if (approved) {
                const pending = sellerProfile.pendingBusinessChanges.toObject
                    ? sellerProfile.pendingBusinessChanges.toObject()
                    : sellerProfile.pendingBusinessChanges;
                for (const field of [
                    "businessName",
                    "sellerType",
                    "farmAddress",
                    "locality",
                    "district",
                    "state",
                    "pinCode",
                    "businessPhone"
                ]) {
                    if (pending[field] !== undefined) sellerProfile[field] = pending[field];
                }
                user.sellerApplication = {
                    ...(user.sellerApplication?.toObject
                        ? user.sellerApplication.toObject()
                        : user.sellerApplication || {}),
                    businessName: sellerProfile.businessName,
                    phone: sellerProfile.businessPhone,
                    location: [
                        sellerProfile.locality,
                        sellerProfile.district,
                        sellerProfile.state
                    ].filter(Boolean).join(", "),
                    address: sellerProfile.farmAddress,
                    description: sellerProfile.description || "",
                    status: "approved"
                };
            }
            sellerProfile.pendingBusinessChanges = null;
            sellerProfile.businessReviewStatus = approved ? "approved" : "rejected";
            sellerProfile.businessReviewReviewedAt = now;
            sellerProfile.businessReviewReviewedBy = req.user.id;
            await sellerProfile.save();
            if (approved) await user.save();

            return res.status(200).json({
                success: true,
                message: approved
                    ? "Business changes approved and published."
                    : "Business changes rejected. The approved details remain in use.",
                data: {
                    id: user._id,
                    role: user.role,
                    sellerProfile
                }
            });
        }

        if (sellerProfile?.status === "pending_verification") {
            sellerProfile.status = approved ? "active" : "rejected";
            sellerProfile.reviewedAt = now;
            sellerProfile.reviewedBy = req.user.id;
            if (approved) {
                user.sellerApplication = {
                    businessName: sellerProfile.businessName,
                    phone: sellerProfile.businessPhone,
                    location: [
                        sellerProfile.locality,
                        sellerProfile.district,
                        sellerProfile.state
                    ].filter(Boolean).join(", "),
                    address: sellerProfile.farmAddress,
                    description: sellerProfile.description || "",
                    status: "approved",
                    submittedAt: sellerProfile.submittedAt,
                    reviewedAt: now,
                    reviewedBy: req.user.id
                };
                user.role = "seller";
                await user.save();
            }
            await sellerProfile.save();

            return res.status(200).json({
                success: true,
                message: approved ? "Seller profile approved." : "Seller profile rejected.",
                data: {
                    id: user._id,
                    role: user.role,
                    sellerProfile
                }
            });
        }

        if (user.sellerApplication?.status !== "pending") {
            return res.status(409).json({
                success: false,
                message: "This seller application is no longer awaiting review."
            });
        }
        user.sellerApplication.status = approved ? "approved" : "rejected";
        user.sellerApplication.reviewedAt = now;
        user.sellerApplication.reviewedBy = req.user.id;
        if (approved) user.role = "seller";
        await user.save();

        return res.status(200).json({
            success: true,
            message: approved ? "Seller application approved." : "Seller application rejected.",
            data: {
                id: user._id,
                role: user.role,
                sellerApplication: user.sellerApplication
            }
        });
    } catch (error) {
        console.error("Seller application review failed:", error);
        return res.status(500).json({
            success: false,
            message: "Unable to review this seller application right now."
        });
    }
};
