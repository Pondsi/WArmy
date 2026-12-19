# Security Policy

## Supported versions

| Version | Supported |
| --- | --- |
| 0.4.x (latest release) | Yes — best effort |
| Older 0.x releases | No — please upgrade and retest |

Please reproduce findings on the latest published release (or current `main` if you built from source). Security fixes are provided on a best-effort basis; no LTS or guaranteed SLA is offered.

## Reporting a vulnerability

1. **Preferred:** use **GitHub Security Advisories → Report a vulnerability** so the report stays private.
2. If advisories are unavailable, contact the maintainer through the private contact listed on the repository profile. Do not open a public issue containing exploit details, proof-of-concept payloads, or sensitive attachments.
3. Include as much of the following as possible:
   - affected version/commit and whether it is a packaged release or source build;
   - OS/architecture and relevant configuration;
   - affected component (desktop app, memory/knowledge system, crypto/relay/DHT, mobile shell/tunnel, plugin/MCP, background agent, etc.);
   - minimal reproduction steps or proof of concept;
   - observed impact and preconditions;
   - redacted logs/screenshots if helpful.
4. Never include API keys, tokens, passwords, private keys, credentials, or personal absolute paths in public issues, screenshots, or logs. Redact them before sharing.
5. Please allow reasonable time for triage and remediation before public disclosure. Coordinated disclosure and credit are welcome but optional.

### Research expectations (safe harbor)

Good-faith research on your own installations and accounts is welcome. Please:

- test only the latest supported version and avoid privacy violations, data destruction, or disruption of services you do not own;
- do not test third-party services, model providers, or hosting platforms through this project;
- do not use social engineering against maintainers or users;
- stop testing and report promptly if you encounter user data or credentials.

## In scope (examples)

- **Host-enforced security and authorization**
  - Bypassing hard gates, protected paths, tool whitelists, authorization cards, budget/retry limits, or the rule that session requirements are user-editable only.
  - Prompt/tool-output injection that causes an unauthorized host action or bypasses a host-side gate.
  - Soft-gate or self-improvement governance bypass (e.g., applying changes without required user approval or positive evidence, or letting hard safety rules auto-evolve).
  - Authentication/vault bypass: account login, PIN/password, session token, master-key, or vault lock/unlock flaws; offline cracking below the intended work factor.
- **Isolation and session boundaries**
  - Workspace sandbox escape: reading or writing outside the authorized workspace, protected paths, or another session's files.
  - Group/contact read-only tool whitelist bypass.
  - Cross-session leakage through search, tools, knowledge base, memory, plugins, or background workers.
- **Memory, knowledge base, and privacy boundaries**
  - Cross-layer or cross-session leakage of `private` / `internal` content.
  - Bypassing the source-session visibility exemption or per-session view override.
  - Writing sensitive content to a lower layer than its classification requires, or bypassing the "stricter layer wins / refuse if unwritable" rule.
  - Bypassing de-identification checks (capability whitelist, k=2 evidence, deterministic checker, canary) or program-experience admission gates.
- **Cryptography, relay, DHT, and mobile pairing**
  - Signature forgery, signature confusion (envelope vs. origin signature), replay, or rollback of signed records/sequence numbers.
  - Downgrade from hybrid post-quantum envelope v2 to classic v1, PQ field stripping, or accepting an unanchored PQ key.
  - Relay registration/send/poll authentication bypass, relay impersonation, TOFU/key substitution, or safety-code bypass.
  - Mobile shell/tunnel: `bh=` hash bypass, shell substitution, pairing-code key exposure/hijack, or frame/close-code confusion enabling unauthorized access or pairing.
  - DHT record forgery/tampering, target/signer mismatch bypass, or routing-table pollution that defeats documented checks.
- **Data protection and secret handling**
  - DataVault seal/export/import bypass (e.g., plaintext fallback where ciphertext is required, archive path traversal, scope-filter escape in selective export).
  - API keys, SSH credentials, identity keys, or PQ private keys stored or exposed outside OS `safeStorage` / expected encryption.
  - Secrets leaked into logs, audit files, exports, container snapshots, crash artifacts, or temporary files.
