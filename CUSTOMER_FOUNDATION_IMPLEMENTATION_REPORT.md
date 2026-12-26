# VOKKO Customer Foundation — Implementation Report

## Scope

Frontend-only implementation on branch `feature/customer-foundation`.

The seven-phase customer PRD remains authoritative. No database migrations, Edge Function deployments, privileged backend operations, payment integrations, or production mock data were added.

## Frontend changes

### Implemented or corrected

- Registration now collects first name, last name, email, password, and optional phone only. The extra display-name registration requirement was removed.
- Registration no longer marks an unverified account as authenticated when Supabase did not return a session.
- Post-registration login failures are surfaced instead of navigating to the protected home page.
- Password recovery now redirects to `/reset-password`, reads Supabase recovery tokens from the URL fragment, enforces the eight-character password policy, and clears the temporary recovery session after success.
- Protected and guest routes now require a real Supabase session rather than a stale local authenticated flag. Bearer tokens remain memory-only; the legacy localStorage session key is cleared.
- Customer API read requests use longer operation-specific timeouts and bounded exponential retry. Transactional mutations are not automatically retried.
- Location API response mapping now matches the deployed `location` function response envelope.
- Address create, update, default selection, and deletion now wait for backend confirmation before changing the displayed saved-address state.
- Address payloads now use the deployed snake_case fields, including `address_line`, `latitude`, `longitude`, `is_default`, and `landmark`.
- Current GPS coordinates are saved through `save_current_location`. Reverse geocoding supplies address text only; it no longer replaces the original device coordinates. The selected saved address is restored from the persisted booking draft after refresh.
- Manual pin selection, GPS detection, Nominatim search, and reverse geocoding are connected to the location service.
- Added a real Leaflet/OpenStreetMap map picker with draggable marker and map-tap coordinate selection.
- Address state and country values are retained when they are returned by geocoding or the database.
- Bottom navigation now presents Home, Services, Bookings, Notifications, and Profile. Added a protected `/notifications` route alias to the existing activity screen.
- Home now has an active-bookings section with an empty state, plus category loading, empty, error, and retry states. It does not invent category data when the catalogue API fails.

## Existing architecture reused

- Existing Angular 21 standalone components and lazy-loaded routes.
- Existing `CustomerApiService` and Supabase Edge Function base URL.
- Existing `VokkoStore` and authentication/session signals.
- Existing login, registration, verification, forgot-password, reset-password, profile, address, and navigation screens.
- Existing deployed `auth`, `foundation`, `location`, `marketplace`, `orders`, and `payments` functions.

## Deployed backend contract audit

The active Supabase project currently exposes these customer-relevant actions:

| Function | Deployed customer actions observed |
|---|---|
| `auth` v5 | `signup`, `verify_email`, `verify_phone`, `login`, `refresh`, `forgot_password`, `update_password`, `logout`, `me`, `current_user` |
| `location` v5 | `save_current_location`, `get_current_location`, `clear_current_location`, `list_addresses`, `save_address`, `update_address`, `set_default_address`, `delete_address`, `geocode_address` |
| `foundation` v3 | `me` plus provider/branch administration actions |
| `marketplace` v4 | provider price, branch service, availability, service-area, provider-search and provider-setup actions |
| `orders` v6 | `create_order`, `get_order`, `list_my_orders` |
| `payments` v4 | wallet read, order payment initialization, wallet funding initialization, payment verification, wallet payment |

All inspected functions were active and configured with `verify_jwt: false`; the user-scoped functions enforce the customer bearer token inside the function.

## Backend blockers — not changed by this frontend task

These missing deployed operations prevent a truthful claim that the complete customer foundation is finished:

1. **Profile editing:** `foundation` has no customer profile update action. `updateProfileWithCustomerApi` therefore cannot complete until an authorized update operation is deployed.
2. **Profile image upload:** `marketplace` has no signed-upload action, and there is no deployed ImgBB upload operation. The frontend now fails closed rather than pretending an upload succeeded.
3. **Database catalogue:** `marketplace` has no customer `list_categories`, `list_products`, or `discover_services` actions. Home categories and product catalogue cannot load from the database until those read operations are deployed.
4. **Booking history:** `orders` supports `list_my_orders`, but not the frontend's `list_bookings` action. Active booking restoration and booking-history views need the correct customer booking read contract.
5. **Session restoration:** bearer tokens are deliberately not persisted in browser storage. The current Edge Functions return tokens in JSON and do not establish an HttpOnly cookie. Therefore a full page reload cannot restore the session until a secure server-managed cookie bridge is deployed.
6. **Notifications:** no deployed customer notification-list/read actions or notification function were found. The UI route exists, but live notification data and unread counts cannot be verified.
7. **Customer account ecosystem:** support, disputes, and customer messaging operations were not present in the inspected function action sets.

These are backend contract gaps, not frontend workarounds. They were intentionally not implemented because this task explicitly prohibits Edge Function and database changes.

## Database and backend changes

- Database migrations: none.
- Database schema changes: none.
- Edge Functions created or modified: none.
- Privileged backend operations: none.
- Secrets or payment credentials added to the Angular application: none.

## Tests and verification

- Repository and deployed Edge Function source/action audit: completed.
- Frontend build: not run in this environment.
- Angular unit tests: not run in this environment.
- Browser end-to-end tests: not run.
- Live registration/login/password recovery: not executed against a test account.
- Session restoration after a full reload: intentionally not implemented because it would require storing bearer credentials in browser storage; an HttpOnly cookie bridge is a backend prerequisite.
- Live address CRUD/GPS/map tests: not executed against a test account/device.
- Payment and logistics: out of scope and not tested.

Do not treat this branch as production-verified until the Angular build, unit tests, browser tests, and live Supabase integration tests pass.

## Files changed

- `package.json`
- `src/styles.css`
- `src/app/app.routes.ts`
- `src/app/core/auth.guard.ts`
- `src/app/core/customer-api.models.ts`
- `src/app/core/customer-api.service.ts`
- `src/app/core/models.ts`
- `src/app/core/vokko-store.ts`
- `src/app/features/auth/register-page.ts`
- `src/app/features/auth/reset-password-page.ts`
- `src/app/features/auth/location-setup-page.ts`
- `src/app/features/home/home-page.ts`
- `src/app/features/profile/saved-addresses-page.ts`
- `src/app/shared/bottom-nav.ts`
- `src/app/shared/leaflet-location-map.ts` (new)
