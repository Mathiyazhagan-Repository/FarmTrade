# Backend authentication notes

## Account registration

`POST /api/auth/register` requires `termsAccepted: true`. The backend stores the acceptance timestamp on the new user. Registration always creates a regular `user` account; client-supplied roles are ignored.

## Password recovery

The recovery endpoints are:

- `POST /api/auth/forgot-password` with `{ "email": "buyer@example.com" }`
- `POST /api/auth/reset-password` with `{ "token": "<emailed-token>", "newPassword": "<new-password>" }`

Reset tokens are generated from cryptographically secure random bytes, stored only as SHA-256 hashes, expire after one hour, and are consumed once. A successful reset revokes the user's active sessions. The reset token is placed in the URL fragment so browsers do not send it as part of the HTTP request URL.

No email provider is configured by default. Until an approved delivery webhook is configured, the forgot-password endpoint returns `503` without looking up an account or generating a token. It never returns a reset token in an API response.

To connect an approved email delivery service, configure these backend environment variables:

- `PASSWORD_RESET_EMAIL_WEBHOOK_URL`: HTTPS endpoint in production.
- `PASSWORD_RESET_EMAIL_WEBHOOK_SECRET`: bearer credential for that endpoint.
- `FRONTEND_URL`: FarmTrade frontend base URL; HTTPS is required in production.

The backend sends a JSON `POST` with `to`, `subject`, and `text`, using the webhook secret as a bearer token. The webhook should deliver the message and return a successful 2xx status. Do not log or persist the reset link or token in the delivery service. No real email is sent until this integration is configured.

Login continues to use email and a fixed 24-hour session. There is no remember-me option.

## Buyer account management

These authenticated routes are limited to regular user accounts. The backend derives account ownership from the verified session and does not accept a user ID from the request body.

- `GET /api/users/me` and `PUT /api/users/me` retrieve or update the signed-in buyer's name and phone.
- `PUT /api/users/me/profile-image` accepts an `image` multipart field. Uploads allow JPEG, PNG, WebP, or GIF files up to 5 MB.
- `GET /api/users/me/addresses` lists saved addresses.
- `POST /api/users/me/addresses` adds an address.
- `PUT /api/users/me/addresses/:addressId` edits an address.
- `DELETE /api/users/me/addresses/:addressId` removes an address.
- `PUT /api/users/me/addresses/:addressId/default` sets the default address.
- `POST /api/users/me/deactivate` deactivates the signed-in account after password confirmation and revokes its sessions.

Email changes remain unavailable because email verification is not configured. Deactivation retains the account and its data; contact FarmTrade support to restore access.

## Seller profile management

Seller profile routes require an authenticated active seller. The backend derives the seller identity from the verified session and never accepts an owner ID from the client.

- `GET /api/seller/profile` retrieves the signed-in seller's personal and business profile.
- `PUT /api/seller/profile` updates the seller's name and phone. Email changes remain unavailable until email verification is supported.
- `PUT /api/seller/profile/image` accepts an `image` multipart field.
- `DELETE /api/seller/profile/image` removes the signed-in seller's profile photo.
- `PUT /api/seller/business` updates business details.
- `PUT /api/seller/location` updates farm address and location details.
- `POST /api/seller/business/images` accepts up to five `images` multipart files.
- `DELETE /api/seller/business/images` removes an owned image using `{ "imagePath": "/uploads/<filename>" }`.

Image uploads accept JPEG, PNG, WebP, or GIF files up to 5 MB each. Changes to approved business identity and location details remain pending until an administrator reviews them; existing approved values stay in use in the meantime. Farm description, livestock specializations, and experience can be updated directly. Older active sellers can complete missing profile fields from their approved account details without losing seller access; newly supplied sensitive details still require review.

## Homepage marketplace data

The public homepage uses live marketplace data and does not rely on sample listings.

- `GET /animals/featured` returns available public listings selected by FarmTrade staff.
- `GET /animals/popular` ranks available public listings by unique buyers who sent a
  request in the past 90 days. The endpoint accepts the standard marketplace filters,
  page, and limit parameters.
- `GET /animals/locations` returns the most-listed locations from available public
  listings. It accepts a `limit` from 1 to 12.
- `GET /animals?sort=newest` returns recently added public listings.
- `GET /animals/recommended` returns available listings ordered by staff selection
  and recency. Category and location filters support basic recommendations.
- `GET /api/categories` returns active livestock categories.

Popular listings require buyer-request data. The homepage shows an explanatory empty
state until buyers have sent requests in the 90-day window.
