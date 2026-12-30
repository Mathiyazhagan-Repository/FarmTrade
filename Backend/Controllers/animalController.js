import mongoose from "mongoose";
import { unlink } from "node:fs/promises";
import path from "node:path";
import Animal from "../Models/Animal.js";
import Category from "../Models/Category.js";
import ContactInquiry from "../Models/ContactInquiry.js";
import ListingReport from "../Models/ListingReport.js";
import PurchaseRequest from "../Models/PurchaseRequest.js";
import User from "../Models/User.js";
import {
    isPublicAvailableListing,
    NOTIFICATION_FAILURE_MESSAGE,
    notifyFavoriteOwnersListingUnavailable,
    publishNotifications
} from "../Utils/notifications.js";
import {
    includeLegacyAvailableListings,
    parseMarketplaceQuery,
    withPublicVisibility
} from "../Utils/marketplaceQuery.js";

const sellerFields = "name profileImage sellerApplication.businessName sellerApplication.location sellerApplication.description sellerApplication.status isFeaturedSeller";
const escapeRegex = (value) => value.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
const slugifyCategory = (value) => value
    .toLowerCase()
    .trim()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-|-$/g, "");

const imageUrls = (animal) => [...new Set([
    ...(animal.images || []),
    animal.image
].filter(Boolean))];

const withSellerEnquiryCounts = async (animals) => {
    if (animals.length === 0) return animals;

    const animalIds = animals.map((animal) => animal._id);
    const [inquiryCounts, purchaseRequestCounts, reportCounts] = await Promise.all([
        ContactInquiry.aggregate([
            {
                $match: {
                    type: "seller",
                    animal: { $in: animalIds }
                }
            },
            { $group: { _id: "$animal", count: { $sum: 1 } } }
        ]),
        PurchaseRequest.aggregate([
            {
                $match: {
                    animal: { $in: animalIds }
                }
            },
            { $group: { _id: "$animal", count: { $sum: 1 } } }
        ]),
        ListingReport.aggregate([
            { $match: { animal: { $in: animalIds } } },
            { $group: { _id: "$animal", count: { $sum: 1 } } }
        ])
    ]);
    const counts = new Map();
    const reports = new Set(reportCounts.map((result) => result._id.toString()));
    for (const result of [...inquiryCounts, ...purchaseRequestCounts]) {
        const key = result._id.toString();
        counts.set(key, (counts.get(key) || 0) + result.count);
    }

    return animals.map((animal) => ({
        ...animal,
        enquiryCount: counts.get(animal._id.toString()) || 0,
        canDelete: (counts.get(animal._id.toString()) || 0) === 0 && !reports.has(animal._id.toString())
    }));
};

const localUploadPath = (url) => {
    const match = typeof url === "string"
        ? url.match(/^\/uploads\/([a-f\d-]{36}\.(?:jpg|png|webp|gif))$/i)
        : null;
    return match ? path.join(process.cwd(), "uploads", match[1]) : null;
};

const removeUnreferencedImages = async (urls, excludedId) => {
    const errors = [];
    for (const url of urls) {
        const filePath = localUploadPath(url);
        if (!filePath) continue;
        let referenced;
        try {
            referenced = await Animal.exists({
                _id: { $ne: excludedId },
                $or: [{ image: url }, { images: url }]
            });
        } catch (error) {
            errors.push(error);
            continue;
        }
        if (referenced) continue;
        try {
            await unlink(filePath);
        } catch (error) {
            if (error.code !== "ENOENT") errors.push(error);
        }
    }
    return errors;
};

const removeNewUploads = async (files) => {
    const errors = [];
    for (const file of [
        ...(files?.image || []),
        ...(files?.images || [])
    ]) {
        try {
            await unlink(file.path);
        } catch (error) {
            if (error.code !== "ENOENT") errors.push(error);
        }
    }
    return errors;
};

const cleanupWarning = (errors, operation) => {
    if (!errors.length) return undefined;
    console.error(`Listing photo cleanup failed after ${operation}:`, errors);
    return "The listing was saved, but one or more removed photos could not be cleared.";
};

const respondWithPage = (res, animals, total, page, limit) => res.status(200).json({
    success: true,
    count: total,
    total,
    page,
    pages: Math.ceil(total / limit),
    limit,
    data: animals
});

const queryAnimals = async ({ filter, sort, page, limit }) => {
    const usesTextScore = sort.score?.$meta === "textScore";
    const findQuery = usesTextScore
        ? Animal.find(filter, { score: { $meta: "textScore" } })
        : Animal.find(filter);
    const [animals, total] = await Promise.all([
        findQuery
            .populate("seller", sellerFields)
            .sort(sort)
            .skip((page - 1) * limit)
            .limit(limit)
            .lean(),
        Animal.countDocuments(filter)
    ]);

    if (usesTextScore) animals.forEach((animal) => delete animal.score);
    return { animals, total };
};

const sendQueryError = (res, error) =>
    res.status(400).json({ success: false, message: error });

const validateSeller = async (sellerId) => {
    if (!sellerId) return { seller: null };
    if (!mongoose.isValidObjectId(sellerId)) return { error: "Select a valid seller." };

    const seller = await User.findOne({
        _id: sellerId,
        role: "seller",
        "sellerApplication.status": "approved"
    }).select("_id");

    return seller ? { seller: seller._id } : { error: "Select an approved seller." };
};

