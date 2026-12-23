import mongoose from "mongoose";
import Notification from "../Models/Notification.js";

const serializeNotification = (notification) => ({
    id: notification._id.toString(),
    type: notification.type,
    title: notification.title,
    message: notification.message,
    targetPath: notification.targetPath,
    readAt: notification.readAt,
    createdAt: notification.createdAt
});

export const getNotifications = async (req, res) => {
    try {
        const [notifications, unreadCount] = await Promise.all([
            Notification.find({ user: req.user.id })
                .sort({ createdAt: -1, _id: -1 })
                .limit(30)
                .lean(),
            Notification.countDocuments({ user: req.user.id, readAt: null })
        ]);
        return res.status(200).json({
            success: true,
            data: {
                notifications: notifications.map(serializeNotification),
                unreadCount
            }
        });
    } catch (error) {
        console.error("Notifications could not be loaded:", error);
        return res.status(500).json({
            success: false,
            message: "Notifications could not be loaded right now."
        });
    }
};

export const markNotificationRead = async (req, res) => {
    if (!mongoose.isValidObjectId(req.params.id)) {
        return res.status(400).json({
            success: false,
            message: "Notification ID is invalid."
        });
    }
    try {
        const notification = await Notification.findOne({
            _id: req.params.id,
            user: req.user.id
        }).lean();
        if (!notification) {
            return res.status(404).json({
                success: false,
                message: "Notification not found."
            });
        }
        const readAt = notification.readAt || new Date();
        if (!notification.readAt) {
            await Notification.updateOne(
                { _id: req.params.id, user: req.user.id, readAt: null },
                { $set: { readAt } }
            );
        }
        return res.status(200).json({
            success: true,
            data: { readAt }
        });
    } catch (error) {
        console.error("Notification could not be marked as read:", error);
        return res.status(500).json({
            success: false,
            message: "This notification could not be updated right now."
        });
    }
};

export const markAllNotificationsRead = async (req, res) => {
    try {
        const result = await Notification.updateMany(
            { user: req.user.id, readAt: null },
            { $set: { readAt: new Date() } }
        );
        return res.status(200).json({
            success: true,
            data: { updatedCount: result.modifiedCount }
        });
    } catch (error) {
        console.error("Notifications could not be marked as read:", error);
        return res.status(500).json({
            success: false,
            message: "Notifications could not be updated right now."
        });
    }
};
