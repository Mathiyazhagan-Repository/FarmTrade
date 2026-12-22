import mongoose from "mongoose";
import { unlink } from "node:fs/promises";
import path from "node:path";
import Animal from "../Models/Animal.js";
import Category from "../Models/Category.js";
import User from "../Models/User.js";
import { parseMarketplaceQuery } from "../Utils/marketplaceQuery.js";

const sellerFields = "name profileImage sellerApplication.businessName sellerApplication.location sellerApplication.description sellerApplication.status isFeaturedSeller";
const escapeRegex = (value) => value.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
const publicReviewFilter = {
    $or: [
        { reviewStatus: "approved" },
        { reviewStatus: { $exists: false } }
    ]
};

const withPublicVisibility = (filter) => ({
    $and: [filter, publicReviewFilter]
});

const imageUrls = (animal) => [...new Set([
    ...(animal.images || []),
    animal.image
].filter(Boolean))];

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
    const [animals, total] = await Promise.all([
        Animal.find(filter)
            .populate("seller", sellerFields)
            .sort(sort)
            .skip((page - 1) * limit)
            .limit(limit)
            .lean(),
        Animal.countDocuments(filter)
    ]);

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
        "breed",
        "color",
        "price",
        "priceNegotiable",
        "location",
        "state",
        "district",
        "cityOrVillage",
        "pickupLocation",
        "age",
        "ageMonths",
        "gender",
        "weightKg",
        "availability",
        "description",
        "healthDetails",
        "vaccinationDetails"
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
        ["pickupLocation", 200],
        ["age", 50],
        ["description", 2000],
        ["healthDetails", 1000],
        ["vaccinationDetails", 1000]
    ]) {
        if (typeof input[field] === "string") {
            input[field] = input[field].trim();
            if (input[field].length > maximum) {
                return { error: `${field} must be ${maximum} characters or fewer.` };
            }
        }
    }

    return { input };
};

