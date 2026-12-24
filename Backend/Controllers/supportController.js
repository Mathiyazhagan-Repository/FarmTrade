import mongoose from "mongoose";
import SupportRequest from "../Models/SupportRequest.js";
import supportFaqs, { supportFaqCategories } from "../Utils/supportFaqs.js";

const supportCategories = ["account", "buying", "selling", "listing", "payment", "safety", "other"];
const supportStatuses = ["open", "in_review", "answered", "resolved", "closed"];
const maximumPageSize = 50;

const sendError = (res, status, message) => res.status(status).json({
    success: false,
    message
});

const getPagination = (query) => {
    const page = Number(query.page ?? 1);
    const limit = Number(query.limit ?? 20);
    if (!Number.isInteger(page) || page < 1 || !Number.isInteger(limit) || limit < 1 || limit > maximumPageSize) {
        return { error: `Page must be positive and limit must be between 1 and ${maximumPageSize}.` };
    }
    return { page, limit };
};

const serializeSupportRequest = (request) => ({
    id: request._id.toString(),
    subject: request.subject,
    category: request.category,
    description: request.description,
    status: request.status,
    createdAt: request.createdAt,
    updatedAt: request.updatedAt,
    responses: (request.responses || []).map((response) => ({
        message: response.message,
        createdAt: response.createdAt
    }))
});

const serializeAdminSupportRequest = (request) => ({
    ...serializeSupportRequest(request),
    requester: request.user
        ? {
            name: request.user.name,
            email: request.user.email,
            role: request.user.role
        }
        : null
});

export const getSupportFAQs = (req, res) => {
    const query = typeof req.query.q === "string" ? req.query.q.trim().toLowerCase() : "";
    const category = typeof req.query.category === "string" ? req.query.category : "all";
    if (query.length > 100) return sendError(res, 400, "Search must be 100 characters or fewer.");
    if (category !== "all" && !supportFaqCategories.some((entry) => entry.id === category)) {
        return sendError(res, 400, "Choose a valid help category.");
    }

    const faqs = supportFaqs.filter((faq) => {
        if (category !== "all" && faq.category !== category) return false;
        if (!query) return true;
        return [faq.question, faq.answer, faq.categoryLabel, ...faq.keywords]
            .some((value) => value.toLowerCase().includes(query));
    }).map(({ keywords, ...faq }) => faq);

    return res.status(200).json({
        success: true,
        data: {
            categories: supportFaqCategories,
            faqs,
            total: faqs.length
        }
    });
};

export const createSupportRequest = async (req, res) => {
    const subject = typeof req.body?.subject === "string" ? req.body.subject.trim() : "";
    const category = typeof req.body?.category === "string" ? req.body.category : "";
    const description = typeof req.body?.description === "string" ? req.body.description.trim() : "";

    if (subject.length < 5 || subject.length > 120) {
        return sendError(res, 400, "Subject must be between 5 and 120 characters.");
    }
    if (!supportCategories.includes(category)) return sendError(res, 400, "Choose a valid support category.");
    if (description.length < 20 || description.length > 5000) {
        return sendError(res, 400, "Description must be between 20 and 5,000 characters.");
    }

    try {
        const request = await SupportRequest.create({
            user: req.user.id,
            subject,
            category,
            description
        });
        return res.status(201).json({
            success: true,
            message: "Your support request was sent.",
            data: { request: serializeSupportRequest(request) }
        });
    } catch (error) {
        if (error instanceof mongoose.Error.ValidationError) {
            return sendError(res, 400, error.message);
        }
        console.error("Support request could not be created:", error);
        return sendError(res, 500, "Your support request could not be sent right now.");
    }
};

export const getMySupportRequests = async (req, res) => {
    const pagination = getPagination(req.query);
    if (pagination.error) return sendError(res, 400, pagination.error);

    try {
        const filter = { user: req.user.id };
        const [requests, total] = await Promise.all([
            SupportRequest.find(filter)
                .sort({ createdAt: -1, _id: -1 })
                .skip((pagination.page - 1) * pagination.limit)
                .limit(pagination.limit)
                .lean(),
            SupportRequest.countDocuments(filter)
        ]);
        return res.status(200).json({
            success: true,
            data: {
                requests: requests.map(serializeSupportRequest),
                page: pagination.page,
                limit: pagination.limit,
                total,
                pages: Math.ceil(total / pagination.limit)
            }
        });
    } catch (error) {
        console.error("Your support requests could not be loaded:", error);
        return sendError(res, 500, "Your support requests could not be loaded right now.");
    }
};

export const getSupportRequest = async (req, res) => {
    if (!mongoose.isValidObjectId(req.params.id)) return sendError(res, 400, "Support request ID is invalid.");
    try {
        const request = await SupportRequest.findOne({
            _id: req.params.id,
            user: req.user.id
        }).lean();
        if (!request) return sendError(res, 404, "Support request not found.");
        return res.status(200).json({
            success: true,
            data: { request: serializeSupportRequest(request) }
        });
    } catch (error) {
        console.error("Support request details could not be loaded:", error);
        return sendError(res, 500, "Support request details could not be loaded right now.");
    }
};

export const getAdminSupportRequests = async (_req, res) => {
    try {
        const requests = await SupportRequest.find()
            .populate("user", "name email role")
            .sort({ createdAt: -1, _id: -1 })
            .limit(100)
            .lean();
        return res.status(200).json({
            success: true,
            data: requests.map(serializeAdminSupportRequest)
        });
    } catch (error) {
        console.error("Admin support requests could not be loaded:", error);
        return sendError(res, 500, "Support requests could not be loaded right now.");
    }
};

export const updateSupportRequestStatus = async (req, res) => {
    if (!mongoose.isValidObjectId(req.params.id)) return sendError(res, 400, "Support request ID is invalid.");
    if (!supportStatuses.includes(req.body?.status)) return sendError(res, 400, "Choose a valid support status.");
    try {
        const request = await SupportRequest.findByIdAndUpdate(
            req.params.id,
            { $set: { status: req.body.status } },
            { new: true, runValidators: true }
        ).populate("user", "name email role");
        if (!request) return sendError(res, 404, "Support request not found.");
        return res.status(200).json({
            success: true,
            message: "Support request status updated.",
            data: { request: serializeAdminSupportRequest(request) }
        });
    } catch (error) {
        if (error instanceof mongoose.Error.ValidationError) return sendError(res, 400, error.message);
        console.error("Support request status could not be updated:", error);
        return sendError(res, 500, "Support request status could not be updated right now.");
    }
};

export const addSupportResponse = async (req, res) => {
    if (!mongoose.isValidObjectId(req.params.id)) return sendError(res, 400, "Support request ID is invalid.");
    const message = typeof req.body?.message === "string" ? req.body.message.trim() : "";
    if (message.length < 5 || message.length > 2000) {
        return sendError(res, 400, "Response must be between 5 and 2,000 characters.");
    }

    try {
        const request = await SupportRequest.findById(req.params.id);
        if (!request) return sendError(res, 404, "Support request not found.");
        request.responses.push({ admin: req.user.id, message });
        request.status = "answered";
        await request.save();
        await request.populate("user", "name email role");
        return res.status(201).json({
            success: true,
            message: "Your response was added.",
            data: { request: serializeAdminSupportRequest(request) }
        });
    } catch (error) {
        if (error instanceof mongoose.Error.ValidationError) return sendError(res, 400, error.message);
        console.error("Support response could not be added:", error);
        return sendError(res, 500, "Your response could not be added right now.");
    }
};
