# Conversation Intelligence — Phase 0 Remediation Status

## Release intent

Close the immediate correctness and trust defects before expanding integrations. Keep CRM and ResolveIQ live production API/OAuth work deferred until contracts and credentials are supplied. Preserve legacy Sales Agent and MCI modules while remediation proceeds.

## Changes implemented on this branch

- Confirmed SLA breaches now produce a first-class compliance outcome and require human review. The Business Rules table renders an SLA breach outcome rather than marking the interaction as followed.
- Added an evidence-backed `IdentifiedRisk` model to analysis output. The analysis engine now evaluates configured escalation rules for verified SLA breaches and renewal/retention risk, and uses high/critical risks to trigger human review.
- Separated customer-requested deadlines from customer promises. A customer request for a deadline is represented as a company obligation requested by the customer; a customer's own promise to provide a document remains customer-owned.
- Proposed actions select causal evidence by action purpose (review queue, internal brief, CRM activity, ResolveIQ handoff, CRM case, and triage/routing), instead of attaching the same first five citations indiscriminately.
- Review-count helper includes both review-required and ready-for-review states so dashboard and row status semantics align.
- Customer Pulse missed-commitments subtext describes missed deadlines/service commitments instead of policy gaps.
- Sandbox Preview state is restored after browser reload and cleared when a Firebase user signs in or the user explicitly exits.
- Webhook connector status depends on a configured signing secret; no configured state is presented as connected, and the notes distinguish configuration from provider delivery verification.
- Gemini model IDs are centrally configurable through deployment environment settings. Primary/fallback empty responses and failures emit structured model-router logs.
- Firestore restricted-action rules now align with the domain model: approval state `blocked`, persisted action status `blocked_restricted`; restricted records cannot be elevated to an executable state by an update.

## Showcase and evaluation assets

- `demo/ci-showcase-pack.json`: eight coherent customer operations scenarios across SaaS, procurement, healthcare, logistics, financial services, onboarding, customer feedback, and identity review.
- `tests/fixtures/ci-phase0-regression-cases.json`: thirteen acceptance cases covering the Phase 0 concerns and Phase 1 durability gates.

The pack is wired to a one-click Overview action and the sandbox-only `POST /demo/showcase-pack` endpoint. Loading is restricted to the MyMark sandbox tenant and tenant admins/operations managers. The route analyses all eight records, is idempotent on repeat load, and is covered by an end-to-end test. A pack-specific reset control is still not present; the existing sandbox workspace reset clears the broader workspace.

## Still open — must not be marked released yet

1. **Automated CI passed** on commit `fb97fb505424365e6e357b2fbade1a360d16210d`: TypeScript typecheck, 9 Vitest suites / 49 tests, Firestore rules lint, and production build. The new showcase-pack end-to-end test passed. This does not substitute for hosted browser/UAT acceptance.
2. Expand executable regression coverage to the full JSON acceptance matrix; the current executable suite adds SLA escalation, risk extraction, deadline ownership, action evidence distinction, and restricted-action rule alignment.
3. **English translation generation is implemented** for non-English and code-mixed segments via configured Gemini model, retaining original/redacted text. Live credential-backed translation quality acceptance across Telugu, Hindi, Tamil, Kannada, Malayalam remains open.
4. Migrate `CiRepository`, tenant memberships, handoffs and webhook replay state from process memory to durable tenant-scoped storage. Confirm secret management and tenant isolation before enabling persistence.
5. Verify the Firestore rules test harness against the Firebase emulator and run the restricted-action rules against the persisted schema. The current CI includes static rules lint and file-invariant tests; rules changes in this branch are not deployed to Firebase.
6. Add a pack-specific reset control or documented clean-room reset procedure. The import itself is already sandbox-tenant-only and idempotent.

## Deferred by design

- Live MyMark CRM production API/OAuth.
- Live MyMark ResolveIQ production API/OAuth.
- Removal of legacy Sales Agent / MCI modules.
- Multi-region Redis and analytics warehousing.

## Release gate

This branch is remediation work in review. Do not describe it as production-ready until the open items above are closed and test evidence is attached to the release.