const parseAnimalInput = async (body, files, { partial = false } = {}) => {
    const input = {};
    const fields = [
        "title",
        "category",
        "subcategory",
        "breed",
        "color",
        "price",
        "priceUnit",
        "quantity",
        "priceNegotiable",
        "location",
        "state",
        "district",
        "cityOrVillage",
        "pinCode",
        "pickupLocation",
        "age",
        "ageMonths",
        "gender",
        "weightKg",
        "availability",
        "description",
        "healthDetails",
        "vaccinationDetails",
        "feedingDetails",
        "additionalDetails"
    ];

    for (const field of fields) {
        if (body[field] !== undefined) input[field] = body[field];
    }

    if (!partial || body.seller !== undefined) {
        const result = await validateSeller(body.seller || null);
        if (result.error) return result;
        input.seller = result.seller;
    }

    if (!partial || body.isFeatured !== undefined) {
        if (body.isFeatured !== undefined && !["true", "false", true, false].includes(body.isFeatured)) {
            return { error: "Featured must be true or false." };
        }
        input.isFeatured = body.isFeatured === true || body.isFeatured === "true";
    }

    const categoryName = input.category;
    if (categoryName) {
        const category = await Category.findOne({
            name: new RegExp(`^${escapeRegex(categoryName)}$`, "i"),
            active: true
        }).select("name");
        if (!category) return { error: "Choose an active livestock category." };
        input.category = category.name;
    }

    const genderValues = ["male", "female", "pair", "unspecified"];
    if (input.gender && !genderValues.includes(input.gender)) {
        return { error: "Choose a valid gender." };
    }

    const availabilityValues = ["available", "reserved", "sold", "inactive"];
    if (input.availability && !availabilityValues.includes(input.availability)) {
        return { error: "Choose a valid availability status." };
    }

    if (input.priceNegotiable !== undefined) {
        if (!["true", "false", true, false].includes(input.priceNegotiable)) {
            return { error: "Price negotiation must be true or false." };
        }
        input.priceNegotiable = input.priceNegotiable === true || input.priceNegotiable === "true";
    }

    const price = Number(input.price);
    if (input.price !== undefined && (!Number.isFinite(price) || price < 1)) {
        return { error: "Enter a valid price greater than zero." };
    }
    if (input.price !== undefined) input.price = price;

    const priceUnitValues = ["animal", "pair", "kg", "lot"];
    if (input.priceUnit !== undefined && !priceUnitValues.includes(input.priceUnit)) {
        return { error: "Choose a valid price unit." };
    }

    if (input.quantity !== undefined) {
        const quantity = Number(input.quantity);
        if (!Number.isInteger(quantity) || quantity < 1 || quantity > 9999) {
            return { error: "Quantity must be a whole number between 1 and 9999." };
        }
        input.quantity = quantity;
    }

    for (const [field, maximum] of [["ageMonths", 1200], ["weightKg", 100000]]) {
        if (input[field] === "") input[field] = null;
        if (input[field] !== undefined && input[field] !== null) {
            const value = Number(input[field]);
            if (!Number.isFinite(value) || value < 0 || value > maximum) {
                return { error: `${field === "ageMonths" ? "Age" : "Weight"} must be a valid non-negative number.` };
            }
            input[field] = value;
        }
    }

    const uploadedImages = [
        ...(files?.image || []),
        ...(files?.images || [])
    ].map((file) => `/uploads/${file.filename}`);

    if (uploadedImages.length) {
        input.image = uploadedImages[0];
        input.images = uploadedImages;
    }
    if (partial && Object.keys(input).length === 0) {
        return { error: "Update at least one listing field." };
    }

    for (const field of ["title", "category", "location", "age"]) {
        if (!partial || body[field] !== undefined) {
            if (typeof input[field] !== "string" || !input[field].trim()) {
                return { error: `Enter ${field === "age" ? "the animal's age" : `a ${field}`}.` };
            }
            input[field] = input[field].trim();
        }
    }

    for (const [field, maximum] of [
        ["title", 120],
        ["category", 80],
        ["breed", 100],
        ["color", 80],
        ["location", 120],
        ["state", 80],
        ["district", 80],
        ["cityOrVillage", 100],
        ["pinCode", 6],
        ["pickupLocation", 200],
        ["subcategory", 80],
        ["age", 50],
        ["description", 2000],
        ["healthDetails", 1000],
        ["vaccinationDetails", 1000],
        ["feedingDetails", 1000],
        ["additionalDetails", 1000]
    ]) {
        if (typeof input[field] === "string") {
            input[field] = input[field].trim();
            if (input[field].length > maximum) {
                return { error: `${field} must be ${maximum} characters or fewer.` };
            }
        }
    }

    if (input.pinCode && !/^[1-9]\d{5}$/.test(input.pinCode)) {
        return { error: "Enter a valid six-digit PIN code." };
    }

    return { input };
};

export const getAnimals = async (req, res) => {
    const parsed = parseMarketplaceQuery(req.query);
    if (parsed.error) return sendQueryError(res, parsed.error);

    try {
        const { animals, total } = await queryAnimals({
            ...parsed,
            filter: withPublicVisibility(includeLegacyAvailableListings(parsed.filter))
        });
        return respondWithPage(res, animals, total, parsed.page, parsed.limit);
    } catch (error) {
        console.error("Marketplace listing retrieval failed:", error);
        return res.status(500).json({
            success: false,
            message: "Unable to load livestock listings right now."
        });
    }
};