- **Plugins, MCP, tools, and background agents**
  - Plugin/MCP tool execution bypassing host enablement, authorization, or audit.
  - Plugin sandbox boundary bypass or unsafe package/config loading.
  - Background agents/分身: cancel/destroy race causing continued execution, bypassing `await-auth` suspension, ledger tampering, or bypassing concurrency/budget limits.
- **Update and release integrity**
  - Update feed or package integrity-check bypass, tampering with release assets/checksums, or silent install/update behavior contrary to the documented user-consent model.

## Out of scope / expected behavior

- AI model output quality, hallucinations, or model-provider data handling. Model output is untrusted input; host gates—not model politeness—are the security boundary.
- Local data while the app is **unlocked**: runtime files are plaintext for the current OS user by design. Local at-rest sealing uses AES-256-GCM (classic), not post-quantum encryption.
- A local attacker who already has the same OS user account or an unlocked session reading runtime files.
- DHT public-discoverable mode exposing address/port/fingerprint/online-time metadata by design; chat content never enters DHT.
- DHT Sybil / self-reported-ID limitations of the minimal Kademlia subset (documented; no proof-of-work claimed).
- TOFU first-contact trust when the safety code was not verified out of band; mobile tunnel security depends on pairing-code secrecy.
- Third-party plugins running at default L1 in-process; strong isolation requires an optional VM adapter.
- Bind-mounted project folder visibility, Docker Desktop licensing, and outages or policies of third-party services (GitHub, Gitee, model providers).
- `diwen` is a deterministic machine-facing format, **not** a security or encryption layer.

## Hardening notes (current design)

- **Host-enforced gates**: hard gates cannot be bypassed or auto-evolved; session requirements are user-editable only; protected paths and command/workspace checks; authorization cards with no recommended option for authorization; group/contact tool whitelist is read-only; same-tool rejection and tool budgets hard-stop loops.
- **Memory / knowledge base**: three-layer scope (`session` / `internal` / `private`), stricter-of content sensitivity and writable layer, source-session visibility exemption, per-session view override; bounded injection; program-experience admission gate; deterministic de-identification (capability whitelist + k=2 + checker + canary); JSONL append-only source with rebuildable SQLite projection.
- **Transport**: pure-PQ sync handshake (ML-KEM-768 + ML-DSA-65 + AES-256-GCM, FIPS 203/204); relay envelope v2 hybrid KEM (X25519 ‖ ML-KEM-768) with Ed25519 + ML-DSA-65 signatures, HKDF + AES-256-GCM, PQ binding proof, TOFU, safety codes, anti-downgrade routing, persisted replay guard; mobile tunnel uses AES-256-GCM with QR `bh=` out-of-band shell hash.
- **At rest**: API keys/SSH/identity/PQ keys use OS `safeStorage` (DPAPI/Keychain/libsecret) with AES-GCM wrapping; `no-safe-storage` refuses plaintext fallback; DataVault seals on logout/quit with AES-256-GCM and scrypt-protected exports; diwen sidecar and sensitive in-memory search snippets use AES-256-GCM.
- **Plugins / workers**: cordis plugin tools go through host enablement, authorization, and audit; config validation; optional VM isolation; memory-os and diwen run in child processes, keeping Electron main/renderer free of native modules.
- **Background agents**: persistent ledger, event-driven wake (no polling), `await-auth` suspension without timeout, two-phase stop→destroy, idempotent retry, race guards, bounded concurrency/budget, abort on quit.
- **Release updates**: updates are never installed silently; the update feed carries version/checksum/size metadata and installation requires explicit user action.

## Known limitations

- Runtime data is plaintext while unlocked; abrupt termination or power loss before sealing may leave unlocked files on disk.
- Local storage is not post-quantum encrypted; PQ is used for transport, signatures, and envelopes.
- TOFU first contact and mobile pairing require out-of-band verification/secrecy to resist first-use MITM.
- DHT is a minimal Kademlia subset with documented Sybil/self-reported-ID limits.
- Plugins default to in-process L1; strong isolation requires an optional VM adapter.
- Prompt injection cannot be fully prevented at the model layer; host gates reduce impact but do not make the model infallible.
- No bug bounty or guaranteed response SLA is offered.

---

Pondsi — developed with assistance from multiple AI agents.
