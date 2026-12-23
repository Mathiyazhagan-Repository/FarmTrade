import express from "express";
import {
    cancelEnquiry,
    createEnquiry,
    getEnquiry,
    getMyEnquiries,
    getSellerEnquiries,
    replyToEnquiry,
    updateSellerEnquiry
} from "../Controllers/enquiryController.js";
import { authorize, protect } from "../Middlware/authMiddleware.js";

const router = express.Router();

router.use(protect);
router.post("/", authorize("user", "seller"), createEnquiry);
router.get("/my", authorize("user", "seller"), getMyEnquiries);
router.get("/seller", authorize("seller"), getSellerEnquiries);
router.get("/:id", authorize("user", "seller"), getEnquiry);
router.put("/:id/cancel", authorize("user", "seller"), cancelEnquiry);
router.put("/:id/follow-up", authorize("user", "seller"), replyToEnquiry);
router.put("/:id/respond", authorize("seller"), updateSellerEnquiry);

export default router;
