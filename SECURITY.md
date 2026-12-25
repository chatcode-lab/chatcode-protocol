# Security and Trust Model

This document states Chatcode's current security properties, explicit architectural trade-offs, and vulnerability reporting process. It mirrors the live policy at [https://chatcode.dev/docs/security](https://chatcode.dev/docs/security).

---

## 1. Core Security Properties

- **Transport encryption:** Browser ↔ control plane and control plane ↔ gateway communicate over TLS (`https://` / `wss://`).
- **Outbound-only host connectivity:** `chatcode-gateway` initiates a single outbound WebSocket connection to the control plane. You do not need to open inbound SSH or HTTP ports on your VPS or Mac.
- **No private SSH key custody:** The control plane does **not** store user private SSH keys.
- **Gateway authentication & isolation:** Each gateway authenticates with a per-gateway token verified against a stored hash. Gateway-originated events are bound to the authenticated server identity before updating state.
- **Local credential hygiene:** Session notification tokens are scoped to a single session and stored hashed in the control plane; `tmux` creation and input paths avoid exposing secrets in process command-line arguments, and spawned panes strip internal `GATEWAY_*` environment variables.
- **Verified gateway updates:** `gateway.update` commands include an expected `sha256` digest verified before installing a new binary.

---

## 2. Explicit Trust Boundary (TLS Relay vs. E2EE)

There is **no end-to-end encryption (E2EE) between the browser and your gateway today**:

- Terminal streams, file transfers, and transcript messages are encrypted per hop over TLS.
- The Cloudflare Workers / Durable Objects control plane terminates TLS to route messages and power Telegram notifications, so the control plane operates as a **trusted relay** rather than a zero-knowledge pipe.
- Telegram voice/video-note transcription (when enabled on paid tiers) sends audio bytes to the configured transcription provider; the control plane logs transcription metadata rather than storing audio bytes.

### Recommended Operational Posture

- Run autonomous coding agents on a **dedicated, non-root Linux VPS user or container** containing only the repositories and scoped credentials required for active projects.
- Avoid putting long-lived production secrets, personal SSH keys, or unrelated files on a host where autonomous agents execute shell commands.
- Keep `permissions.deny` and OS sandboxing enabled alongside host isolation (see [chatcode-lab/claude-safe-hooks](https://github.com/chatcode-lab/claude-safe-hooks)).

---

## 3. File Transfer & Preview Boundaries

- **Uploads / writes** are restricted to `~/workspace` on the gateway host.
- **Read-only Telegram file previews** resolve real symlink-checked paths under `~/workspace` and non-hidden paths under the gateway user's home directory, explicitly excluding hidden dotfile directories such as `~/.ssh`, `~/.claude`, `~/.codex`, and macOS `~/Library`. Because non-hidden home files remain previewable to the authenticated session owner, keep sensitive files outside the gateway user's home directory.

---

## 4. Reporting a Vulnerability

Please **do not** open public GitHub issues with working exploits or sensitive details.

- **GitHub Security Advisories:** Use private vulnerability reporting on [chatcode-lab/feedback](https://github.com/chatcode-lab/feedback/security) or this repository.
- **Email:** `hello@chatcode.dev` (Holy Traction OÜ, Sepapaja tn 6, 15551 Tallinn, Estonia).
