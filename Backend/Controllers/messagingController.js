import mongoose from "mongoose";
import Conversation from "../Models/Conversation.js";
import Message from "../Models/Message.js";
import PurchaseRequest from "../Models/PurchaseRequest.js";
import Animal from "../Models/Animal.js";
import { publishNotifications } from "../Utils/notifications.js";

const validationError = (res, message) =>
    res.status(400).json({ success: false, message });

const participantOnly = (conversation, userId) => (
    conversation &&
    [conversation.buyer?.toString?.(), conversation.seller?.toString?.()].includes(userId)
);

const populateConversation = (query) => query
    .populate("animal", "title category price priceUnit image images location")
    .populate("buyer", "name email phone")
    .populate("seller", "name sellerApplication.businessName");

const serializeConversation = (conversation, userId) => {
    const data = typeof conversation.toObject === "function"
        ? conversation.toObject()
        : conversation;
    const isBuyer = data.buyer?._id
        ? data.buyer._id.toString() === userId
        : data.buyer?.toString() === userId;
    const other = isBuyer
        ? (data.seller && typeof data.seller.name === "string" ? data.seller : null)
        : (data.buyer && typeof data.buyer.name === "string" ? data.buyer : null);
    return {
        id: data._id.toString(),
        animal: data.animal && typeof data.animal.title === "string" ? data.animal : null,
        buyer: data.buyer && typeof data.buyer.name === "string" ? data.buyer : null,
        seller: data.seller && typeof data.seller.name === "string" ? data.seller : null,
        otherParticipant: other,
        role: isBuyer ? "buyer" : "seller",
        lastMessage: data.lastMessage || "",
        lastMessageAt: data.lastMessageAt || data.updatedAt,
        unreadCount: isBuyer ? data.unreadBuyer || 0 : data.unreadSeller || 0,
        updatedAt: data.updatedAt
    };
};

const serializeMessage = (message, userId) => {
    const data = typeof message.toObject === "function" ? message.toObject() : message;
    return {
        id: data._id.toString(),
        body: data.body,
        senderId: data.sender?.toString?.() || data.sender?._id?.toString?.() || null,
        isMine: (data.sender?.toString?.() || data.sender?._id?.toString?.()) === userId,
        readAt: data.readAt || null,
        createdAt: data.createdAt
    };
};

export const ensureConversationForEnquiry = async (enquiry) => {
    if (!enquiry?.buyer || !enquiry?.seller || !enquiry?.animal) return null;
    let conversation;
    try {
        conversation = await Conversation.findOneAndUpdate(
            {
                buyer: enquiry.buyer,
                seller: enquiry.seller,
                animal: enquiry.animal
            },
            {
                $set: {
                    enquiry: enquiry._id
                }
            },
            { upsert: true, new: true, setDefaultsOnInsert: true, runValidators: true }
        );
    } catch (error) {
        conversation = await Conversation.findOne({
            buyer: enquiry.buyer,
            seller: enquiry.seller,
            animal: enquiry.animal
        });
    }
    return conversation;
};

export const getConversations = async (req, res) => {
    try {
        const role = req.user.role;
        const participation = role === "seller"
            ? { seller: req.user.id }
            : { buyer: req.user.id };
        const enquiries = await PurchaseRequest.find(participation)
            .select("_id animal buyer seller message status updatedAt")
            .sort({ updatedAt: -1 })
            .lean();

        const ensured = [];
        for (const enquiry of enquiries) {
            if (!enquiry.animal || !enquiry.buyer || !enquiry.seller) continue;
            const conversation = await ensureConversationForEnquiry(enquiry);
            if (!conversation) continue;
            if (enquiry.message) {
                const hasMessage = await Message.exists({ conversation: conversation._id });
                if (!hasMessage) {
                    const initialMessage = await Message.create({
                        conversation: conversation._id,
                        sender: enquiry.buyer,
                        body: enquiry.message
                    });
                    await Conversation.updateOne(
                        { _id: conversation._id },
                        {
                            $set: {
                                lastMessage: enquiry.message,
                                lastMessageAt: initialMessage.createdAt,
                                lastSender: enquiry.buyer
                            },
                            $inc: { unreadSeller: 1 }
                        }
                    );
                }
            }
            ensured.push(conversation);
        }

        const ids = [...new Set(ensured.map((item) => item._id.toString()))];
        const conversations = ids.length
            ? await populateConversation(
                Conversation.find({ _id: { $in: ids } }).sort({ lastMessageAt: -1, updatedAt: -1 })
            )
            : [];
        return res.status(200).json({
            success: true,
            data: conversations.map((conversation) => serializeConversation(conversation, req.user.id))
        });
    } catch (error) {
        console.error("Conversations could not be loaded:", error);
        return res.status(500).json({
            success: false,
            message: "Conversations could not be loaded right now."
        });
    }
};

