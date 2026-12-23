import assert from "node:assert/strict";
import { afterEach, test } from "node:test";
import mongoose from "mongoose";
import connectDB from "../Config/db.js";

const originalConnect = mongoose.connect;
const originalMongoUri = process.env.MONGO_URI;

afterEach(() => {
    mongoose.connect = originalConnect;
    if (originalMongoUri === undefined) {
        delete process.env.MONGO_URI;
    } else {
        process.env.MONGO_URI = originalMongoUri;
    }
});

test("database connection failures propagate so the API cannot start disconnected", async () => {
    const connectionError = new Error("Database unavailable");
    let options;
    process.env.MONGO_URI = "mongodb://database.test/farmtrade";
    mongoose.connect = async (_uri, connectionOptions) => {
        options = connectionOptions;
        throw connectionError;
    };

    await assert.rejects(connectDB(), connectionError);
    assert.equal(options.serverSelectionTimeoutMS, 15000);
});

test("database startup rejects a missing Mongo connection string", async () => {
    delete process.env.MONGO_URI;
    let connectCalled = false;
    mongoose.connect = async () => {
        connectCalled = true;
    };

    await assert.rejects(connectDB(), /MONGO_URI is required/);
    assert.equal(connectCalled, false);
});
