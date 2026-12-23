# Blimi Marketplace — Full API & UI Integration Specification

**Base API URL:** `https://fkgnsdevzelldfnphelr.supabase.co/functions/v1`  
**Architecture:** Supabase Edge Functions with Unified Domain Dispatchers  
**Authentication Header:** `Authorization: Bearer <Supabase_JWT_Token>`  
**Standard Content Type:** `Content-Type: application/json; Accept: application/json`

---

## 1. Architecture & Dispatching Model

Each backend domain is exposed as a single Supabase Edge Function that accepts `POST` requests and routes internally using an `action` parameter:

```json
{
  "action": "<action_name>",
  "payload_field_1": "value",
  "...": "..."
}
```

### Shared Client Transport Layer (`CustomerApiService`)
- **Automatic Bearer Token Injection:** Injected into `Authorization` header on protected endpoints.
- **Deduplicated 401 Recovery:** If an access token expires, a single refresh request (`action: "refresh"`) runs in-flight and retries the failed call automatically.
- **Client Timeouts:** 15s for idempotent read queries, 30s for transactional mutations.
- **Transient Retries:** Idempotent read operations automatically retry on transient network errors (`status 0, 408, 502, 503, 504`).
- **Normalized Error Handling:** Supabase error envelopes (`{ success: false, error: ... }`) are mapped to clean user-facing error messages via `cleanSupabaseErrorMessage()`.

---

## 2. API Endpoints Breakdown & UI Feature Mapping

---

### 2.1 `/auth` — Authentication & Session Management

| Action | HTTP Method | Auth Required | Attached UI Screen & Feature | Description & Operation | Request Payload | Success Response Structure |
| :--- | :--- | :--- | :--- | :--- | :--- | :--- |
| `signup` | `POST` | Public | **Register Screen (`/register`)** | Registers a new customer account. Sanitizes input fields and stores user record. | `{ "action": "signup", "email": "...", "password": "...", "first_name": "...", "last_name": "...", "phone": "+234..." }` | `{ "success": true, "data": { "user": { "id": "...", "email": "..." }, "email_verification_required": boolean } }` |
| `login` | `POST` | Public | **Login Screen (`/login`)** | Validates credentials, issues JWT access token, refresh token, and user profile data. Stores session in `localStorage`. | `{ "action": "login", "email": "...", "password": "..." }` | `{ "success": true, "data": { "access_token": "...", "refresh_token": "...", "expires_in": 3600, "user": { ... } } }` |
| `refresh` | `POST` | Public | **HTTP Interceptor (`tryRefreshSession()`)** | Exchanges current refresh token for a fresh access token without prompting the user to re-login. | `{ "action": "refresh", "refresh_token": "..." }` | `{ "success": true, "data": { "access_token": "...", "refresh_token": "...", "expires_in": 3600 } }` |
| `forgot_password` | `POST` | Public | **Forgot Password Screen (`/forgot-password`)** | Dispatches a password recovery email containing a secure reset link. | `{ "action": "forgot_password", "email": "..." }` | `{ "success": true, "data": {}, "message": "..." }` |
| `reset_password` | `POST` | Bearer Token | **Reset Password Screen (`/reset-password`)** | Sets a new account password using token from reset email. | `{ "action": "reset_password", "newPassword": "..." }` | `{ "success": true, "data": { "passwordUpdated": true } }` |
| `verify_email` | `POST` | Public | **OTP Verification Panel (`/login`, `/register`)** | Verifies an email OTP code for pending accounts. | `{ "action": "verify_email", "email": "...", "token": "..." }` | `{ "success": true, "data": { "emailVerified": true } }` |
| `verify_phone` | `POST` | Public | **OTP Verification Panel (`/login`)** | Verifies SMS/WhatsApp OTP code for phone authentication. | `{ "action": "verify_phone", "phone": "...", "token": "..." }` | `{ "success": true, "data": { "phoneVerified": true } }` |
| `me` | `POST` | Bearer Token | **App Bootstrap (`syncCustomerSessionData()`)** | Fetches the currently authenticated user's profile, roles, and verification status. | `{ "action": "me" }` | `{ "success": true, "data": { "id": "...", "email": "...", "role": "customer", "account_status": "active" } }` |
| `logout` | `POST` | Bearer Token | **Profile / Topbar Logout Action** | Revokes the current session refresh token and purges local storage. | `{ "action": "logout", "refresh_token": "..." }` | `{ "success": true, "data": { "logged_out": true } }` |