export const getMarketplaceCategories = async (req, res) => {
    try {
        const [categoryRecords, listingCategories] = await Promise.all([
            Category.find().sort({ sortOrder: 1, name: 1 }).lean(),
            Animal.aggregate([
                {
                    $match: withPublicVisibility({
                        category: { $type: "string", $ne: "" }
                    })
                },
                {
                    $group: {
                        _id: { $toLower: { $trim: { input: "$category" } } },
                        name: { $first: { $trim: { input: "$category" } } },
                        listingCount: { $sum: 1 },
                        subcategories: {
                            $addToSet: {
                                $cond: [
                                    { $eq: [{ $type: "$subcategory" }, "string"] },
                                    { $trim: { input: "$subcategory" } },
                                    ""
                                ]
                            }
                        }
                    }
                },
                { $match: { _id: { $ne: "" } } },
                { $sort: { name: 1 } }
            ])
        ]);
        const activeByName = new Map(categoryRecords
            .filter((category) => category.active)
            .map((category) => [category.name.trim().toLowerCase(), category]));
        const slugOwners = new Map(categoryRecords.map((category) => [
            category.slug.toLowerCase(),
            category.name.trim().toLowerCase()
        ]));

        const data = listingCategories.map((entry) => {
            const nameKey = entry.name.trim().toLowerCase();
            const category = activeByName.get(nameKey);
            let slug = category?.slug || slugifyCategory(entry.name);
            if (!slug) slug = `category-${Buffer.from(nameKey).toString("hex")}`;
            if (slugOwners.has(slug.toLowerCase()) && slugOwners.get(slug.toLowerCase()) !== nameKey) {
                slug = `${slug}-${Buffer.from(nameKey).toString("hex")}`;
            }
            slugOwners.set(slug.toLowerCase(), nameKey);

            return {
                _id: category?._id || nameKey,
                name: category?.name || entry.name,
                slug,
                breeds: category?.breeds || [],
                listingCount: entry.listingCount,
                subcategories: [...new Set(entry.subcategories.filter(Boolean))]
                    .sort((first, second) => first.localeCompare(second))
            };
        });

        data.sort((first, second) => {
            const firstOrder = activeByName.get(first.name.toLowerCase())?.sortOrder ?? Number.MAX_SAFE_INTEGER;
            const secondOrder = activeByName.get(second.name.toLowerCase())?.sortOrder ?? Number.MAX_SAFE_INTEGER;
            return firstOrder - secondOrder || first.name.localeCompare(second.name);
        });

        return res.status(200).json({ success: true, count: data.length, data });
    } catch (error) {
        console.error("Marketplace category retrieval failed:", error);
        return res.status(500).json({
            success: false,
            message: "Unable to load livestock categories right now."
        });
    }
};

export const getFeaturedAnimals = async (req, res) => {
    const parsed = parseMarketplaceQuery(req.query);
    if (parsed.error) return sendQueryError(res, parsed.error);

    try {
        const filter = withPublicVisibility(includeLegacyAvailableListings({
            ...parsed.filter,
            isFeatured: true
        }));
        const { animals, total } = await queryAnimals({
            ...parsed,
            filter,
            sort: { createdAt: -1, _id: -1 }
        });
        return respondWithPage(res, animals, total, parsed.page, parsed.limit);
    } catch (error) {
        console.error("Featured listing retrieval failed:", error);
        return res.status(500).json({
            success: false,
            message: "Unable to load featured listings right now."
        });
    }
};

export const getPopularAnimals = async (req, res) => {
    const parsed = parseMarketplaceQuery(req.query);
    if (parsed.error) return sendQueryError(res, parsed.error);

    try {
        const popularitySince = new Date(Date.now() - 90 * 24 * 60 * 60 * 1000);
        const filter = includeLegacyAvailableListings({
            ...parsed.filter,
            availability: "available"
        });
        const [result] = await Animal.aggregate([
            { $match: withPublicVisibility(filter) },
            {
                $lookup: {
                    from: PurchaseRequest.collection.name,
                    let: { listingId: "$_id" },
                    pipeline: [
                        {
                            $match: {
                                $expr: {
                                    $and: [
                                        { $eq: ["$animal", "$$listingId"] },
                                        { $gte: ["$createdAt", popularitySince] }
                                    ]
                                }
                            }
                        },
                        { $group: { _id: null, buyers: { $addToSet: "$buyer" } } },
                        { $project: { _id: 0, buyerInterest: { $size: "$buyers" } } }
                    ],
                    as: "purchaseInterest"
                }
            },
            {
                $set: {
                    buyerInterest: {
                        $ifNull: [
                            { $arrayElemAt: ["$purchaseInterest.buyerInterest", 0] },
                            0
                        ]
                    }
                }
            },
            { $match: { buyerInterest: { $gt: 0 } } },
            {
                $facet: {
                    metadata: [{ $count: "total" }],
                    data: [
                        { $sort: { buyerInterest: -1, ...parsed.sort } },
                        { $skip: (parsed.page - 1) * parsed.limit },
                        { $limit: parsed.limit },
                        { $unset: "purchaseInterest" }
                    ]
                }
            }
        ]);
        const total = result?.metadata?.[0]?.total || 0;
        const data = await Animal.populate(result?.data || [], {
            path: "seller",
            select: sellerFields
        });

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
        console.error("Popular listing retrieval failed:", error);
        return res.status(500).json({
            success: false,
            message: "Unable to load popular livestock right now."
        });
    }
};

export const getMarketplaceLocations = async (req, res) => {
    const limit = Number(req.query.limit ?? 6);
    if (!Number.isInteger(limit) || limit < 1 || limit > 12) {
        return sendQueryError(res, "Limit must be a whole number between 1 and 12.");
    }

    try {
        const data = await Animal.aggregate([
            {
                $match: withPublicVisibility(includeLegacyAvailableListings({
                    availability: "available",
                    location: { $type: "string", $ne: "" }
                }))
            },
            {
                $group: {
                    _id: { $toLower: { $trim: { input: "$location" } } },
                    location: { $first: { $trim: { input: "$location" } } },
                    listings: { $sum: 1 }
                }
            },
            { $match: { _id: { $ne: "" } } },
            { $sort: { listings: -1, _id: 1 } },
            { $limit: limit },
            { $project: { _id: 0, location: 1, listings: 1 } }
        ]);

        return res.status(200).json({
            success: true,
            count: data.length,
            data
        });
    } catch (error) {
        console.error("Marketplace location retrieval failed:", error);
        return res.status(500).json({
            success: false,
            message: "Unable to load marketplace locations right now."
        });
    }
};

export const getRecommendedAnimals = async (req, res) => {
    const parsed = parseMarketplaceQuery(req.query);
    if (parsed.error) return sendQueryError(res, parsed.error);

    try {
        const { animals, total } = await queryAnimals({
            ...parsed,
            filter: withPublicVisibility(includeLegacyAvailableListings(parsed.filter)),
            sort: { isFeatured: -1, createdAt: -1, _id: -1 }
        });
        return respondWithPage(res, animals, total, parsed.page, parsed.limit);
    } catch (error) {
        console.error("Recommended listing retrieval failed:", error);
        return res.status(500).json({
            success: false,
            message: "Unable to load recommended listings right now."
        });
    }
};

