import express from "express";
import {
    addSupportResponse,
    createSupportRequest,
    getAdminSupportRequests,
    getMySupportRequests,
    getSupportFAQs,
    getSupportRequest,
    updateSupportRequestStatus
} from "../Controllers/supportController.js";
import { authorize, protect } from "../Middlware/authMiddleware.js";

const router = express.Router();

router.get("/faqs", getSupportFAQs);
router.get("/admin/requests", protect, authorize("admin"), getAdminSupportRequests);
router.patch("/admin/requests/:id/status", protect, authorize("admin"), updateSupportRequestStatus);
router.post("/admin/requests/:id/responses", protect, authorize("admin"), addSupportResponse);
router.use(protect, authorize("user", "seller"));
router.post("/requests", createSupportRequest);
router.get("/requests/my", getMySupportRequests);
router.get("/requests/:id", getSupportRequest);

export default router;
