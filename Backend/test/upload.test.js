import assert from "node:assert/strict";
import { after, before, test } from "node:test";
import { createServer } from "node:http";
import { mkdtemp, mkdir, readFile, readdir, rm, unlink } from "node:fs/promises";
import { tmpdir } from "node:os";
import path from "node:path";
import express from "express";
import { uploadImage } from "../Middlware/uploadMiddleware.js";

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

test("accepts supported image signatures and generates a safe filename", async () => {
    const pngSignature = Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]);
    const response = await postImage(pngSignature, "image/png");
    const body = await response.json();

    assert.equal(response.status, 201);
    assert.match(body.filename, /^[0-9a-f-]{36}\.png$/);
    assert.equal(body.signature, pngSignature.toString("hex"));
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
