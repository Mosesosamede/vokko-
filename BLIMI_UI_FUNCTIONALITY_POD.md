# Blimi Marketplace — Product Operations Document (POD): UI Functionality & User Journeys

**Version:** 1.0.0  
**Application Platform:** Angular 21 (Zoneless, Standalone Components, Reactive Forms, Tailwind CSS v4, Motion)  
**Backend Architecture:** Supabase Edge Functions (`/auth`, `/location`, `/foundation`, `/marketplace`, `/orders`, `/payments`)  
**Design Palette:** Minimalist Nordic-African Marketplace (`#FAFAF7` Chalk White, `#111113` Obsidian Dark, `#F5B800` Blimi Amber, `#FEF6D8` Pale Amber, `#16834A` Emerald Success, `#D64545` Ruby Error)

---

## Executive Overview
Blimi is a premium local on-demand service and artisan marketplace operating in Lagos, Nigeria. The application connects verified customers with top-rated domestic and artisanal service providers (such as Laundry & Dry Cleaning, Home Deep Cleaning, Upholstery & Furniture Care).

This document details every screen, user journey, interactive component, edge-case behavior, and data flow across the client application.

---

## 1. Authentication & Onboarding Module

### 1.1 Splash Screen (`/splash`)
- **Visual Presentation:** Centered Blimi brand mark plate (`/blimi.png`), soft ambient loading pulse.
- **Functionality:** 
  - Verifies local session persistence (`blimi_customer_session_v1`).
  - If a valid session exists, silently refreshes user profile and routes to Home (`/`).
  - If unauthenticated, smoothly navigates to Onboarding (`/onboarding`).

### 1.2 Onboarding Carousel (`/onboarding`)
- **Visual Elements:** 3 high-impact onboarding cards detailing:
  1. *Curated Quality:* Vetted local professionals at transparent market rates.
  2. *Live Tracking & Escrow:* Doorstep rider pickup and secure escrow payments.
  3. *Seamless Scheduling:* Instant emergency dispatch or planned custom slots.
- **Controls & CTAs:**
  - `Create an account` button (routes to `/register`).
  - `Log in` secondary button (routes to `/login`).
  - `Skip` action directly entering discovery as a guest.

### 1.3 Sign-In Screen (`/login`)
- **Key Inputs & Form Validation:**
  - `Email address` (Reactive form, mandatory, standard email format validation).
  - `Password` (Mandatory, minimum 6 characters).
  - Password visibility toggle (`visibility` / `visibility_off`).
- **Interactive Links:**
  - `Forgot password?` link: Passes typed email as a query parameter and routes directly to `/forgot-password`.
  - `Verify Email / Phone OTP` accordion: Expands a dedicated inline verification sub-form supporting OTP validation for accounts awaiting activation.
  - `Create an account`: Routes to `/register`.
- **API Action:** Calls `POST /auth` with `{ action: "login", email, password }`.
- **Session Handling:** Saves JWT `access_token`, `refresh_token`, expiration timestamp, and user profile. Automatically routes to Home (`/`) or Location Setup (`/location-setup`) if no addresses exist.

### 1.4 Registration Screen (`/register`)
- **Unique UX Pattern — Progressive Step-Collapse Accordion:**
  - Contains separate, dedicated fields: First Name, Last Name, Username (Display Name), Email Address, Phone Number (optional), Password, and Confirm Password.
  - When the user finishes typing in a field and focuses the next, the completed field collapses to save vertical viewport space, displaying only the validated input value (with password masked as bullet dots).
  - Clicking any collapsed row expands it for immediate editing.
- **Payload Strictness:** Automatically strips client-only display names and sends clean `{ action: "signup", email, password, first_name, last_name, phone? }` (omitting `phone` if blank).
- **Post-Registration:** Seamlessly transitions user into onboarding location configuration.

### 1.5 Forgot Password Screen (`/forgot-password`)
- **Input:** Registered email address field (prefilled if navigated from login).
- **Functionality:** Dispatches `POST /auth` `{ action: "forgot_password", email }` to Supabase Edge Function.
- **Confirmation State:**
  - Transitions to a dedicated success view displaying the target email.
  - Displays spam folder guidance and provides a `Resend email` button with an active 30-to-45-second debounce countdown timer.
  - `Return to sign in` button returning to `/login`.

