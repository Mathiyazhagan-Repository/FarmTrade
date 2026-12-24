import assert from "node:assert/strict";
import { afterEach, test } from "node:test";
import ContactInquiry from "../Models/ContactInquiry.js";
import ListingReport from "../Models/ListingReport.js";
import PurchaseRequest from "../Models/PurchaseRequest.js";
import SupportRequest from "../Models/SupportRequest.js";
import { getMarketplaceInboxNotifications } from "../Controllers/inquiryController.js";

const restoreMethods = [];

const replaceMethod = (object, key, replacement) => {
    const original = object[key];
    object[key] = replacement;
    restoreMethods.push(() => {
        object[key] = original;
    });
};

const response = () => ({
    statusCode: 200,
    body: null,
    status(code) {
        this.statusCode = code;
        return this;
    },
    json(body) {
        this.body = body;
        return this;
    }
});

const query = (value) => ({
    select() { return this; },
    populate() { return this; },
    sort() { return this; },
    limit() { return this; },
    lean: async () => value
});

afterEach(() => {
    while (restoreMethods.length) restoreMethods.pop()();
});

test("admin inbox notifications count open requests and return the five most recent across inbox types", async () => {
    const countFilters = [];
    const date = (day) => new Date(`2025-01-0${day}T00:00:00.000Z`);

    for (const model of [ContactInquiry, PurchaseRequest, ListingReport, SupportRequest]) {
        replaceMethod(model, "countDocuments", async (filter) => {
            countFilters.push(filter);
            return countFilters.length;
        });
    }
    replaceMethod(ContactInquiry, "find", () => query([
        { _id: "inquiry-1", type: "seller", name: "Farm seller", createdAt: date(6), animal: { title: "Dairy cow" } },
        { _id: "inquiry-2", type: "support", name: "Buyer", createdAt: date(2), animal: { title: "Hen" } }
    ]));
    replaceMethod(PurchaseRequest, "find", () => query([
        { _id: "purchase-1", createdAt: date(7), buyer: { name: "Buyer" }, animal: { title: "Young goat" } },
        { _id: "purchase-2", createdAt: date(3), buyer: { name: "Buyer" }, animal: { title: "Sheep" } }
    ]));
    replaceMethod(ListingReport, "find", () => query([
        { _id: "report-1", reason: "duplicate", createdAt: date(5), reporter: { name: "Reporter" }, animal: { title: "Cow" } },
        { _id: "report-2", reason: "sold", createdAt: date(1), reporter: { name: "Reporter" }, animal: { title: "Hen" } }
    ]));
    replaceMethod(SupportRequest, "find", () => query([
        { _id: "support-1", subject: "Account access", createdAt: date(4), user: { name: "Buyer" } }
    ]));

    const res = response();
    await getMarketplaceInboxNotifications({}, res);

    assert.equal(res.statusCode, 200);
    assert.deepEqual(countFilters[0], { status: { $in: ["new", "in_review"] } });
    assert.deepEqual(countFilters[1], {
        $or: [
            { reviewStatus: { $in: ["new", "in_review"] } },
            { reviewStatus: { $exists: false }, status: { $in: ["new", "in_review"] } }
        ]
    });
    assert.deepEqual(countFilters[2], { status: { $in: ["new", "in_review"] } });
    assert.deepEqual(countFilters[3], { status: { $in: ["open", "in_review"] } });
    assert.deepEqual(res.body.data.counts, { inquiries: 1, purchaseRequests: 2, reports: 3, supportRequests: 4 });
    assert.equal(res.body.data.total, 10);
    assert.equal(res.body.data.recent.length, 5);
    assert.deepEqual(res.body.data.recent.map(({ id, type, title }) => ({ id, type, title })), [
        { id: "purchase-1", type: "purchase", title: "Young goat" },
        { id: "inquiry-1", type: "inquiry", title: "Dairy cow" },
        { id: "report-1", type: "report", title: "Cow" },
        { id: "support-1", type: "support", title: "Account access" },
        { id: "purchase-2", type: "purchase", title: "Sheep" }
    ]);
});