export const getAnimals = async (req, res) => {
    const parsed = parseMarketplaceQuery(req.query);
    if (parsed.error) return sendQueryError(res, parsed.error);

    try {
        const { animals, total } = await queryAnimals({
            ...parsed,
            filter: withPublicVisibility(parsed.filter)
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

export const getFeaturedAnimals = async (req, res) => {
    const parsed = parseMarketplaceQuery(req.query);
    if (parsed.error) return sendQueryError(res, parsed.error);

    try {
        const filter = withPublicVisibility({ ...parsed.filter, isFeatured: true });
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

export const getRecommendedAnimals = async (req, res) => {
    const parsed = parseMarketplaceQuery(req.query);
    if (parsed.error) return sendQueryError(res, parsed.error);

    try {
        const { animals, total } = await queryAnimals({
            ...parsed,
            filter: withPublicVisibility(parsed.filter),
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
            _id: req.params.id,
            ...publicReviewFilter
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
        const currentAnimal = await Animal.findOne({
            _id: req.params.id,
            ...publicReviewFilter
        }).select("category location");
        if (!currentAnimal) {
            return res.status(404).json({ success: false, message: "Listing not found." });
        }

        const limit = Math.min(Math.max(Number(req.query.limit) || 4, 1), 12);
        const animals = await Animal.find(withPublicVisibility({
            _id: { $ne: currentAnimal._id },
            availability: "available",
            $or: [
                { category: currentAnimal.category },
                { location: currentAnimal.location }
            ]
        }))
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
        const animal = await Animal.findByIdAndUpdate(req.params.id, parsed.input, {
            new: true,
            runValidators: true
        }).populate("seller", sellerFields);

        if (!animal) {
            return res.status(404).json({ success: false, message: "Listing not found." });
        }

        return res.status(200).json({
            success: true,
            message: "Listing updated.",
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

        return res.status(200).json({
            success: true,
            message: "Listing deleted."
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
    "breed",
    "color",
    "price",
    "priceNegotiable",
    "age",
    "ageMonths",
    "gender",
    "weightKg",
    "state",
    "district",
    "cityOrVillage",
    "pickupLocation",
    "availability",
    "description",
    "healthDetails",
    "vaccinationDetails"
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
        const primary = parsePrimaryImageIndex(req.body?.primaryImageIndex, uploadedImages.length);
        if (primary.error) return rejectUploadedListing(res, files, 400, primary.error);

        parsed.input.images = uploadedImages;
        parsed.input.image = uploadedImages[primary.index];
        parsed.input.reviewStatus = "pending";
        const animal = await Animal.create(parsed.input);
        return res.status(201).json({
            success: true,
            message: "Listing submitted for review.",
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
    const statuses = new Set([
        "all",
        "active",
        "pending",
        "rejected",
        "reserved",
        "sold",
        "inactive"
    ]);
    if (!Number.isInteger(page) || page < 1) {
        return sendQueryError(res, "Page must be a positive whole number.");
    }
    if (!Number.isInteger(limit) || limit < 1 || limit > 50) {
        return sendQueryError(res, "Limit must be a whole number between 1 and 50.");
    }
    if (!statuses.has(status)) return sendQueryError(res, "Listing status filter is invalid.");

    const owner = { seller: req.user.id };
    const approvedOrLegacy = {
        $or: [
            { reviewStatus: "approved" },
            { reviewStatus: { $exists: false } }
        ]
    };
    const statusFilters = {
        active: { $and: [approvedOrLegacy, { availability: "available" }] },
        pending: { reviewStatus: "pending" },
        rejected: { reviewStatus: "rejected" },
        reserved: { $and: [approvedOrLegacy, { availability: "reserved" }] },
        sold: { $and: [approvedOrLegacy, { availability: "sold" }] },
        inactive: { $and: [approvedOrLegacy, { availability: "inactive" }] }
    };

    try {
        const filter = status === "all"
            ? owner
            : { $and: [owner, statusFilters[status]] };
        const [animals, total, counts] = await Promise.all([
            Animal.find(filter)
                .populate("seller", sellerFields)
                .sort({ updatedAt: -1, _id: -1 })
                .skip((page - 1) * limit)
                .limit(limit)
                .lean(),
            Animal.countDocuments(filter),
            Promise.all([
                Animal.countDocuments(owner),
                Animal.countDocuments({ $and: [owner, statusFilters.active] }),
                Animal.countDocuments({ $and: [owner, statusFilters.pending] }),
                Animal.countDocuments({ $and: [owner, statusFilters.rejected] }),
                Animal.countDocuments({ $and: [owner, statusFilters.reserved] }),
                Animal.countDocuments({ $and: [owner, statusFilters.sold] }),
                Animal.countDocuments({ $and: [owner, statusFilters.inactive] })
            ])
        ]);

        return res.status(200).json({
            success: true,
            count: total,
            total,
            page,
            pages: Math.ceil(total / limit),
            limit,
            summary: {
                all: counts[0],
                active: counts[1],
                pending: counts[2],
                rejected: counts[3],
                reserved: counts[4],
                sold: counts[5],
                inactive: counts[6]
            },
            data: animals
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
        }).populate("seller", sellerFields);
        if (!animal) {
            return res.status(404).json({ success: false, message: "Listing not found." });
        }
        return res.status(200).json({ success: true, data: animal });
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
        const retainedResult = parseRetainedImages(req.body?.existingImages, currentImages);
        if (retainedResult.error) {
            return rejectUploadedListing(res, files, 400, retainedResult.error);
        }
        const uploadedImages = getUploadedImageUrls(files);
        const nextImages = [...retainedResult.images, ...uploadedImages];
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

        const locationFields = ["state", "district", "cityOrVillage"];
        if (locationFields.some((field) => sellerBody[field] !== undefined)) {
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
        Object.assign(animal, parsed.input, {
            images: nextImages,
            image: nextImages[primary.index],
            reviewStatus: "pending"
        });
        await animal.save();

        const removedImages = currentImages.filter((image) => !nextImages.includes(image));
        const warning = cleanupWarning(
            await removeUnreferencedImages(removedImages, animal._id),
            "updating"
        );
        const message = warning || "Listing updated and submitted for review.";
        return res.status(200).json({
            success: true,
            message,
            ...(warning ? { cleanupWarning: warning } : {}),
            data: animal
        });
    } catch (error) {
        return handleSellerListingFailure(res, error, files, "update");
    }
};

export const updateSellerAnimalAvailability = async (req, res) => {
    if (!mongoose.isValidObjectId(req.params.id)) {
        return res.status(400).json({ success: false, message: "Listing ID is invalid." });
    }
    const allowedAvailability = new Set(["available", "reserved", "sold", "inactive"]);
    const availability = req.body?.availability;
    if (!allowedAvailability.has(availability)) {
        return res.status(400).json({ success: false, message: "Choose a valid availability status." });
    }

    try {
        const animal = await Animal.findOne({
            _id: req.params.id,
            seller: req.user.id
        });
        if (!animal) {
            return res.status(404).json({ success: false, message: "Listing not found." });
        }
        animal.availability = availability;
        await animal.save();
        return res.status(200).json({
            success: true,
            message: "Listing availability updated.",
            data: animal
        });
    } catch (error) {
        return handleSellerListingFailure(res, error, {}, "update");
    }
};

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
        const removedImages = imageUrls(animal);
        await animal.deleteOne();
        const warning = cleanupWarning(
            await removeUnreferencedImages(removedImages, animal._id),
            "deleting"
        );
        return res.status(200).json({
            success: true,
            message: warning || "Listing deleted.",
            ...(warning ? { cleanupWarning: warning } : {})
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
        const animal = await Animal.findOneAndUpdate({
            _id: req.params.id,
            seller: { $ne: null },
            reviewStatus: "pending"
        }, {
            $set: { reviewStatus: status }
        }, {
            new: true,
            runValidators: true
        }).populate("seller", sellerFields);
        if (!animal) {
            return res.status(409).json({
                success: false,
                message: "Only listings awaiting review can be reviewed."
            });
        }
        return res.status(200).json({
            success: true,
            message: status === "approved" ? "Listing approved." : "Listing rejected.",
            data: animal
        });
    } catch (error) {
        return handleSellerListingFailure(res, error, {}, "review");
    }
};
