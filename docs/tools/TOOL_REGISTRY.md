# Tool Registry (`PRE-00`)

> Inventory of all tools, runtimes, CLIs, and platforms evaluated or installed for `D:\TOEIC-PRACTICE` on Windows (`win32 x64`).

## 1. Host Runtimes & Built-in Platform

| Tool | Version | Location / Invocation | Status | Role |
| :--- | :--- | :--- | :--- | :--- |
| **Google Antigravity** | `1.5.27` | `C:\Users\ACER\.gemini\bin\agy.exe` | Active | Primary AI agent runtime, subagents, workflows, plugin/MCP host |
| **Node.js / npm / npx** | `v24.11.0` / `11.6.1` | `C:\Program Files\nodejs\node.exe` | Active | JS runtime & package manager |
| **Python** | `3.12.3` | `C:\Users\ACER\AppData\Local\Programs\Python\Python312\python.exe` | Active (non-PATH) | Required by `ui-ux-pro-max` (`search.py`) and `webapp-testing` |
| **Git / GitHub CLI** | `git 2.56.0` / `gh` | `C:\Program Files\Git\cmd\git.exe`, `C:\Program Files\GitHub CLI\gh.exe` | Active | VCS & GitHub operations |
| **Google Chrome** | `158.0.8127.108` | `C:\Program Files\Google\Chrome\Application\chrome.exe` | Active | Browser target for `chrome-devtools-mcp` |

## 2. Installed CLI & Testing Tools

| Tool | Source Repo | Installed Version | Location | Status | Primary Purpose |
| :--- | :--- | :--- | :--- | :--- | :--- |
| **UI/UX Pro Max CLI** | `nextlevelbuilder/ui-ux-pro-max-skill` | `2.15.0` | `C:\Users\ACER\AppData\Roaming\npm\uipro.cmd` | Installed & Verified | Installs/updates UI/UX Pro Max skill |
| **Playwright (Node)** | `microsoft/playwright` | `1.65.2` (Chromium `v1255` / `159.0.8154.6`) | `C:\Users\ACER\AppData\Roaming\npm\node_modules\playwright` & `C:\Users\ACER\AppData\Local\ms-playwright` | Installed & Verified | E2E browser automation & headless Chromium testing |
| **Playwright CLI** | `microsoft/playwright` (`@playwright/cli`) | `0.1.25` | `C:\Users\ACER\AppData\Roaming\npm\playwright-cli.cmd` | Installed & Verified | Token-efficient CLI browser automation |
| **Playwright (Python)** | `microsoft/playwright` (PyPI) | `1.65.3` | Python 3.12 `site-packages` | Installed & Verified | Runtime dependency for Anthropic `webapp-testing` |
| **Chrome DevTools CLI** | `ChromeDevTools/chrome-devtools-mcp` | `1.15.0` | `C:\Users\ACER\AppData\Roaming\npm\chrome-devtools.cmd` | Installed & Verified | CLI browser debugging, screenshots, LCP/memory diagnostics |
| **REA CLI & MCP** | `morluto/rea` (`rea-agents`) | `6.7.0` *(latest upstream `7.0.0`)* | `C:\Users\ACER\AppData\Roaming\npm\node_modules\rea-agents\scripts\rea.mjs` | Pre-installed & Verified | Binary/JS/Web reverse engineering & evidence ledger |
| **CodeGraph CLI & MCP** | `colbymchenry/codegraph` | `1.6.7` | `C:\Users\ACER\AppData\Roaming\npm\node_modules\@colbymchenry\codegraph` | Installed & Verified | Local semantic code graph & surgical context retrieval |
| **Webanalyze CLI** | `rverton/webanalyze` | Release `v0.4.6` *(banner prints `v0.3.9`)* | `C:\Users\ACER\.local\bin\webanalyze\webanalyze.exe` | Installed & Verified | Wappalyzer-based web technology stack fingerprinting |

## 3. Excluded / Not Installed Tools

| Tool | Source Repo | Release Version | Status | Decision Reason |
| :--- | :--- | :--- | :--- | :--- |
| **Craft Anything** | `storytold/craft-anything` | `v0.7.0` | **Excluded / Deferred** | Early alpha; overlaps heavily with `rea`; standalone CLI release binary in `v0.7.0` is macOS-only (source build requires Rust `1.97+`, unavailable); Windows portable `.zip` download aborted mid-transfer (`SHA256` mismatch caught & cleaned up). |
| **SoduWork** | `mdiri-ai/SoduWork` | `v1.13.22` | **Excluded** | Evaluated independently: 398 MB self-hosted multi-harness desktop/server platform in public beta; does not expose Antigravity Skill/MCP integration; desktop client defaults to `service.soduwork.ai` unless self-hosted; redundant with Antigravity built-in orchestration (`invoke_subagent`, `run_workflow`). |
