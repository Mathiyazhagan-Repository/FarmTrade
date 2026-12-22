const allowedGenders = new Set(["male", "female", "pair", "unspecified"]);
const allowedAvailability = new Set(["available", "reserved", "sold", "all"]);
const sortOptions = {
    newest: { createdAt: -1, _id: -1 },
    oldest: { createdAt: 1, _id: 1 },
    price_asc: { price: 1, _id: 1 },
    price_desc: { price: -1, _id: -1 },
    age_asc: { ageMonths: 1, _id: 1 },
    weight_asc: { weightKg: 1, _id: 1 },
    weight_desc: { weightKg: -1, _id: -1 },
    title_asc: { title: 1, _id: 1 }
};

const escapeRegex = (value) => value.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");

const readRange = (query, key, label, maximum) => {
    const raw = query[key];
    if (raw === undefined || raw === "") return { value: undefined };

    const value = Number(raw);
    if (!Number.isFinite(value) || value < 0 || value > maximum) {
        return { error: `${label} must be a number between 0 and ${maximum}.` };
    }

    return { value };
};

export const parseMarketplaceQuery = (query = {}) => {
    const page = Number(query.page ?? 1);
    const limit = Number(query.limit ?? 12);
    if (!Number.isInteger(page) || page < 1) {
        return { error: "Page must be a positive whole number." };
    }
    if (!Number.isInteger(limit) || limit < 1 || limit > 50) {
        return { error: "Limit must be a whole number between 1 and 50." };
    }

    const filter = {};
    const search = String(query.search ?? query.keyword ?? "").trim();
    if (search.length > 100) {
        return { error: "Search text must be 100 characters or fewer." };
    }
    if (search) {
        const pattern = new RegExp(escapeRegex(search), "i");
        filter.$or = [
            { title: pattern },
            { category: pattern },
            { breed: pattern },
            { location: pattern },
            { description: pattern }
        ];
    }

    const category = String(query.category ?? "").trim();
    const breed = String(query.breed ?? "").trim();
    const location = String(query.location ?? "").trim();
    if (category.length > 80 || breed.length > 100 || location.length > 120) {
        return { error: "A filter value is too long." };
    }
    if (category) filter.category = new RegExp(`^${escapeRegex(category)}$`, "i");
    if (breed) filter.breed = new RegExp(`^${escapeRegex(breed)}$`, "i");
    if (location) filter.location = new RegExp(escapeRegex(location), "i");

    if (query.seller) {
        if (!/^[\da-f]{24}$/i.test(String(query.seller))) {
            return { error: "Seller ID is invalid." };
        }
        filter.seller = String(query.seller);
    }

    if (query.gender) {
        const gender = String(query.gender).toLowerCase();
        if (!allowedGenders.has(gender)) return { error: "Gender filter is invalid." };
        filter.gender = gender;
    }

    const availability = String(query.availability ?? "available").toLowerCase();
    if (!allowedAvailability.has(availability)) {
        return { error: "Availability filter is invalid." };
    }
    if (availability !== "all") filter.availability = availability;

    const ranges = [
        ["minPrice", "maxPrice", "Price", 1000000000, "price"],
        ["minAgeMonths", "maxAgeMonths", "Age", 1200, "ageMonths"],
        ["minWeight", "maxWeight", "Weight", 100000, "weightKg"]
    ];
    for (const [minimumKey, maximumKey, label, maximum, field] of ranges) {
        const minimum = readRange(query, minimumKey, `Minimum ${label.toLowerCase()}`, maximum);
        const upper = readRange(query, maximumKey, `Maximum ${label.toLowerCase()}`, maximum);
        if (minimum.error || upper.error) return { error: minimum.error || upper.error };
        if (minimum.value !== undefined && upper.value !== undefined && minimum.value > upper.value) {
            return { error: `Minimum ${label.toLowerCase()} cannot exceed maximum ${label.toLowerCase()}.` };
        }
        if (minimum.value !== undefined || upper.value !== undefined) {
            filter[field] = {};
            if (minimum.value !== undefined) filter[field].$gte = minimum.value;
            if (upper.value !== undefined) filter[field].$lte = upper.value;
        }
    }

    const sortName = String(query.sort ?? "newest");
    if (!Object.hasOwn(sortOptions, sortName)) {
        return { error: "Sort order is invalid." };
    }

    return { filter, sort: sortOptions[sortName], page, limit, search };
};
