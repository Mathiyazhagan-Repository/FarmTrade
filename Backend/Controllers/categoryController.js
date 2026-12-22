import mongoose from "mongoose";
import Animal from "../Models/Animal.js";
import Category from "../Models/Category.js";

const defaultCategories = [
    { name: "Cow", slug: "cow", sortOrder: 1 },
    { name: "Cattle", slug: "cattle", sortOrder: 2 },
    { name: "Buffalo", slug: "buffalo", sortOrder: 3 },
    { name: "Goat", slug: "goat", sortOrder: 4 },
    { name: "Sheep", slug: "sheep", sortOrder: 5 },
    { name: "Poultry", slug: "poultry", sortOrder: 6 },
    { name: "Hen", slug: "hen", sortOrder: 7 },
    { name: "Pig", slug: "pig", sortOrder: 8 },
    { name: "Other", slug: "other", sortOrder: 9 }
];

const slugify = (value) => value
    .toLowerCase()
    .trim()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-|-$/g, "");

const normalizeBreeds = (value) => {
    if (value === undefined) return { breeds: [] };
    if (!Array.isArray(value) || value.length > 100) {
        return { error: "Breeds must be a list of up to 100 names." };
    }
    if (value.some((breed) => typeof breed !== "string")) {
        return { error: "Each breed must be a name." };
    }

    const breeds = [...new Set(value
        .map((breed) => breed.trim())
        .filter(Boolean))];
    if (breeds.some((breed) => breed.length > 100)) {
        return { error: "Each breed name must be 100 characters or fewer." };
    }
    return { breeds };
};

const ensureDefaultCategories = async () => {
    if (await Category.estimatedDocumentCount() !== 0) return;
    try {
        await Category.insertMany(defaultCategories);
    } catch (error) {
        if (error.code !== 11000) throw error;
    }
};

export const getCategories = async (req, res) => {
    try {
        await ensureDefaultCategories();
        const categories = await Category.find({ active: true })
            .sort({ sortOrder: 1, name: 1 })
            .lean();
        return res.status(200).json({
            success: true,
            count: categories.length,
            data: categories
        });
    } catch (error) {
        console.error("Category retrieval failed:", error);
        return res.status(500).json({
            success: false,
            message: "Unable to load livestock categories right now."
        });
    }
};

export const getAllCategories = async (req, res) => {
    try {
        await ensureDefaultCategories();
        const categories = await Category.find()
            .sort({ sortOrder: 1, name: 1 })
            .lean();
        return res.status(200).json({
            success: true,
            count: categories.length,
            data: categories
        });
    } catch (error) {
        console.error("Category management retrieval failed:", error);
        return res.status(500).json({
            success: false,
            message: "Unable to load category settings right now."
        });
    }
};

export const getCategoryBySlug = async (req, res) => {
    try {
        await ensureDefaultCategories();
        const category = await Category.findOne({
            slug: req.params.slug.toLowerCase(),
            active: true
        }).lean();
        if (!category) {
            return res.status(404).json({ success: false, message: "Category not found." });
        }
        return res.status(200).json({ success: true, data: category });
    } catch (error) {
        console.error("Category retrieval failed:", error);
        return res.status(500).json({
            success: false,
            message: "Unable to load this category right now."
        });
    }
};

