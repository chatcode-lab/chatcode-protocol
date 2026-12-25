# Chatcode Protocol & Security Specification

Public wire-protocol JSON Schemas, binary PTY frame specification, gateway architecture, and transparent security/trust model for **[Chatcode](https://chatcode.dev)** — operated by **Holy Traction OÜ** (Tallinn, Estonia).

> **Entity note:** This repository documents **Chatcode (`https://chatcode.dev`)** by Holy Traction OÜ — a remote shell and control plane for running terminal AI coding agents (Claude Code, OpenAI Codex, OpenCode, Pi, Gemini CLI, Antigravity CLI, Kimi Code, Freehand) inside real `tmux` sessions on your own Linux VPS or macOS machine. It is not affiliated with the unrelated open-source Telegram bot `nickqiaoo/chatcode`.

---

## Why This Repo Is Public

Chatcode's gateway runs on hardware you own, while the control plane relays terminal streams, session metadata, and Telegram notifications. Publishing the exact wire schemas and trust boundaries lets developers, security reviewers, and tooling inspect:

1. **Every message type** sent from the control plane to the gateway ([`schema/commands.json`](schema/commands.json)) and from the gateway back to the control plane ([`schema/events.json`](schema/events.json)).
2. **The binary PTY frame layout** ([`schema/frames.json`](schema/frames.json)) used to stream raw terminal output with `uint64be` sequence numbers and a 16 KiB frame cap.
3. **What the control plane can and cannot see or hold** ([`SECURITY.md`](SECURITY.md)) — including zero private SSH key custody and the honest TLS-per-hop relay vs. E2EE boundary.

---

## Architecture Overview

```text
Browser (app.chatcode.dev) / Telegram Bot
        │  HTTPS / WSS (TLS)
        ▼
Cloudflare Workers + Durable Objects Control Plane
        ▲  Single outbound WSS connection (no inbound ports required)
        │  Per-gateway token hash auth
chatcode-gateway (your Linux VPS or macOS machine)
        │  Real tmux sessions rooted under ~/workspace
        ▼
Unmodified CLI Agents (Claude Code, Codex, OpenCode, Pi, Freehand, shell)
```

Read the full walkthrough in [`ARCHITECTURE.md`](ARCHITECTURE.md) and the live documentation at [chatcode.dev/docs/gateway](https://chatcode.dev/docs/gateway).

---

## Protocol Files

| File | Schema ID | Purpose |
| :--- | :--- | :--- |
| [`schema/commands.json`](schema/commands.json) | `https://chatcode.dev/protocol/commands` | 27 JSON text commands (`control plane → gateway`): session lifecycle (`session.create`, `session.input`, `session.resize`, `session.snapshot`, `session.end`), Claude permission hook answers (`claude.permission.answer`), chunked file transfer, agent inventory, and SHA-256 verified gateway updates (`gateway.update`). |
| [`schema/events.json`](schema/events.json) | `https://chatcode.dev/protocol/events` | 21 JSON text events (`gateway → control plane`): acknowledgements (`ack`), gateway handshake & telemetry (`gateway.hello`, `gateway.health`), tmux snapshots (`session.snapshot`), transcript-driven agent updates (`session.agent_message`, `session.agent_usage`), and chunked file download events. |
| [`schema/frames.json`](schema/frames.json) | `https://chatcode.dev/protocol/frames` | Binary WebSocket frame specification (`0x01` `terminal_output`) for high-frequency PTY streaming (`kind: uint8` + `session_id_len: uint8` + `session_id: utf8` + `seq: uint64be` + `payload: bytes`, max 16 KiB). |

### Protocol Invariants

- **Explicit versioning:** Every JSON command and event carries `schema_version` (currently `"1"`).
- **Real `tmux` as source of truth:** Reconnecting sends a `session.snapshot` (`tmux capture-pane -p` + terminal modes & cursor state) before resuming binary PTY frames from the current `seq`.
- **No private SSH keys on the control plane:** The gateway connects outbound over `wss://` using a per-gateway bearer token stored only as a hash on the control plane.
- **Checksum-verified updates:** `gateway.update` requires an explicit `sha256` digest that the gateway verifies before replacing its binary.

---

## Verify Schemas Locally

Zero external dependencies — requires Node.js 20+:

```bash
node test/validate-schemas.mjs
```

---

## Related Links

- **Website:** [https://chatcode.dev](https://chatcode.dev)
- **Security & Trust Model:** [`SECURITY.md`](SECURITY.md) · [chatcode.dev/docs/security](https://chatcode.dev/docs/security)
- **Gateway Documentation:** [chatcode.dev/docs/gateway](https://chatcode.dev/docs/gateway)
- **Open-Source Claude Code Safe Hooks & Presets:** [chatcode-lab/claude-safe-hooks](https://github.com/chatcode-lab/claude-safe-hooks)
- **Public Issue Tracker:** [chatcode-lab/feedback](https://github.com/chatcode-lab/feedback)