### 1.6 Reset Password Screen (`/reset-password`)
- **Input:** `New password` and `Confirm new password` with real-time equality validator.
- **Token Capture:** Parses `token` or `access_token` query parameter from the email link.
- **API Action:** Calls `POST /auth` `{ action: "reset_password", newPassword }`.
- **Confirmation State:** Displays success notification and quick redirect to `/login`.

### 1.7 Location Setup Screen (`/location-setup`)
- **Purpose:** First-time address configuration for newly registered accounts.
- **Features:**
  - Interactive Lagos neighborhood selector (Victoria Island, Ikoyi, Lekki Phase 1, Yaba, Surulere, Ikeja).
  - Street address and building notes.
  - GPS "Use my current location" button utilizing browser Geolocation API.

---

## 2. Navigation Architecture & Global Shell

### 2.1 Mobile Bottom Navigation Bar (`<app-bottom-nav>`)
Pinned to the viewport bottom with safe-area padding:
1. **Home (`/`):** Dashboard, services, active orders summary.
2. **Search (`/search`):** Universal search and category index.
3. **Bookings (`/bookings`):** Active and historical service orders.
4. **Activity (`/activity`):** Notifications, logistics pings, price changes.
5. **Profile (`/profile`):** User settings, addresses, payment methods, support.

### 2.2 Desktop Top Navigation Bar (`<app-desktop-topbar>`)
Responsive header visible on screens >= 1024px:
- Left: Square Blimi logo plate + brand wordmark.
- Center: Global search input and active location badge dropdown.
- Right: Direct links to Bookings, Wallet balance chip, Notifications bell with unread badge, and Profile dropdown menu.

---

## 3. Discovery & Service Browsing

### 3.1 Customer Home Dashboard (`/`)
- **Top Location Pill:** Displays current selected address (e.g., "Victoria Island · 18 Admiralty Way") with quick tap to change.
- **Instant vs Scheduled Toggle:** Allows toggling between immediate dispatch ("Instant Service") and planned bookings.
- **Hero Category Cards:** Visual quick-links to primary verticals:
  - Laundry & Dry Cleaning (`/services/laundry`)
  - Home Cleaning (`/services/home-cleaning`)
  - Upholstery & Furniture (`/services/upholstery`)
- **Active Job Radar Card:** Displays live status if a booking is currently in progress (e.g., "Rider on the way for collection").
- **Featured & Top-Rated Providers:** Carousel of high-rated verified local businesses.

### 3.2 Category & Service Listing Screens (`/categories`, `/categories/:categoryId`)
- Visual grid of categories with icons, subcategory tags, and item counts.
- Category detail screen featuring subcategory tabs, price ranges, and verified provider highlights.

### 3.3 Universal Search (`/search`)
- Live debounced search input querying local cache and Supabase backend.
- Search result categorization: Services, Subcategories, Specific Garments/Items, and Provider Businesses.
- Recent search chips and instant clear action.

### 3.4 Provider Directory & Profile Screen (`/providers`, `/providers/:providerId`)
- **Directory:** Filterable by rating (4.5+), neighborhood/distance, and verification status.
- **Profile Detail:**
  - Header: Business name, verification badge, rating, completed jobs count, and average turnaround time.
  - Action buttons: `Request service` (direct request) and `Call provider` (`<app-provider-call-modal>`).
  - Portfolio gallery: Photo evidence of past cleaning and garment work.
  - Pricing table: Predefined unit rates for standard items.
  - Customer reviews list: Real reviews with star ratings and timestamps.

---

## 4. Specialized Service Flow: Laundry & Dry Cleaning

### 4.1 Laundry Category Page (`/services/laundry`)
- **Top Mode Segmented Control:**
  - `Laundry` (Default mode).
  - `Dry Cleaning`.
- **Laundry 5-Service Grid:**
  1. *Wash & Fold:* Everyday wash, tumble dry, and neat fold.
  2. *Wash & Iron:* Wash followed by crisp steam pressing.
  3. *Ironing & Pressing:* Steam press only for clean garments.
  4. *Bedding & Duvet Cleaning:* Heavy beddings, sheets, blankets, and duvets. Marked `skipGender: true`.
  5. *Wash, Dry & Iron:* Comprehensive garment care cycle.
- **Gender Selection Modal:**
  - When clicking any garment service, opens "Who are these clothes for?":
    - **Women:** Navigates to `/book` with `{ gender: 'women' }`.
    - **Men:** Navigates to `/book` with `{ gender: 'men' }`.
    - **Both:** Navigates to `/book` with `{ gender: 'both' }`.
  - For *Bedding & Duvet Cleaning*, skips modal and routes directly with `{ gender: 'shared' }`.

