import express from "express";
import {
    createCategory,
    deleteCategory,
    getAllCategories,
    getCategories,
    getCategoryBySlug,
    updateCategory
} from "../Controllers/categoryController.js";
import { authorize, protect } from "../Middlware/authMiddleware.js";

const router = express.Router();

router.get("/", getCategories);
router.get("/admin", protect, authorize("admin"), getAllCategories);
router.get("/slug/:slug", getCategoryBySlug);
router.post("/", protect, authorize("admin"), createCategory);
router.put("/:id", protect, authorize("admin"), updateCategory);
router.delete("/:id", protect, authorize("admin"), deleteCategory);

export default router;
