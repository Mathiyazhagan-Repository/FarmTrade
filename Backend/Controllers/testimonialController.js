import mongoose from "mongoose";
import Testimonial from "../Models/Testimonial.js";

export const getTestimonials = async (req, res) => {
    try {
        const testimonials = await Testimonial.find({ approved: true })
            .sort({ createdAt: -1 })
            .limit(6)
            .lean();
        return res.status(200).json({
            success: true,
            count: testimonials.length,
            data: testimonials
        });
    } catch (error) {
        console.error("Testimonial retrieval failed:", error);
        return res.status(500).json({
            success: false,
            message: "Unable to load customer stories right now."
        });
    }
};

export const getAllTestimonials = async (req, res) => {
    try {
        const testimonials = await Testimonial.find()
            .sort({ createdAt: -1 })
            .limit(100)
            .lean();
        return res.status(200).json({
            success: true,
            count: testimonials.length,
            data: testimonials
        });
    } catch (error) {
        console.error("Testimonial management retrieval failed:", error);
        return res.status(500).json({
            success: false,
            message: "Unable to load customer stories right now."
        });
    }
};

export const createTestimonial = async (req, res) => {
    const { name, role, location, quote } = req.body || {};
    if (typeof name !== "string" || name.trim().length < 2 || name.trim().length > 80) {
        return res.status(400).json({ success: false, message: "Enter a valid display name." });
    }
    if (!["buyer", "seller"].includes(role)) {
        return res.status(400).json({ success: false, message: "Choose buyer or seller." });
    }
    if (typeof quote !== "string" || quote.trim().length < 20 || quote.trim().length > 500) {
        return res.status(400).json({ success: false, message: "Story must be between 20 and 500 characters." });
    }
    if (location !== undefined && (typeof location !== "string" || location.trim().length > 120)) {
        return res.status(400).json({ success: false, message: "Location must be 120 characters or fewer." });
    }

    try {
        const testimonial = await Testimonial.create({
            name: name.trim(),
            role,
            location: location?.trim() || "",
            quote: quote.trim(),
            approved: req.body.approved === true
        });
        return res.status(201).json({
            success: true,
            message: testimonial.approved ? "Customer story published." : "Customer story saved for review.",
            data: testimonial
        });
    } catch (error) {
        if (error.name === "ValidationError") {
            return res.status(400).json({ success: false, message: error.message });
        }
        console.error("Testimonial creation failed:", error);
        return res.status(500).json({
            success: false,
            message: "Unable to save this customer story right now."
        });
    }
};

export const updateTestimonial = async (req, res) => {
    if (!mongoose.isValidObjectId(req.params.id)) {
        return res.status(400).json({ success: false, message: "Customer story ID is invalid." });
    }
    if (typeof req.body?.approved !== "boolean") {
        return res.status(400).json({ success: false, message: "Approved must be true or false." });
    }

    try {
        const testimonial = await Testimonial.findByIdAndUpdate(
            req.params.id,
            { $set: { approved: req.body.approved } },
            { new: true, runValidators: true }
        );
        if (!testimonial) {
            return res.status(404).json({ success: false, message: "Customer story not found." });
        }
        return res.status(200).json({
            success: true,
            message: req.body.approved ? "Customer story published." : "Customer story hidden.",
            data: testimonial
        });
    } catch (error) {
        console.error("Customer story update failed:", error);
        return res.status(500).json({
            success: false,
            message: "Unable to update this customer story right now."
        });
    }
};
