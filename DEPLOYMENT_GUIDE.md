# Controlled Pilot Deployment & Rollback Guide — MyMark Conversation Intelligence

## Release scope

This guide describes an **internal demo / controlled pilot** only. It is not a public GA deployment recipe. Pilot access must be invite-only, use non-sensitive demo data, and be limited to the MyMark sandbox tenant. Do not enable public signup, live CRM/ResolveIQ write-back, payments, financial approvals, or production customer PII.

## 1. Preconditions

- Node.js `>=20`; use the lockfile and `npm ci`.
- `GEMINI_API_KEY` configured as a server-side secret only (never commit it or expose it through a `VITE_` variable).
- A hosting environment that supports the app's Node/API execution model; validate the chosen platform's function/runtime constraints.
- Firebase Authentication configuration and authorized domains verified for the pilot host.
- Confirm the persistence backend actually selected by the deployment. The recently merged filesystem adapter stores snapshots locally; it is **not shared durable storage for multi-instance/serverless deployments**. Do not claim cross-instance durability. For pilot, use one instance with a persistent disk and verify recovery, or block hosted pilot until a managed tenant-scoped store is configured.
- Firebase Firestore rules must be emulator-tested and explicitly reviewed/deployed before any Firebase-backed production data path is enabled. Static lint is not deployment evidence.

## 2. Build and local verification

```bash
npm ci
npm run lint
npm run lint:rules
npm test
npm run build
NODE_ENV=production npm run start
```

Record the commit SHA, command results, and environment used in the release evidence. Automated CI passing is necessary, not sufficient for pilot approval.

## 3. Hosting and environment

The repository contains Node and Netlify deployment configurations. Select one target and verify that the API routes, runtime persistence, environment secrets, and auth callback domains work on that target.

- Keep `GEMINI_API_KEY` server-side and scoped to the function/server runtime.
- Do not deploy a release branch/tag until the pilot gate below is approved.
- Avoid assuming local filesystem writes survive function invocations, deploys, or scale-out on serverless platforms.
- Use sandbox/mock CRM and ResolveIQ integrations only; live provider OAuth/API work is deferred.

## 4. Pilot acceptance gate

Before inviting pilot users, attach evidence for each item:

1. Main branch CI is green for the exact release commit.
2. Authentication is enabled and access is invite-only.
3. Tenant isolation tests pass, including denial for non-sandbox tenant access.
4. Persistence recovery and deletion tests pass on the actual hosting target; storage limitations are documented.
5. Gemini key is server-side; health endpoint does not leak secrets.
6. Restricted financial/legal actions remain server-side hard-blocked; OTP/PIN data are redacted.
7. CRM/ResolveIQ routes are mock/sandbox-only.
8. Hosted E2E smoke tests cover login, sandbox flow, API errors, and tenant boundary.
9. Human reviewer signs off on the English output; native-speaker review for each enabled Indian language is recorded or those languages are explicitly excluded from pilot scope.
10. Monitoring, incident owner, rollback target, and pilot user notice are documented.

## 5. Post-deployment smoke checks

- Verify `GET /api/health` returns expected configuration status without exposing credentials.
- Verify unknown API routes return JSON 404.
- Sign in with an invited pilot account and test sandbox-only journey.
- Verify tenant isolation, restricted-action blocks, redaction, and persistence recovery.
- Check host logs for errors and unexpected 5xx; record test evidence and observed limitations.

## 6. Rollback

1. Pause pilot access and notify the designated owner.
2. Restore the previous known-good immutable deploy or release commit.
3. If rules/configuration changed, revert those independently and verify the effective deployed configuration.
4. Verify health, authentication, tenant isolation, and expected sandbox behavior before reopening access.
5. Preserve relevant logs and incident notes.

## Release status

This guide alone does not authorize deployment. A controlled pilot is approved only after the gate above is evidenced. Public GA requires a separately reviewed release plan, managed shared persistence, distributed rate/replay controls, security/rules deployment evidence, and expanded human QA.
