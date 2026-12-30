import dotenv from 'dotenv'
dotenv.config();

import app from "./app.js";
import connectDB from './Config/db.js';
import { startNegotiationExpiryWorker } from "./Utils/negotiationExpiry.js";

const PORT = process.env.PORT || 5000;

const startServer = async () => {
    if (!process.env.JWT_SECRET) {
        throw new Error('JWT_SECRET is required to start the backend.');
    }

    await connectDB();
    startNegotiationExpiryWorker();

    app.listen(PORT, () => {

        console.log(`Server is running on port ${PORT}`);

    })
}
startServer().catch((error) => {
    console.error("Backend startup failed:", error.message);
    process.exitCode = 1;
});