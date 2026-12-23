import express from "express";
import { addFavorite, getFavorites, removeFavorite } from "../Controllers/favoriteController.js";
import { protect } from "../Middlware/authMiddleware.js";

const router = express.Router();

router.use(protect);
router.get("/", getFavorites);
router.post("/:animalId", addFavorite);
router.delete("/:animalId", removeFavorite);

export default router;
