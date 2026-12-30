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

## Authentication abuse protection

Authentication endpoints are rate-limited by client IP: registration allows 5 attempts
per hour, login allows 10 attempts per 15 minutes, and password recovery allows 5
combined forgot/reset attempts per hour. Limits return `429` with a retry response.
The default rate-limit store is in memory and is per application process; production
deployments with multiple instances need a shared store or equivalent upstream limits.
The Express proxy trust setting expects exactly one trusted reverse proxy. Adjust it
if the deployment topology differs, and do not expose the API directly around that proxy.
The backend now requires Node.js 20.19.0 or newer.

## Buyer account management

These authenticated routes are limited to regular user accounts. The backend derives account ownership from the verified session and does not accept a user ID from the request body.

- `GET /api/users/me` and `PUT /api/users/me` retrieve or update the signed-in buyer's name and phone.
- `GET /api/users/me/dashboard` returns the signed-in buyer's profile summary, marketplace counts, unread notification count, and recent activity. Enquiries and purchase requests share the same records; accepted requests enter order tracking, and a transaction is completed only after both parties confirm it.
- `PUT /api/users/me/profile-image` accepts an `image` multipart field. Uploads allow JPEG, PNG, WebP, or GIF files up to 5 MB.
- `GET /api/users/me/addresses` lists saved addresses.
- `POST /api/users/me/addresses` adds an address.
- `PUT /api/users/me/addresses/:addressId` edits an address.
- `DELETE /api/users/me/addresses/:addressId` removes an address.
- `PUT /api/users/me/addresses/:addressId/default` sets the default address.
- `POST /api/users/me/deactivate` deactivates the signed-in account after password confirmation and revokes its sessions.

Email changes remain unavailable because email verification is not configured. Deactivation retains the account and its data; contact FarmTrade support to restore access.

## Favorites

Favorites require an authenticated session. The backend always uses the signed-in account as the owner; clients cannot provide or change a favorite's owner.

- `GET /api/favorites` lists the signed-in account's saved listings. Deleted, archived, inactive, or unapproved listings are returned with `animal: null` so users can remove stale saves.
- `POST /api/favorites/:animalId` saves an available public listing. Repeated requests are idempotent and do not create duplicate favorites.
- `DELETE /api/favorites/:animalId` removes only the signed-in account's favorite and succeeds if it was already removed.

The `Favorite` collection has a unique compound index on `{ user, animal }` and a user/date index for listing favorites.
Provision these indexes during deployment if automatic Mongoose index creation is disabled.

## Buyer enquiries

Enquiries are purchase requests attached to a public, available listing. Buyers can see only their own enquiries; sellers can see and update enquiries for their listings. A buyer cannot enquire about their own listing.

- `POST /api/enquiries` with `{ "animalId": "<listing-id>", "message": "..." }` submits an enquiry with a message of 10–1,000 characters.
- `GET /api/enquiries/my` lists enquiries submitted by the signed-in buyer.
- `GET /api/enquiries/:id` returns an enquiry only to its buyer or listing seller.
- `PUT /api/enquiries/:id/cancel` lets the buyer cancel a pending enquiry.
- `PUT /api/enquiries/:id/follow-up` lets the buyer continue a responded or accepted enquiry in the same conversation.
- `GET /api/enquiries/seller` lists enquiries for the signed-in active seller.
- `PUT /api/enquiries/:id/respond` lets the seller reply, accept, reject, or close an enquiry. A reply is required when moving to `responded`.
- The buyer-facing purchase-request aliases are `POST /api/purchase-requests`, `GET /api/purchase-requests/my`, `GET /api/purchase-requests/:id`, `PUT /api/purchase-requests/:id/cancel`, and `PUT /api/purchase-requests/:id/follow-up`. They use the same authenticated request records and lifecycle as enquiries.
- Purchase submissions may include `requestType` (`direct_purchase` or `negotiation`), `requestedQuantity`, `fulfillmentMethod` (`pickup` or `delivery`), `paymentMethod` (`demo_online`, `cash`, or the legacy `cash_on_delivery`), and a buyer-owned `deliveryAddressId` for delivery. Pickup is saved with a zero delivery fee. A delivery fee is never guessed; the seller must quote it before accepting a delivery order.
- Direct purchase requests use the listing price and reserve the requested quantity atomically. Negotiation requests reserve their selected quantity for up to three days. Rejected, cancelled, closed, and expired requests release the reserved quantity. Expiration is processed on backend startup and every minute; accepted requests do not expire.
- Buyers with an accepted `demo_online` order may call `PUT /api/purchase-requests/:id/demo-payment` after the final price and delivery fee are confirmed. `{ "outcome": "success" | "failure", "paymentOption": "upi" | "debit_card" | "credit_card" | "net_banking" | "wallet" }` records a simulated result, a demo reference, and `paymentStatus` (`paid_demo` or `failed_demo`). It never charges a payment method or verifies a real payment. The default result remains success for older clients. Cash orders start at `cash_awaiting_payment`.

