import Favorite from "../Models/Favorite.js";
import Notification from "../Models/Notification.js";

export const NOTIFICATION_FAILURE_MESSAGE =
    "The change was saved, but some notifications could not be delivered.";

export const isPublicAvailableListing = (animal) => (
    animal?.availability === "available" &&
    !animal.archivedAt &&
    (!animal.reviewStatus || animal.reviewStatus === "approved")
);

const recipientId = (user) => user?._id || user;

export const publishNotifications = async (entries, context) => {
    const operations = entries
        .filter((entry) => recipientId(entry.user))
        .map((entry) => {
            const user = recipientId(entry.user);
            const notification = { ...entry, user };
            return {
                updateOne: {
                    filter: { user, eventKey: entry.eventKey },
                    update: { $setOnInsert: notification },
                    upsert: true
                }
            };
        });

    if (operations.length === 0) return true;

    try {
        await Notification.bulkWrite(operations, { ordered: false });
        return true;
    } catch (error) {
        console.error(`${context} notifications could not be created:`, error);
        return false;
    }
};

export const notifyFavoriteOwnersListingUnavailable = async (animal, reason) => {
    try {
        const favorites = await Favorite.find({ animal: animal._id })
            .select("user")
            .lean();
        const eventKey = `listing:${animal._id}:unavailable:${Date.now()}`;
        return publishNotifications(
            favorites.map(({ user }) => ({
                user,
                eventKey,
                type: "favorite.unavailable",
                title: "A saved listing is unavailable",
                message: `${animal.title} is now ${reason}. Review or remove it from your favorites.`,
                targetPath: "/favorites"
            })),
            "Saved listing"
        );
    } catch (error) {
        console.error("Saved-listing notifications could not be prepared:", error);
        return false;
    }
};
