import mongoose from "mongoose";
import Animal from "../Models/Animal.js";
import ContactInquiry from "../Models/ContactInquiry.js";
import PurchaseRequest from "../Models/PurchaseRequest.js";
import SellerProfile from "../Models/SellerProfile.js";
import User from "../Models/User.js";

const startOfRecentWeek = () => {
    const start = new Date();
    start.setUTCHours(0, 0, 0, 0);
    start.setUTCDate(start.getUTCDate() - 6);
    return start;
};

const dateKeysForWeek = (start) =>
    Array.from({ length: 7 }, (_, index) => {
        const date = new Date(start);
        date.setUTCDate(date.getUTCDate() + index);
        return date.toISOString().slice(0, 10);
    });

const dashboardFacet = (ownerId, start, summary, additionalMatch = {}) => [
    { $match: { seller: ownerId, ...additionalMatch } },
    {
        $facet: {
            summary: [
                { $group: { _id: null, ...summary } }
            ],
            activity: [
                { $match: { createdAt: { $gte: start } } },
                {
                    $group: {
                        _id: {
                            $dateToString: {
                                format: "%Y-%m-%d",
                                date: "$createdAt",
                                timezone: "UTC"
                            }
                        },
                        count: { $sum: 1 }
                    }
                },
                { $sort: { _id: 1 } }
            ]
        }
    }
];

const asTimeline = (dateKeys, activity = []) => {
    const countByDate = new Map(activity.map((entry) => [entry._id, entry.count]));
    return dateKeys.map((date) => ({
        date,
        count: countByDate.get(date) || 0
    }));
};

const profileCompletion = (profile) => {
    const fields = [
        profile?.businessName,
        profile?.sellerType,
        profile?.farmAddress,
        profile?.locality,
        profile?.district,
        profile?.state,
        profile?.pinCode,
        profile?.businessPhone
    ];
    const complete = fields.filter((value) =>
        typeof value === "string" && value.trim().length > 0
    ).length;
    return {
        completed: complete,
        total: fields.length,
        percentage: Math.round((complete / fields.length) * 100)
    };
};

const findRecentListings = (sellerId) =>
    Animal.find({ seller: sellerId })
        .select("title category price image availability reviewStatus createdAt")
        .sort({ createdAt: -1, _id: -1 })
        .limit(5)
        .lean();

const findRecentInquiries = (sellerId) =>
    ContactInquiry.find({ seller: sellerId, type: "seller" })
        .select("name message status createdAt animal")
        .populate("animal", "title")
        .sort({ createdAt: -1, _id: -1 })
        .limit(5)
        .lean();

const findRecentPurchaseRequests = (sellerId) =>
    PurchaseRequest.find({ seller: sellerId })
        .select("message status sellerResponse createdAt buyer animal")
        .populate("buyer", "name")
        .populate("animal", "title")
        .sort({ createdAt: -1, _id: -1 })
        .limit(5)
        .lean();

const sellerDetailsFrom = (user, profile) => {
    if (profile) return profile;
    const legacy = user.sellerApplication || {};
    return {
        businessName: legacy.businessName || "",
        farmAddress: legacy.address || "",
        locality: legacy.location || "",
        businessPhone: legacy.phone || ""
    };
};

const buyerActivityFrom = (inquiries, purchaseRequests) => [
    ...inquiries.map((inquiry) => ({
        id: inquiry._id.toString(),
        type: "inquiry",
        buyerName: inquiry.name,
        listingTitle: inquiry.animal?.title || null,
        message: inquiry.message,
        status: inquiry.status,
        createdAt: inquiry.createdAt
    })),
    ...purchaseRequests.map((request) => ({
        id: request._id.toString(),
        type: "purchase_request",
        buyerName: request.buyer?.name || null,
        listingTitle: request.animal?.title || null,
        message: request.message,
        status: request.status,
        createdAt: request.createdAt
    }))
].sort((first, second) => new Date(second.createdAt) - new Date(first.createdAt)).slice(0, 5);

