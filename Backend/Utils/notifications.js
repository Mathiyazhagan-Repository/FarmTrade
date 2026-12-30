import Favorite from "../Models/Favorite.js";
import Notification from "../Models/Notification.js";

const notificationSubscribers = new Map();

export const NOTIFICATION_FAILURE_MESSAGE =
    "The change was saved, but some notifications could not be delivered.";

export const subscribeToNotificationUpdates = (userId, response) => {
    const key = userId.toString();
    const subscribers = notificationSubscribers.get(key) || new Set();
    subscribers.add(response);
    notificationSubscribers.set(key, subscribers);

    return () => {
        subscribers.delete(response);
        if (subscribers.size === 0) notificationSubscribers.delete(key);
    };
};

const notifyConnectedUser = (userId) => {
    const key = userId?.toString();
    const subscribers = notificationSubscribers.get(key);
    if (!subscribers) return;

    for (const response of subscribers) {
        if (response.destroyed || response.writableEnded) {
            subscribers.delete(response);
            continue;
        }
        try {
            response.write("event: notification\ndata: {}\n\n");
        } catch (error) {
            console.error("A connected notification client could not be updated:", error);
            subscribers.delete(response);
        }
    }

    if (subscribers.size === 0) notificationSubscribers.delete(key);
};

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
        const result = await Notification.bulkWrite(operations, { ordered: false });
        const insertedIndexes = Object.keys(result.upsertedIds || {}).map(Number);
        if (insertedIndexes.length > 0) {
            insertedIndexes.forEach((index) => {
                notifyConnectedUser(operations[index]?.updateOne?.update?.$setOnInsert?.user);
            });
        } else if (result.upsertedCount > 0) {
            entries.forEach((entry) => notifyConnectedUser(recipientId(entry.user)));
        }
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
