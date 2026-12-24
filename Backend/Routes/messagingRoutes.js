import express from "express";
import { authorize, protect } from "../Middlware/authMiddleware.js";
import {
    getConversation,
    getConversations,
    sendMessage
} from "../Controllers/messagingController.js";

const router = express.Router();

router.use(protect);
router.get("/conversations", authorize("user", "seller"), getConversations);
router.get("/conversations/:id", authorize("user", "seller"), getConversation);
router.post("/conversations/:id/messages", authorize("user", "seller"), sendMessage);

export default router;