export const getAnimalsById = async (req, res) => {
    if (!mongoose.isValidObjectId(req.params.id)) {
        return res.status(400).json({ success: false, message: "Listing ID is invalid." });
    }

    try {
        const animal = await Animal.findOne({
            ...withPublicVisibility({ _id: req.params.id })
        })
            .populate("seller", sellerFields)
            .lean();

        if (!animal) {
            return res.status(404).json({ success: false, message: "Listing not found." });
        }

        return res.status(200).json({ success: true, data: animal });
    } catch (error) {
        console.error("Listing retrieval failed:", error);
        return res.status(500).json({
            success: false,
            message: "Unable to load this listing right now."
        });
    }
};

export const getSimilarAnimals = async (req, res) => {
    if (!mongoose.isValidObjectId(req.params.id)) {
        return res.status(400).json({ success: false, message: "Listing ID is invalid." });
    }

    try {
        const currentAnimal = await Animal.findOne(withPublicVisibility({
            _id: req.params.id
        })).select("category breed location");
        if (!currentAnimal) {
            return res.status(404).json({ success: false, message: "Listing not found." });
        }

        const limit = Math.min(Math.max(Number(req.query.limit) || 4, 1), 12);
        const animals = await Animal.find(withPublicVisibility(includeLegacyAvailableListings({
            _id: { $ne: currentAnimal._id },
            availability: "available",
            $or: [
                { category: currentAnimal.category },
                ...(currentAnimal.breed ? [{ breed: currentAnimal.breed }] : []),
                { location: currentAnimal.location }
            ]
        })))
            .populate("seller", sellerFields)
            .sort({ isFeatured: -1, createdAt: -1 })
            .limit(limit)
            .lean();

        return res.status(200).json({
            success: true,
            count: animals.length,
            data: animals
        });
    } catch (error) {
        console.error("Similar listing retrieval failed:", error);
        return res.status(500).json({
            success: false,
            message: "Unable to load similar listings right now."
        });
    }
};

export const createAnimal = async (req, res) => {
    const files = req.files || {};
    const uploadedImages = [...(files.image || []), ...(files.images || [])];
    if (!uploadedImages.length) {
        return res.status(400).json({ success: false, message: "Upload at least one listing photo." });
    }

    try {
        const parsed = await parseAnimalInput(req.body || {}, files);
        if (parsed.error) return sendQueryError(res, parsed.error);
        const animal = await Animal.create(parsed.input);
        return res.status(201).json({
            success: true,
            message: "Listing published.",
            data: animal
        });
    } catch (error) {
        if (error.name === "ValidationError") {
            return res.status(400).json({
                success: false,
                message: error.message
            });
        }
        console.error("Listing creation failed:", error);
        return res.status(500).json({
            success: false,
            message: "Unable to create this listing right now."
        });
    }
};

export const updateAnimal = async (req, res) => {
    if (!mongoose.isValidObjectId(req.params.id)) {
        return res.status(400).json({ success: false, message: "Listing ID is invalid." });
    }

    try {
        const parsed = await parseAnimalInput(req.body || {}, req.files || {}, { partial: true });
        if (parsed.error) return sendQueryError(res, parsed.error);
        const visibilityMayChange = ["availability", "reviewStatus", "archivedAt"]
            .some((field) => Object.hasOwn(parsed.input, field));
        const previousAnimal = visibilityMayChange
            ? await Animal.findById(req.params.id)
            : null;
        const animal = await Animal.findByIdAndUpdate(req.params.id, parsed.input, {
            new: true,
            runValidators: true
        }).populate("seller", sellerFields);

        if (!animal) {
            return res.status(404).json({ success: false, message: "Listing not found." });
        }

        const notificationDelivered = !isPublicAvailableListing(previousAnimal) ||
            isPublicAvailableListing(animal)
            ? true
            : await notifyFavoriteOwnersListingUnavailable(
                animal,
                animal.archivedAt
                    ? "archived"
                    : animal.reviewStatus && animal.reviewStatus !== "approved"
                        ? "under review"
                        : animal.availability
            );
        return res.status(200).json({
            success: true,
            message: notificationDelivered
                ? "Listing updated."
                : `Listing updated. ${NOTIFICATION_FAILURE_MESSAGE}`,
            ...(!notificationDelivered ? { notificationWarning: NOTIFICATION_FAILURE_MESSAGE } : {}),
            data: animal
        });
    } catch (error) {
        if (error.name === "ValidationError" || error.name === "CastError") {
            return res.status(400).json({ success: false, message: error.message });
        }
        console.error("Listing update failed:", error);
        return res.status(500).json({
            success: false,
            message: "Unable to update this listing right now."
        });
    }
};

export const deleteAnimal = async (req, res) => {
    if (!mongoose.isValidObjectId(req.params.id)) {
        return res.status(400).json({ success: false, message: "Listing ID is invalid." });
    }

    try {
        const animal = await Animal.findByIdAndDelete(req.params.id);
        if (!animal) {
            return res.status(404).json({ success: false, message: "Listing not found." });
        }

        const notificationDelivered = await notifyFavoriteOwnersListingUnavailable(animal, "removed");
        return res.status(200).json({
            success: true,
            message: notificationDelivered
                ? "Listing deleted."
                : `Listing deleted. ${NOTIFICATION_FAILURE_MESSAGE}`,
            ...(!notificationDelivered ? { notificationWarning: NOTIFICATION_FAILURE_MESSAGE } : {})
        });
    } catch (error) {
        console.error("Listing deletion failed:", error);
        return res.status(500).json({
            success: false,
            message: "Unable to delete this listing right now."
        });
    }
};

const sellerEditableFields = [
    "title",
    "category",
    "subcategory",
    "breed",
    "color",
    "price",
    "priceUnit",
    "quantity",
    "priceNegotiable",
    "age",
    "ageMonths",
    "gender",
    "weightKg",
    "state",
    "district",
    "cityOrVillage",
    "pinCode",
    "pickupLocation",
    "description",
    "healthDetails",
    "vaccinationDetails",
    "feedingDetails",
    "additionalDetails"
];

