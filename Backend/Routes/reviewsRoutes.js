import express from "express";
import {
    deleteReview,
    getAnimalReviews,
    getMySellerReviews,
    getMyReviews,
    getSellerReviews,
    updateReview
} from "../Controllers/reviewController.js";
import { authorize, protect } from "../Middlware/authMiddleware.js";

const router = express.Router();

router.get("/animals/:animalId", getAnimalReviews);
router.get("/sellers/:sellerId", getSellerReviews);
router.get("/seller/me", protect, authorize("seller"), getMySellerReviews);
router.get("/my", protect, authorize("user", "seller"), getMyReviews);
router.put("/:id", protect, authorize("user", "seller"), updateReview);
router.delete("/:id", protect, authorize("user", "seller"), deleteReview);

export default router;
