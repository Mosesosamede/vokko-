# Vokko Customer App — API Integration & Roadmap Documentation

**Last Updated:** 2026-11-30  
**Staging Backend Base URL:** `https://vokko-api-staging.onrender.com` (configured via `VOKKO_API_BASE_URL` in `.env.example` and proxied through `/api/v1/*` in `src/server.ts`)  
**Source Contract:** `public/assets/aistudio/API_CONTRACT_a6c73914.md` (**150 total endpoints** across all namespaces)

---

## Summary by Numbers

| Scope / Namespace | Total in Contract | Actively Wired in App | Typed & Proxied (Ready to Wire) | Remaining / Excluded |
|---|---:|---:|---:|---:|
| **Customer (`/api/v1/customer/*`)** | **61** | **36** | **10** | **15** (Wallet 3, Payments 5, Logistics/Tracking 7) |
| **Shared Public / System** (`/health`, `/notifications/firebase-config`, `/explorer/*`, `/contract*`) | **5** | **0** | **2** | **3** (Meta/Docs endpoints) |
| **Provider (`/api/v1/provider/*`)** | **51** | 0 | 0 | 51 (Out of customer scope) |
| **Admin (`/api/v1/admin/*`)** | **31** | 0 | 0 | 31 (Out of customer scope) |
| **Webhooks (`/api/v1/webhooks/*`)** | **2** | 0 | 0 | 2 (Backend-to-backend only) |
| **Total** | **150** | **36** | **12** | **102** |

---

## 1. Customer Endpoints Actively Used (`36` endpoints)

These endpoints are proxied in `src/server.ts`, typed in `src/app/core/customer-api.service.ts`, and **actively called** by `VokkoStore` or UI pages.

### 1.1 Authentication (`9 / 9`)

| Method | Endpoint | Auth | Service Method | Where Called in App |
|---|---|---|---|---|
| `POST` | `/api/v1/customer/auth/register` | Public | `register()` | `RegisterPage` -> `VokkoStore.registerWithCustomerApi()` |
| `POST` | `/api/v1/customer/auth/login` | Public | `login()` | `LoginPage`, `RegisterPage` -> `VokkoStore.loginWithCustomerApi()` |
| `POST` | `/api/v1/customer/auth/refresh` | Public | `refresh()` | Automatic 401 retry in `CustomerApiService.tryRefreshSession()` |
| `POST` | `/api/v1/customer/auth/verify-email` | Public | `verifyEmail()` | `RegisterPage`, `LoginPage` -> `VokkoStore.verifyEmailWithCustomerApi()` |
| `POST` | `/api/v1/customer/auth/verify-phone` | Public | `verifyPhone()` | `LoginPage` -> `VokkoStore.verifyPhoneWithCustomerApi()` |
| `POST` | `/api/v1/customer/auth/forgot-password` | Public | `forgotPassword()` | `LoginPage` -> `VokkoStore.forgotPasswordWithCustomerApi()` |
| `POST` | `/api/v1/customer/auth/reset-password` | Bearer JWT | `resetPassword()` | `SettingsPage` -> `VokkoStore.resetPasswordWithCustomerApi()` |
| `POST` | `/api/v1/customer/auth/logout` | Bearer JWT | `logout()` | `SettingsPage`, `ProfilePage`, `DesktopTopbar` -> `VokkoStore.logout()` |
| `GET` | `/api/v1/customer/auth/me` | Bearer JWT | `me()` | `VokkoStore.syncCustomerSessionData()` |

### 1.2 Profile, Saved Addresses & Locations (`8 / 10`)

| Method | Endpoint | Auth | Service Method | Where Called in App |
|---|---|---|---|---|
| `GET` | `/api/v1/customer/profile` | Bearer JWT | `getProfile()` | `VokkoStore.syncCustomerSessionData()` |
| `PATCH` | `/api/v1/customer/profile` | Bearer JWT | `updateProfile()` | `EditProfilePage` -> `VokkoStore.updateProfileWithCustomerApi()` |
| `GET` | `/api/v1/customer/addresses` | Bearer JWT | `listAddresses()` | `VokkoStore.syncCustomerSessionData()` |
| `POST` | `/api/v1/customer/addresses` | Bearer JWT | `createAddress()` | `LocationSetupPage`, `SavedAddressesPage`, `BookingFlowPage` -> `VokkoStore.addAddressWithCustomerApi()` |
| `PATCH` | `/api/v1/customer/addresses/:addressId` | Bearer JWT | `updateAddress()` | `SavedAddressesPage` -> `VokkoStore.updateAddressWithCustomerApi()` |
| `DELETE` | `/api/v1/customer/addresses/:addressId` | Bearer JWT | `deleteAddress()` | `SavedAddressesPage` -> `VokkoStore.deleteAddress()` |
| `GET` | `/api/v1/customer/locations/search` | Bearer JWT | `searchLocations()` | `LocationSetupPage`, `SavedAddressesPage` |
| `GET` | `/api/v1/customer/locations/reverse` | Bearer JWT | `reverseGeocode()` | `LocationSetupPage` (GPS detect) |

