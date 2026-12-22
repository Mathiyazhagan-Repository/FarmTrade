const readPasswordResetEmailConfig = () => {
    const webhookUrl = process.env.PASSWORD_RESET_EMAIL_WEBHOOK_URL;
    const webhookSecret = process.env.PASSWORD_RESET_EMAIL_WEBHOOK_SECRET;
    const frontendUrl = process.env.FRONTEND_URL;

    if (!webhookUrl || !webhookSecret || !frontendUrl) {
        throw new Error("Password reset email delivery is not configured.");
    }

    const webhook = new URL(webhookUrl);
    const frontend = new URL(frontendUrl);
    if (process.env.NODE_ENV === "production" && (webhook.protocol !== "https:" || frontend.protocol !== "https:")) {
        throw new Error("Password reset email URLs must use HTTPS in production.");
    }

    return { webhook, webhookSecret };
};

export const isPasswordResetEmailConfigured = () => {
    try {
        readPasswordResetEmailConfig();
        return true;
    } catch {
        return false;
    }
};

export const sendPasswordResetEmail = async ({ email, resetUrl }) => {
    const { webhook, webhookSecret } = readPasswordResetEmailConfig();
    const response = await fetch(webhook, {
        method: "POST",
        headers: {
            "content-type": "application/json",
            authorization: `Bearer ${webhookSecret}`
        },
        body: JSON.stringify({
            to: email,
            subject: "Reset your FarmTrade password",
            text: `Use this one-time link to reset your FarmTrade password. It expires in one hour: ${resetUrl}`
        })
    });

    if (!response.ok) {
        throw new Error(`Password reset email delivery returned HTTP ${response.status}.`);
    }
};
