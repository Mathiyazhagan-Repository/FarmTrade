import express from "express";
import {
    getNotifications,
    markAllNotificationsRead,
    markNotificationRead
} from "../Controllers/notificationController.js";
import { authorize, protect } from "../Middlware/authMiddleware.js";

const router = express.Router();

router.use(protect, authorize("user", "seller"));
router.get("/", getNotifications);
router.patch("/read-all", markAllNotificationsRead);
router.patch("/:id/read", markNotificationRead);

export default router;