### 1.3 Providers & Media Storage (`2 / 3`)

| Method | Endpoint | Auth | Service Method | Where Called in App |
|---|---|---|---|---|
| `GET` | `/api/v1/customer/providers/:providerId` | Bearer JWT | `getPublicProvider()` | `ProviderProfilePage` -> `VokkoStore.loadProviderProfileWithCustomerApi()` |
| `POST` | `/api/v1/customer/storage/signed-upload` | Bearer JWT | `createSignedUpload()` | `EditProfilePage` via `CustomerApiService.uploadFileToBucket('profile-images', file)` |

### 1.4 Service Catalog (`3 / 4`)

| Method | Endpoint | Auth | Service Method | Where Called in App |
|---|---|---|---|---|
| `GET` | `/api/v1/customer/categories` | Bearer JWT | `listCategories()` | `VokkoStore.syncCustomerSessionData()` |
| `GET` | `/api/v1/customer/products` | Bearer JWT | `listProducts()` | `VokkoStore.syncCustomerSessionData()` |
| `GET` | `/api/v1/customer/services` | Bearer JWT | `discoverServices()` | `VokkoStore.syncCustomerSessionData()` |

### 1.5 Service Orders, Provider Matching & Bookings (`8 / 12`)

| Method | Endpoint | Auth | Service Method | Where Called in App |
|---|---|---|---|---|
| `GET` | `/api/v1/customer/orders` | Bearer JWT | `listOrders()` | `VokkoStore.syncCustomerSessionData()` |
| `POST` | `/api/v1/customer/orders` | Bearer JWT | `createOrder()` | `BookingFlowPage` -> `VokkoStore.submitServiceRequestWithMatching()` |
| `GET` | `/api/v1/customer/orders/:orderId/matches` | Bearer JWT | `getOrderMatches()` | `VokkoStore.submitServiceRequestWithMatching()` |
| `POST` | `/api/v1/customer/orders/:orderId/matches/refresh` | Bearer JWT | `refreshOrderMatches()` | `OffersReceivedPage` -> `VokkoStore.refreshOrderMatchesWithCustomerApi()` |
| `POST` | `/api/v1/customer/orders/:orderId/book` | Bearer JWT | `bookOrder()` | `OffersReceivedPage`, `OrderSummaryPage` -> `VokkoStore.reserveAndConfirmOrder()` |
| `GET` | `/api/v1/customer/bookings` | Bearer JWT | `listBookings()` | `VokkoStore.syncCustomerSessionData()` |
| `POST` | `/api/v1/customer/bookings/:bookingId/cancel` | Bearer JWT | `cancelBooking()` | `BookingDetailsPage` -> `VokkoStore.cancelBooking()` / `cancelBookingWithCustomerApi()` |
| `POST` | `/api/v1/customer/bookings/:bookingId/disputes` | Bearer JWT | `openBookingDispute()` | `BookingDetailsPage` -> `VokkoStore.openDisputeWithCustomerApi()` |

### 1.6 Notifications & Reviews (`6 / 8`)

| Method | Endpoint | Auth | Service Method | Where Called in App |
|---|---|---|---|---|
| `POST` | `/api/v1/customer/notifications/test-push` | Bearer JWT | `sendTestPush()` | `SettingsPage.sendTestNotification()` |
| `GET` | `/api/v1/customer/notifications` | Bearer JWT | `listNotifications()` | `VokkoStore.syncCustomerSessionData()` |
| `PATCH` | `/api/v1/customer/notifications/:notificationId/read` | Bearer JWT | `markNotificationRead()` | `ActivityPage` -> `VokkoStore.markNotificationRead()` / `markAllNotificationsRead()` |
| `GET` | `/api/v1/customer/reviews` | Bearer JWT | `listReviews()` | `VokkoStore.syncCustomerSessionData()` |
| `POST` | `/api/v1/customer/reviews` | Bearer JWT | `createReview()` | `ReviewPage` -> `VokkoStore.submitReview()` |
| `POST` | `/api/v1/customer/reviews/:reviewId/report` | Bearer JWT | `reportReview()` | `MyReviewsPage` |