---

### 2.2 `/location` — Addresses, Neighborhoods & Geocoding

| Action | HTTP Method | Auth Required | Attached UI Screen & Feature | Description & Operation | Request Payload | Success Response Structure |
| :--- | :--- | :--- | :--- | :--- | :--- | :--- |
| `list_addresses` | `POST` | Bearer Token | **Booking Flow Step 2, Saved Addresses (`/profile/addresses`)** | Retrieves customer's saved home, work, and custom addresses. | `{ "action": "list_addresses" }` | `{ "success": true, "data": [ { "id": "...", "label": "Home", "street": "...", "area": "Victoria Island" } ] }` |
| `save_address` | `POST` | Bearer Token | **Location Setup (`/location-setup`), Booking Flow Step 2** | Creates a new address entry with coordinates and notes. | `{ "action": "save_address", "label": "Work", "street": "...", "area": "Lekki Phase 1", "city": "Lagos", "isDefault": true }` | `{ "success": true, "data": { "address": { "id": "...", ... } } }` |
| `update_address` | `POST` | Bearer Token | **Saved Addresses Edit Modal** | Updates street, area, or default flag on an existing address. | `{ "action": "update_address", "address_id": "...", "street": "...", "area": "..." }` | `{ "success": true, "data": { "address": { ... } } }` |
| `delete_address` | `POST` | Bearer Token | **Saved Addresses List** | Deletes an address from user profile. | `{ "action": "delete_address", "address_id": "..." }` | `{ "success": true, "data": { "deleted": true } }` |
| `geocode_address` | `POST` | Bearer Token | **Location Search, Map Pin Drop (`<app-vokko-map>`)** | Converts address strings into coordinates or coordinates to neighborhood names. | `{ "action": "geocode_address", "address": "Admiralty Way" }` or `{ "action": "geocode_address", "latitude": 6.42, "longitude": 3.42 }` | `{ "success": true, "data": { "results": [ { "formatted_address": "...", "area": "...", "latitude": 6.42, "longitude": 3.42 } ] } }` |
| `map_config` | `POST` | Bearer Token | **Interactive Map Anchor (`<app-vokko-map>`)** | Fetches map center, bounding box coordinates, and area polygons for Lagos clusters. | `{ "action": "map_config" }` | `{ "success": true, "data": { "center": { "lat": 6.45, "lng": 3.43 }, "zoom": 13 } }` |

---

### 2.3 `/foundation` — Profile Data & Core Diagnostics

| Action | HTTP Method | Auth Required | Attached UI Screen & Feature | Description & Operation | Request Payload | Success Response Structure |
| :--- | :--- | :--- | :--- | :--- | :--- | :--- |
| `me` | `POST` | Bearer Token | **Profile Page (`/profile`), Edit Profile (`/profile/edit`)** | Fetches customer profile information (names, profile photo URL, phone). | `{ "action": "me" }` | `{ "success": true, "data": { "first_name": "...", "last_name": "...", "display_name": "...", "email": "...", "phone": "..." } }` |
| `update_profile` | `POST` | Bearer Token | **Edit Profile (`/profile/edit`)** | Updates customer profile fields and profile image URL. | `{ "action": "update_profile", "first_name": "...", "last_name": "...", "display_name": "...", "profile_url": "..." }` | `{ "success": true, "data": { "profile": { ... } } }` |
| `booking_history` | `POST` | Bearer Token | **Profile Overview & Activity Stats** | Aggregates completed booking statistics, total spent, and repeat orders. | `{ "action": "booking_history" }` | `{ "success": true, "data": { "totalBookings": 12, "completedBookings": 11 } }` |
| `health` | `POST` | Public | **App Diagnostics & Connectivity** | Edge function health check verifying database and Redis connectivity. | `{ "action": "health" }` | `{ "success": true, "data": { "status": "ok", "timestamp": "..." } }` |
| `firebase_config` | `POST` | Public | **Push Notification Service Worker** | Returns public Firebase/FCM client configuration keys. | `{ "action": "firebase_config" }` | `{ "success": true, "data": { "apiKey": "...", "projectId": "...", "messagingSenderId": "..." } }` |

