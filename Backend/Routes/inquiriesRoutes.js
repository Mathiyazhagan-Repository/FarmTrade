import express from "express";
import {
    createContactInquiry,
    createListingReport,
    createPurchaseRequest,
    getMarketplaceInbox,
    getMarketplaceInboxNotifications,
    updateMarketplaceInboxStatus
} from "../Controllers/inquiryController.js";
import { authorize, protect } from "../Middlware/authMiddleware.js";

const router = express.Router();

router.post("/", createContactInquiry);
router.get("/admin/notifications", protect, authorize("admin"), getMarketplaceInboxNotifications);
router.get("/admin", protect, authorize("admin"), getMarketplaceInbox);
router.patch("/admin/:type/:id", protect, authorize("admin"), updateMarketplaceInboxStatus);
router.post("/animals/:animalId/purchase-requests", protect, authorize("user", "seller"), createPurchaseRequest);
router.post("/animals/:animalId/reports", protect, authorize("user", "seller"), createListingReport);

export default router;
