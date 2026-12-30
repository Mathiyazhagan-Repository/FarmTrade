import mongoose from "mongoose";
import PurchaseRequest from "../Models/PurchaseRequest.js";
import Notification from "../Models/Notification.js";
import {
    publishNotifications,
    subscribeToNotificationUpdates
} from "../Utils/notifications.js";
import { syncSellerEnquiryOwners } from "../Utils/enquiryOwnership.js";

const serializeNotification = (notification) => ({
    id: notification._id.toString(),
    type: notification.type,
    title: notification.title,
    message: notification.message,
    targetPath: notification.targetPath,
    readAt: notification.readAt,
    createdAt: notification.createdAt
});

export const streamNotifications = (req, res) => {
    res.status(200);
    res.set({
        "Content-Type": "text/event-stream",
        "Cache-Control": "no-cache, no-transform",
        Connection: "keep-alive",
        "X-Accel-Buffering": "no"
    });
    res.flushHeaders();
    res.write(": connected\n\n");

    const unsubscribe = subscribeToNotificationUpdates(req.user.id, res);
    const heartbeat = setInterval(() => {
        if (!res.destroyed && !res.writableEnded) res.write(": keep-alive\n\n");
    }, 20_000);
    res.on("close", () => {
        clearInterval(heartbeat);
        unsubscribe();
    });
};

const reconcilePendingSellerEnquiries = async (sellerId) => {
    await syncSellerEnquiryOwners(sellerId);
    const enquiries = await PurchaseRequest.find({
        seller: sellerId,
        status: { $in: ["new", "in_review", "pending", "responded", "accepted", "awaiting_payment", "confirmed"] }
    })
        .select("_id animal")
        .populate("animal", "title")
        .sort({ createdAt: -1 })
        .limit(30)
        .lean();

    return publishNotifications(enquiries.map((enquiry) => ({
        user: sellerId,
        eventKey: `enquiry:${enquiry._id}:received`,
        type: "enquiry.received",
        title: "A buyer sent an enquiry",
        message: `A buyer is interested in ${enquiry.animal?.title || "your listing"}.`,
        targetPath: `/seller/purchase-requests/${enquiry._id}`
    })), "Pending seller enquiry");
};

const reconcileBuyerEnquiries = async (buyerId) => {
    const enquiries = await PurchaseRequest.find({
        buyer: buyerId,
        status: { $in: ["new", "in_review", "pending", "responded", "accepted", "awaiting_payment", "confirmed"] }
    })
        .select("_id animal")
        .populate("animal", "title")
        .sort({ updatedAt: -1 })
        .limit(30)
        .lean();

    return publishNotifications(enquiries.map((enquiry) => ({
        user: buyerId,
        eventKey: `enquiry:${enquiry._id}:sent`,
        type: "enquiry.sent",
        title: "Your purchase request was sent",
        message: `Your request about ${enquiry.animal?.title || "this listing"} is with the seller.`,
        targetPath: `/purchase-requests/${enquiry._id}`
    })), "Buyer enquiry");
};

export const getNotifications = async (req, res) => {
    try {
        const notificationsSynchronized = req.user.role === "seller"
            ? await reconcilePendingSellerEnquiries(req.user.id)
            : await reconcileBuyerEnquiries(req.user.id);
        if (!notificationsSynchronized) {
            return res.status(500).json({
                success: false,
                message: "Your enquiry notifications could not be synchronized. Try again."
            });
        }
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

export const getUnreadNotificationCount = async (req, res) => {
    try {
        const unreadCount = await Notification.countDocuments({
            user: req.user.id,
            readAt: null
        });
        return res.status(200).json({
            success: true,
            data: { unreadCount }
        });
    } catch (error) {
        console.error("Unread notification count could not be loaded:", error);
        return res.status(500).json({
            success: false,
            message: "The unread notification count could not be loaded right now."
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

export const deleteNotification = async (req, res) => {
    if (!mongoose.isValidObjectId(req.params.id)) {
        return res.status(400).json({
            success: false,
            message: "Notification ID is invalid."
        });
    }
    try {
        const result = await Notification.deleteOne({
            _id: req.params.id,
            user: req.user.id
        });
        if (result.deletedCount === 0) {
            return res.status(404).json({
                success: false,
                message: "Notification not found."
            });
        }
        return res.status(200).json({
            success: true,
            data: { id: req.params.id }
        });
    } catch (error) {
        console.error("Notification could not be deleted:", error);
        return res.status(500).json({
            success: false,
            message: "This notification could not be deleted right now."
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
