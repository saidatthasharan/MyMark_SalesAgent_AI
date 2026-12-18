# Conversation Intelligence — Controlled Pilot Remediation Status

## Release intent

Target release path: **internal demo / controlled pilot**. Public GA is not authorized by this status document. Keep live MyMark CRM and ResolveIQ production API/OAuth deferred until integration contracts, credentials, and security approval are supplied.

## Recent main-branch progress

- Tenant workspace persistence mutation lifecycle was merged to `main` in PR #4, commit `7fcf0b7fe95492431e094678927b23ab21507a1f`.
- Main CI run #50 for that commit completed successfully: https://github.com/saidatthasharan/MyMark_SalesAgent_AI/actions/runs/50020171805
- The filesystem repository adapter includes tenant-hashed file names, atomic snapshot replacement, lazy hydration, and nested mutation tracking; tests cover recovery, tenant isolation, and mutations.
- This is a local filesystem persistence step, not a managed/shared database implementation.

## Remaining pilot blockers / evidence gates

1. **Hosting fit for persistence:** prove the chosen host has persistent disk and single-instance semantics suitable for the filesystem adapter, or replace it with a managed tenant-scoped store. Serverless ephemeral filesystem and multi-instance deployment are not acceptable for relying on this adapter.
2. **Distributed protections:** move rate limiting and webhook replay protection from process memory to shared storage before multi-instance operation.
3. **Firebase rules:** run Firestore rules against the emulator in Java-enabled CI; review and explicitly deploy rules before relying on a Firebase data path.
4. **Hosted end-to-end QA:** test auth, sandbox journey, tenant boundary rejection, API errors, persistence restart/recovery, deletion, and action governance against the release candidate host.
5. **Sensitive-data validation:** prove OTP/PIN and other sensitive-data redaction in model input and application logs; use only demo/non-sensitive pilot records.
6. **Language quality acceptance:** record human review for English. Native-speaker acceptance across Telugu, Hindi, Tamil, Kannada, and Malayalam is open; either complete reviews or exclude unsupported languages from pilot scope.
7. **Demo pack clean-room reset:** add a pack-specific reset or document/test a repeatable clean-room reset procedure.
8. **Operational readiness:** document invite-only pilot access, monitoring, incident owner, pilot notice, backup/recovery assumptions, and rollback commit/deploy.
9. **Release artifacts:** reconcile product name/version and deployment instructions across README, deployment/security docs, and release metadata; create release tag only after gates are evidenced.

## Deferred by design

- Live MyMark CRM production API/OAuth.
- Live MyMark ResolveIQ production API/OAuth.
- Public signup and public GA.
- Real financial approvals, payments, refunds, or binding legal actions.
- Production customer PII during pilot.
- Multi-instance scale-out until shared persistence and distributed controls are implemented.

## Gate decision

CI green is necessary but insufficient. Do not mark the controlled pilot released until the hosted acceptance evidence and named human sign-offs are attached to the release. Do not describe the current filesystem persistence implementation as production-grade or multi-instance durable.