---

## 2. Customer & Public Endpoints Proxied & Typed, Not Yet Wired to UI (`12` endpoints)

These are already added to `src/server.ts` (`/api/v1` proxy allowlist) and `CustomerApiService`, so wiring them on the frontend requires only connecting UI actions:

| Method | Endpoint | Service Method | Suggested UI Integration |
|---|---|---|---|
| `GET` | `/api/v1/health` | `getHealth()` | Optional startup readiness / diagnostics check |
| `GET` | `/api/v1/notifications/firebase-config` | `getFirebaseNotificationConfig()` | Initialize Firebase Web Push (FCM) on customer login |
| `GET` | `/api/v1/customer/profile/booking-history` | `getBookingHistory()` | Dedicated completed-bookings archive in Profile / Bookings |
| `GET` | `/api/v1/customer/locations/map-config` | `getMapConfig()` | Supply live map tile/provider configuration to `VokkoMap` |
| `POST` | `/api/v1/customer/storage/signed-download` | `createSignedDownload()` | Generate signed download URLs for private uploaded photos |
| `GET` | `/api/v1/customer/products/:productId` | `getProduct()` | Load single product pricing/metadata on service detail view |
| `GET` | `/api/v1/customer/orders/:orderId` | `getOrder()` | Refresh single order state on `OffersReceivedPage` / `OfferDetailsPage` |
| `PATCH` | `/api/v1/customer/orders/:orderId` | `updateOrder()` | Allow editing an open service request before booking |
| `POST` | `/api/v1/customer/orders/:orderId/cancel` | `cancelOrder()` | Add "Cancel request" button on open requests / `OffersReceivedPage` |
| `GET` | `/api/v1/customer/bookings/:bookingId` | `getBooking()` | Refresh live single booking state on `BookingDetailsPage` |
| `POST` | `/api/v1/customer/notifications/devices` | `registerNotificationDevice()` | Register browser/PWA push token after permission grant |
| `DELETE` | `/api/v1/customer/notifications/devices` | `removeNotificationDevice()` | Unregister push token on logout or toggle off |

---

## 3. Customer Endpoints Left to Implement (`15` endpoints)

Per your instruction to leave wallet and logistics endpoints alone for now, these **15** Customer endpoints from the API contract are **not yet enabled** in the `/api/v1` proxy or `CustomerApiService`:

### 3.1 Customer Wallet (`3` endpoints — Currently Using Local Express `/api/wallet*`)

| Method | Endpoint | Purpose in Contract |
|---|---|---|
| `GET` | `/api/v1/customer/wallet` | Fetch live customer wallet balance (`availableBalanceKobo`, `heldBalanceKobo`) |
| `GET` | `/api/v1/customer/wallet/transactions` | Fetch live customer wallet ledger/transactions |
| `GET` | `/api/v1/customer/wallet/refunds` | Fetch customer refund records |

### 3.2 Customer Payments (`5` endpoints — Not Yet Wired)

| Method | Endpoint | Purpose in Contract |
|---|---|---|
| `POST` | `/api/v1/customer/payments/bookings/:bookingId/initialize` | Initialize Korapay / gateway checkout for a booking |
| `POST` | `/api/v1/customer/payments/fund-wallet` | Initialize payment gateway session to fund customer wallet |
| `GET` | `/api/v1/customer/payments/verify/:reference` | Verify gateway payment status by reference |
| `GET` | `/api/v1/customer/payments/banks` | List supported Nigerian banks |
| `GET` | `/api/v1/customer/payments` | List customer payment history |

### 3.3 Customer Logistics & Tracking (`7` endpoints — Currently Using Local Express `/api/logistics*`)

| Method | Endpoint | Purpose in Contract |
|---|---|---|
| `POST` | `/api/v1/customer/logistics/quotes` | Request delivery fee quote for pickup/return |
| `POST` | `/api/v1/customer/logistics/allocations/fund` | Reserve/fund logistics fee allocation for booking |
| `POST` | `/api/v1/customer/logistics/dispatches` | Create pickup or return dispatch with external logistics partner |
| `POST` | `/api/v1/customer/logistics/bookings/:bookingId/confirm-pickup` | Customer confirms rider collected items |
| `POST` | `/api/v1/customer/logistics/bookings/:bookingId/confirm-delivery` | Customer/recipient confirms items delivered |
| `POST` | `/api/v1/customer/logistics/dispatches/:dispatchId/cancel` | Cancel an active logistics dispatch |
| `GET` | `/api/v1/customer/tracking/bookings/:bookingId` | Fetch live rider tracking & delivery milestones |

---