---

## 5. End-to-End Guided Request Flow (`/book`)

The request flow is an accordion wizard with step progress tracking (`Step 1 of 5`):

```
[ Step 1: Service & Items ]
         ↓
[ Step 2: Location / Pickup ]
         ↓
[ Step 3: Scope & Rider Option ]
         ↓
[ Step 4: Schedule & Timing ]
         ↓
[ Step 5: Pricing & Total ]
         ↓
[ Step 6: Find Providers Action ]
```

### 5.1 Step 1: What service do you need?
- **Active Service Header:** Shows active service (e.g. `Wash & Fold · Women & Men`) with `Change section` button opening the Women/Men/Both modal.
- **Search Bar (`#category-item-search`):** Live garment lookup across all subcategories.
- **Men / Women Tab Switcher:**
  - Renders directly below the search bar when `Both` is selected.
  - Defaults to **Men** with live item count badges for each tab (`Men (2)`, `Women (3)`).
  - Switching between Men and Women tabs scopes product display and modal selections to that section without erasing items from the other tab.
- **Visual Subcategory Grid:** Visual cards (Tops, Trousers, Traditional Wear, Dresses, Outerwear) showing garment counts and active quantities.
- **Subcategory Products Modal (`<app-subcategory-products-modal>`):**
  - Slides in upon selecting a subcategory card.
  - Displays product cards with images, unit prices, variation options (e.g. Size, Fabric type with color swatches), and quantity steppers (`<app-quantity-stepper>`).
  - Supports care operation toggles (e.g. Normal wash vs Delicate steam).
- **Live Selection Summary:**
  - Categorizes selected items under clean headers: **Women**, **Men**, and **Shared**.
  - Displays item name, variations, quantities, and estimated subtotal.
  - Features individual item deletion (`×`) and `Clear all`.

### 5.2 Step 2: Where should the service happen?
- **Interactive Map Anchor (`<app-vokko-map>`):** Visual map rendering the selected area with an animated live GPS radar badge.
- **Saved Address Selector:** Radio-style selection of Home, Work, or Custom saved addresses.
- **Inline Add Address:** Collapsible form to enter street, select neighborhood area, and set as default.

### 5.3 Step 3: What do you need done?
- **Quick Prompt Chips:** Pre-built scenario tags (e.g., "Wash, fold & press", "2 suits + delicate fabrics", "Stain removal on collars").
- **Custom Notes Textarea:** Detailed instructions for garments, access codes, or security gates.
- **Doorstep Logistics Toggle:** Checkbox option for "Doorstep rider pickup & return delivery".

### 5.4 Step 4: When do you need this done?
- **Timing Presets:**
  - `Now` (Instant dispatch mode).
  - `Today` (Next available afternoon/evening slot).
  - `Schedule` (Custom date picker + time slot dropdown: 09:00 AM, 10:00 AM, 12:00 PM, 02:00 PM, 04:00 PM).

### 5.5 Step 5: Pricing & Budget
- **Itemized Services:** Shows server-authoritative itemized line totals and explains that matched providers confirm final prices based on their unit rates.
- **Fixed/Standard Services:** Budget slider and predefined chips with minimum and maximum typical price guidance.

### 5.6 Step 6: Find Providers Submission
- Gradient card summarizing items, location, and schedule.
- `Find providers` CTA calling `submitServiceRequestWithMatching()`, creating the request in Supabase and routing to the live offers board (`/requests/:requestId/offers`).

---

## 6. Offers, Matching & Negotiation Module

### 6.1 Offers Received Screen (`/requests/:requestId/offers`)
- **Live Matching Radar:** Polling radar animation displaying matched providers in the customer's area.
- **Offer Cards:**
  - Provider avatar, badge, distance, and rating.
  - Total quote amount (including logistics breakdown if pickup delivery is enabled).
  - Estimated completion time.
  - Action buttons: `Accept offer`, `Counter offer`, `View details`, `Decline`.

### 6.2 Counter-Offer Screen (`/requests/:requestId/offers/:offerId/counter`)
- Displays provider's original price.
- Input for proposed customer budget amount.
- Optional note explaining reason for counteroffer (e.g. "Frequent customer", "Slightly fewer garments than estimated").

### 6.3 Offer Accepted & Escrow Confirmation (`/requests/:requestId/offers/:offerId/accepted`)
- Confirmation state marking the provider as selected.
- Primary CTA routing to Checkout (`/checkout/:bookingId`).

