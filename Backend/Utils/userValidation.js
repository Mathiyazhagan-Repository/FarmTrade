const emailPattern = /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/;
const indianPhonePattern = /^[6-9]\d{9}$/;

export const normalizePhone = (value) => {
    if (typeof value !== "string") return null;

    const compact = value.trim().replace(/[\s()-]/g, "");
    const nationalNumber = compact.startsWith("+91")
        ? compact.slice(3)
        : compact.length === 12 && compact.startsWith("91")
            ? compact.slice(2)
            : compact;
    if (!indianPhonePattern.test(nationalNumber)) return null;

    return `+91${nationalNumber}`;
};

export const normalizeEmail = (value) =>
    typeof value === "string" ? value.trim().toLowerCase() : "";

export const isValidEmail = (value) =>
    typeof value === "string" &&
    value.length <= 254 &&
    emailPattern.test(value);

export const isStrongPassword = (value) =>
    typeof value === "string" &&
    value.length >= 8 &&
    value.length <= 72 &&
    Buffer.byteLength(value, "utf8") <= 72 &&
    /[A-Za-z]/.test(value) &&
    /\d/.test(value);

export const isValidName = (value) =>
    typeof value === "string" &&
    value.trim().length >= 2 &&
    value.trim().length <= 80;
