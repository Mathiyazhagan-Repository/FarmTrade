import express from "express";
import {
    deleteNotification,
    getNotifications,
    getUnreadNotificationCount,
    markAllNotificationsRead,
    markNotificationRead,
    streamNotifications
} from "../Controllers/notificationController.js";
import { authorize, protect } from "../Middlware/authMiddleware.js";

const router = express.Router();

router.use(protect, authorize("user", "seller"));
router.get("/stream", streamNotifications);
router.get("/unread-count", getUnreadNotificationCount);
router.get("/", getNotifications);
router.put("/read-all", markAllNotificationsRead);
router.patch("/read-all", markAllNotificationsRead);
router.put("/:id/read", markNotificationRead);
router.patch("/:id/read", markNotificationRead);
router.delete("/:id", deleteNotification);

export default router;
