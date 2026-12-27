# VOKKO Customer Foundation — Phase One Implementation Report

## Scope

Frontend-only changes on the existing Angular customer application. No database migrations, Edge Function deployments, privileged backend operations, or production data were added.

## Files changed

- `src/app/core/customer-api.service.ts`
  - Replaced customer signup, password login, email OTP verification, password recovery, password update, logout, current-user lookup and refresh handling with the official Supabase Auth SDK.
  - Enables Supabase-managed session persistence, automatic token refresh and recovery-link detection.
  - Supplies the Supabase access token to the existing protected VOKKO Edge Function requests.
  - Keeps phone OTP verification on the existing `/auth` action because a Supabase phone-auth/SMS provider configuration has not been confirmed.
- `src/app/core/auth.guard.ts`
  - Waits for Supabase session restoration before deciding whether a protected or guest route is allowed.
- `src/app/core/vokko-store.ts`
  - Hydrates customer state after Supabase restores a valid session.
  - Address creation now waits for the backend response before adding the address to customer state.
  - Resolves a missing pin through the existing address-geocoding API and rejects unresolved locations instead of inventing coordinates.
  - Address edits, deletion, and default-address changes update local state only after the backend confirms success.
  - Registration no longer marks an account authenticated unless a real session was returned.
- `src/app/features/auth/register-page.ts`
  - Removed the extra mandatory display-name field.
  - Registration collects first name, last name, email, password, optional phone, and terms acceptance.
  - Explains the Supabase email confirmation link/OTP flow.
- `src/app/features/auth/reset-password-page.ts`
  - Uses a real Supabase recovery session from the URL tokens; no synthetic user/session is created.
- `src/app/features/auth/location-setup-page.ts`
  - Requests high-accuracy GPS and preserves original GPS coordinates through reverse geocoding.
  - Stops the flow when address creation fails rather than selecting an unsaved address.
- `src/app/features/profile/saved-addresses-page.ts`
  - Displays backend errors from default-address and delete operations.
- `src/app/features/profile/edit-profile-page.ts`
  - Does not submit a local data URL as a profile image if the actual upload failed.
- `package.json`
  - Adds pinned `@supabase/supabase-js@2.121.0`.
- `scripts/generate-env.mjs`, `src/environments/environment.ts`, `.env.example`
  - Adds build-time `SUPABASE_URL` and `SUPABASE_PUBLISHABLE_KEY` configuration.
- `src/app/core/auth-integration.spec.ts`
  - Replaces custom Edge Function auth tests with Supabase SDK-oriented unit tests.

## Authentication integration

| Operation | Implementation |
|---|---|
| Signup | Supabase Auth `signUp` |
| Login | Supabase Auth `signInWithPassword` |
| Email verification | Supabase Auth `verifyOtp` |
| Forgot password | Supabase Auth `resetPasswordForEmail` |
| Reset password | Supabase Auth `updateUser` |
| Session restore | Supabase Auth `getSession` |
| Automatic refresh | Supabase Auth `autoRefreshToken` / `refreshSession` |
| Logout | Supabase Auth `signOut` |
| Current user | Supabase Auth `getUser` |
| Phone OTP | Existing VOKKO `/auth` Edge Function action pending phone-provider migration |

Supabase Auth's browser SDK owns the persisted session using the configured storage key `vokko.customer.auth.v1`. This is the SDK's standard browser-session behavior, not a custom VOKKO token-storage implementation. A strict policy that prohibits all browser token storage would require a separate server-side HttpOnly-cookie architecture.

## Environment configuration required

Set these in Vercel for the Angular customer project and locally in the ignored `.env` file:

- `SUPABASE_URL=https://fkgnsdevzelldfnphelr.supabase.co`
- `SUPABASE_PUBLISHABLE_KEY=sb_publishable_...`

The publishable key is intended for browser use. Do not use a Supabase secret key or `service_role` key in Angular or Vercel frontend build variables.

In Supabase Authentication URL Configuration, allow the deployed customer URLs:
- `https://vokko-lake.vercel.app/login`
- `https://vokko-lake.vercel.app/reset-password`

Also allow the local development origins/routes used by the team. Confirm the email confirmation template matches the chosen verification UX (confirmation link or OTP code).

## Existing integrations reused

- Existing customer profile, signed-upload, address, geocoding, reverse-geocoding, catalogue, orders, bookings, notifications, payment and logistics APIs.
- Existing customer store, profile screens, home screen, bookings, notifications and navigation.
- Existing protected VOKKO Edge Function transport; its bearer token now comes from Supabase Auth.

No new API endpoint was introduced. No backend function was changed.

## Database changes

None.

## Tests and verification

- Supabase Auth unit tests were updated but **not executed**.
- No Angular build, lint, browser acceptance, email delivery, session-reload or deployed API integration test has been executed through this repository connector.
- The latest GitHub status check observed Vercel deployment as pending; no successful deployment/build result is claimed.
- The repository connector does not provide a local Angular/npm runtime, so `npm run build`, `npm test` and `npm run lint` remain unverified.

## Outstanding work before Phase One acceptance

1. **Leaflet/OpenStreetMap is not implemented.** The existing `VokkoMap` remains a decorative SVG with preset coordinates. Draggable pin selection and real map interaction remain outstanding.
2. **Phone OTP remains on the old auth action.** Migrate it only after confirming Supabase phone auth and the SMS provider are configured.
3. **Supabase project configuration is required.** Add the publishable key to Vercel and the local `.env`; configure allowed redirect URLs and email templates.
4. **Run the full verification pass.** Build, lint, unit tests, signup/login/email verification, reload/session restoration, password recovery, logout, protected routes, address CRUD, GPS coordinate round-trip, offline/reconnect and profile upload still require browser/backend execution.
5. **Verify address data quality.** The deployed API must return stable address IDs and preserve submitted latitude/longitude exactly.

## Delivery status

Supabase Auth SDK integration and targeted Phase One correctness changes are committed to the feature branch. This is **not** a declaration that the full customer foundation is finished or production-accepted.
