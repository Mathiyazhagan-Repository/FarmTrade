import express from "express";
import {
    getFeaturedSellers,
    getSellerProfile,
    getSellers,
    setSellerFeatured
} from "../Controllers/sellerController.js";
import { authorize, protect } from "../Middlware/authMiddleware.js";

const router = express.Router();

router.get("/featured", getFeaturedSellers);
router.get("/", getSellers);
router.get("/:id", getSellerProfile);
router.patch("/:id/featured", protect, authorize("admin"), setSellerFeatured);

export default router;
