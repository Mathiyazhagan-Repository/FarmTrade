import assert from "node:assert/strict";
import { after, test } from "node:test";
import app from "../app.js";

let server;
let baseUrl;

test("limits repeated login attempts and returns a retry response", async () => {
    server = app.listen(0);
    await new Promise((resolve, reject) => {
        server.once("listening", resolve);
        server.once("error", reject);
    });
    const address = server.address();
    baseUrl = `http://127.0.0.1:${address.port}`;

    const responses = [];
    for (let attempt = 0; attempt < 11; attempt += 1) {
        responses.push(await fetch(`${baseUrl}/api/auth/login`, {
            method: "POST",
            headers: { "content-type": "application/json" },
            body: JSON.stringify({ email: "invalid", password: "wrong" })
        }));
    }

    assert.equal(responses.slice(0, 10).every((response) => response.status === 400), true);
    assert.equal(responses[10].status, 429);
    assert.match(responses[10].headers.get("ratelimit"), /r=0/);
    assert.equal((await responses[10].json()).success, false);
});

after(async () => {
    if (!server) return;
    await new Promise((resolve, reject) => {
        server.close((error) => error ? reject(error) : resolve());
    });
});