---

## 7. Wallet, Checkout & Escrow System

### 7.1 Checkout Screen (`/checkout/:bookingId`)
- **Cost Summary Breakdown:**
  - Service Subtotal.
  - Doorstep Pickup Fee.
  - Return Delivery Fee.
  - Platform Escrow Protection Fee.
- **Payment Method Selection:**
  - Blimi Wallet (displays current balance; automatically suggests quick top-up if insufficient).
  - Debit/Credit Card (via Paystack secure integration).
  - Direct Bank Transfer.
- **Escrow Guarantee Badge:** Informs customer that funds are safely held in escrow until they sign off on completed work.

### 7.2 Wallet Dashboard (`/wallet`)
- **Authoritative Balance Card:** Real-time wallet balance fetched from backend.
- **Action Buttons:** `Top up wallet`, `Withdraw funds`, `Payment methods`.
- **Transaction History List:** Itemized ledger of wallet credits, booking holds, and completion releases.

---

## 8. Active Bookings, Logistics Tracking & Real-Time Chat

### 8.1 Bookings Hub (`/bookings`)
- Segmented tabs: `Active (In Progress)`, `Upcoming (Scheduled)`, `Completed`, and `Cancelled`.
- Quick action buttons on active cards: `Track rider`, `Chat`, `View progress`.

### 8.2 Job Progress Tracker (`/bookings/:bookingId/progress`)
- Step-by-step progress indicator:
  1. `Confirmed` — Provider accepted request.
  2. `Pickup in progress` — Rider en route for garment collection.
  3. `Garments received` — Provider verified item count at facility.
  4. `Cleaning in progress` — Washing, ironing, or dry cleaning active.
  5. `Ready for delivery` — Packaged and assigned to return courier.
  6. `Delivered & Completed` — Final customer inspection.

### 8.3 Live Rider Tracking Screen (`/bookings/:bookingId/tracking`)
- Real-time map displaying provider location, customer location, and courier pin.
- Contact driver shortcut and estimated arrival time (ETA).

### 8.4 Booking Chat Screen (`/bookings/:bookingId/chat`)
- In-app messaging interface between customer and assigned provider.
- Contextual automated quick-replies for ETA inquiries, security gate clearances, and care instructions.

### 8.5 Service Completion & Review (`/bookings/:bookingId/complete`, `/bookings/:bookingId/review`)
- **Inspection Checklist:** Customer verifies condition of returned garments/furniture.
- **Release Escrow CTA:** Triggers authorization release of held escrow funds to provider.
- **Review Dialog:** 5-star rating, qualitative tags (Punctual, Pristine Ironing, Courteous), written feedback, and optional tip.

---

## 9. Customer Profile, Settings & Support

### 9.1 Profile Overview (`/profile`)
- User display name, email, phone number, and verification status badges.
- Quick navigation links:
  - Saved Addresses (`/profile/addresses`)
  - Wallet & Payments (`/wallet`)
  - My Reviews (`/profile/reviews`)
  - App Settings (`/profile/settings`)
  - Support & FAQ (`/profile/support`)
  - Legal & Privacy (`/profile/legal`)
  - Secure Logout action (with explicit confirmation).

### 9.2 Saved Addresses Management (`/profile/addresses`)
- Add, edit, and delete saved addresses.
- Default address radio badge (automatically selected in Step 2 of booking).

### 9.3 Support & Help Center (`/profile/support`)
- Quick FAQs for orders, pricing, logistics, and escrow policies.
- Direct live escalation channels: WhatsApp Support, Telephone Call, and Email.

---

## 10. Technical Architecture & State Invariants

| Layer | Implementation Pattern |
| :--- | :--- |
| **State Management** | Centralized `VokkoStore` signal store using Angular Zoneless signals (`computed`, `signal`). |
| **Data Persistence** | Authenticated user session persisted in `localStorage` under `blimi_customer_session_v1`. Public catalogue cached in memory. |
| **HTTP Interceptor** | Centralized `request()` pipeline in `CustomerApiService` attaching Bearer token, managing deduplicated 401 token refreshes, and handling transient retry recovery. |
| **Styling & Icons** | Tailwind CSS v4, Material Icons (`<mat-icon>`), and Motion library for micro-interactions. |
| **A11y Standards** | Native reactive forms (`no ngModel`), ARIA roles, semantic landmarks, high-contrast text ratios, and keyboard accessible modals. |
