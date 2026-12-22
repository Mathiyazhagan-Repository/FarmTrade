const reviewedBusinessFields = [
    "businessName",
    "sellerType",
    "farmAddress",
    "locality",
    "district",
    "state",
    "pinCode",
    "businessPhone"
];

const sameValue = (first, second) =>
    Array.isArray(first) || Array.isArray(second)
        ? JSON.stringify(first || []) === JSON.stringify(second || [])
        : first === second;

const pendingChangesObject = (pendingChanges) =>
    pendingChanges?.toObject ? pendingChanges.toObject() : { ...pendingChanges };

export const applySellerProfileChanges = (profile, data, fields = Object.keys(data)) => {
    const shouldReviewChanges = profile.status === "active";
    let pendingChanges = pendingChangesObject(profile.pendingBusinessChanges || {});
    const changedSensitiveFields = [];

    for (const field of fields) {
        if (!Object.hasOwn(data, field)) continue;
        const currentValue = pendingChanges[field] ?? profile[field];
        if (sameValue(currentValue, data[field])) continue;

        if (shouldReviewChanges && reviewedBusinessFields.includes(field)) {
            pendingChanges[field] = data[field];
            changedSensitiveFields.push(field);
        } else {
            profile[field] = data[field];
        }
    }

    if (changedSensitiveFields.length > 0) {
        const now = new Date();
        pendingChanges.submittedAt ||= now;
        profile.pendingBusinessChanges = pendingChanges;
        profile.businessReviewStatus = "pending";
        profile.businessReviewSubmittedAt ||= now;
        profile.businessReviewReviewedAt = null;
        profile.businessReviewReviewedBy = null;
    }

    return {
        reviewRequired: changedSensitiveFields.length > 0,
        changedSensitiveFields
    };
};
