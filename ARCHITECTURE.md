# Chatcode Gateway & Protocol Architecture

This document summarizes how Chatcode connects a user's own Linux VPS or macOS machine to a browser terminal and Telegram without requiring open inbound SSH ports or custom wrappers around agent CLIs.

---

## 1. Control Plane vs. Data Host Split

- **Your host (Linux VPS or Mac):** Owns repositories, `~/workspace`, Git credentials, AI provider logins/API keys, and all live `tmux` sessions.
- **Gateway (`chatcode-gateway`):** Lightweight binary running as a normal OS user on your machine. Maintains **one persistent outbound WebSocket (`wss://`)** to the Cloudflare Durable Object control plane.
- **Control Plane (Cloudflare Workers + Durable Objects):** Routes authenticated browser/Telegram actions to the active gateway socket, stores session metadata and hashed credentials, and delivers Telegram topic updates.

Because `tmux` is the source of truth, you can SSH directly into your machine at any time and run `tmux attach` to take over any active agent session — there is zero vendor lock-in.

---

## 2. Wire Transport: JSON Control + Binary PTY Frames

1. **JSON Text Frames (`commands.json`, `events.json`):**
   - Used for all low-frequency, structured control operations: `session.create`, `session.resize`, `session.snapshot`, `claude.permission.answer`, `file.upload.*`, `file.download`, `agents.list`, `gateway.health`, and `session.agent_message`.
   - Every message carries `schema_version` (and request-response commands carry `request_id` echoed back in `ack` or typed reply events).
2. **Binary Frames (`frames.json`):**
   - Used exclusively for high-frequency PTY output (`0x01 terminal_output`) to keep latency and overhead minimal.
   - Frame layout:
     ```text
     [0]             uint8     kind (0x01 = terminal_output)
     [1]             uint8     session_id_len (N, max 255)
     [2 .. 2+N-1]    utf8      session_id
     [2+N .. 9+N]    uint64be  seq (monotonic per-session sequence counter)
     [10+N .. end]   bytes     raw PTY output payload (max 16 KiB per frame)
     ```
   - On reconnect, the gateway emits `session.snapshot` (pane buffer, cursor coordinates/visibility, alternate-screen flag, and mouse/keypad modes) and resumes binary output from the latest `seq`.

---

## 3. Transcript-Driven Agent Updates & Permission Hooks

Instead of scraping raw ANSI terminal screens for chat summaries, Chatcode reads structured agent transcript files (such as Claude Code and Codex JSONL logs) and emits typed `session.agent_message` events (`phase`: `start`, `progress`, `question`, `question_resolved`, `done`, `plan`, `prompt`, `cancelled`) and `session.agent_usage` events.

For Claude Code permission prompts:
1. A local Claude Code `PermissionRequest` hook spools the pending tool call to the gateway.
2. The gateway emits a `session.agent_message` with `question.kind = "permission"` and `answer_mode = "hook"`.
3. When the user taps **Allow** or **Deny** in Telegram or the web UI, the control plane sends `claude.permission.answer` back to the gateway.
4. The local hook returns the structured JSON decision to Claude Code — letting you run unattended without `--dangerously-skip-permissions`.

For standalone open-source hook scripts and hardened `.claude/settings.json` presets you can use with or without Chatcode, see [chatcode-lab/claude-safe-hooks](https://github.com/chatcode-lab/claude-safe-hooks).