export const createCategory = async (req, res) => {
    const name = typeof req.body?.name === "string" ? req.body.name.trim() : "";
    const slug = typeof req.body?.slug === "string" && req.body.slug.trim()
        ? slugify(req.body.slug)
        : slugify(name);
    const { breeds, error } = normalizeBreeds(req.body?.breeds);
    if (!name || name.length > 80 || !slug || slug.length > 100) {
        return res.status(400).json({ success: false, message: "Enter a valid category name." });
    }
    if (error) return res.status(400).json({ success: false, message: error });
    if (req.body?.active !== undefined && typeof req.body.active !== "boolean") {
        return res.status(400).json({ success: false, message: "Active must be true or false." });
    }
    const sortOrder = Number(req.body?.sortOrder ?? 0);
    if (!Number.isInteger(sortOrder) || sortOrder < 0 || sortOrder > 10000) {
        return res.status(400).json({
            success: false,
            message: "Sort order must be a whole number from 0 to 10,000."
        });
    }

    try {
        const category = await Category.create({
            name,
            slug,
            breeds,
            active: req.body.active !== false,
            sortOrder
        });
        return res.status(201).json({
            success: true,
            message: "Category created.",
            data: category
        });
    } catch (error) {
        if (error.code === 11000) {
            return res.status(409).json({
                success: false,
                message: "A category with this name or URL already exists."
            });
        }
        if (error.name === "ValidationError") {
            return res.status(400).json({ success: false, message: error.message });
        }
        console.error("Category creation failed:", error);
        return res.status(500).json({
            success: false,
            message: "Unable to create this category right now."
        });
    }
};

export const updateCategory = async (req, res) => {
    if (!mongoose.isValidObjectId(req.params.id)) {
        return res.status(400).json({ success: false, message: "Category ID is invalid." });
    }

    const update = {};
    if (req.body?.name !== undefined) {
        if (typeof req.body.name !== "string" || !req.body.name.trim() || req.body.name.trim().length > 80) {
            return res.status(400).json({ success: false, message: "Enter a valid category name." });
        }
        update.name = req.body.name.trim();
    }
    if (req.body?.slug !== undefined || req.body?.name !== undefined) {
        const slugInput = req.body?.slug ?? req.body.name;
        if (typeof slugInput !== "string" || !slugify(slugInput) || slugify(slugInput).length > 100) {
            return res.status(400).json({ success: false, message: "Enter a valid category URL." });
        }
        update.slug = slugify(slugInput);
    }
    if (req.body?.breeds !== undefined) {
        const normalized = normalizeBreeds(req.body.breeds);
        if (normalized.error) return res.status(400).json({ success: false, message: normalized.error });
        update.breeds = normalized.breeds;
    }
    if (req.body?.active !== undefined) {
        if (typeof req.body.active !== "boolean") {
            return res.status(400).json({ success: false, message: "Active must be true or false." });
        }
        update.active = req.body.active;
    }
    if (req.body?.sortOrder !== undefined) {
        const sortOrder = Number(req.body.sortOrder);
        if (!Number.isInteger(sortOrder) || sortOrder < 0 || sortOrder > 10000) {
            return res.status(400).json({ success: false, message: "Sort order must be a whole number from 0 to 10,000." });
        }
        update.sortOrder = sortOrder;
    }

    try {
        const category = await Category.findByIdAndUpdate(req.params.id, update, {
            new: true,
            runValidators: true
        });
        if (!category) {
            return res.status(404).json({ success: false, message: "Category not found." });
        }
        return res.status(200).json({
            success: true,
            message: "Category updated.",
            data: category
        });
    } catch (error) {
        if (error.code === 11000) {
            return res.status(409).json({
                success: false,
                message: "A category with this name or URL already exists."
            });
        }
        if (error.name === "ValidationError") {
            return res.status(400).json({ success: false, message: error.message });
        }
        console.error("Category update failed:", error);
        return res.status(500).json({
            success: false,
            message: "Unable to update this category right now."
        });
    }
};

export const deleteCategory = async (req, res) => {
    if (!mongoose.isValidObjectId(req.params.id)) {
        return res.status(400).json({ success: false, message: "Category ID is invalid." });
    }

    try {
        const category = await Category.findById(req.params.id);
        if (!category) {
            return res.status(404).json({ success: false, message: "Category not found." });
        }

        const listingCount = await Animal.countDocuments({ category: category.name });
        if (listingCount > 0) {
            return res.status(409).json({
                success: false,
                message: "This category is used by existing listings. Deactivate it instead."
            });
        }

        await category.deleteOne();
        return res.status(200).json({ success: true, message: "Category deleted." });
    } catch (error) {
        console.error("Category deletion failed:", error);
        return res.status(500).json({
            success: false,
            message: "Unable to delete this category right now."
        });
    }
};