---

### 2.4 `/marketplace` — Service Catalogue, Categories & Providers

| Action | HTTP Method | Auth Required | Attached UI Screen & Feature | Description & Operation | Request Payload | Success Response Structure |
| :--- | :--- | :--- | :--- | :--- | :--- | :--- |
| `list_categories` | `POST` | Bearer Token | **Home Dashboard (`/`), Categories (`/categories`), Booking Flow Step 1** | Returns all marketplace categories with icons, subcategory lists, and item counts. | `{ "action": "list_categories" }` | `{ "success": true, "data": [ { "id": "cat-laundry", "name": "Laundry & Dry Cleaning", "slug": "laundry", "icon": "local_laundry_service" } ] }` |
| `list_products` | `POST` | Bearer Token | **Booking Flow Step 1 (`<app-category-item-selector>`)** | Lists itemized products/garments belonging to a category or subcategory with base prices and care operations. | `{ "action": "list_products", "categoryId": "...", "subcategoryId": "..." }` | `{ "success": true, "data": [ { "id": "prod-1", "name": "Shirt", "startingPrice": 1200, "unitLabel": "item", "supportedOperations": ["wash_iron", "iron_only"] } ] }` |
| `get_product` | `POST` | Bearer Token | **Subcategory Products Modal (`<app-subcategory-products-modal>`)** | Retrieves complete garment detail with variation groups (size, fabric swatches). | `{ "action": "get_product", "id": "prod-1" }` | `{ "success": true, "data": { "product": { "id": "prod-1", "name": "Shirt", "variationGroup": { "label": "Fabric", "options": [...] } } } }` |
| `discover_services` | `POST` | Bearer Token | **Search Screen (`/search`), Category Listing** | Performs faceted discovery across services with price thresholds and filters. | `{ "action": "discover_services", "categoryId": "...", "maxPriceKobo": 500000 }` | `{ "success": true, "data": { "services": [...] } }` |
| `get_public_provider` | `POST` | Bearer Token | **Provider Profile Page (`/providers/:id`)** | Retrieves verified provider profile, completed jobs count, portfolio images, and customer reviews. | `{ "action": "get_public_provider", "id": "prov-123" }` | `{ "success": true, "data": { "provider": { "id": "prov-123", "name": "Sparkle Care", "rating": 4.9, "completedJobs": 240, "pricing": [...] } } }` |
| `signed_upload` | `POST` | Bearer Token | **Edit Profile Avatar Upload, Dispute Attachments** | Generates a presigned storage upload URL for profile pictures or order evidence images. | `{ "action": "signed_upload", "bucket": "profile-images", "fileName": "avatar.jpg", "mimeType": "image/jpeg", "fileSizeBytes": 204800 }` | `{ "success": true, "data": { "signedUploadUrl": "...", "fileId": "..." } }` |

---

### 2.5 `/orders` — Service Orders, Provider Matching & Booking Lifecycle