const getUploadedImageUrls = (files) => [
    ...(files?.image || []),
    ...(files?.images || [])
].map((file) => `/uploads/${file.filename}`);

const parsePrimaryImageIndex = (value, imageCount) => {
    if (value === undefined || value === "") return { index: 0 };
    const index = Number(value);
    if (!Number.isInteger(index) || index < 0 || index >= imageCount) {
        return { error: "Choose a primary photo from the listing gallery." };
    }
    return { index };
};

const requireStructuredLocation = (input) => {
    for (const [field, label] of [
        ["state", "state"],
        ["district", "district"],
        ["cityOrVillage", "city or village"]
    ]) {
        if (typeof input[field] !== "string" || !input[field].trim()) {
            return `Enter the listing ${label}.`;
        }
    }
    if (typeof input.pinCode !== "string" || !/^[1-9]\d{5}$/.test(input.pinCode.trim())) {
        return "Enter a valid six-digit PIN code.";
    }
    input.location = [input.cityOrVillage, input.district, input.state].join(", ");
    return undefined;
};

const parseRetainedImages = (value, currentImages) => {
    if (value === undefined) return { images: currentImages };

    let requestedImages;
    try {
        requestedImages = JSON.parse(value);
    } catch {
        return { error: "The retained listing photos are invalid." };
    }
    if (!Array.isArray(requestedImages) || requestedImages.some((image) => typeof image !== "string")) {
        return { error: "The retained listing photos are invalid." };
    }

    const currentImageSet = new Set(currentImages);
    const images = [...new Set(requestedImages)];
    if (images.some((image) => !currentImageSet.has(image))) {
        return { error: "Only photos already attached to this listing can be retained." };
    }
    return { images };
};

const parseImageOrder = (value, retainedImages, uploadedImages) => {
    if (value === undefined || value === "") {
        return { images: [...retainedImages, ...uploadedImages] };
    }

    let order;
    try {
        order = JSON.parse(value);
    } catch {
        return { error: "The listing photo order is invalid." };
    }

    if (!Array.isArray(order) || order.length !== retainedImages.length + uploadedImages.length) {
        return { error: "The listing photo order is invalid." };
    }

    const retainedSet = new Set(retainedImages);
    const usedRetained = new Set();
    const usedUploads = new Set();
    const images = [];
    for (const item of order) {
        if (
            item?.type === "existing" &&
            typeof item.url === "string" &&
            retainedSet.has(item.url) &&
            !usedRetained.has(item.url)
        ) {
            usedRetained.add(item.url);
            images.push(item.url);
            continue;
        }

        if (
            item?.type === "upload" &&
            Number.isInteger(item.index) &&
            item.index >= 0 &&
            item.index < uploadedImages.length &&
            !usedUploads.has(item.index)
        ) {
            usedUploads.add(item.index);
            images.push(uploadedImages[item.index]);
            continue;
        }

        return { error: "The listing photo order is invalid." };
    }

    if (usedRetained.size !== retainedImages.length || usedUploads.size !== uploadedImages.length) {
        return { error: "The listing photo order is invalid." };
    }
    return { images };
};

const rejectUploadedListing = async (res, files, status, message) => {
    const errors = await removeNewUploads(files);
    const warning = cleanupWarning(errors, "rejecting an upload");
    return res.status(status).json({
        success: false,
        message,
        ...(warning ? { cleanupWarning: warning } : {})
    });
};

const handleSellerListingFailure = async (res, error, files, operation) => {
    const cleanupErrors = await removeNewUploads(files);
    const warning = cleanupWarning(cleanupErrors, operation);
    if (error.name === "ValidationError" || error.name === "CastError") {
        return res.status(400).json({
            success: false,
            message: error.message,
            ...(warning ? { cleanupWarning: warning } : {})
        });
    }
    console.error(`Seller listing ${operation} failed:`, error);
    return res.status(500).json({
        success: false,
        message: `Unable to ${operation} this listing right now.`,
        ...(warning ? { cleanupWarning: warning } : {})
    });
};

export const createSellerAnimal = async (req, res) => {
    const files = req.files || {};
    const uploadedImages = getUploadedImageUrls(files);
    if (!uploadedImages.length) {
        return res.status(400).json({ success: false, message: "Upload at least one listing photo." });
    }

    try {
        const sellerBody = Object.fromEntries(
            sellerEditableFields
                .filter((field) => req.body?.[field] !== undefined)
                .map((field) => [field, req.body[field]])
        );
        sellerBody.seller = req.user.id;
        sellerBody.isFeatured = false;
        sellerBody.location = [
            sellerBody.cityOrVillage,
            sellerBody.district,
            sellerBody.state
        ].filter(Boolean).join(", ");
        const parsed = await parseAnimalInput(sellerBody, files);
        if (parsed.error) return rejectUploadedListing(res, files, 400, parsed.error);

        const locationError = requireStructuredLocation(parsed.input);
        if (locationError) return rejectUploadedListing(res, files, 400, locationError);

        if (uploadedImages.length > 5) {
            return rejectUploadedListing(res, files, 400, "Upload no more than five listing photos.");
        }
        const orderedResult = parseImageOrder(req.body?.imageOrder, [], uploadedImages);
        if (orderedResult.error) return rejectUploadedListing(res, files, 400, orderedResult.error);
        const primary = parsePrimaryImageIndex(req.body?.primaryImageIndex, orderedResult.images.length);
        if (primary.error) return rejectUploadedListing(res, files, 400, primary.error);

        parsed.input.images = orderedResult.images;
        parsed.input.image = orderedResult.images[primary.index];
        const saveAsDraft = req.body?.saveAsDraft === "true";
        parsed.input.reviewStatus = saveAsDraft ? "draft" : "pending";
        const animal = await Animal.create(parsed.input);
        return res.status(201).json({
            success: true,
            message: saveAsDraft ? "Listing saved as a draft." : "Listing submitted for review.",
            data: animal
        });
    } catch (error) {
        return handleSellerListingFailure(res, error, files, "create");
    }
};

