const supportFaqs = [
    {
        id: "find-livestock",
        category: "buying",
        categoryLabel: "Buying",
        question: "How do I find livestock on FarmTrade?",
        answer: "Browse listings by category, then narrow your search by location, price, breed, age, or other listing details. Open a listing to review the information and contact the seller.",
        keywords: ["search", "browse", "filter", "find"]
    },
    {
        id: "send-purchase-request",
        category: "buying",
        categoryLabel: "Buying",
        question: "How do I send a purchase request?",
        answer: "Sign in, open an available listing, and choose the purchase-request action. You can follow the request from your Purchase requests page while the seller responds.",
        keywords: ["buyer", "request", "enquiry", "buy"]
    },
    {
        id: "online-payment",
        category: "payment",
        categoryLabel: "Payments",
        question: "Can I pay for livestock through FarmTrade?",
        answer: "No. FarmTrade does not currently take or process payments. Agree on the final price and payment method directly with the seller, and use care before sending money.",
        keywords: ["checkout", "card", "razorpay", "money"]
    },
    {
        id: "complete-transaction",
        category: "buying",
        categoryLabel: "Buying",
        question: "When should I confirm a transaction as complete?",
        answer: "Confirm only after the livestock handover and payment have happened directly between you and the seller. Both people must confirm before the request is marked completed or the buyer can review the transaction.",
        keywords: ["completion", "pickup", "review", "seller"]
    },
    {
        id: "become-seller",
        category: "selling",
        categoryLabel: "Selling",
        question: "How do I start selling on FarmTrade?",
        answer: "Create an account, submit your seller application with the requested business details, and wait for the FarmTrade team to review it. Seller tools become available after approval.",
        keywords: ["seller application", "onboarding", "farm"]
    },
    {
        id: "manage-listing",
        category: "listing",
        categoryLabel: "Listings",
        question: "How do I update or remove a livestock listing?",
        answer: "Sign in with your approved seller account and open your seller workspace. You can edit listing details or change availability there. Listings with transaction history may not be removable.",
        keywords: ["edit", "delete", "availability", "photos"]
    },
    {
        id: "listing-health",
        category: "listing",
        categoryLabel: "Listings",
        question: "Are animal health details independently verified?",
        answer: "Health and vaccination details are supplied by the seller. FarmTrade does not independently inspect or certify livestock, so confirm important details with the seller before making arrangements.",
        keywords: ["vaccination", "health", "inspection", "certify"]
    },
    {
        id: "report-listing",
        category: "safety",
        categoryLabel: "Safety",
        question: "How do I report a listing that looks wrong?",
        answer: "Sign in, open the listing, and choose Report listing. Add the reason and any helpful details. The report is sent to the FarmTrade review team.",
        keywords: ["fraud", "misleading", "unsafe", "scam"]
    },
    {
        id: "account-security",
        category: "account",
        categoryLabel: "Account",
        question: "How can I protect my account?",
        answer: "Use a strong, unique password and keep your sign-in details private. FarmTrade support will never need your password, card number, or one-time passcode.",
        keywords: ["password", "privacy", "security", "otp"]
    }
];

export const supportFaqCategories = [
    { id: "all", label: "All topics" },
    ...Array.from(new Map(
        supportFaqs.map(({ category, categoryLabel }) => [category, { id: category, label: categoryLabel }])
    ).values())
];

export default supportFaqs;