| Action | HTTP Method | Auth Required | Attached UI Screen & Feature | Description & Operation | Request Payload | Success Response Structure |
| :--- | :--- | :--- | :--- | :--- | :--- | :--- |
| `create_order` | `POST` | Bearer Token | **Booking Flow Step 6 ("Find Providers" CTA)** | Submits the customer's service request, selected items, address, and schedule to initiate provider matching. | `{ "action": "create_order", "categoryId": "...", "addressId": "...", "scheduledDate": "2026-11-24", "scheduledSlot": "10:00 AM", "selectedItems": [...], "bookingMode": "instant" }` | `{ "success": true, "data": { "order": { "id": "ord-abc", "status": "matching", "reference": "VOK-9214" } } }` |
| `get_order_matches` | `POST` | Bearer Token | **Offers Received Screen (`/requests/:id/offers`)** | Retrieves bids, turnaround times, and quotes submitted by matched providers. | `{ "action": "get_order_matches", "id": "ord-abc" }` | `{ "success": true, "data": { "matches": [ { "offerId": "off-1", "providerId": "...", "priceKobo": 1500000, "pickupDelivery": true } ] } }` |
| `refresh_order_matches`| `POST` | Bearer Token | **Offers Received ("Refresh" Radar CTA)** | Refreshes provider search radius and returns newly submitted provider bids. | `{ "action": "refresh_order_matches", "id": "ord-abc" }` | `{ "success": true, "data": { "matches": [...] } }` |
| `book_order` | `POST` | Bearer Token | **Accept Offer CTA (`/requests/:id/offers`)** | Binds chosen provider offer to the request, creating an official booking record. | `{ "action": "book_order", "id": "ord-abc", "offerId": "off-1" }` | `{ "success": true, "data": { "booking": { "id": "bk-xyz", "status": "confirmed", "agreedPrice": 15000 } } }` |
| `list_bookings` | `POST` | Bearer Token | **Bookings Hub (`/bookings`)** | Returns active, upcoming, completed, and cancelled bookings. | `{ "action": "list_bookings" }` | `{ "success": true, "data": { "bookings": [ { "id": "bk-xyz", "status": "in_progress", ... } ] } }` |
| `get_booking` | `POST` | Bearer Token | **Booking Details (`/bookings/:id`)** | Fetches full booking details, matched provider info, delivery recipient, and timeline steps. | `{ "action": "get_booking", "id": "bk-xyz" }` | `{ "success": true, "data": { "booking": { ... } } }` |
| `cancel_booking` | `POST` | Bearer Token | **Booking Details ("Cancel Booking" CTA)** | Cancels an order, releases held funds, and computes no-show/cancellation fees if applicable. | `{ "action": "cancel_booking", "id": "bk-xyz", "reason": "Schedule conflict" }` | `{ "success": true, "data": { "cancelled": true, "refundAmount": 15000 } }` |
| `open_booking_dispute`| `POST` | Bearer Token | **Dispute Resolution Modal** | Flags a booking for resolution (damaged garment, missing item, incomplete cleaning). | `{ "action": "open_booking_dispute", "id": "bk-xyz", "reason": "Stain remained", "details": "..." }` | `{ "success": true, "data": { "disputeId": "dsp-123", "status": "under_review" } }` |

---

### 2.6 `/payments` — Wallet, Checkout, Escrow & Logistics

