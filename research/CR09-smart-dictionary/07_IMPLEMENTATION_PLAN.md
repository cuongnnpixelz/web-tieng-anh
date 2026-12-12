# CR09 — Implementation plan and delivery trace

Date: 2026-12-12. The user brief authorizes research, implementation and local verification. This plan does not authorize GitHub publication or an unrelated roadmap gate.

1. Audit and reuse identity, CSRF, content projections, vocabulary and provider configuration. Protect the actual database with a backup; create an isolated `reading_cr09_*` native database.
2. Inspect logged-in reference tabs through installed Chrome DevTools MCP autoConnect. Record sanitized evidence as VERIFIED / INFERRED / UNKNOWN in reports 01–02. Compare official providers and explicit cost scenarios in 03–05.
3. Define shared strict scope/lookup/mutation parsers and optional trusted pronunciation fields. Separate imported vocabulary, generated entries, personal meanings and source metadata.
4. Add nine RLS tables, active-Mock guard, TTL/claim leases, capacity reservations and review idempotency. Test additive migration without resetting personal data.
5. Implement local-first service and single-attempt free-config AI fallback. Send no answer keys. Use two route modules with existing Host/Origin/CSRF controls.
6. Integrate reusable popup into Practice/Wrong Answer Practice/Review Parts 5–7. Preserve answers/evidence, add responsive/dark/ESC/TTS, personal saves, collections and colored anchors. Extend Vocabulary alongside the old notebook.
7. Run TypeScript, lint, Vitest, isolated native PostgreSQL/browser flows, production build and bundle security. Separate DOM harness, failure injection, native mock provider and real provider evidence. Fix failures and repeat affected suites.
8. Apply only the additive migration after backup and count checks, build/restart the local service, verify pages/API, refresh the graph and update architecture/API/progress/decisions plus reports 01–10. Keep GitHub unchanged until requested.

Actual implementation: report 06. Execution results and limits: report 09. Final reference comparison: report 10. Test files alone are not acceptance evidence.
