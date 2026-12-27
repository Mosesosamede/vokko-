# VOKKO Customer Foundation — Phase One Implementation Report

## Scope

Frontend-only changes on the existing Angular customer application. No database migrations, Edge Functions, privileged backend operations, or production data were added.

## Files changed

- `src/app/core/vokko-store.ts`
  - Address creation now waits for the backend response before adding the address to customer state.
  - Address creation resolves a missing pin through the existing address-geocoding API and rejects unresolved locations instead of inventing coordinates.
  - Address edits, deletion, and default-address changes update local state only after the backend confirms success.
  - Registration no longer marks an account authenticated unless a real session was returned.
- `src/app/features/auth/register-page.ts`
  - Removed the mandatory username/display-name field. Registration now collects first name, last name, email, password, optional phone, and terms acceptance.
  - Handles automatic-login failure after registration without navigating into the protected app.
- `src/app/features/auth/location-setup-page.ts`
  - Requests high-accuracy GPS with a longer acquisition window.
  - Preserves the original GPS latitude/longitude when reverse geocoding returns a display address.
  - Stops the flow when address creation fails rather than selecting an unsaved address.
- `src/app/features/profile/saved-addresses-page.ts`
  - Displays backend errors from default-address and delete operations.
- `src/app/features/profile/edit-profile-page.ts`
  - Does not submit a local data URL as a profile image if the actual upload failed.
- `src/app/features/auth/reset-password-page.ts`
  - Accepts recovery tokens from URL query parameters and hash fragments.

## Existing integrations reused

- Existing `CustomerApiService` authentication methods: signup, login, refresh, email verification, forgot password, password update, and logout.
- Existing profile and signed-upload operations.
- Existing address create/list/update/delete and location geocoding/reverse-geocoding operations.
- Existing route guards, customer store, profile screens, home screen, bookings, notifications, and bottom navigation.

No new API endpoint was introduced. No backend function was changed.

## Database changes

None.

## Tests

Not run. The GitHub repository connector can inspect and commit repository files, but it does not provide a local Angular/npm runtime to execute `npm run build`, `npm test`, or `npm run lint`. No passing test claim is made.

## Outstanding blockers before Phase One can be accepted

1. **Leaflet is not implemented.** The existing `VokkoMap` is a decorative SVG map with preset area coordinates, not a Leaflet/OpenStreetMap map. Address pin dragging and map-based coordinate selection are still outstanding. The package manifest also does not include Leaflet.
2. **Session secret storage needs an architecture decision.** The current custom API client persists access and refresh tokens in `localStorage`. This conflicts with the requirement not to store secrets in browser storage. Removing that persistence alone would break refresh/reload restoration. A backend-supported HttpOnly cookie session or an approved Supabase Auth browser-session integration is required before this can be corrected safely. No backend change was made because it was explicitly out of scope.
3. **Phase One verification is incomplete.** Authentication, profile, address CRUD, protected-route, reload, offline/reconnect, and GPS flows still need execution against the deployed backend and a real browser.
4. **Loading/empty/error/retry coverage is not yet verified on every Phase One screen.** Existing page-level states were reused, but a full acceptance pass remains required.
5. **Address data quality must be verified against the deployed API.** The backend must return stable address IDs and preserve submitted latitude/longitude exactly.

## Delivery status

This branch contains targeted Phase One correctness fixes. It is **not** a declaration that the complete customer foundation is finished or production-accepted.
