import express from "express";
import {
    createSellerOnboarding,
    getSellerAccount,
    getSellerStatus,
    updateSellerAccount
} from "../Controllers/sellerOnboardingController.js";
import { getSellerDashboard } from "../Controllers/sellerDashboardController.js";
import { authorize, protect } from "../Middlware/authMiddleware.js";

const router = express.Router();

router.get("/dashboard", protect, authorize("seller"), getSellerDashboard);
router.post("/onboarding", protect, createSellerOnboarding);
router.get("/me", protect, getSellerAccount);
router.put("/me", protect, updateSellerAccount);
router.get("/status", protect, getSellerStatus);

export default router;