export const getSellerAnimals = async (req, res) => {
    const page = Number(req.query.page ?? 1);
    const limit = Number(req.query.limit ?? 20);
    const status = String(req.query.status ?? "all");
    const search = String(req.query.search ?? "").trim();
    const sortName = String(req.query.sort ?? "updated");
    const statuses = new Set([
        "all",
        "active",
        "pending",
        "draft",
        "rejected",
        "reserved",
        "sold",
        "inactive",
        "archived"
    ]);
    const sorts = {
        updated: { updatedAt: -1, _id: -1 },
        newest: { createdAt: -1, _id: -1 },
        oldest: { createdAt: 1, _id: 1 },
        price_asc: { price: 1, _id: 1 },
        price_desc: { price: -1, _id: -1 },
        title_asc: { title: 1, _id: 1 }
    };
    if (!Number.isInteger(page) || page < 1) {
        return sendQueryError(res, "Page must be a positive whole number.");
    }
    if (!Number.isInteger(limit) || limit < 1 || limit > 50) {
        return sendQueryError(res, "Limit must be a whole number between 1 and 50.");
    }
    if (!statuses.has(status)) return sendQueryError(res, "Listing status filter is invalid.");
    if (search.length > 100) return sendQueryError(res, "Search must be 100 characters or fewer.");
    if (!sorts[sortName]) return sendQueryError(res, "Listing sort order is invalid.");

    const owner = { seller: req.user.id };
    const approvedOrLegacy = {
        $or: [
            { reviewStatus: "approved" },
            { reviewStatus: { $exists: false } }
        ]
    };
    const availableOrLegacy = {
        $or: [
            { availability: "available" },
            { availability: { $exists: false } }
        ]
    };
    const notArchived = { archivedAt: null };
    const statusFilters = {
        active: { $and: [approvedOrLegacy, availableOrLegacy, notArchived] },
        pending: { $and: [{ reviewStatus: "pending" }, notArchived] },
        draft: { $and: [{ reviewStatus: "draft" }, notArchived] },
        rejected: { $and: [{ reviewStatus: "rejected" }, notArchived] },
        reserved: { $and: [approvedOrLegacy, { availability: "reserved" }, notArchived] },
        sold: { $and: [approvedOrLegacy, { availability: "sold" }, notArchived] },
        inactive: { $and: [approvedOrLegacy, { availability: "inactive" }, notArchived] },
        archived: { archivedAt: { $ne: null } }
    };
    const summaryFilters = {
        all: owner,
        active: { $and: [owner, statusFilters.active] },
        pending: { $and: [owner, statusFilters.pending] },
        draft: { $and: [owner, statusFilters.draft] },
        rejected: { $and: [owner, statusFilters.rejected] },
        reserved: { $and: [owner, statusFilters.reserved] },
        sold: { $and: [owner, statusFilters.sold] },
        inactive: { $and: [owner, statusFilters.inactive] },
        archived: { $and: [owner, statusFilters.archived] }
    };
    const filters = [owner];
    if (status !== "all") filters.push(statusFilters[status]);
    if (search) {
        const expression = new RegExp(escapeRegex(search), "i");
        filters.push({
            $or: [
                { title: expression },
                { category: expression },
                { breed: expression },
                { location: expression }
            ]
        });
    }
    const filter = filters.length === 1 ? owner : { $and: filters };

    try {
        const [animals, total, summaryResults] = await Promise.all([
            Animal.find(filter)
                .populate("seller", sellerFields)
                .sort(sorts[sortName])
                .skip((page - 1) * limit)
                .limit(limit)
                .lean(),
            Animal.countDocuments(filter),
            Promise.all(Object.entries(summaryFilters).map(async ([name, summaryFilter]) => [
                name,
                await Animal.countDocuments(summaryFilter)
            ]))
        ]);
        const summary = Object.fromEntries(summaryResults);
        const listingsWithCounts = await withSellerEnquiryCounts(animals);

        return res.status(200).json({
            success: true,
            count: total,
            total,
            page,
            pages: Math.ceil(total / limit),
            limit,
            summary,
            data: listingsWithCounts
        });
    } catch (error) {
        console.error("Seller listings retrieval failed:", error);
        return res.status(500).json({
            success: false,
            message: "Unable to load your listings right now."
        });
    }
};

export const getSellerAnimal = async (req, res) => {
    if (!mongoose.isValidObjectId(req.params.id)) {
        return res.status(400).json({ success: false, message: "Listing ID is invalid." });
    }

    try {
        const animal = await Animal.findOne({
            _id: req.params.id,
            seller: req.user.id
        }).populate("seller", sellerFields).lean();
        if (!animal) {
            return res.status(404).json({ success: false, message: "Listing not found." });
        }
        const [listingWithCount] = await withSellerEnquiryCounts([animal]);
        return res.status(200).json({ success: true, data: listingWithCount });
    } catch (error) {
        console.error("Seller listing retrieval failed:", error);
        return res.status(500).json({
            success: false,
            message: "Unable to load this listing right now."
        });
    }
};

