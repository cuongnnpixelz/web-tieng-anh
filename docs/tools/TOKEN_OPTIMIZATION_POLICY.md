# Token & Quota Optimization Policy (`PRE-00`)

> Mandatory operating rules for all sessions in `D:\TOEIC-PRACTICE`.

## 1. Skill & Context Discipline

1. **Minimal Active Skill Set**: Activate only the Primary skill(s) mapped to the active task in [SKILL_ACTIVATION_POLICY.md](SKILL_ACTIVATION_POLICY.md). Never load unrelated skills (e.g., `vercel-react-native-skills`, `meshy`, `figma-*` when no Figma file is used).
2. **Progressive Disclosure**: Read `SKILL.md` first; read `references/` files only if the main file leaves a specific gap.
3. **No Whole-Repo Reading**: Use targeted search or `codegraph_explore` first, then `read_file` with `StartLine` and `EndLine` (<150 lines per slice).

## 2. MCP vs. CLI Economy

1. **Use MCP only when stateful/interactive introspection is required**:
   - Prefer `codegraph` CLI (`codegraph explore`) or single `codegraph_explore` MCP calls over multi-round grep/read loops once `src/` is initialized with `codegraph init`.
   - Prefer `playwright-cli` / `chrome-devtools` CLI / `webanalyze.exe` for one-off commands instead of keeping heavy MCP browser sessions open when not needed.
2. **No Redundant Tool Calls**:
   - Never run both `playwright` MCP and `chrome-devtools` MCP on the same page for the same check unless explicit cross-verification is needed.
   - Never run `rea` on local source files (`rea` is for external/compiled/bundled targets only).

## 3. Caching Research & Avoiding Re-Analysis

1. **Write-Once Research Artifacts**: Every authorized website study, architecture decision, schema design, or test plan must be persisted in `research/*.md` or `docs/*.md` with concise summaries and file references.
2. **Reuse Existing Docs**: Before starting any new task, read the relevant summary file in `docs/` or `research/` rather than re-fetching or re-analyzing raw sources.

## 4. Telemetry, Quota & Paid API Guardrails

1. **Zero Silent Telemetry**:
   - `chrome-devtools` MCP is configured with `--no-usage-statistics --no-performance-crux`.
   - `codegraph` has global telemetry turned off (`codegraph telemetry off`) and MCP configured with `--no-telemetry`.
2. **No Automatic Paid API Calls**:
   - Never invoke external paid APIs (cloud LLMs, image/audio generation APIs, paid SaaS endpoints) automatically. Obtain explicit user approval before any action that incurs cost or creates external accounts/deployments.
