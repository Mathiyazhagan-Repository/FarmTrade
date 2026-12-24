import mongoose from "mongoose";
import Animal from "../Models/Animal.js";
import ContactInquiry from "../Models/ContactInquiry.js";
import ListingReport from "../Models/ListingReport.js";
import PurchaseRequest from "../Models/PurchaseRequest.js";
import SupportRequest from "../Models/SupportRequest.js";
import User from "../Models/User.js";
import { createEnquiry } from "./enquiryController.js";
import { withPublicVisibility } from "../Utils/marketplaceQuery.js";
import { isValidEmail, isValidName, normalizeEmail, normalizePhone } from "../Utils/userValidation.js";

const validationError = (res, message) =>
    res.status(400).json({ success: false, message });

export const createContactInquiry = async (req, res) => {
    const body = req.body || {};
    const name = typeof body.name === "string" ? body.name.trim() : "";
    const email = normalizeEmail(body.email);
    const message = typeof body.message === "string" ? body.message.trim() : "";
    const type = body.type === "seller" ? "seller" : "support";
    const phone = body.phone ? normalizePhone(body.phone) : "";

    if (!isValidName(name)) return validationError(res, "Enter a name between 2 and 80 characters.");
    if (!isValidEmail(email)) return validationError(res, "Enter a valid email address.");
    if (!message || message.length < 10 || message.length > 2000) {
        return validationError(res, "Message must be between 10 and 2,000 characters.");
    }
    if (body.phone && !phone) return validationError(res, "Enter a valid Indian mobile number.");

    try {
        let sellerId = null;
        let animalId = null;
        if (type === "seller") {
            if (!mongoose.isValidObjectId(body.seller)) {
                return validationError(res, "Choose a valid seller.");
            }
            const seller = await User.findOne({
                _id: body.seller,
                role: "seller",
                "sellerApplication.status": "approved"
            }).select("_id");
            if (!seller) {
                return res.status(404).json({ success: false, message: "Seller not found." });
            }
            sellerId = seller._id;

            if (body.animal) {
                if (!mongoose.isValidObjectId(body.animal)) {
                    return validationError(res, "Listing ID is invalid.");
                }
                const animal = await Animal.findOne(withPublicVisibility({
                    _id: body.animal,
                    seller: sellerId,
                    availability: "available"
                })).select("_id");
                if (!animal) {
                    return res.status(404).json({
                        success: false,
                        message: "This seller listing is no longer available."
                    });
                }
                animalId = animal._id;
            }
        }

        const inquiry = await ContactInquiry.create({
            type,
            name,
            email,
            phone: phone || "",
            message,
            seller: sellerId,
            animal: animalId
        });
        return res.status(201).json({
            success: true,
            message: "Your message has been sent to the FarmTrade review team.",
            data: { id: inquiry._id }
        });
    } catch (error) {
        if (error.name === "ValidationError") return validationError(res, error.message);
        console.error("Contact inquiry processing failed:", error);
        return res.status(500).json({
            success: false,
            message: "Unable to send your message right now."
        });
    }
};

export const createPurchaseRequest = createEnquiry;

export const createListingReport = async (req, res) => {
    if (!mongoose.isValidObjectId(req.params.animalId)) {
        return validationError(res, "Listing ID is invalid.");
    }
    const reason = typeof req.body?.reason === "string" ? req.body.reason : "";
    const details = typeof req.body?.details === "string" ? req.body.details.trim() : "";
    const allowedReasons = ["misleading", "sold", "inappropriate", "duplicate", "other"];
    if (!allowedReasons.includes(reason)) return validationError(res, "Choose a valid report reason.");
    if (details.length > 1000) return validationError(res, "Details must be 1,000 characters or fewer.");

    try {
        const animal = await Animal.findById(req.params.animalId).select("_id seller");
        if (!animal) {
            return res.status(404).json({ success: false, message: "Listing not found." });
        }
        if (animal.seller?.toString() === req.user.id) {
            return res.status(403).json({ success: false, message: "You cannot report your own listing." });
        }

        const report = await ListingReport.create({
            animal: animal._id,
            reporter: req.user.id,
            reason,
            details
        });
        return res.status(201).json({
            success: true,
            message: "Thanks for reporting this listing. Our team will review it.",
            data: { id: report._id }
        });
    } catch (error) {
        console.error("Listing report creation failed:", error);
        return res.status(500).json({
            success: false,
            message: "Unable to report this listing right now."
        });
    }
};

export const getMarketplaceInbox = async (req, res) => {
    const limit = Number(req.query.limit ?? 20);
    if (!Number.isInteger(limit) || limit < 1 || limit > 50) {
        return validationError(res, "Limit must be a whole number between 1 and 50.");
    }

    try {
        const [inquiries, purchaseRequests, reports] = await Promise.all([
            ContactInquiry.find().sort({ createdAt: -1 }).limit(limit)
                .populate("seller", "name email")
                .populate("animal", "title category price"),
            PurchaseRequest.find().sort({ createdAt: -1 }).limit(limit)
                .populate("seller", "name email")
                .populate("buyer", "name email phone")
                .populate("animal", "title category price"),
            ListingReport.find().sort({ createdAt: -1 }).limit(limit)
                .populate("reporter", "name email")
                .populate("animal", "title category price")
        ]);
        const adminPurchaseRequests = purchaseRequests.map((item) => {
            const data = item.toObject();
            return {
                ...data,
                reviewStatus: data.reviewStatus || (
                    ["new", "in_review", "closed"].includes(data.status) ? data.status : "new"
                )
            };
        });
        return res.status(200).json({
            success: true,
            data: { inquiries, purchaseRequests: adminPurchaseRequests, reports }
        });
    } catch (error) {
        console.error("Marketplace inbox retrieval failed:", error);
        return res.status(500).json({
            success: false,
            message: "Unable to load marketplace reports right now."
        });
    }
};

