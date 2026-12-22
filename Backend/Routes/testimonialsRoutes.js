import express from "express";
import {
    createTestimonial,
    getAllTestimonials,
    getTestimonials,
    updateTestimonial
} from "../Controllers/testimonialController.js";
import { authorize, protect } from "../Middlware/authMiddleware.js";

const router = express.Router();

router.get("/", getTestimonials);
router.get("/admin", protect, authorize("admin"), getAllTestimonials);
router.post("/", protect, authorize("admin"), createTestimonial);
router.patch("/:id", protect, authorize("admin"), updateTestimonial);

export default router;