export const updateSellerAnimal = async (req, res) => {
    if (!mongoose.isValidObjectId(req.params.id)) {
        return res.status(400).json({ success: false, message: "Listing ID is invalid." });
    }

    const files = req.files || {};
    try {
        const animal = await Animal.findOne({
            _id: req.params.id,
            seller: req.user.id
        });
        if (!animal) {
            return rejectUploadedListing(res, files, 404, "Listing not found.");
        }

        const currentImages = imageUrls(animal);
        const wasPublicAndAvailable = isPublicAvailableListing(animal);
        const retainedResult = parseRetainedImages(req.body?.existingImages, currentImages);
        if (retainedResult.error) {
            return rejectUploadedListing(res, files, 400, retainedResult.error);
        }
        const uploadedImages = getUploadedImageUrls(files);
        const orderedResult = parseImageOrder(req.body?.imageOrder, retainedResult.images, uploadedImages);
        if (orderedResult.error) {
            return rejectUploadedListing(res, files, 400, orderedResult.error);
        }
        const nextImages = orderedResult.images;
        if (nextImages.length === 0 || nextImages.length > 5) {
            return rejectUploadedListing(res, files, 400, "Keep or upload between one and five listing photos.");
        }

        const sellerBody = Object.fromEntries(
            sellerEditableFields
                .filter((field) => req.body?.[field] !== undefined)
                .map((field) => [field, req.body[field]])
        );
        if (sellerBody.category === animal.category) delete sellerBody.category;
        sellerBody.title = sellerBody.title ?? animal.title;
        const parsed = await parseAnimalInput(sellerBody, files, { partial: true });
        if (parsed.error) return rejectUploadedListing(res, files, 400, parsed.error);

        const locationFields = ["state", "district", "cityOrVillage", "pinCode"];
        const locationChanged = locationFields.some((field) =>
            sellerBody[field] !== undefined &&
            String(sellerBody[field] ?? "").trim() !== String(animal[field] ?? "").trim()
        );
        if (locationChanged) {
            const locationInput = {
                state: parsed.input.state ?? animal.state,
                district: parsed.input.district ?? animal.district,
                cityOrVillage: parsed.input.cityOrVillage ?? animal.cityOrVillage,
                ...parsed.input
            };
            const locationError = requireStructuredLocation(locationInput);
            if (locationError) return rejectUploadedListing(res, files, 400, locationError);
            parsed.input.location = locationInput.location;
        }

        const primary = parsePrimaryImageIndex(req.body?.primaryImageIndex, nextImages.length);
        if (primary.error) return rejectUploadedListing(res, files, 400, primary.error);
        const saveAsDraft = req.body?.saveAsDraft === "true";
        const changedFields = Object.keys(parsed.input).filter((field) => {
            const previousValue = animal[field];
            const nextValue = parsed.input[field];
            const normalizeValue = (value) => value === undefined || value === null ? "" : String(value);
            return normalizeValue(previousValue) !== normalizeValue(nextValue);
        });
        const imagesUnchanged = nextImages.length === currentImages.length &&
            nextImages.every((image, index) => image === currentImages[index]) &&
            nextImages[primary.index] === animal.image;
        const inventoryOnlyUpdate = (!animal.reviewStatus || animal.reviewStatus === "approved") &&
            !saveAsDraft &&
            changedFields.length === 1 &&
            changedFields[0] === "quantity" &&
            imagesUnchanged;
        const restoredFromReserved = inventoryOnlyUpdate &&
            animal.availability === "reserved" &&
            parsed.input.quantity > (animal.quantity ?? 0);
        Object.assign(animal, parsed.input, {
            images: nextImages,
            image: nextImages[primary.index],
            ...(restoredFromReserved ? { availability: "available" } : {}),
            reviewStatus: saveAsDraft
                ? "draft"
                : inventoryOnlyUpdate
                    ? animal.reviewStatus || "approved"
                    : "pending"
        });
        await animal.save();

        const notificationDelivered = !wasPublicAndAvailable || isPublicAvailableListing(animal)
            ? true
            : await notifyFavoriteOwnersListingUnavailable(animal, "temporarily unavailable while it is reviewed");
        const removedImages = currentImages.filter((image) => !nextImages.includes(image));
        const warning = cleanupWarning(
            await removeUnreferencedImages(removedImages, animal._id),
            "updating"
        );
        const message = warning || (
            saveAsDraft
                ? "Listing saved as a draft."
                : inventoryOnlyUpdate
                    ? restoredFromReserved
                        ? "Quantity updated and listing is available again."
                        : "Quantity updated."
                    : "Listing updated and submitted for review."
        );
        const responseMessage = notificationDelivered
            ? message
            : `${message} ${NOTIFICATION_FAILURE_MESSAGE}`;
        return res.status(200).json({
            success: true,
            message: responseMessage,
            ...(warning ? { cleanupWarning: warning } : {}),
            ...(!notificationDelivered ? { notificationWarning: NOTIFICATION_FAILURE_MESSAGE } : {}),
            data: animal
        });
    } catch (error) {
        return handleSellerListingFailure(res, error, files, "update");
    }
};

const updateOwnedSellerAnimalStatus = async (req, res, requestedStatus, { allowUnapproved = false } = {}) => {
    if (!mongoose.isValidObjectId(req.params.id)) {
        return res.status(400).json({ success: false, message: "Listing ID is invalid." });
    }
    const allowedStatuses = new Set([
        "active",
        "available",
        "reserved",
        "sold",
        "inactive",
        "archived",
        "restore"
    ]);
    if (!allowedStatuses.has(requestedStatus)) {
        return res.status(400).json({ success: false, message: "Choose a valid listing status." });
    }

    try {
        const animal = await Animal.findOne({
            _id: req.params.id,
            seller: req.user.id
        });
        if (!animal) {
            return res.status(404).json({ success: false, message: "Listing not found." });
        }
        const wasPublicAndAvailable = isPublicAvailableListing(animal);
        if (requestedStatus === "archived") {
            animal.archivedAt = animal.archivedAt || new Date();
        } else if (requestedStatus === "restore") {
            if (!animal.archivedAt) {
                return res.status(409).json({ success: false, message: "This listing is not archived." });
            }
            animal.archivedAt = null;
        } else {
            if (
                !allowUnapproved &&
                ["pending", "draft", "rejected"].includes(animal.reviewStatus)
            ) {
                return res.status(409).json({
                    success: false,
                    message: "Only approved listings can change availability."
                });
            }
            animal.availability = requestedStatus === "active" ? "available" : requestedStatus;
            animal.archivedAt = null;
        }
        await animal.save();
        const notificationDelivered = !wasPublicAndAvailable || isPublicAvailableListing(animal)
            ? true
            : await notifyFavoriteOwnersListingUnavailable(animal, animal.archivedAt ? "archived" : animal.availability);
        return res.status(200).json({
            success: true,
            message: `${requestedStatus === "archived"
                ? "Listing archived."
                : requestedStatus === "restore"
                    ? "Listing restored."
                    : "Listing status updated."}${notificationDelivered ? "" : ` ${NOTIFICATION_FAILURE_MESSAGE}`}`,
            ...(!notificationDelivered ? { notificationWarning: NOTIFICATION_FAILURE_MESSAGE } : {}),
            data: animal
        });
    } catch (error) {
        return handleSellerListingFailure(res, error, {}, "update");
    }
};

