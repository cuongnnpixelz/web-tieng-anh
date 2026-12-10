# Installation Report (`PRE-00`)

- **Date**: 2026-12-09 (UTC+7)
- **Workspace**: `D:\TOEIC-PRACTICE`
- **Antigravity Version**: `1.5.27`
- **Pre-change Backup**: `C:\Users\ACER\.gemini\backups\pre00-20261209-1820\` (contains `mcp_config.json`, `config.json`, `GEMINI.md`, `config_skills\`, `agents_skills\`)

## 1. Pre-Existing Configuration Preserved (No Duplication / No Overwrite)

- **MCP Servers**: `notebooklm`, `rea` (`rea-agents@6.7.0`) kept intact in `C:\Users\ACER\.gemini\config\mcp_config.json`.
- **Plugins**: `figma` (`2.2.239-agy.82ddeba0`, enabled) and `meshy` (`0.1.0`, disabled) kept intact in `C:\Users\ACER\.gemini\config\config.json`.
- **Skills**: `reverse-engineer-anything` (`v42`, 207 tools) and `skill-creator` kept intact.

## 2. Newly Installed Skills

| Item | Method Executed | Target Location | Outcome | Security / Audit Notes |
| :--- | :--- | :--- | :--- | :--- |
| `obra/superpowers` | `agy.exe plugin install superpowers@antigravity-plugins-partners` *(direct git URL failed rename `Access is denied`)* | `C:\Users\ACER\.gemini\config\plugins\superpowers\` | **Success** (`7.0.2-agy.a9b6a98c`, 15 skills, 1 hook) | `agy plugin validate` warns about upstream `AGENTS.md`, `GEMINI.md`, and `hooks/hooks.json` outside `rules/` / root `hooks.json` (root `hooks.json` is active). |
| `ui-ux-pro-max-skill` | `npm install -g ui-ux-pro-max-cli` + `uipro init --ai antigravity --global` | `C:\Users\ACER\.agents\skills\ui-ux-pro-max\` | **Success** (`2.15.0`) | Standard library Python 3.12 only; zero network calls at runtime. |
| `anthropics/skills` (`frontend-design`, `webapp-testing`) | `npx -y skills add anthropics/skills --skill frontend-design webapp-testing -g -a antigravity -y --copy` | `C:\Users\ACER\.gemini\config\skills\{frontend-design,webapp-testing}` | **Success** | `skills.sh` reported Socket/Snyk warning on `webapp-testing` (`shell=True` in `with_server.py`); `with_server.py` was manually read and confirmed benign (106 lines, stdlib server launcher). |
| `vercel-labs/agent-skills` | `npx -y skills add vercel-labs/agent-skills --skill '*' -g -a antigravity -y --copy` | `C:\Users\ACER\.gemini\config\skills\` (8 skills) | **Success** | `vercel-react-native-skills` kept inactive by workspace policy. |
| `supabase/agent-skills` | `npx -y skills add supabase/agent-skills --skill '*' -g -a antigravity -y --copy` | `C:\Users\ACER\.gemini\config\skills\{supabase,supabase-postgres-best-practices}` | **Success** (`0.1.9`) | `skills.sh` Gen Safe / Socket 0 alerts / Snyk Low-Med. |

## 3. Newly Installed MCPs, CLIs & Runtimes

| Item | Method Executed | Target Location | Outcome |
| :--- | :--- | :--- | :--- |
| `@playwright/mcp` | `npm install -g @playwright/mcp@latest` + added to `mcp_config.json` | Global npm + `mcp_config.json` (`playwright`) | **Success** (`0.0.86`) |
| `chrome-devtools-mcp` | `npm install -g chrome-devtools-mcp@latest` + added to `mcp_config.json` with `--no-usage-statistics --no-performance-crux` | Global npm + `mcp_config.json` (`chrome-devtools`) | **Success** (`1.15.0`) |
| `playwright` & `@playwright/cli` | `npm install -g playwright@latest @playwright/cli@latest` + `playwright install chromium` | Global npm + `%LOCALAPPDATA%\ms-playwright\chromium-1255` | **Success** (`1.65.2` / `0.1.25`) |
| Python `playwright` | `Python312\python.exe -m pip install --upgrade playwright` | Python 3.12 `site-packages` | **Success** (`1.65.3`) |
| `@colbymchenry/codegraph` | `npm install -g @colbymchenry/codegraph@latest` + `codegraph telemetry off` + added to `mcp_config.json` with `--no-telemetry` | Global npm + `mcp_config.json` (`codegraph`) | **Success** (`1.6.7`) |
| `rverton/webanalyze` | Downloaded `webanalyze_Windows_x86_64.zip` (`v0.4.6`), verified SHA-256 against `webanalyze_0.4.6_checksums.txt` (`08c4e246...`), extracted, ran `webanalyze.exe -update` | `C:\Users\ACER\.local\bin\webanalyze\` | **Success** (first `-update` hit IPv6 socket reset on `k.json`; retry succeeded and wrote `technologies.json`, 2.13 MB) |

## 4. Excluded / Failed Items

| Item | Status | Exact Reason |
| :--- | :--- | :--- |
| `storytold/craft-anything` (`v0.7.0`) | **Excluded / Failed Download** | Early alpha; overlaps with `rea`; v0.7.0 standalone CLI zip is macOS-only; source build requires Rust `1.97+` (not installed); Windows portable `.zip` download aborted mid-stream (`An established connection was aborted by the software in your host machine`), SHA-256 mismatch caught (`8e09a21a...` vs `f42ee5bd...`), partial file cleaned up. |
| `mdiri-ai/SoduWork` (`v1.13.22`) | **Excluded by Evaluation** | Independent desktop/server multi-harness workbench (`~398 MB`), public beta, does not integrate into Antigravity as Skill/MCP, defaults to external Hub `service.soduwork.ai`, redundant with Antigravity built-in orchestration. |

## 5. Repository Cleanliness Check

No third-party tool repositories were cloned into `D:\TOEIC-PRACTICE\src` or anywhere inside `D:\TOEIC-PRACTICE`.
