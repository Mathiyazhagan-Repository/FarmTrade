import mongoose from "mongoose";
import Favorite from "../Models/Favorite.js";
import Notification from "../Models/Notification.js";
import PurchaseRequest from "../Models/PurchaseRequest.js";
import User from "../Models/User.js";

const activeEnquiryStatuses = ["new", "in_review", "pending", "responded"];
const orderableRequestStatuses = ["accepted", "awaiting_payment", "confirmed", "completed"];
const orderableSellerStatuses = [...orderableRequestStatuses, "cancelled"];
const fulfillmentStatuses = [
    "new",
    "processing",
    "ready_for_pickup",
    "in_transit",
    "delivered",
    "completed",
    "cancelled"
];

const isOrder = (request) => request.requestType === "direct_purchase" ||
    fulfillmentStatuses.includes(request.fulfillmentStatus) ||
    orderableRequestStatuses.includes(request.status) ||
    (request.status === "cancelled" &&
        (request.statusHistory || []).some((entry) => entry.status === "accepted"));

const orderStatusFrom = (request) => request.orderStatus || request.fulfillmentStatus ||
    (request.status === "completed"
        ? "completed"
        : request.status === "cancelled" &&
            (request.statusHistory || []).some((entry) => entry.status === "accepted")
            ? "cancelled"
            : "new");

const safeTargetPath = (targetPath) =>
    typeof targetPath === "string" && targetPath.startsWith("/") && !targetPath.startsWith("//")
        ? targetPath
        : "/notifications";

const serializeRequestActivity = (request) => ({
    id: request._id.toString(),
    type: isOrder(request) ? "order" : "purchase_request",
    title: request.animal?.title || "Livestock request",
    status: isOrder(request) ? orderStatusFrom(request) : request.status,
    createdAt: request.updatedAt,
    image: request.animal?.image || ""
});

const serializeNotificationActivity = (notification) => ({
    id: notification._id.toString(),
    type: "notification",
    title: notification.title,
    message: notification.message,
    targetPath: safeTargetPath(notification.targetPath),
    createdAt: notification.createdAt,
    unread: !notification.readAt
});

export const getUserDashboard = async (req, res) => {
    const userId = new mongoose.Types.ObjectId(req.user.id);

    try {
        const [
            user,
            favoriteCount,
            purchaseSummary,
            orderCount,
            recentRequests,
            unreadNotificationCount,
            recentNotifications
        ] = await Promise.all([
            User.findById(userId)
                .select("name email phone profileImage createdAt")
                .lean(),
            Favorite.countDocuments({ user: userId }),
            PurchaseRequest.aggregate([
                { $match: { buyer: userId } },
                {
                    $group: {
                        _id: null,
                        purchaseRequests: { $sum: 1 },
                        activeEnquiries: {
                            $sum: {
                                $cond: [{ $in: ["$status", activeEnquiryStatuses] }, 1, 0]
                            }
                        }
                    }
                }
            ]),
            PurchaseRequest.countDocuments({
                buyer: userId,
                $or: [
                    {
                        requestType: "direct_purchase"
                    },
                    {
                        fulfillmentStatus: { $in: fulfillmentStatuses },
                        status: { $in: orderableSellerStatuses }
                    },
                    { status: { $in: orderableRequestStatuses } },
                    { status: "cancelled", "statusHistory.status": "accepted" }
                ]
            }),
            PurchaseRequest.find({ buyer: userId })
                .select("status orderStatus requestType fulfillmentStatus updatedAt statusHistory animal")
                .populate("animal", "title image")
                .sort({ updatedAt: -1, _id: -1 })
                .limit(5)
                .lean(),
            Notification.countDocuments({ user: userId, readAt: null }),
            Notification.find({ user: userId })
                .select("title message targetPath readAt createdAt")
                .sort({ createdAt: -1, _id: -1 })
                .limit(5)
                .lean()
        ]);

        if (!user) {
            return res.status(404).json({
                success: false,
                message: "Account not found."
            });
        }

        const summary = purchaseSummary[0] || {};
        const activity = [
            ...recentRequests.map(serializeRequestActivity),
            ...recentNotifications.map(serializeNotificationActivity)
        ]
            .sort((first, second) => new Date(second.createdAt) - new Date(first.createdAt))
            .slice(0, 8);

        return res.status(200).json({
            success: true,
            data: {
                profile: {
                    id: user._id.toString(),
                    name: user.name,
                    email: user.email,
                    phone: user.phone || "",
                    profileImage: user.profileImage || "",
                    createdAt: user.createdAt
                },
                metrics: {
                    favorites: favoriteCount,
                    activeEnquiries: summary.activeEnquiries || 0,
                    purchaseRequests: summary.purchaseRequests || 0,
                    orders: orderCount,
                    unreadNotifications: unreadNotificationCount
                },
                recentActivity: activity
            }
        });
    } catch (error) {
        console.error("User dashboard retrieval failed:", error);
        return res.status(500).json({
            success: false,
            message: "Unable to load your dashboard right now."
        });
    }
};