export const updateSellerAnimalStatus = (req, res) =>
    updateOwnedSellerAnimalStatus(req, res, req.body?.status);

export const updateSellerAnimalAvailability = (req, res) =>
    updateOwnedSellerAnimalStatus(req, res, req.body?.availability, { allowUnapproved: true });

export const deleteSellerAnimal = async (req, res) => {
    if (!mongoose.isValidObjectId(req.params.id)) {
        return res.status(400).json({ success: false, message: "Listing ID is invalid." });
    }

    try {
        const animal = await Animal.findOne({
            _id: req.params.id,
            seller: req.user.id
        });
        if (!animal) {
            return res.status(404).json({ success: false, message: "Listing not found." });
        }
        const [inquiryCount, purchaseRequestCount, reportCount] = await Promise.all([
            ContactInquiry.countDocuments({ animal: animal._id }),
            PurchaseRequest.countDocuments({ animal: animal._id }),
            ListingReport.countDocuments({ animal: animal._id })
        ]);
        if (inquiryCount + purchaseRequestCount + reportCount > 0) {
            return res.status(409).json({
                success: false,
                message: "This listing has buyer or report history and cannot be deleted. Archive it instead."
            });
        }
        const removedImages = imageUrls(animal);
        await animal.deleteOne();
        const notificationDelivered = await notifyFavoriteOwnersListingUnavailable(animal, "removed");
        const warning = cleanupWarning(
            await removeUnreferencedImages(removedImages, animal._id),
            "deleting"
        );
        return res.status(200).json({
            success: true,
            message: `${warning || "Listing deleted."}${notificationDelivered ? "" : ` ${NOTIFICATION_FAILURE_MESSAGE}`}`,
            ...(warning ? { cleanupWarning: warning } : {}),
            ...(!notificationDelivered ? { notificationWarning: NOTIFICATION_FAILURE_MESSAGE } : {})
        });
    } catch (error) {
        console.error("Seller listing deletion failed:", error);
        return res.status(500).json({
            success: false,
            message: "Unable to delete this listing right now."
        });
    }
};

export const getPendingSellerAnimals = async (req, res) => {
    const page = Number(req.query.page ?? 1);
    const limit = Number(req.query.limit ?? 30);
    if (!Number.isInteger(page) || page < 1) {
        return sendQueryError(res, "Page must be a positive whole number.");
    }
    if (!Number.isInteger(limit) || limit < 1 || limit > 50) {
        return sendQueryError(res, "Limit must be a whole number between 1 and 50.");
    }

    try {
        const filter = {
            seller: { $ne: null },
            reviewStatus: "pending"
        };
        const [animals, total] = await Promise.all([
            Animal.find(filter)
                .populate("seller", sellerFields)
                .sort({ createdAt: 1, _id: 1 })
                .skip((page - 1) * limit)
                .limit(limit)
                .lean(),
            Animal.countDocuments(filter)
        ]);
        return res.status(200).json({
            success: true,
            count: total,
            total,
            page,
            pages: Math.ceil(total / limit),
            limit,
            data: animals
        });
    } catch (error) {
        console.error("Pending listing retrieval failed:", error);
        return res.status(500).json({
            success: false,
            message: "Unable to load listings for review right now."
        });
    }
};

export const reviewSellerAnimal = async (req, res) => {
    if (!mongoose.isValidObjectId(req.params.id)) {
        return res.status(400).json({ success: false, message: "Listing ID is invalid." });
    }
    const status = req.body?.status;
    if (!["approved", "rejected"].includes(status)) {
        return res.status(400).json({ success: false, message: "Choose approved or rejected." });
    }

    try {
        const animal = await Animal.findOneAndUpdate(
            {
                _id: req.params.id,
                seller: { $ne: null },
                reviewStatus: "pending"
            },
            [{
                $set: {
                    reviewStatus: status,
                    ...(status === "approved" ? {
                        availability: {
                            $cond: [
                                {
                                    $and: [
                                        { $eq: ["$availability", "reserved"] },
                                        { $gt: [{ $ifNull: ["$quantity", 0] }, 0] }
                                    ]
                                },
                                "available",
                                "$availability"
                            ]
                        }
                    } : {})
                }
            }],
            { returnDocument: "after", updatePipeline: true }
        ).populate("seller", sellerFields);
        if (!animal) {
            return res.status(409).json({
                success: false,
                message: "Only listings awaiting review can be reviewed."
            });
        }
        const notificationDelivered = await publishNotifications([{
            user: animal.seller,
            eventKey: `listing:${animal._id}:review:${status}:${Date.now()}`,
            type: "listing.review",
            title: status === "approved" ? "Your listing is approved" : "Changes requested on your listing",
            message: status === "approved"
                ? `${animal.title} is approved and ready for the marketplace.`
                : `${animal.title} was not approved. Review the listing and submit your changes.`,
            targetPath: `/seller/listings/${animal._id}`
        }], "Listing review");
        return res.status(200).json({
            success: true,
            message: `${status === "approved" ? "Listing approved." : "Listing rejected."}${notificationDelivered ? "" : ` ${NOTIFICATION_FAILURE_MESSAGE}`}`,
            ...(!notificationDelivered ? { notificationWarning: NOTIFICATION_FAILURE_MESSAGE } : {}),
            data: animal
        });
    } catch (error) {
        return handleSellerListingFailure(res, error, {}, "review");
    }
};