The lifecycle is `pending` → `responded`, `accepted`, or `rejected`; a buyer may follow up from `responded` or an unstarted negotiated request in `accepted`, returning it to `pending`; `responded` may also move to `accepted`, `rejected`, or `closed`; `accepted` may move to `closed`. Buyers can cancel only while pending. Rejected, cancelled, and closed enquiries are terminal. Status history records who made each change and conversation messages. Requests snapshot the listing's asking price and unit on creation. Each buyer can have only one open request for a listing at a time. After it is completed, the buyer can submit another request if the listing is still available.

An open buyer/listing pair is protected by a partial unique index that excludes completed requests, so a buyer can make another request after completing the previous one. Admin review state is stored separately from seller/buyer lifecycle status.
The older `POST /api/inquiries/animals/:animalId/purchase-requests` path remains available for existing clients.
FarmTrade has a demo-only checkout flow; no real online checkout or payment provider is configured. Seller acceptance confirms the order and starts fulfillment tracking. Listing quantities on direct and negotiated purchase requests are reserved until the request is completed or released. Sellers confirm negotiated prices and quote delivery fees; buyers review the fee before running the demo checkout. Delivery-address snapshots are visible only to the buyer and the seller who owns the request. FarmTrade does not provide shipment tracking or verify cash payments.

## Transaction completion and buyer reviews

Purchase requests are not completed when a seller accepts them. Direct orders progress from confirmed to preparing, ready for pickup or out for delivery, and delivered. Buyers confirm livestock receipt. For cash orders, sellers separately confirm cash received; demo online orders require a successful demo result. The order becomes completed only after receipt and the selected payment requirement are recorded. Only completed orders are reviewable by their buyer. FarmTrade does not process or verify a real payment or livestock handover.

- `PUT /api/purchase-requests/:id/confirm-receipt` records the buyer's livestock receipt after the seller marks the order delivered.
- `PUT /api/seller/orders/:id/confirm-cash` records the seller's cash receipt after handover. The endpoint is ownership-scoped.
- `PUT /api/purchase-requests/:id/confirm-completion` remains available for legacy negotiated transactions and is not a shortcut for direct-order receipt/payment confirmation.
- `GET /api/purchase-requests/:id/review` returns review eligibility and the buyer's review for an owned request.
- `POST /api/purchase-requests/:id/review` submits one 1–5 star review with 10–1,500 characters of text, only after both parties have confirmed completion.
- `GET /api/reviews/sellers/:sellerId` returns public reviews and the seller's average rating and review count.
- `GET /api/reviews/seller/me` returns the authenticated seller's received buyer reviews and rating summary.
- `GET /api/reviews/animals/:animalId` returns public verified-transaction reviews and the average rating for one livestock listing.
- `GET /api/reviews/my` returns reviews written by the signed-in buyer or seller.
- `PUT /api/reviews/:id` and `DELETE /api/reviews/:id` edit or delete only the signed-in buyer's review.

The review collection has a unique index on `purchaseRequest` to prevent duplicate feedback, including concurrent submissions. Seller ratings are calculated from these verified transaction reviews; listing approval reviews are a separate admin workflow. Provision the review indexes during deployment if automatic Mongoose index creation is disabled.

## Seller earnings and transaction records

- `GET /api/seller/earnings` returns server-calculated transaction counts and seller-reported agreed amounts for the authenticated seller. It accepts `status` (`all`, `active`, `awaiting_payment`, `completed`, or `cancelled`), `page`, and `limit` (1–50).

FarmTrade currently has no online payment processing, payment verification, refund tracking, configured platform fees, or seller payouts. The `completedReportedAmount` total sums seller-reported agreed amounts on mutually completed requests; it is not verified income or a payout balance. `awaitingDirectPayment` counts requests whose status is `awaiting_payment`; it does not assert that money is due or that a payment was made. Transaction records expose no payment secrets or buyer contact details.

## Help center and customer support

- `GET /api/support/faqs` returns the searchable help topics. Optional `q` and `category` query parameters filter the results.
- `POST /api/support/requests` creates a private support request for an authenticated buyer or active seller. Send `subject`, `category`, and `description` as JSON.
- `GET /api/support/requests/my` returns only the signed-in user's requests; it accepts `page` and `limit` (maximum 50).
- `GET /api/support/requests/:id` returns a request only when it belongs to the signed-in user.
- `GET /api/support/admin/requests`, `PATCH /api/support/admin/requests/:id/status`, and `POST /api/support/admin/requests/:id/responses` are restricted to administrators and power the support section in the marketplace inbox.