## 4. Temporary Local Express Routes Still Active in `src/server.ts`

Until Sections **3.1** and **3.3** above are migrated to the live backend (`/api/v1/customer/wallet*`, `/api/v1/customer/payments*`, `/api/v1/customer/logistics*`, `/api/v1/customer/tracking*`), the app still uses these local Express routes in `src/server.ts`:

- **Local Wallet Stubs:** `GET /api/wallet`, `POST /api/wallet/topup`, `POST /api/wallet/reserve`, `POST /api/wallet/capture`, `POST /api/wallet/release`
- **Local Logistics Stubs:** `GET /api/logistics/bookings/:bookingId`, `GET /api/logistics/bookings/:bookingId/stream` (SSE), `POST /api/logistics/dispatches`, `POST /api/logistics/dispatches/:dispatchId/events`, `POST /api/logistics/dispatches/:dispatchId/verify-pickup`, `POST /api/logistics/dispatches/:dispatchId/verify-delivery`, `POST /api/logistics/dispatches/:dispatchId/release-payout`, `POST /api/logistics/dispatches/:dispatchId/support-override`, `GET /api/logistics/provider/incoming`
- **Legacy Local Matching Route (Unused by UI):** `POST /api/matching/providers` (no longer called by `VokkoStore`; matching now goes through `/api/v1/customer/orders/:orderId/matches`).

---

## 5. Backend Contract Gaps / Other Namespaces Left

### 5.1 Customer Features Without Dedicated Contract Endpoints Yet
While building out the backend, note that the following Customer UI screens currently store data only in local component/store memory because the API contract does not have dedicated customer endpoints for them yet:
- **Support Tickets (`/profile/support`)** — disputes exist (`POST /api/v1/customer/bookings/:bookingId/disputes`), but general support ticket submission/listing has no `/api/v1/customer/support*` endpoint yet.
- **Booking Chat (`/bookings/:bookingId/chat`)** — real-time customer-to-provider/rider messaging has no `/api/v1/customer/bookings/:bookingId/messages` endpoint yet.
- **Saved Cards / Payment Methods (`/payments/methods`)** — covered partially by `/api/v1/customer/payments/*` once integrated, or requires saved-authorization endpoints if tokenized cards are stored.
- **Account Deletion (`/profile/settings`)** — UI resets local session; no `DELETE /api/v1/customer/account` endpoint in the contract yet.
- **Counteroffer Negotiation (`OrderSummaryPage` / `OffersReceivedPage`)** — contract covers `GET/POST /orders/:orderId/matches` and `POST /orders/:orderId/book`; dedicated customer counteroffer endpoint is not in the contract yet.

### 5.2 Non-Customer Namespaces in Contract (`87` endpoints — Out of Customer App Scope)
- **Provider API (`51` endpoints):** `/api/v1/provider/*` (provider auth, profile/availability, verification docs, provider services, matching orders, booking lifecycle `start-work`/`service-completed`/`ready-for-return`, earnings/settlements/payouts, provider logistics/tracking/notifications/reviews).
- **Admin API (`31` endpoints):** `/api/v1/admin/*` (admin auth, customer/provider management, provider verification, category/product CRUD, order/booking/wallet/payment/payout/dispatch/dispute oversight, settings, audit logs).
- **Webhooks (`2` endpoints):** `POST /api/v1/webhooks/payments/:providerName`, `POST /api/v1/webhooks/logistics`.
- **Contract / Explorer Meta (`3` endpoints):** `GET /api/v1/explorer/catalog`, `GET /api/v1/contract`, `GET /api/v1/contract/types`.

---

## 6. Recommended Next Implementation Order

1. **Wire the `12` already-proxied endpoints (Quick Wins):** especially `POST /api/v1/customer/orders/:orderId/cancel`, `PATCH /api/v1/customer/orders/:orderId`, `GET /api/v1/customer/bookings/:bookingId`, `GET /api/v1/customer/locations/map-config`, and FCM push registration (`/notifications/firebase-config` + `/notifications/devices`).
2. **Backend + Frontend Phase 2 — Customer Wallet & Payments (`8` endpoints):** replace local `/api/wallet*` stubs with `/api/v1/customer/wallet*` and `/api/v1/customer/payments/*`.
3. **Backend + Frontend Phase 3 — Customer Logistics & Tracking (`7` endpoints):** replace local `/api/logistics*` stubs with `/api/v1/customer/logistics/*` and `/api/v1/customer/tracking/bookings/:bookingId`.
4. **Optional Backend Additions:** general support tickets, booking chat messages, and customer counteroffer/account-delete endpoints if needed.
