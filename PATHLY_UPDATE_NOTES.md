# PATHLY integrated update

This update is based on the project ZIP supplied on 10 December 2026.

## What changed

- Added `web/src/landing-premium.css`, a complete responsive landing-page visual layer with a restrained violet/navy palette, stronger typography, cleaner navigation, a more credible product preview, consistent section spacing, refined cards, and mobile layouts.
- Loaded the new landing stylesheet after the existing application stylesheet so the authenticated dashboard and its existing page styles remain intact.
- Moved `AppUser`, `UserContext`, and `useAppUser` into `web/src/context/UserContext.tsx`. This removes the React Fast Refresh warning caused by exporting a hook from the main App component. Existing app routes and the provider remain in place.
- Updated Google OAuth initiation to explicitly save the session before redirecting to Google. The callback continues to validate OAuth state; state validation has not been disabled.
- Removed two unused declarations in `web/src/pages.tsx` that were failing the web TypeScript check.

## Verification

- API TypeScript check: passed.
- Web TypeScript check: passed.
- API TypeScript build: passed.
- Vite production build could not be completed in this Linux validation environment because the uploaded `node_modules` contains Windows ARM native binaries, not Linux binaries. This is an environment/dependency-platform mismatch; it is not a reported source-code compile error. On the Windows development machine, run `npm install` (or `npm ci`) before building.

## Apply

1. Make a backup of your current project folder.
2. Extract this ZIP. Copy the contents of its `Pathly-main` folder over your existing project folder, allowing the updated source files to replace the old ones.
3. Keep your existing `.env` file. It is deliberately not included in this ZIP because it contains credentials.
4. Open PowerShell in the project root and run:

   ```powershell
   npm install
   npm run typecheck
   npm run build
   npm run dev
   ```

5. Open `http://localhost:5173` consistently. Do not mix `localhost` and `127.0.0.1` during the Google OAuth flow.

## Google OAuth configuration reminder

Your uploaded environment file had the required Google OAuth variables populated and `WEB_ORIGIN` set to the local Vite origin. Keep the same exact host in your browser and in the Google OAuth callback configuration. The Google Console authorized redirect URI must exactly match `GOOGLE_CALLBACK_URL` in your local `.env`.

No `.env` values or OAuth secrets are included in this delivery.
