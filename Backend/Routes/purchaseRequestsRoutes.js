import express from "express";
import {
    cancelEnquiry,
    confirmPurchaseRequestCompletion,
    confirmPurchaseRequestReceipt,
    createEnquiry,
    getEnquiry,
    getMyEnquiries,
    replyToEnquiry,
    simulatePurchaseRequestPayment
} from "../Controllers/enquiryController.js";
import {
    createPurchaseRequestReview,
    getPurchaseRequestReview
} from "../Controllers/reviewController.js";
import { authorize, protect } from "../Middlware/authMiddleware.js";

const router = express.Router();

router.use(protect, authorize("user", "seller"));
router.post("/", createEnquiry);
router.get("/my", getMyEnquiries);
router.put("/:id/confirm-completion", confirmPurchaseRequestCompletion);
router.put("/:id/confirm-receipt", confirmPurchaseRequestReceipt);
router.put("/:id/demo-payment", simulatePurchaseRequestPayment);
router.get("/:id/review", getPurchaseRequestReview);
router.post("/:id/review", createPurchaseRequestReview);
router.get("/:id", getEnquiry);
router.put("/:id/cancel", cancelEnquiry);
router.put("/:id/follow-up", replyToEnquiry);

export default router;