Support statuses are `open`, `in_review`, `answered`, `resolved`, and `closed`. An administrator response marks the request as `answered`; the owner can read it from the request details page. The admin inbox badge includes open support requests. File attachments and live chat are not supported. The existing public contact form remains separate from private, account-owned support requests. Provision the support request indexes during deployment if automatic Mongoose index creation is disabled.

## Buyer and seller notifications

Notifications are authenticated and scoped to the signed-in buyer or seller. Each item has a recipient-specific read state and an internal destination.

- `GET /api/notifications` returns the latest 30 notifications and the unread count.
- `GET /api/notifications/unread-count` returns the signed-in recipient's unread count.
- `GET /api/notifications/stream` streams newly created notifications to the signed-in account; clients can use unread-count polling as a fallback.
- `PUT /api/notifications/:id/read` marks one of the recipient's notifications as read. The legacy `PATCH` method remains supported.
- `PUT /api/notifications/read-all` marks all of the recipient's unread notifications as read. The legacy `PATCH` method remains supported.
- `DELETE /api/notifications/:id` deletes one of the recipient's notifications.

Notifications are created for enquiry submission confirmations, new enquiries, buyer cancellations, seller replies and decisions, marketplace messages, buyer reviews, listing review results, and saved listings becoming unavailable. The buyer and seller notification feeds reconcile up to 30 newest active enquiries so an existing enquiry still appears if its original notification was missed. A failed notification write does not undo the underlying enquiry or listing change; the response includes a warning and the failure is logged. Provision the `Notification` indexes during deployment if automatic Mongoose index creation is disabled.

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

## Seller livestock listings

Seller listings reuse the shared `Animal` model and require an authenticated active seller. The backend assigns ownership from the verified session, accepts up to five validated photos, and submits new or edited listings for review.

- `POST /api/seller/listings` creates a listing with multipart form data. Send `saveAsDraft=true` to save a complete listing as a draft instead of submitting it for review.
- `GET /api/seller/listings` lists the signed-in seller's listings. It supports `status`, `search`, `sort`, `page`, and `limit`; valid sorts are `updated`, `newest`, `oldest`, `price_asc`, `price_desc`, and `title_asc`.
- `GET`, `PUT`, and `DELETE /api/seller/listings/:id` access only listings owned by the signed-in seller.
- `PATCH /api/seller/listings/:id/status` accepts `active`, `reserved`, `sold`, `inactive`, `archived`, or `restore`. Archiving hides a listing from the public marketplace; restoring it retains its previous availability.
- The legacy `/animals/seller` routes remain available for existing clients.

Listings support an optional subcategory, quantity, price unit, PIN code, feeding information, and additional animal details. Seller submissions require a six-digit Indian PIN code. Upload up to five JPEG, PNG, WebP, or GIF photos, 5 MB each. Price units are per animal, per pair, per kilogram, or for the full lot. Drafts retain these listing details and photos but are not published; the existing required listing fields still apply. Edited listings are resubmitted for review unless saved as a draft. Per-listing enquiry counts combine seller inquiries and purchase requests. Deletion is blocked when a listing has inquiry, purchase-request, or report history; sellers can archive it instead.

Listing create and update requests may include an `imageOrder` JSON array to preserve the gallery order. Each entry is either `{ "type": "existing", "url": "/uploads/..." }` for a photo already on that listing or `{ "type": "upload", "index": 0 }` for a newly uploaded file, indexed in the order its `images` multipart field is sent. `primaryImageIndex` selects the cover photo in the final ordered gallery. On edits, removed files are deleted only after the listing saves and only when no other animal references them.

## Seller enquiry management

- `GET /api/seller/enquiries` lists only enquiries for listings owned by the authenticated seller. It supports `status`, `search`, `page`, and `limit` (maximum 50 per page). Status values are `all`, `pending`, `responded`, `accepted`, `rejected`, `closed`, and `cancelled`.
- `GET /api/seller/enquiries/:id` opens an owned enquiry and includes authorized buyer name and contact details.
- `POST /api/seller/enquiries/:id/respond` and `PATCH /api/seller/enquiries/:id/status` apply only permitted seller transitions. Responses use `{ "status": "responded", "message": "..." }`; decisions can use `accepted`, `rejected`, or `closed` where the current status permits.
- Existing `/api/enquiries/*` routes remain available for buyer and seller follow-up, cancellation, and enquiry history workflows.

## Seller purchase-request management

Purchase requests use the same buyer/listing records as enquiries, with optional requested quantity and buyer offer details. Seller routes require an authenticated seller and scope every record to that seller.

