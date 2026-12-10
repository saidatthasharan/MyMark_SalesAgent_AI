# Deployment & Rollback Guide — MyMark Sales Agent AI

## 1. Prerequisites
- Node.js `>= 20`
- Environment secrets configured on the hosting platform:
  - `GEMINI_API_KEY` (required for live Gemini AI inference; never commit to Git or prefix with `VITE_`)
  - `NODE_ENV=production`
  - `PORT=3000` (default for Node.js runtime)
- Provisioned Firebase project configured via `firebase-applet-config.json` with deployed `firestore.rules`.

## 2. Build & Node.js Production Startup
```bash
npm install
npm run lint
npm run lint:rules
npm test
npm run build
NODE_ENV=production npm run start
```
In production (`NODE_ENV=production`), `server.ts` serves the compiled Vite static bundle from `dist/` alongside all `/api/*` routes on port `3000`.

## 3. Netlify Deployment (`netlify.toml` & Serverless Functions)
This repository includes pre-configured Netlify support:
- `netlify.toml` builds the frontend via `npm run build` (`publish = "dist"`), bundles `netlify/functions/api.ts` using `esbuild`, redirects `/api/*` to `/.netlify/functions/api/:splat`, redirects SPA routes to `/index.html`, and sets enterprise security headers (`X-Content-Type-Options`, `Referrer-Policy`, `Permissions-Policy`).
- `netlify/functions/api.ts` reuses the exact same `server/mmi.ts`, `server/guardrails.ts`, and `server/geminiService.ts` modules with zero duplicated business logic.

### Netlify Environment Setup
1. Connect the repository and release branch (`release/0.9.0`) in the Netlify dashboard.
2. Add the server-side environment variable `GEMINI_API_KEY` in **Site configuration → Environment variables** (Functions scope only).
3. Ensure your Netlify domain is added to **Firebase Console → Authentication → Settings → Authorized domains** so Google Sign-In works cleanly on the hosted URL.
4. Trigger a staging deploy first and complete human native-speaker multilingual review before promoting to production `1.0.0`.

## 4. Post-Deployment Verification Checklist
1. Verify `GET /api/health` returns `200 OK` with `"geminiConfigured": true` and all 6 `mmiSupportedLanguages`.
2. Verify `GET /api/unknown-route` returns JSON `404` (`NOT_FOUND`), not HTML.
3. Sign in via Google Authentication and confirm Firestore workspace synchronization.
4. Open **Integrations** and click **Verify Live Connectivity** to confirm Gemini inference succeeds.
5. Test **Live Agent** across native & code-mixed prompts (Hinglish, Tenglish, Tanglish, Kanglish, Manglish), explicit Language Preference override, OTP blocking, rate-guarantee refusal, and multilingual opt-out locking.
6. Verify responsive navigation and Leads cards on mobile (`360px` / `390px`) and desktop (`1440px`).

## 5. Rollback Procedure
1. Identify the last known-good Git release tag or commit (`git log --oneline -n 10`).
2. On Netlify, use **Deploys → Publish deploy** to immediately restore the previous immutable production deploy, or on Node.js hosts checkout the prior tag:
   ```bash
   git checkout <previous-stable-tag>
   npm ci && npm run build
   NODE_ENV=production npm run start
   ```
3. If `firestore.rules` changed in the rolled-back release, redeploy the prior `firestore.rules` revision before restoring user traffic.
4. Verify `GET /api/health` and confirm zero elevated 5xx error rates.
