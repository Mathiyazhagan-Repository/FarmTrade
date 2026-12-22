import assert from "node:assert/strict";
import { after, before, test } from "node:test";
import { createServer } from "node:http";
import { mkdtemp, mkdir, readFile, readdir, rm, unlink } from "node:fs/promises";
import { tmpdir } from "node:os";
import path from "node:path";
import express from "express";
import { uploadImage, uploadListingImages } from "../Middlware/uploadMiddleware.js";

const originalDirectory = process.cwd();
const testDirectory = await mkdtemp(path.join(tmpdir(), "farmtrade-upload-test-"));
const uploadDirectory = path.join(testDirectory, "uploads");
const app = express();
let server;
let baseUrl;

app.post("/avatar", uploadImage("image"), async (req, res) => {
    const storedFile = await readFile(req.file.path);
    await unlink(req.file.path);
    res.status(201).json({
        filename: req.file.filename,
        signature: storedFile.subarray(0, 8).toString("hex")
    });
});

app.post("/listing", uploadListingImages, async (req, res) => {
    const files = [...(req.files.image || []), ...(req.files.images || [])];
    for (const file of files) await unlink(file.path);
    res.status(201).json({ count: files.length });
});

before(async () => {
    process.chdir(testDirectory);
    await mkdir(uploadDirectory);
    server = createServer(app);
    await new Promise((resolve) => server.listen(0, "127.0.0.1", resolve));
    baseUrl = `http://127.0.0.1:${server.address().port}`;
});

after(async () => {
    if (server?.listening) {
        await new Promise((resolve, reject) => {
            server.close((error) => error ? reject(error) : resolve());
        });
    }
    process.chdir(originalDirectory);
    await rm(testDirectory, { recursive: true, force: true });
});

const postImage = async (content, type, filename = "avatar.png") => {
    const form = new FormData();
    form.append("image", new Blob([content], { type }), filename);
    return fetch(`${baseUrl}/avatar`, { method: "POST", body: form });
};

const postListingImages = async (files) => {
    const form = new FormData();
    for (const { field, content, type } of files) {
        form.append(field, new Blob([content], { type }), "listing.png");
    }
    return fetch(`${baseUrl}/listing`, { method: "POST", body: form });
};

const pngSignature = Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]);

test("accepts supported image signatures and generates a safe filename", async () => {
    const response = await postImage(pngSignature, "image/png");
    const body = await response.json();

    assert.equal(response.status, 201);
    assert.match(body.filename, /^[0-9a-f-]{36}\.png$/);
    assert.equal(body.signature, pngSignature.toString("hex"));
    assert.deepEqual(await readdir(uploadDirectory), []);
});

test("accepts multiple listing photos and removes every file when any signature is invalid", async () => {
    const validResponse = await postListingImages([
        { field: "images", content: pngSignature, type: "image/png" },
        { field: "images", content: pngSignature, type: "image/png" }
    ]);
    assert.equal(validResponse.status, 201);
    assert.deepEqual(await validResponse.json(), { count: 2 });
    assert.deepEqual(await readdir(uploadDirectory), []);

    const invalidResponse = await postListingImages([
        { field: "images", content: pngSignature, type: "image/png" },
        { field: "images", content: Buffer.from("not an image"), type: "image/png" }
    ]);
    assert.equal(invalidResponse.status, 400);
    assert.match((await invalidResponse.json()).message, /not a supported image/i);
    assert.deepEqual(await readdir(uploadDirectory), []);
});

test("limits listings to five photos", async () => {
    const response = await postListingImages([
        { field: "image", content: pngSignature, type: "image/png" },
        ...Array.from({ length: 5 }, () => ({
            field: "images",
            content: pngSignature,
            type: "image/png"
        }))
    ]);

    assert.equal(response.status, 400);
    assert.match((await response.json()).message, /no more than five/i);
    assert.deepEqual(await readdir(uploadDirectory), []);
});

test("rejects mismatched image signatures and unsupported media types", async () => {
    const invalidSignature = await postImage(Buffer.from("not an image"), "image/png");
    assert.equal(invalidSignature.status, 400);
    assert.match((await invalidSignature.json()).message, /not a supported image/i);

    const unsupportedType = await postImage(Buffer.from("content"), "text/plain");
    assert.equal(unsupportedType.status, 400);
    assert.match((await unsupportedType.json()).message, /JPEG, PNG, WebP, or GIF/i);
    assert.deepEqual(await readdir(uploadDirectory), []);
});

test("rejects images larger than five megabytes", async () => {
    const oversizedImage = await postImage(Buffer.alloc(5 * 1024 * 1024 + 1), "image/png");

    assert.equal(oversizedImage.status, 413);
    assert.deepEqual(await readdir(uploadDirectory), []);
});