| Action | HTTP Method | Auth Required | Attached UI Screen & Feature | Description & Operation | Request Payload | Success Response Structure |
| :--- | :--- | :--- | :--- | :--- | :--- | :--- |
| `get_wallet` | `POST` | Bearer Token | **Wallet Screen (`/wallet`), Checkout Page** | Returns available spend balance, held escrow balance, and pending payouts. | `{ "action": "get_wallet" }` | `{ "success": true, "data": { "balanceKobo": 2500000, "escrowKobo": 1500000, "currency": "NGN" } }` |
| `list_wallet_transactions` | `POST` | Bearer Token | **Transaction History Screen (`/wallet/transactions`)** | Returns customer ledger records (deposits, booking escrow holds, refunds). | `{ "action": "list_wallet_transactions" }` | `{ "success": true, "data": { "transactions": [ { "id": "tx-1", "type": "escrow_hold", "amount": 15000, "createdAt": "..." } ] } }` |
| `initialize_order_payment` | `POST` | Bearer Token | **Checkout Screen (`/checkout/:id`)** | Initializes payment for a confirmed booking via Blimi Wallet deduction or Paystack card gateway. | `{ "action": "initialize_order_payment", "bookingId": "bk-xyz", "method": "wallet" }` or `{ "..., method": "card" }` | `{ "success": true, "data": { "paymentStatus": "paid", "authorization_url": "https://checkout.paystack.com/..." } }` |
| `verify_payment` | `POST` | Bearer Token | **Payment Result Screen (`/wallet/payment-result`)** | Verifies transaction reference returned by Paystack after user card checkout. | `{ "action": "verify_payment", "reference": "PSK_REF_9120" }` | `{ "success": true, "data": { "verified": true, "amount": 15000, "status": "success" } }` |
| `initialize_wallet_funding` | `POST` | Bearer Token | **Top-Up Wallet Modal** | Creates a Paystack checkout session to fund the user's Blimi Wallet. | `{ "action": "initialize_wallet_funding", "amountKobo": 1000000 }` | `{ "success": true, "data": { "authorizationUrl": "https://checkout.paystack.com/...", "reference": "..." } }` |
| `request_logistics_quotes` | `POST` | Bearer Token | **Booking Flow Step 3 & Checkout** | Calculates rider pickup and delivery fees based on pickup/delivery addresses. | `{ "action": "request_logistics_quotes", "pickupAddressId": "...", "deliveryAddressId": "..." }` | `{ "success": true, "data": { "quotes": [ { "service": "blimi_dispatch", "pickupFeeKobo": 150000, "deliveryFeeKobo": 150000 } ] } }` |
| `confirm_logistics_pickup` | `POST` | Bearer Token | **Job Progress (`/bookings/:id/progress`)** | Confirms rider collection of laundry/garments from customer doorstep. | `{ "action": "confirm_logistics_pickup", "bookingId": "bk-xyz" }` | `{ "success": true, "data": { "leg": "pickup", "status": "collected", "timestamp": "..." } }` |
| `confirm_logistics_delivery` | `POST` | Bearer Token | **Service Completion Screen (`/bookings/:id/complete`)** | Confirms customer receipt of cleaned garments, triggering release of escrow funds. | `{ "action": "confirm_logistics_delivery", "bookingId": "bk-xyz" }` | `{ "success": true, "data": { "leg": "delivery", "status": "completed", "escrowReleased": true } }` |
| `track_booking` | `POST` | Bearer Token | **Live Rider Tracking Screen (`/bookings/:id/tracking`)** | Fetches assigned dispatch courier's real-time latitude, longitude, and ETA. | `{ "action": "track_booking", "bookingId": "bk-xyz" }` | `{ "success": true, "data": { "rider": { "name": "Musa", "phone": "+234...", "coords": { "lat": 6.43, "lng": 3.42 }, "etaMinutes": 12 } } }` |
| `list_notifications` | `POST` | Bearer Token | **Activity Feed (`/activity`), Desktop Topbar Bell** | Returns notifications regarding bookings, offers, and payment receipts. | `{ "action": "list_notifications" }` | `{ "success": true, "data": [ { "id": "notif-1", "title": "Offer Received", "read": false } ] }` |
| `mark_notification_read` | `POST` | Bearer Token | **Activity Notification Item Click** | Marks a specific notification as read. | `{ "action": "mark_notification_read", "id": "notif-1" }` | `{ "success": true, "data": { "read": true } }` |
| `create_review` | `POST` | Bearer Token | **Review Screen (`/bookings/:id/review`)** | Submits star rating, qualitative tags, and feedback for completed services. | `{ "action": "create_review", "bookingId": "bk-xyz", "rating": 5, "comment": "Pristine ironing!", "tags": ["punctual", "clean"] }` | `{ "success": true, "data": { "reviewId": "rev-1", "created": true } }` |

---

### 2.7 `/payment-webhook` — Gateway Webhook Dispatcher

| Endpoint | HTTP Method | Auth Required | Trigger Source | Description & Operation |
| :--- | :--- | :--- | :--- | :--- |
| `/payment-webhook` | `POST` | Paystack HMAC Signature | Paystack Payment Gateway | Backend-to-backend webhook handling events such as `charge.success` and `transfer.success`. Authoritatively credits user wallet or transitions booking to `paid`. |

---

## 3. Data Flow Example: Complete Booking Lifecycle

```
1. [Customer Sign In] ──────> POST /auth { action: "login" }
                                    │
                                    ▼ (Saves accessToken)
2. [Browse Catalogue] ─────> POST /marketplace { action: "list_products", categoryId: "laundry" }
                                    │
                                    ▼
3. [Request Service] ──────> POST /orders { action: "create_order", selectedItems: [...] }
                                    │
                                    ▼
4. [Offers Received] ──────> POST /orders { action: "get_order_matches", id: "ord-1" }
                                    │
                                    ▼
5. [Accept Offer] ─────────> POST /orders { action: "book_order", offerId: "off-1" }
                                    │
                                    ▼
6. [Fund Escrow] ──────────> POST /payments { action: "initialize_order_payment", method: "wallet" }
                                    │
                                    ▼
7. [Track Rider] ──────────> POST /payments { action: "track_booking", bookingId: "bk-1" }
                                    │
                                    ▼
8. [Delivery Sign-off] ────> POST /payments { action: "confirm_logistics_delivery", bookingId: "bk-1" }
                                    │ (Escrow released to provider)
                                    ▼
9. [Submit Review] ────────> POST /payments { action: "create_review", rating: 5 }
```
