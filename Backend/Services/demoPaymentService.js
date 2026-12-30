import { randomUUID } from "node:crypto";

export const demoPaymentOutcomes = ["success", "failure"];
export const demoPaymentOptions = ["upi", "debit_card", "credit_card", "net_banking", "wallet"];

export const simulateDemoPayment = (outcome, paymentOption, completedAt = new Date()) => {
    if (!demoPaymentOutcomes.includes(outcome)) {
        throw new TypeError("Choose a valid demo payment result.");
    }
    if (!demoPaymentOptions.includes(paymentOption)) {
        throw new TypeError("Choose a valid demo payment option.");
    }

    return {
        paymentStatus: outcome === "success" ? "paid_demo" : "failed_demo",
        demoPaymentOption: paymentOption,
        demoPaymentStatus: outcome === "success" ? "simulated_success" : "simulated_failure",
        demoPaymentCompletedAt: completedAt,
        demoTransactionReference: `FT-DEMO-${randomUUID().replaceAll("-", "").slice(0, 16).toUpperCase()}`
    };
};