export const getMarketplaceInboxNotifications = async (_req, res) => {
    const pendingStatuses = ["new", "in_review"];

    try {
        const pendingFilter = { status: { $in: pendingStatuses } };
        const purchaseReviewFilter = {
            $or: [
                { reviewStatus: { $in: pendingStatuses } },
                { reviewStatus: { $exists: false }, status: { $in: pendingStatuses } }
            ]
        };
        const supportPendingFilter = { status: { $in: ["open", "in_review"] } };
        const [inquiryCount, purchaseRequestCount, reportCount, supportRequestCount, inquiries, purchaseRequests, reports, supportRequests] = await Promise.all([
            ContactInquiry.countDocuments(pendingFilter),
            PurchaseRequest.countDocuments(purchaseReviewFilter),
            ListingReport.countDocuments(pendingFilter),
            SupportRequest.countDocuments(supportPendingFilter),
            ContactInquiry.find(pendingFilter)
                .select("type name status createdAt")
                .populate("animal", "title")
                .sort({ createdAt: -1 })
                .limit(5)
                .lean(),
            PurchaseRequest.find(purchaseReviewFilter)
                .select("status reviewStatus createdAt")
                .populate("buyer", "name")
                .populate("animal", "title")
                .sort({ createdAt: -1 })
                .limit(5)
                .lean(),
            ListingReport.find(pendingFilter)
                .select("reason status createdAt")
                .populate("reporter", "name")
                .populate("animal", "title")
                .sort({ createdAt: -1 })
                .limit(5)
                .lean(),
            SupportRequest.find(supportPendingFilter)
                .select("subject status createdAt")
                .populate("user", "name")
                .sort({ createdAt: -1 })
                .limit(5)
                .lean()
        ]);
        const recent = [
            ...inquiries.map((item) => ({
                id: item._id,
                type: "inquiry",
                label: item.type === "seller" ? "Seller message" : "Support message",
                title: item.animal?.title || "FarmTrade message",
                from: item.name,
                createdAt: item.createdAt
            })),
            ...purchaseRequests.map((item) => ({
                id: item._id,
                type: "purchase",
                label: "Buyer enquiry",
                title: item.animal?.title || "Livestock listing",
                from: item.buyer?.name || "Buyer",
                createdAt: item.createdAt
            })),
            ...reports.map((item) => ({
                id: item._id,
                type: "report",
                label: "Listing report",
                title: item.animal?.title || "Livestock listing",
                from: item.reporter?.name || "Buyer",
                createdAt: item.createdAt
            })),
            ...supportRequests.map((item) => ({
                id: item._id,
                type: "support",
                label: "Support request",
                title: item.subject,
                from: item.user?.name || "FarmTrade user",
                createdAt: item.createdAt
            }))
        ]
            .sort((first, second) => new Date(second.createdAt) - new Date(first.createdAt))
            .slice(0, 5);

        return res.status(200).json({
            success: true,
            data: {
                total: inquiryCount + purchaseRequestCount + reportCount + supportRequestCount,
                counts: {
                    inquiries: inquiryCount,
                    purchaseRequests: purchaseRequestCount,
                    reports: reportCount,
                    supportRequests: supportRequestCount
                },
                recent
            }
        });
    } catch (error) {
        console.error("Marketplace inbox notifications could not be loaded:", error);
        return res.status(500).json({
            success: false,
            message: "Unable to load marketplace notifications right now."
        });
    }
};

const inboxModels = {
    inquiry: { model: ContactInquiry, statuses: ["new", "in_review", "closed"], field: "status" },
    purchase: { model: PurchaseRequest, statuses: ["new", "in_review", "closed"], field: "reviewStatus" },
    report: { model: ListingReport, statuses: ["new", "in_review", "resolved", "dismissed"], field: "status" }
};

export const updateMarketplaceInboxStatus = async (req, res) => {
    const entry = inboxModels[req.params.type];
    if (!entry) return validationError(res, "Inbox item type is invalid.");
    if (!mongoose.isValidObjectId(req.params.id)) {
        return validationError(res, "Inbox item ID is invalid.");
    }
    if (!entry.statuses.includes(req.body?.status)) {
        return validationError(res, "Choose a valid review status.");
    }

    try {
        const item = await entry.model.findByIdAndUpdate(
            req.params.id,
            { $set: { [entry.field]: req.body.status } },
            { new: true, runValidators: true }
        );
        if (!item) {
            return res.status(404).json({ success: false, message: "Inbox item not found." });
        }
        return res.status(200).json({
            success: true,
            message: "Review status updated.",
            data: item
        });
    } catch (error) {
        if (error.name === "ValidationError") return validationError(res, error.message);
        console.error("Marketplace inbox update failed:", error);
        return res.status(500).json({
            success: false,
            message: "Unable to update this review status right now."
        });
    }
};
