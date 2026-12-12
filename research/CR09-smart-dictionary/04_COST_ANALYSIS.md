# CR09 — Cost, cache and free-tier feasibility

**As of/accessed 2026-12-12**, official public sources retrieved directly over HTTP after the web tool returned decoding failures. Currency: **USD**. This is a planning model, not measured usage, a bill or an authorization to spend. No paid, inference or translation API calls were made. The free public dictionary example used in the companion comparison is not a paid inference call.

**Decision recommendation:** reuse current `openai/gpt-oss-20b` Groq free-plan configuration; paid monthly budget stays zero; **no paid fallback**. Paid rates below are comparison/sensitivity values only. A workload exceeding free quotas must stop, wait or serve cached/local/partial data; it must not be silently charged to another tier/provider.

## 1. Verified prices and their scope

Prices per **1,000,000 tokens**, standard interactive requests; not batch/enterprise pricing. Input is uncached unless explicitly shown. All accessed 2026-12-12.

| Provider / exact model | Input | Provider-cached input | Output | Official source |
| --- | ---: | ---: | ---: | --- |
| Groq `openai/gpt-oss-20b` — current local model | $0.17 | $0.09 | $0.36 | [Model page](https://console.groq.com/docs/model/openai/gpt-oss-20b) |
| Gemini `gemini-3.5-flash-lite` | $0.30 | $0.03 plus cache storage where used | $2.50 including thinking | [Official pricing Markdown](https://aistudio.google.com/docs/pricing.md) |
| DeepSeek `deepseek-flash` — peak | $0.30 | $0.006 | $1.20 | [Official pricing](https://api-docs.deepseek.com/quick_start/pricing/) |
| DeepSeek `deepseek-flash` — off-peak | $0.15 | $0.003 | $0.60 | [Official pricing](https://api-docs.deepseek.com/quick_start/pricing/) |

DeepSeek currently identifies `deepseek-flash` as DeepSeek-V4.1-Flash-1017. Peak periods are weekdays 01:00–04:00 and 06:00–10:00 UTC, excluding Chinese public holidays; other periods use the published half-price off-peak rates. **The scenario table deliberately uses peak rates rather than assume an interactive learner can schedule lookups.** Model aliases, rates and credits can change; recheck before any future paid proposal.

Other verified Gemini text prices: `gemini-3.8-flash` and `gemini-3.6-flash` $0.75 input/$3.75 output through 2026-12-31, with announced $1.50/$7.50 from 2027-01-01; `gemini-3.1-flash-lite` $0.25/$1.50; `gemini-2.5-flash-lite` $0.10/$0.40. Access to 2.5 Flash-Lite is restricted to prior 2.5 users. The old `gemini-2.5-flash` alias routes to 3.5 Flash-Lite at its prices from 2026-12-01. These are not substitute prices for the selected model. [Pricing](https://aistudio.google.com/docs/pricing.md), [deprecations](https://aistudio.google.com/docs/deprecations.md).

Historical Llama price tables must not drive this decision: Groq discontinued `llama-3.3-70b-versatile` and `llama-3.1-8b-instant` for Free/Developer tiers on **2026-08-16**; current Enterprise entries direct users to sales. [Official deprecations](https://console.groq.com/docs/deprecations), [models](https://console.groq.com/docs/models).

## 2. Explicit assumptions and formulas (inferred)

- Traffic is **100 / 500 / 1,000 user lookups every day**, for a **30-day month**. One lookup is one user request, not each poll, click event or duplicate network retry.
- Cache rates **0% / 50% / 90%** are assumed effective **local contextual-result cache** hit rates. They are not measured or promised. A lexical dictionary hit alone may still require a contextual AI call; do not count it as an avoided LLM call unless the AI result is also reusable or unnecessary.
- Every local miss makes exactly **one** LLM call: **600 input tokens + 400 total generated output tokens**. The 400 hypothetically consists of 200 visible JSON tokens and 200 reasoning tokens. These are planning assumptions, not tokenizer measurements. Vietnamese text and reasoning can materially increase them.
- No provider-side prompt-cache discounts, retries, grounding, tools, OCR, audio, tax, currency conversion, hosting or engineering time are included. Provider cache discounts do not make an external call a local hit.
- Dictionary requests must be short and separate from CR07's full-question explanation prompt. Current CR07 output cap defaults to 2,200 tokens unless configured; it is **not** the assumed 400-token dictionary average. Actual configured cap/account counters were not queried.

```text
misses_day = daily_lookups × (1 − local_hit_rate)
misses_month = misses_day × 30
input_month = misses_month × 600
output_month = misses_month × 400
cost_month = (input_month × input_price + output_month × output_price) / 1,000,000
```

Per miss at these assumptions: Groq **$0.000246**, Gemini **$0.001180**, DeepSeek peak **$0.000660**. One extra retry on every miss doubles provider requests/tokens/cost. Additional explanation calls consume quota separately and are excluded from this lookup-only table.

## 3. All nine traffic/cache scenarios

The paid-equivalent costs show the value of usage at the listed paid prices, **not automatic bills on the recommended free plan**. Currency values retain sufficient decimals for small scenarios.

| Lookups/day | Local hit rate | Misses/day | Calls/month | Input M/month | Output M/month | Groq paid-equivalent/month | Gemini paid/month | DeepSeek peak paid/month |
| ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: |
| 100 | 0% | 100 | 3,000 | 1.80 | 1.20 | $0.7380 | $3.5400 | $1.9800 |
| 100 | 50% | 50 | 1,500 | 0.90 | 0.60 | $0.3690 | $1.7700 | $0.9900 |
| 100 | 90% | 10 | 300 | 0.18 | 0.12 | $0.0738 | $0.3540 | $0.1980 |
| 500 | 0% | 500 | 15,000 | 9.00 | 6.00 | $3.6900 | $17.7000 | $9.9000 |
| 500 | 50% | 250 | 7,500 | 4.50 | 3.00 | $1.8450 | $8.8500 | $4.9500 |
| 500 | 90% | 50 | 1,500 | 0.90 | 0.60 | $0.3690 | $1.7700 | $0.9900 |
| 1,000 | 0% | 1,000 | 30,000 | 18.00 | 12.00 | $7.3800 | $35.4000 | $19.8000 |
| 1,000 | 50% | 500 | 15,000 | 9.00 | 6.00 | $3.6900 | $17.7000 | $9.9000 |
| 1,000 | 90% | 100 | 3,000 | 1.80 | 1.20 | $0.7380 | $3.5400 | $1.9800 |

Example: 500 daily lookups at 50% local hits gives 7,500 calls/month; Groq = `(4.5 × $0.17) + (3 × $0.36) = $1.845`. DeepSeek off-peak equivalents are half of the displayed DeepSeek column if every call actually qualifies.

## 4. Free tiers are limited capacity, not unlimited usage

### Groq: current published model defaults

For `openai/gpt-oss-20b`, the official table lists **30 RPM, 1,000 RPD, 8,000 TPM and 200,000 TPD**. Limits apply at organization level and any threshold may bind first. Actual account/organization limits can differ; account headers/dashboard were not queried. [Official rate limits](https://console.groq.com/docs/rate-limits). Provider cache behavior is separate and its deductions may occur after processing; do not rely on it to preauthorize traffic. [Prompt caching](https://console.groq.com/docs/prompt-caching).

At the assumed 1,000 combined tokens/call, the TPD limit implies a theoretical **200 misses/day** before other project traffic/reservations, and TPM implies roughly **8 calls/minute**, both stricter than the request-only ceilings. This is a conservative planning interpretation of published token limits, not a measured account guarantee. Use provider-reported counters and bounded reservations in implementation.

| Lookups/day | Hit rate | Assumed tokens/day | Lookup-only TPD fit | Recommended plan's provider cash cost |
| ---: | ---: | ---: | --- | --- |
| 100 | 0% | 100,000 | Within published daily default; bursts/shared use still matter | $0 if accepted in actual free quota |
| 100 | 50% | 50,000 | Within | $0 if accepted |
| 100 | 90% | 10,000 | Within | $0 if accepted |
| 500 | 0% | 500,000 | Exceeds; only limited subset can generate | $0; refuse/defer excess |
| 500 | 50% | 250,000 | Exceeds | $0; refuse/defer excess |
| 500 | 90% | 50,000 | Within | $0 if accepted |
| 1,000 | 0% | 1,000,000 | Exceeds; also consumes entire published RPD ceiling | $0; refuse/defer excess |
| 1,000 | 50% | 500,000 | Exceeds | $0; refuse/defer excess |
| 1,000 | 90% | 100,000 | Within | $0 if accepted |

**Inferred minimum local hit rates** to fit 200 misses/day with no other use: 0% for 100 lookups/day, **60% for 500**, **80% for 1,000**. Reserve headroom for automatic CR07 explanations, failures, retries and token-estimation error; these values are optimistic lower bounds, not release targets. No limit evasion, multiple-account rotation or paid rollover is proposed.

GPT-OSS supports `reasoning_effort` low/medium/high and `include_reasoning`; its `reasoning_format` parameter is unsupported. Reasoning remains generated output even if hidden from the response. Returned usage should drive accounting; the hypothetical 200 reasoning tokens are unmeasured. [Groq reasoning](https://console.groq.com/docs/reasoning), [API reference](https://console.groq.com/docs/api-reference).

Sensitivity: if total output is 1,000 instead of 400 tokens, each miss uses 1,600 combined tokens and has Groq paid-equivalent cost **$0.000462**; nominal daily capacity falls to **125 misses**. If output reaches the current CR07 default cap of 2,200, total is 2,800 tokens/call, cost is **$0.000894**, and nominal capacity falls to **71 complete misses/day**. Any use of a new dictionary cap must be validated for complete JSON, not merely lowered to fit a quota.

### Gemini and DeepSeek

Gemini pricing lists free input/output for the compared Flash-Lite model, but official limits direct users to active AI Studio limits. No universal current free RPM/TPM/RPD values were verified; limits apply per project and daily reset uses Pacific time. Therefore none of the nine workloads is guaranteed to fit Gemini free quota. Explicit cache storage and paid tools can be separate charges. [Pricing](https://aistudio.google.com/docs/pricing.md), [limits](https://aistudio.google.com/docs/rate-limits.md). Unpaid data-use terms also differ from paid services. [Terms](https://aistudio.google.com/docs/terms.md).

No recurring DeepSeek free allowance was verified in official pricing. Promotional/granted balances are not an unlimited or permanent free plan. It remains a paid comparison and is excluded from fallback. [DeepSeek pricing](https://api-docs.deepseek.com/quick_start/pricing/).

## 5. Google Cloud Translation: separate character model

Verified Basic/Advanced NMT text price: **$20 per million source characters**, with up to **$10 recurring monthly credit**, corresponding to the first **500,000 characters/month**. Credit is shared across eligible Basic/Advanced usage, does not roll over, and is not a hard spend stop. Billing must be enabled. [Official pricing](https://cloud.google.com/products/translate/pricing), [setup](https://docs.cloud.google.com/translate/docs/setup). Source characters are Unicode code points including whitespace/markup, not LLM tokens.

**Assumption:** translate **200 source characters per local miss**, one target language, 30-day month, no other usage consuming the credit. This might represent a short context sentence; it is not a measured average word lookup. Translation supplies text, not a dictionary entry, verified sense inventory, IPA or CEFR.

```text
characters_month = misses_month × 200
gross = characters_month × $20 / 1,000,000
net_with_entire_credit_available = max(0, characters_month − 500,000) × $20 / 1,000,000
```

| Lookups/day | Local hit | Characters/month | Gross/month | After full eligible monthly credit |
| ---: | ---: | ---: | ---: | ---: |
| 100 | 0% | 600,000 | $12.00 | $2.00 |
| 100 | 50% | 300,000 | $6.00 | $0.00 |
| 100 | 90% | 60,000 | $1.20 | $0.00 |
| 500 | 0% | 3,000,000 | $60.00 | $50.00 |
| 500 | 50% | 1,500,000 | $30.00 | $20.00 |
| 500 | 90% | 300,000 | $6.00 | $0.00 |
| 1,000 | 0% | 6,000,000 | $120.00 | $110.00 |
| 1,000 | 50% | 3,000,000 | $60.00 | $50.00 |
| 1,000 | 90% | 600,000 | $12.00 | $2.00 |

Published daily character quota is unlimited by default; this means **potential spending**, not unlimited free translation. Minute/project/user and payload quotas still apply. [Official quotas](https://docs.cloud.google.com/translate/quotas). No Translation-specific cache TTL was located in reviewed terms/FAQ; this is not proof of indefinite storage permission. Display/markup obligations require separate review if ever adopted. [Service terms §25](https://cloud.google.com/terms/service-terms), [FAQ](https://docs.cloud.google.com/translate/faq), [attribution](https://docs.cloud.google.com/translate/attribution), [markup](https://docs.cloud.google.com/translate/markup).

The user observed a reference website calling Google's `translate.googleapis.com/translate_a/single?client=gtx...`. **Do not reuse that unofficial endpoint**: it is not the supported Cloud Translation billing/quota contract modeled here, and no supported free commercial API entitlement was verified for it.

## 6. Local dictionary, speech and operational costs

Free Dictionary API has no per-call fee published in reviewed docs, but no unlimited service guarantee was established. A licensed local dataset avoids a provider lookup charge once installed; download/storage/indexing, maintenance and license compliance still cost resources. Browser Web Speech avoids an application LLM/translation charge, but voice availability and remote-service policies are device-dependent; private/offline operation is not guaranteed. [Dictionary docs](https://dictionaryapi.dev/), [speech specification](https://webaudio.github.io/web-speech-api/#speechsynthesisvoice).

Database/hosting, engineering time, storage growth, target-device voices, actual cache ratios and contextual quality were not measured. Compare these separately from tiny token totals. Do not buy a dataset or enable billing as part of this research.

## 7. Guardrails needed to make zero-paid operation concrete (inferred)

Reuse sanitized local settings: default Groq, model `openai/gpt-oss-20b`, enabled/free flags on, content permission on, monthly paid budget zero. The code's `FREE_PLAN=1` currently bypasses reservation/cost checks and does **not** establish the external account's tier. Require account configuration that remains free and fails closed, one allowed provider/model, shared request/token reservations across explanations and dictionary, output bounds, retries counted against quotas, 429 cooldown/`Retry-After`, and no provider/model rollover. Actual billing state remains **unknown** until reviewed through the account's authorized controls.

Use local cache first, single-flight concurrent misses, bounded server-derived context and minimal structured output. Treat valid local lexical data as useful even when AI is unavailable. Never invent missing dictionary content/IPA/CEFR to conceal a quota failure. Measure actual tokens/latency/hit ratio later using clearly labeled DEMO/TEST DATA; this task calls no models. [Detailed audit and proposed API/data contracts](05_PROJECT_GAP_ANALYSIS.md).
