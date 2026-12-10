# Tool Compatibility Matrix (`PRE-00`)

> Evaluated against **Google Antigravity `1.5.27`** on **Windows 11 (`win32 x64`)**, Node.js `v24.11.0`, Python `3.12.3`, Chrome `158.0.8127.108`.

## 1. Compatibility Overview (14 Requested Repositories)

| # | Repository | Category | Version | License | Antigravity Compatibility | Windows Compatibility | Final Disposition |
| :-: | :--- | :--- | :--- | :--- | :--- | :--- | :--- |
| 1 | `obra/superpowers` | Skill Plugin | `7.0.2-agy.a9b6a98c` | MIT | **Native** (Plugin + 15 Skills + Hook) | **Full** (via `antigravity-plugins-partners`) | **Installed** |
| 2 | `nextlevelbuilder/ui-ux-pro-max-skill` | Skill + CLI | `2.15.0` | MIT | **Native** (`--ai antigravity`) | **Full** (Python `3.12.3` required for `search.py`) | **Installed** |
| 3 | `anthropics/skills` (`frontend-design`) | Skill | `main` | Apache-2.0 | **Native** (`SKILL.md` standard) | **Full** | **Installed** |
| 4 | `anthropics/skills` (`webapp-testing`) | Skill + Python helper | `main` | Apache-2.0 | **Native** (`SKILL.md` standard) | **Full** with Python `3.12.3` + `playwright` (`1.65.3`) | **Installed** |
| 5 | `vercel-labs/agent-skills` | Skill Pack (8 skills) | `main` | No root `LICENSE` (`package.json` private) | **Native** (`agentskills.io` via `skills` CLI) | **Full** (`--copy` avoids symlink permission issues) | **Installed** |
| 6 | `supabase/agent-skills` | Skill Pack (2 skills) | `0.1.9` | MIT | **Native** (`agentskills.io` via `skills` CLI) | **Full** (`--copy`) | **Installed** |
| 7 | `microsoft/playwright-mcp` | MCP Server | `0.0.86` | Apache-2.0 | **Native** (`mcp_config.json` stdio) | **Full** (direct `node.exe` avoids `npx.ps1` spawn issues) | **Installed** |
| 8 | `ChromeDevTools/chrome-devtools-mcp` | MCP + CLI | `1.15.0` | Apache-2.0 | **Native** (`mcp_config.json` stdio) | **Full** (Chrome `158` installed; telemetry disabled via flags) | **Installed** |
| 9 | `microsoft/playwright` | Test Runner + CLI | `1.65.2` / CLI `0.1.25` | Apache-2.0 | **CLI / Test Runner** | **Full** (Chromium `v1255` installed in `%LOCALAPPDATA%\ms-playwright`) | **Installed** |
| 10 | `morluto/rea` | MCP + CLI + Skill | `6.7.0` *(latest `7.0.0`)* | MIT | **Native** (Pre-installed & aligned) | **Full** for JS/Web/Artifact/.NET; native decompilers require caller-supplied Ghidra/IDA/Kuna (Hopper unsupported on `win32`) | **Preserved** |
| 11 | `colbymchenry/codegraph` | MCP + CLI | `1.6.7` | MIT | **Native** (`mcp_config.json` stdio) | **Full** (self-contained Rust kernel; telemetry disabled) | **Installed** |
| 12 | `rverton/webanalyze` | CLI | `v0.4.6` *(banner `v0.3.9`)* | MIT | **Indirect via CLI** (no MCP/Skill) | **Full** (official `webanalyze_Windows_x86_64.zip`, SHA-256 verified) | **Installed** |
| 13 | `storytold/craft-anything` | Desktop / CLI / MCP | `v0.7.0` | MIT OR Apache-2.0 | **Partial / Early Alpha** | **Limited** (standalone CLI release is macOS-only; source build needs Rust `1.97+`; Windows portable download aborted) | **Excluded / Deferred** |
| 14 | `mdiri-ai/SoduWork` | Standalone Platform | `v1.13.22` | MIT | **Incompatible / Out of Scope** (not an Antigravity Skill/MCP; does not host Antigravity) | Public beta desktop/server (`~398 MB`), defaults to `service.soduwork.ai` | **Excluded** |

## 2. Key Windows & Antigravity Compatibility Findings

1. **`python` Windows Store Alias**: Calling bare `python` on Windows resolves to `C:\Users\ACER\AppData\Local\Microsoft\WindowsApps\python.exe` (Microsoft Store stub) instead of Python `3.12.3` at `C:\Users\ACER\AppData\Local\Programs\Python\Python312\python.exe`. All workspace scripts/rules must reference the full Python 3.12 path or `py`.
2. **Direct `node.exe` in `mcp_config.json`**: On Windows, invoking bare `npx` from Node-based MCP hosts can fail with `ENOENT` or `.ps1` execution policy friction. Registering `C:\Program Files\nodejs\node.exe` directly against global package JS entrypoints ensures deterministic startup.
3. **`agy plugin install` URL vs. Marketplace**: `agy.exe plugin install https://github.com/obra/superpowers` hit Windows `Access is denied` when renaming the temporary git clone directory; installing from Antigravity's partner marketplace (`superpowers@antigravity-plugins-partners`, version `7.0.2-agy.a9b6a98c`) succeeded cleanly.
4. **Symlink avoidance**: Using `npx skills add ... --copy` copied files cleanly into `C:\Users\ACER\.gemini\config\skills\` without requiring Windows Developer Mode / Admin symlink privileges.