export const getSellerDashboard = async (req, res) => {
    const sellerId = new mongoose.Types.ObjectId(req.user.id);
    const weekStart = startOfRecentWeek();
    const dateKeys = dateKeysForWeek(weekStart);
    const approvedListing = {
        $eq: [{ $ifNull: ["$reviewStatus", "approved"] }, "approved"]
    };
    const animalSummary = {
        totalListings: { $sum: 1 },
        activeListings: {
            $sum: {
                $cond: [
                    { $and: [approvedListing, { $eq: ["$availability", "available"] }] },
                    1,
                    0
                ]
            }
        },
        pendingListings: {
            $sum: { $cond: [{ $eq: ["$reviewStatus", "pending"] }, 1, 0] }
        },
        soldListings: {
            $sum: {
                $cond: [
                    { $and: [approvedListing, { $eq: ["$availability", "sold"] }] },
                    1,
                    0
                ]
            }
        }
    };
    const interactionSummary = {
        total: { $sum: 1 },
        pending: {
            $sum: {
                $cond: [{ $in: ["$status", ["new", "in_review", "pending"]] }, 1, 0]
            }
        }
    };

    try {
        const [
            animalFacets,
            inquiryFacets,
            purchaseFacets,
            recentListings,
            recentInquiries,
            recentPurchaseRequests,
            user,
            sellerProfile
        ] = await Promise.all([
            Animal.aggregate(dashboardFacet(sellerId, weekStart, animalSummary)),
            ContactInquiry.aggregate(
                dashboardFacet(sellerId, weekStart, interactionSummary, { type: "seller" })
            ),
            PurchaseRequest.aggregate(dashboardFacet(sellerId, weekStart, interactionSummary)),
            findRecentListings(sellerId),
            findRecentInquiries(sellerId),
            findRecentPurchaseRequests(sellerId),
            User.findById(sellerId)
                .select("name profileImage role sellerApplication")
                .lean(),
            SellerProfile.findOne({ userId: sellerId }).lean()
        ]);

        if (!user) {
            return res.status(404).json({
                success: false,
                message: "Seller account not found."
            });
        }

        const animals = animalFacets[0] || {};
        const inquiries = inquiryFacets[0] || {};
        const purchaseRequests = purchaseFacets[0] || {};
        const animalCounts = animals.summary?.[0] || {};
        const inquiryCounts = inquiries.summary?.[0] || {};
        const purchaseCounts = purchaseRequests.summary?.[0] || {};
        const sellerProfileData = sellerDetailsFrom(user, sellerProfile);
        const sellerStatus = sellerProfile?.status ||
            (user.role === "seller" ? "active" : user.sellerApplication?.status || "incomplete");
        const recentBuyerActivity = buyerActivityFrom(recentInquiries, recentPurchaseRequests);

        return res.status(200).json({
            success: true,
            data: {
                seller: {
                    name: user.name,
                    profileImage: user.profileImage,
                    businessName: sellerProfileData.businessName || user.name,
                    status: sellerStatus,
                    profileCompletion: profileCompletion(sellerProfileData)
                },
                metrics: {
                    totalListings: animalCounts.totalListings || 0,
                    activeListings: animalCounts.activeListings || 0,
                    pendingListings: animalCounts.pendingListings || 0,
                    soldListings: animalCounts.soldListings || 0,
                    totalEnquiries: (inquiryCounts.total || 0) + (purchaseCounts.total || 0),
                    pendingPurchaseRequests: purchaseCounts.pending || 0,
                    completedOrders: null,
                    salesTotal: null
                },
                recentActivity: {
                    listings: recentListings,
                    buyerActivity: recentBuyerActivity,
                    orders: null,
                    notifications: null
                },
                trends: {
                    listingActivity: asTimeline(dateKeys, animals.activity),
                    enquiryTrend: asTimeline(
                        dateKeys,
                        [...(inquiries.activity || []), ...(purchaseRequests.activity || [])]
                            .reduce((combined, entry) => {
                                const existing = combined.find((item) => item._id === entry._id);
                                if (existing) existing.count += entry.count;
                                else combined.push({ ...entry });
                                return combined;
                            }, [])
                    ),
                    salesTrend: null,
                    orderStatusDistribution: null
                },
                availability: {
                    orders: false,
                    sales: false,
                    notifications: false
                }
            }
        });
    } catch (error) {
        console.error("Seller dashboard retrieval failed:", error);
        return res.status(500).json({
            success: false,
            message: "Unable to load your seller dashboard right now."
        });
    }
};
