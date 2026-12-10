# MCP Registry (`PRE-00`)

> Configuration file: `C:\Users\ACER\.gemini\config\mcp_config.json`  
> Backup before PRE-00 changes: `C:\Users\ACER\.gemini\backups\pre00-20261209-1820\mcp_config.json`

## 1. Registered MCP Servers

| Server ID | Version | Transport | Command / Entrypoint | Tools Exposed | Status | Notes |
| :--- | :--- | :--- | :--- | :--- | :--- | :--- |
| `notebooklm` *(pre-existing)* | `@latest` | Stdio | `cmd.exe /c npx -y notebooklm-mcp@latest` | External NotebookLM | Preserved untouched | Pre-existing user server |
| `rea` *(pre-existing)* | `6.7.0` | Stdio | `node.exe` -> `rea-agents\scripts\rea.mjs mcp` | 207 tools | Active & Verified live | Verified via `binary_session` |
| `playwright` *(new)* | `0.0.86` (MCP server `1.66.0-alpha`) | Stdio | `node.exe` -> `@playwright\mcp\cli.js` | 25 tools | Configured & Handshake Verified | Uses accessibility tree snapshots; Chromium `v1255` installed |
| `chrome-devtools` *(new)* | `1.15.0` | Stdio | `node.exe` -> `chrome-devtools-mcp\...\chrome-devtools-mcp.js --no-usage-statistics --no-performance-crux` | 33 tools | Configured & Handshake Verified | Telemetry & CrUX URL upload disabled by flags; launches Chrome `158` on demand |
| `codegraph` *(new)* | `1.6.7` | Stdio | `node.exe` -> `@colbymchenry\codegraph\npm-shim.js serve --mcp --no-telemetry` | 1 tool (`codegraph_explore`) | Configured & Handshake Verified | Telemetry disabled both globally and via flag |

## 2. Plugin-Provided MCP Servers (Existing)

| Plugin | Status | MCP Server ID | Notes |
| :--- | :--- | :--- | :--- |
| `figma` | Enabled | `figma` | Pre-existing partner plugin (`2.2.239-agy.82ddeba0`) |
| `meshy` | Disabled | `meshy` | Pre-existing partner plugin (`0.1.0`), kept disabled |

## 3. Activation & Reload Note

Antigravity (`1.5.27`) discovers updated entries in `C:\Users\ACER\.gemini\config\mcp_config.json` when starting or reloading a session. All three newly added servers (`playwright`, `chrome-devtools`, `codegraph`) were directly verified via live stdio JSON-RPC `initialize` + `tools/list` handshakes immediately after registration. Restart/start a fresh Antigravity conversation when ready to invoke their MCP tools natively in-session.