export const getConversation = async (req, res) => {
    if (!mongoose.isValidObjectId(req.params.id)) {
        return validationError(res, "Conversation ID is invalid.");
    }
    try {
        const conversation = await populateConversation(
            Conversation.findOne({
                _id: req.params.id,
                $or: [{ buyer: req.user.id }, { seller: req.user.id }]
            })
        );
        if (!conversation) {
            return res.status(404).json({ success: false, message: "Conversation not found." });
        }
        const messages = await Message.find({ conversation: conversation._id })
            .populate("sender", "name")
            .sort({ createdAt: 1, _id: 1 });

        const isBuyer = conversation.buyer?.toString?.() === req.user.id ||
            conversation.buyer?._id?.toString() === req.user.id;
        await Conversation.updateOne(
            { _id: conversation._id },
            { $set: isBuyer ? { unreadBuyer: 0 } : { unreadSeller: 0 } }
        );
        await Message.updateMany(
            { conversation: conversation._id, sender: { $ne: req.user.id }, readAt: null },
            { $set: { readAt: new Date() } }
        );
        conversation.unreadBuyer = isBuyer ? 0 : conversation.unreadBuyer;
        conversation.unreadSeller = isBuyer ? conversation.unreadSeller : 0;

        return res.status(200).json({
            success: true,
            data: serializeConversation(conversation, req.user.id),
            messages: messages.map((message) => serializeMessage(message, req.user.id))
        });
    } catch (error) {
        console.error("Conversation could not be loaded:", error);
        return res.status(500).json({
            success: false,
            message: "Conversation details could not be loaded right now."
        });
    }
};

export const sendMessage = async (req, res) => {
    if (!mongoose.isValidObjectId(req.params.id)) {
        return validationError(res, "Conversation ID is invalid.");
    }
    const body = typeof req.body?.body === "string" ? req.body.body.trim() : "";
    if (body.length < 1 || body.length > 2000) {
        return validationError(res, "Message must be between 1 and 2,000 characters.");
    }
    try {
        const conversation = await Conversation.findOne({
            _id: req.params.id,
            $or: [{ buyer: req.user.id }, { seller: req.user.id }]
        });
        if (!conversation) {
            return res.status(404).json({ success: false, message: "Conversation not found." });
        }
        if (!participantOnly(conversation, req.user.id)) {
            return res.status(403).json({ success: false, message: "You cannot send in this conversation." });
        }

        const message = await Message.create({
            conversation: conversation._id,
            sender: req.user.id,
            body
        });
        const isBuyer = conversation.buyer.toString() === req.user.id;
        const recipient = isBuyer ? conversation.seller : conversation.buyer;
        await Conversation.updateOne(
            { _id: conversation._id },
            {
                $set: {
                    lastMessage: body,
                    lastMessageAt: message.createdAt,
                    lastSender: req.user.id
                },
                $inc: isBuyer ? { unreadSeller: 1 } : { unreadBuyer: 1 }
            }
        );
        await publishNotifications([{
            user: recipient,
            eventKey: `message:${message._id}`,
            type: "message.received",
            title: "New marketplace message",
            message: body.length > 90 ? `${body.slice(0, 87)}…` : body,
            targetPath: isBuyer
                ? `/seller/messages/${conversation._id}`
                : `/messages/${conversation._id}`
        }], "Marketplace message");

        return res.status(201).json({
            success: true,
            message: "Message sent.",
            data: serializeMessage(message, req.user.id)
        });
    } catch (error) {
        console.error("Message could not be sent:", error);
        return res.status(500).json({
            success: false,
            message: "Message could not be sent right now."
        });
    }
};