- `GET /api/seller/purchase-requests` lists the signed-in seller's requests. It supports `status`, `search`, `page`, and `limit` (maximum 50 per page).
- `GET /api/seller/purchase-requests/:id` returns a request and authorized buyer contact details only when it belongs to the signed-in seller.
- `POST /api/seller/purchase-requests/:id/respond` and `PATCH /api/seller/purchase-requests/:id/status` accept permitted status changes and optional `sellerTerms`.
- Sellers can respond, accept, reject, set `awaiting_payment` after providing terms, close, or cancel only when the current status allows it. Updates use a conditional status write to reject stale concurrent changes.
- Sellers cannot set `confirmed` or `completed`, change buyer identity, or verify payment. No payment gateway is connected; `awaiting_payment` is informational and does not mean FarmTrade received payment.

## Seller order tracking

Order tracking is stored on its source purchase request so request ownership and the transaction record remain in one place. A seller acceptance sets the order to `confirmed`; fulfillment then follows the pickup or delivery path. A direct order completes only after buyer receipt and the required payment confirmation.

- `GET /api/seller/orders` lists only orders belonging to the authenticated seller and supports `status`, `search`, `page`, and `limit` (maximum 50).
- `GET /api/seller/orders/:id` returns order details and buyer contact information only to the seller who owns the request.
- `PATCH /api/seller/orders/:id` accepts permitted fulfillment changes and seller-entered `fulfillmentMethod`, `agreedAmount`, `deliveryFee`, `pickupInstructions`, and `deliveryInfo`.
- Fulfillment progresses from `new` (confirmed) to `processing` (preparing), then to `ready_for_pickup` for pickup or `in_transit` for seller-arranged delivery, and finally `delivered`. Sellers cannot set `completed`.
- `paymentStatus` is updated only by the backend-controlled demo payment simulation or seller cash-confirmation endpoint. `paid_demo` is not a real or verified payment. The seller order update API rejects client attempts to set payment status. Local transport and delivery are seller-arranged; FarmTrade does not provide carrier or shipment tracking.
- Sellers may cancel before the handover is in transit. Updates are ownership-scoped and use a conditional write to reject stale concurrent changes.

The `PurchaseRequest` collection has a seller/fulfillment-status index for order queues. Provision the index during deployment if automatic Mongoose index creation is disabled.

New buyer requests may include optional `requestedQuantity` and `offeredAmount`. Requested quantity must be a positive whole number and cannot exceed the listing's available quantity. The request snapshots the asking price; a buyer offer and seller terms are discussion details, not a payment or completed sale.

## Buyer and seller messaging

- `GET /api/messages/conversations` lists conversations for the authenticated buyer or seller. Conversations are created from linked enquiries and are scoped to the listing buyer and seller.
- `GET /api/messages/conversations/:id` returns message history and marks incoming messages as read for the signed-in participant.
- `POST /api/messages/conversations/:id/messages` sends a 1–2,000 character message. Only the buyer or seller participating in that conversation can send or read it.
- Messaging is REST-based and refreshes conversations periodically; it does not claim live WebSocket delivery.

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

## Marketplace search and filters

`GET /api/animals` (also available at the legacy `/animals` path) performs search,
filtering, sorting, and pagination in MongoDB. Search matches animal title, category,
breed, location, and description keywords. Supported query parameters include:

- `search`, `category`, `subcategory`, `breed`, `location`, `gender`, and `availability`
- `minPrice`, `maxPrice`, `minAgeMonths`, `maxAgeMonths`, `minWeight`, and `maxWeight`
- `page`, `limit` (maximum 50), and `sort`

Sort values are `newest`, `oldest`, `relevant`, `price_asc`, `price_desc`, `age_asc`,
`weight_asc`, `weight_desc`, and `title_asc`. Relevance sorting requires a search term.
Invalid ranges, unsupported sort values, invalid IDs, and oversized inputs return a
validation error rather than silently changing the query.

The `Animal` schema defines a weighted text index for keyword search and compound
indexes for common price, age, category, and availability queries. If automatic index
creation is disabled in production, provision the schema indexes before deploying
keyword search.

## Public listing details

- `GET /animals/:id` (also `/api/animals/:id`) returns approved public listings,
  including reserved or sold listings so their status can be shown. Invalid IDs return
  `400`; missing, inactive, archived, or unapproved listings return `404`.
- `GET /animals/:id/similar` returns up to 12 available public listings sharing the
  current listing's category, breed, or location.

The public detail response includes seller name and business profile fields only; it
does not include private seller email or phone information. Buyer enquiries continue
through the FarmTrade inquiry workflow.

## Admin marketplace inbox notifications

The admin notification bell uses the protected inbox endpoint:

- `GET /api/inquiries/admin/notifications` returns counts and the five most recent
  inquiries, purchase requests, and listing reports with `new` or `in_review` status.
- The notification count reflects open inbox work and decreases when an item is
  closed, resolved, or dismissed. It does not maintain a separate read history.
