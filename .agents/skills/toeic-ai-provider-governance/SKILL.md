---
name: toeic-ai-provider-governance
description: >-
  Governs AI integrations for TOEIC Reading explanations, passage translations,
  recommended vocabulary metadata, and Smart Dictionary AI lookups, including
  provider adapters, prompts, JSON schemas, evidence validation, caching,
  quotas, and zero-budget defaults. Use for LLM providers, prompts, AI Studio,
  cache revalidation, and cost/security controls. Don't use to alter canonical
  answer keys or Reading scores.
---

# TOEIC AI Provider & Cost Governance Skill

Keep AI strictly as a governed, budget-controlled enrichment layer for Reading explanations, passage translations, vocabulary metadata, and dictionary lookups—never as an authority over exam content or scoring.

## When to Use vs. Avoid

- **Use when**:
  - Modifying LLM provider adapters, model configurations, API routes, prompts, or JSON output schemas for Reading explanations, passage translations, recommended vocabulary fields, or Smart Dictionary AI fallback lookups.
  - Working on evidence validation against pinned passages, cache storage/revalidation, rate limits, retry policies, token/cost accounting, budget ceilings, AI Studio admin controls, or mock/fixture modes.
- **Do not use as primary when**:
  - Authoring or correcting canonical test questions, passages, or answer keys (`toeic-reading-content-pipeline`).
  - Changing exam timers, session state, or score computation (`toeic-reading-exam-runtime`).
  - Styling AI cards or dictionary popups without changing AI contracts or policies (`toeic-reading-ui-ux`).

## Targeted Sources to Read (On-Demand Only)

Read only the policy, provider, cache, and test files relevant to the task:

- **Reports & Designs**:
  - `docs/tools/WORKSPACE_AGENT_BRIEF.md`, `docs/tools/TOKEN_OPTIMIZATION_POLICY.md`
  - `docs/implementation/CR07_AI_EXPLANATION_REPORT.md`
  - `docs/implementation/CR07_CACHE_DESIGN.md`
  - `docs/implementation/CR07_COST_ANALYSIS.md`
  - `docs/implementation/CR10_SECURITY_AUDIT.md`
- **Reading AI Modules**:
  - `src/features/reading/ai-policy.ts`, `ai-providers.ts`, `ai-content.ts`, `ai-server.ts`, `ai-vocabulary.ts`, `ai-studio.tsx`, `ai-ui.tsx`
  - Routes & scripts: `src/app/api/v1/ai-explanations/route.ts`, `src/app/admin/ai-explanations/page.tsx`, `scripts/reverify-ai-explanations.mjs`
- **Dictionary AI Modules**:
  - `src/features/dictionary/dictionary-ai.ts`, `dictionary-cache.ts`, `dictionary-service.ts`
- **Migrations**:
  - `20261211100000_ai_explanations.sql`, `20261212120000_smart_dictionary.sql`, `20261222100000_dictionary_word_lookups.sql`, `20261223000000_ai_passage_translations.sql`
- **Tests & Fixtures**:
  - `tests/unit/reading-ai.test.ts`, `tests/unit/cr10-ai-validation.test.ts`, `tests/unit/dictionary-ai.test.ts`
  - `tests/integration/cr10-ai-security.test.ts`, `tests/fixtures/dictionary-ai-demo.json`

## Mandatory Invariants

1. **Mock Default & Zero Unapproved Spend**: Default to deterministic mock/fixture providers and a `$0` budget ceiling. Never invoke live cloud LLMs, batch jobs, or paid external APIs—and never enable providers, inject keys, or alter pricing tables—without explicit user authorization.
2. **No Silent Cross-Provider Fallback**: Never silently fail over to a secondary paid provider or third-party endpoint that incurs cost or transmits user/content payloads externally.
3. **AI Never Owns Answer Keys or Scores**: Canonical answer keys, question wording, and Reading scores are immutable inputs to AI prompts. Reject or quarantine any AI output that contradicts the canonical answer key or fails evidence verification.
4. **Schema, Backwards Compatibility & Cache Revalidation**:
   - Validate every AI response strictly against JSON schema and pinned source/evidence anchors before caching or rendering.
   - Keep new enrichment fields (such as `partOfSpeech`, `ipa`, `cefrLevel`, or passage translations) backwards-compatible with existing cached explanations, and avoid extra LLM calls when existing payload data suffices.
   - Revalidate cached entries against current `test_version`, answer key, and evidence hashes before reuse or promotion.
5. **Mock Test Gating & Secret Hygiene**: Block AI explanation/dictionary generation while strict Mock Test restrictions apply. Never log API keys, raw Authorization headers, `.env` secrets, or sensitive personal payloads to console or artifacts.

## Workflow

1. **Check Policy & Cache First**: Trace `ai-policy.ts` and cache lookup paths (`ai-server.ts` / `dictionary-cache.ts`) so official content and valid cached entries always short-circuit provider calls.
2. **Enforce Strict Schema & Evidence Checks**: Update request/response validators and verify that quoted evidence anchors resolve against the pinned passage/question text.
3. **Verify Budget & Concurrency Guards**: Confirm budget claims, usage accounting, CSRF/Origin checks, and idempotent retry behavior cannot over-spend or leak across unauthorized sessions.
4. **Test Offline with Mocks**: Run `npm.cmd run typecheck`, `npm.cmd run lint`, and Vitest suites (`reading-ai`, `cr10-ai-validation`, `dictionary-ai`, `cr10-ai-security`) using mock fixtures. Explicitly state when live provider calls were not executed.

## Optional Supporting Skills

If detected in the active agent runtime:
- `test-driven-development`, `systematic-debugging`, and `verification-before-completion`.
- `toeic-postgres-data-safety` when changing AI cache, translation, or budget SQL tables.
- `toeic-reading-regression-qa` for bundle secret checks (`npm.cmd run test:bundle`).

## Definition of Done

- Zero unapproved live API calls were triggered during development or testing.
- Schema validation, evidence anchoring, backwards-compatible cache reads, Mock Test locks, and budget ceilings are proven by automated tests.
- Client bundle check passes with zero leaked provider secrets or server-only modules, and any unmeasured live-provider behavior is transparently noted.
