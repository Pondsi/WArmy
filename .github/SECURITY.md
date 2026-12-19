# Security Policy

## Supported versions

| Version | Supported |
| --- | --- |
| 0.4.x (latest) | Yes (best effort) |
| Older 0.x | No (please upgrade first) |

Security fixes are provided on a best-effort basis for the latest 0.4.x build. Always reproduce on the latest release before reporting.

## Reporting a vulnerability

1. Prefer **GitHub Security Advisories** → **Report a vulnerability** (private).
2. If advisories are unavailable, contact the maintainer privately via the repository profile/contact in Issues **without** exploit details or sensitive attachments in the public body.
3. Include: affected version, OS/arch, component, minimal reproduction steps, observed impact, and redacted logs/screenshots if useful.
4. Never paste API keys, tokens, credentials, private keys, or personal absolute paths into public issues, screenshots, or logs.
5. Please allow reasonable time for triage and a fix before public disclosure.

## In scope (examples)

- **Host-enforced security bypass**
  - Bypassing hard gates, protected paths, tool whitelists, authorization cards, budget/retry limits, or the "session requirements are user-editable only" rule.
  - Prompt/tool-output injection that causes an unauthorized host action or bypasses a host gate.
  - Soft-gate / self-improvement governance bypass (e.g., applying changes without required user approval or positive evidence).
- **Privilege and isolation**
  - Workspace sandbox escape, reading/writing outside the authorized workspace or another session's files.
  - Group/contact read-only whitelist bypass.
  - Plugin/MCP tool execution bypassing host enablement, authorization, or audit.
  - Background agent/分身: cancel/destroy race causing continued execution, bypassing `await-auth` suspension, tampering with the task ledger, or bypassing concurrency/budget limits.
- **Memory, knowledge base and privacy boundaries**
  - Cross-layer or cross-session leakage of `private` / `internal` content.
  - Bypassing the source-session visibility rule or per-session view override.
  - Bypassing classification rules where sensitive content is written to a lower layer than required.
  - Bypassing de-identification checks (capability whitelist, k=2 evidence, deterministic checker, canary), or program-experience admission gates.
- **Cryptography and networking**
  - Signature forgery, signature confusion (envelope vs origin signature), replay, or rollback of signed records.
  - Downgrade from envelope v2 hybrid PQ to classic v1, PQ field stripping, or accepting an unanchored PQ key.
  - Relay impersonation / TOFU/key-substitution attacks that do not require out-of-band safety-code verification failure.
  - Mobile shell/tunnel: `bh=` hash bypass, shell substitution, pairing-code key exposure, frame/close-code confusion leading to unauthorized access.
  - DHT record forgery/tampering, target/signer mismatch bypass, or routing-table pollution that defeats documented checks.
  - DataVault seal/export bypass, plaintext fallback where ciphertext is required, or secret leakage into snapshots/logs/exports.
- **Secret handling**
  - API keys / SSH credentials / identity or PQ private keys stored or exposed outside OS `safeStorage` / expected encryption.
  - Secrets leaked into logs, audit files, exports, container snapshots, or crash artifacts.

## Out of scope / expected behavior

- AI model output quality, hallucinations, or model-provider data handling; model output is untrusted input, and host gates—not model politeness—are the security boundary.
- Local data while the app is **unlocked**: runtime files are plaintext for the current OS user by design. Local at-rest sealing uses AES-256-GCM (classic), not post-quantum encryption.
- Local attacker with the same OS user account / unlocked session reading runtime files.
- DHT public-discoverable mode exposing address/port/fingerprint/online-time metadata by design (chat content never enters DHT).
- DHT Sybil / self-reported-ID limitations of the minimal Kademlia subset (documented; no proof-of-work claimed).
- TOFU first-contact trust without out-of-band safety-code verification; mobile tunnel security depends on pairing-code secrecy.
- Third-party plugins running at default L1 in-process; strong isolation requires an optional VM adapter.
- Bind-mounted project folder visibility, Docker Desktop licensing, and third-party service (GitHub/Gitee/model provider) outages or policies.
- The `diwen` layer is a deterministic machine-facing format, **not** a security or encryption layer.

## Hardening notes (current design)

- **Host-enforced gates**: hard gates cannot be bypassed or auto-evolved; session requirements are user-editable only; protected paths and command/workspace checks; authorization cards with no recommended option for authorization; group/contact tool whitelist is read-only; same-tool rejection and tool budgets hard-stop loops.
- **Memory / KB**: three-layer scope (`session` / `internal` / `private`), stricter-of content sensitivity and writable layer, source-session visibility exemption, per-session view override; bounded injection; program-experience admission gate; deterministic de-identification (capability whitelist + k=2 + checker + canary); JSONL append-only source with rebuildable SQLite projection.
- **Transport**: pure-PQ sync handshake (ML-KEM-768 + ML-DSA-65 + AES-256-GCM, FIPS 203/204); relay envelope v2 hybrid KEM (X25519 ‖ ML-KEM-768) with Ed25519 + ML-DSA-65 signatures, HKDF + AES-256-GCM, PQ binding proof, TOFU, safety codes, anti-downgrade routing, persisted replay guard; mobile tunnel uses AES-256-GCM with QR `bh=` out-of-band shell hash.
- **At rest**: API keys/SSH/identity/PQ keys use OS `safeStorage` (DPAPI/Keychain/libsecret) with AES-GCM wrapping; `no-safe-storage` refuses plaintext fallback; DataVault seals on logout/quit with AES-256-GCM and scrypt-protected exports; diwen sidecar and sensitive in-memory search snippets use AES-256-GCM.
- **Plugins / workers**: cordis plugin tools go through host enablement, authorization, and audit; Config validation; optional VM isolation; memory-os and diwen run in child processes, keeping Electron main/renderer free of native modules.
- **Background agents**: persistent ledger, event-driven wake (no polling), `await-auth` suspension without timeout, two-phase stop→destroy, idempotent retry, race guards, bounded concurrency/budget, abort on quit.

## Known limitations

- Runtime data is plaintext while unlocked; abrupt termination/power loss before sealing may leave unlocked files on disk.
- Local storage is not post-quantum encrypted; PQ is used for transport/signatures/envelopes.
- TOFU first contact and mobile pairing require out-of-band verification/secrecy to resist first-use MITM.
- DHT is a minimal Kademlia subset and has documented Sybil/self-reported-ID limits.
- Plugins default to in-process L1; strong isolation requires an optional VM adapter.
- No bug bounty or guaranteed response SLA is offered.

---

Pondsi（由多智能体辅助完成开发）
