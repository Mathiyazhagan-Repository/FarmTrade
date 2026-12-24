import mongoose from "mongoose";
import Animal from "../Models/Animal.js";
import User from "../Models/User.js";
import { parseMarketplaceQuery } from "../Utils/marketplaceQuery.js";
import { getSellerRatingSummaries } from "../Utils/reviewRatings.js";

const sellerSelection = "name profileImage sellerApplication.businessName sellerApplication.location sellerApplication.description sellerApplication.status isFeaturedSeller createdAt";
const publicListingStatus = {
    $or: [
        { reviewStatus: "approved" },
        { reviewStatus: { $exists: false } }
    ]
};

const withListingCounts = async (sellers) => {
    if (!sellers.length) return sellers;

    const sellerIds = sellers.map((seller) => seller._id);
    const [counts, ratingSummaries] = await Promise.all([
        Animal.aggregate([
            {
                $match: {
                    seller: { $in: sellerIds },
                    availability: "available",
                    ...publicListingStatus
                }
            },
            { $group: { _id: "$seller", count: { $sum: 1 } } }
        ]),
        getSellerRatingSummaries(sellerIds)
    ]);
    const countBySeller = new Map(counts.map((entry) => [entry._id.toString(), entry.count]));

    return sellers.map((seller) => ({
        ...seller,
        listingCount: countBySeller.get(seller._id.toString()) || 0,
        rating: ratingSummaries.get(seller._id.toString())?.averageRating ?? null,
        reviewCount: ratingSummaries.get(seller._id.toString())?.reviewCount || 0
    }));
};

const sendQueryError = (res, error) =>
    res.status(400).json({ success: false, message: error });

export const getSellers = async (req, res) => {
    const parsed = parseMarketplaceQuery({
        page: req.query.page,
        limit: req.query.limit || 24
    });
    if (parsed.error) return sendQueryError(res, parsed.error);

    try {
        const filter = { role: "seller", "sellerApplication.status": "approved" };
        const [sellers, total] = await Promise.all([
            User.find(filter)
                .select(sellerSelection)
                .sort({ createdAt: -1 })
                .skip((parsed.page - 1) * parsed.limit)
                .limit(parsed.limit)
                .lean(),
            User.countDocuments(filter)
        ]);
        const data = await withListingCounts(sellers);
        return res.status(200).json({
            success: true,
            count: total,
            total,
            page: parsed.page,
            pages: Math.ceil(total / parsed.limit),
            limit: parsed.limit,
            data
        });
    } catch (error) {
        console.error("Seller listing retrieval failed:", error);
        return res.status(500).json({
            success: false,
            message: "Unable to load sellers right now."
        });
    }
};

export const getFeaturedSellers = async (req, res) => {
    const parsed = parseMarketplaceQuery({
        page: req.query.page,
        limit: req.query.limit || 6
    });
    if (parsed.error) return sendQueryError(res, parsed.error);

    try {
        const filter = {
            role: "seller",
            "sellerApplication.status": "approved",
            isFeaturedSeller: true
        };
        const [sellers, total] = await Promise.all([
            User.find(filter)
                .select(sellerSelection)
                .sort({ createdAt: -1 })
                .skip((parsed.page - 1) * parsed.limit)
                .limit(parsed.limit)
                .lean(),
            User.countDocuments(filter)
        ]);
        const data = await withListingCounts(sellers);
        return res.status(200).json({
            success: true,
            count: total,
            total,
            page: parsed.page,
            pages: Math.ceil(total / parsed.limit),
            limit: parsed.limit,
            data
        });
    } catch (error) {
        console.error("Featured seller retrieval failed:", error);
        return res.status(500).json({
            success: false,
            message: "Unable to load featured sellers right now."
        });
    }
};

export const getSellerProfile = async (req, res) => {
    if (!mongoose.isValidObjectId(req.params.id)) {
        return res.status(400).json({ success: false, message: "Seller ID is invalid." });
    }
    const parsed = parseMarketplaceQuery({ ...req.query, limit: req.query.limit || 12 });
    if (parsed.error) return sendQueryError(res, parsed.error);

    try {
        const seller = await User.findOne({
            _id: req.params.id,
            role: "seller",
            "sellerApplication.status": "approved"
        }).select(sellerSelection).lean();
        if (!seller) {
            return res.status(404).json({ success: false, message: "Seller not found." });
        }

        const filter = {
            $and: [
                parsed.filter,
                { seller: seller._id },
                publicListingStatus
            ]
        };
        const [listings, total] = await Promise.all([
            Animal.find(filter)
                .populate("seller", sellerSelection)
                .sort(parsed.sort)
                .skip((parsed.page - 1) * parsed.limit)
                .limit(parsed.limit)
                .lean(),
            Animal.countDocuments(filter)
        ]);
        const [sellerWithCounts] = await withListingCounts([seller]);

        return res.status(200).json({
            success: true,
            data: {
                seller: sellerWithCounts,
                listings,
                pagination: {
                    total,
                    page: parsed.page,
                    pages: Math.ceil(total / parsed.limit),
                    limit: parsed.limit
                }
            }
        });
    } catch (error) {
        console.error("Seller profile retrieval failed:", error);
        return res.status(500).json({
            success: false,
            message: "Unable to load this seller right now."
        });
    }
};

export const setSellerFeatured = async (req, res) => {
    if (!mongoose.isValidObjectId(req.params.id)) {
        return res.status(400).json({ success: false, message: "Seller ID is invalid." });
    }
    if (typeof req.body?.featured !== "boolean") {
        return res.status(400).json({ success: false, message: "Featured must be true or false." });
    }

    try {
        const seller = await User.findOneAndUpdate(
            {
                _id: req.params.id,
                role: "seller",
                "sellerApplication.status": "approved"
            },
            { $set: { isFeaturedSeller: req.body.featured } },
            { new: true }
        ).select(sellerSelection);

        if (!seller) {
            return res.status(404).json({ success: false, message: "Approved seller not found." });
        }
        return res.status(200).json({
            success: true,
            message: req.body.featured ? "Seller featured." : "Seller removed from featured sellers.",
            data: seller
        });
    } catch (error) {
        console.error("Seller feature update failed:", error);
        return res.status(500).json({
            success: false,
            message: "Unable to update featured seller status right now."
        });
    }
};
