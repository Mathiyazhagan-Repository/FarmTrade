import mongoose from "mongoose";
import Animal from "../Models/Animal.js";
import Favorite from "../Models/Favorite.js";
import { includeLegacyAvailableListings, withPublicVisibility } from "../Utils/marketplaceQuery.js";

const animalFields = [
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
    "age",
    "ageMonths",
    "gender",
    "weightKg",
    "availability",
    "reviewStatus",
    "archivedAt",
    "description",
    "healthDetails",
    "vaccinationDetails",
    "feedingDetails",
    "additionalDetails",
    "image",
    "images",
    "seller",
    "createdAt"
].join(" ");

const sellerFields = "name profileImage sellerApplication.businessName sellerApplication.location";

const serializeFavorite = (favorite, animal = null) => ({
    id: favorite._id.toString(),
    animalId: favorite.animal.toString(),
    createdAt: favorite.createdAt,
    animal
});

const findPublicAnimals = (filter) => Animal.find(filter)
    .select(animalFields)
    .populate("seller", sellerFields)
    .lean();

export const getFavorites = async (req, res) => {
    try {
        const favorites = await Favorite.find({ user: req.user.id })
            .sort({ createdAt: -1, _id: -1 })
            .lean();
        const animalIds = [...new Set(favorites.map((favorite) => favorite.animal.toString()))];
        const animals = animalIds.length
            ? await findPublicAnimals(withPublicVisibility({ _id: { $in: animalIds } }))
            : [];
        const animalsById = new Map(animals.map((animal) => [animal._id.toString(), animal]));

        return res.status(200).json({
            success: true,
            data: favorites.map((favorite) => serializeFavorite(
                favorite,
                animalsById.get(favorite.animal.toString()) || null
            ))
        });
    } catch (error) {
        console.error("Favorite retrieval failed:", error);
        return res.status(500).json({
            success: false,
            message: "Unable to load your favorites right now."
        });
    }
};

export const addFavorite = async (req, res) => {
    const { animalId } = req.params;
    if (!mongoose.isValidObjectId(animalId)) {
        return res.status(400).json({ success: false, message: "Listing ID is invalid." });
    }

    const ownerFilter = { user: req.user.id, animal: animalId };

    try {
        const existing = await Favorite.findOne(ownerFilter).lean();
        if (existing) {
            const animal = (await findPublicAnimals(withPublicVisibility({ _id: animalId })))[0] || null;
            return res.status(200).json({
                success: true,
                data: serializeFavorite(existing, animal)
            });
        }

        const availableListingFilter = withPublicVisibility(includeLegacyAvailableListings({
            _id: animalId,
            availability: "available"
        }));
        const animal = (await findPublicAnimals(availableListingFilter))[0];
        if (!animal) {
            return res.status(404).json({
                success: false,
                message: "This listing is no longer available to save."
            });
        }

        let favorite;
        try {
            favorite = await Favorite.create(ownerFilter);
        } catch (error) {
            if (error.code !== 11000) throw error;

            favorite = await Favorite.findOne(ownerFilter).lean();
            if (!favorite) throw error;

            return res.status(200).json({
                success: true,
                data: serializeFavorite(favorite, animal)
            });
        }

        return res.status(201).json({
            success: true,
            data: serializeFavorite(favorite, animal)
        });
    } catch (error) {
        console.error("Favorite creation failed:", error);
        return res.status(500).json({
            success: false,
            message: "Unable to save this listing right now."
        });
    }
};

export const removeFavorite = async (req, res) => {
    const { animalId } = req.params;
    if (!mongoose.isValidObjectId(animalId)) {
        return res.status(400).json({ success: false, message: "Listing ID is invalid." });
    }

    try {
        const removed = await Favorite.findOneAndDelete({
            user: req.user.id,
            animal: animalId
        }).lean();

        return res.status(200).json({
            success: true,
            data: {
                animalId,
                removed: Boolean(removed)
            }
        });
    } catch (error) {
        console.error("Favorite removal failed:", error);
        return res.status(500).json({
            success: false,
            message: "Unable to remove this favorite right now."
        });
    }
};
