# WArmy · 无限牛马

**WArmy = Workhorse Army.** *An army that's yours.*

### Put a small AI team on your desktop.

Give one workhorse the research, another the draft, and a third the review. Keep their conversations, plans and finished files together in WArmy. Choose the models they use and the work they are allowed to do.

WArmy is a local-first desktop workspace for people carrying a project from brief to deliverable. Bring your own local or cloud models; cloud usage is billed by your provider.

![First run: choose your interface language (27 locales)](docs/screenshots/readme-hero.png)

[Download for Windows](https://github.com/Pondsi/WArmy/releases) · [Gitee mirror](https://gitee.com/pondsi/WArmy/releases) · [Chinese manual](./说明.md) · [Acknowledgments](#acknowledgments) · [License](#documentation-and-license)

> Gitee caps release attachments at 100 MB, so the Windows installer is published there as **three split volumes** (`.001/.002/.003`, ≤95 MB each) plus `合并安装包.bat`: put all four files in one folder and double-click the bat — it merges them, verifies the SHA-256 of the reassembled installer and only then launches it. The single-file installer remains on GitHub.

[![Release](https://img.shields.io/github/v/release/Pondsi/WArmy)](https://github.com/Pondsi/WArmy/releases)
[![License](https://img.shields.io/badge/license-Pondsi%20Attribution-blue)](./LICENSE)
[![Platform](https://img.shields.io/badge/platform-Windows%20x64-informational)](https://github.com/Pondsi/WArmy/releases)
[![Locales](https://img.shields.io/badge/UI%20locales-27-success)](#install)

---

## Scenes worth trying

### Turn a folder of notes into a report you can review

"Read these meeting notes, draft the project update, then check each decision against the source."

Ask a researcher to find the evidence, a writer to prepare the report, and a reviewer to flag gaps. Open the resulting documents beside the conversation and keep the unresolved items on the plan board. Each role can use a different model.

### Pick up a long-running project next week

"What did we agree about delivery last time? Show me the original discussion."

Keep a project conversation and its knowledge together. Summaries help you find decisions and pending work; source links let you return to the original record. Older details can be retrieved when needed instead of being pasted into every prompt.

### Give a small studio separate workhorses for separate jobs

"Prepare the proposal. Have another workhorse review the costs before I send it."

Choose a role, instructions and model chain for each workhorse. Use a project room for shared work, a private assistant for your own files, and contacts for conversations with other people. Set permissions for each session.

### Keep models and finished work within reach

Use a local model for work you want to keep on your machine. Add a cloud model when its capabilities suit a task. The file viewer handles drafts, documents and a tabbed browser; the console lets you run commands in the session workspace. Access outside that workspace depends on the permissions you grant. When you create a workhorse or project, its workspace folder is shown up front: keep the default location or pick your own; the folder is only created once you confirm.

### Turn an answer into a checklist you can use

"Give me a launch checklist I can tick off, with a place for notes."

With **Reply boost** enabled, a ready checklist or form replaces the plain text inside the conversation, so you can tick, type and click without leaving the chat. Select text and right-click for copy, quote, translate, translate-selection and an Open entry. If generation fails, the readable text stays in place and a brief notice disappears on its own. Export buttons, such as an Excel or PDF archive, create real files in the session workspace.

## What you get

- **A team you can configure.** Separate roles, instructions and model chains for researchers, builders and reviewers. A duty agent can coordinate project work; project rooms show a dismissible reminder at the top of the chat (it stays put while you scroll) explaining when the duty agent responds and when you must @ it. Mention a workhorse anywhere in a message — beginning, middle or end — and it is addressed the same way. While the duty agent has not picked up a message, a small theme-colored waiting dot breathes at the corner of your avatar in that conversation; it disappears once the reply lands.
- **A place for work in progress.** Conversations, plans, knowledge and output files stay linked to the session.
- **Memory you can inspect.** Search earlier work, open source records, and edit the knowledge used by the team. Summaries are navigation aids, not proof that a fact is correct.
- **A choice of models.** Connect local, self-hosted or cloud endpoints — the preset list now covers 33 providers (DeepSeek pinned first, the rest sorted by English/pinyin initial), including xAI, Cohere, Cerebras, DeepInfra and NVIDIA NIM abroad, and TeleAI (China Telecom), Volcano Ark (Doubao), Baidu Qianfan, iFlytek Spark, Tencent Hunyuan, MiniMax, StepFun, Baichuan, 01.AI and Infini-AI in China. Each preset ships a built-in spec table (context window, output limit, thinking levels, modalities, tags) used whenever the endpoint itself doesn't report them; live probing and official-site verification still override it. Input/output types cover text, image, audio (listening models take audio in; speaking models output audio), video and classification. You control which models are enabled and can select one explicitly. Right-click a fetched model to open its quota panel, which now includes a **thinking-level axis**: seven fixed stops (off + six depths) with one slider per level the model actually supports; overlapping levels are offset so each stays grabbable, empty stops get auto-filled sliders that right-click-toggle between their neighbours, and your mapping is remembered. Interactive-reply generation runs with thinking disabled and falls back to plain text immediately on truncation, so it can no longer spin forever. Local speech engines install in parallel with **one progress bar per engine**.
- **Post-quantum account & channel crypto.** Identity signatures use ML-DSA-65 (FIPS 204) and session key exchange uses ML-KEM-768 (FIPS 203) over the existing four-flight handshake; payloads stay AES-256-GCM. Local profile passwords use scrypt with a per-password random salt (legacy static-salt hashes are rejected). Vault master keys remain Argon2id wrapped by OS-bound safeStorage. Relay-provided session hints are source-verified client-side (Ed25519 over a canonical string, standard base64 keys/signatures): hints without metadata (older relays) are accepted silently so existing setups keep working, while invalid signatures are dropped silently with audit counts — no badges, no prompts. Once a relay identity key is pinned at registration (TOFU inside the credential-authenticated channel), only that pinned key is accepted for hint signatures; **until pinning is in place this verification stops tampering and bad signatures but not a determined self-signing upstream — neither side claims hints are unforgeable.** Experience-pack (xue) frames are fragmented client-side (≤48 KiB per chunk, reassembled by id) to fit relay envelope limits without changing relay defaults.
- **Experience packs (jingyan) and the xue protocol.** At summary time (every 3–7 random days) the app distils desensitised, highly general experience (logic/method/principle/truth only — never events, people, objects or times), re-verifies what it just wrote and periodically re-reviews older entries; versions cycle 00.00.01…99.99.99. Contacts' session icons offer **Learn**: a request/approval exchange transfers the peer's experience pack over the xue protocol (header declares diwen version and, when needed, the private pack name+version; missing packs are requested and cached, replaced when the peer updates). Learned experience is gated: hard-gate-like items are rejected, soft-gate-like items ask for your consent, safe items apply directly but are reviewed at the next summary and reverted if not positive.
- **A desktop companion.** Customize its appearance and interaction; the 2D form stays front-facing while the 2D look is being reworked (turning it is disabled to avoid artifacts), and Inochi2D `.inp` puppets animate with their own parameters. Camera, microphone, speaker and network controls are separate.
- **Interactive replies.** A ready interactive result replaces the plain text in the chat while preserving selection, copy, quote and translation. Every final reply shows a horse head: font-colored when there is no artifact, a bottom-up theme ripple while generating, and solid theme color when ready. Left-click opens the text copy or interactive result in the nm viewer, with a browser fallback; right-click offers regenerate-text, regenerate-interactive and cancel. Failed generation keeps the readable text and shows a self-dismissing notice.
- **A background that follows you.** Choose one of five built-in **animated** scenes (rendered locally by the bundled scene engine, so they ship with the app and stay live) or add your own images — static PNG/JPEG/WebP/BMP and animated GIF/WebP/APNG are both supported (the five most recent are kept for one-click switching). Set opacity and fit —fill, tile with adjustable size, stretch, or keep-ratio —and the same background applies to the main window, the nm viewer and every separate window except the desktop companion. **The opacity slider is perceptually calibrated:** for static images the app pre-composites every pixel in CIE L* space (closed-form solve toward the slider value, with a minimal uniform mix toward the surface tone to keep text readable) and renders it as a single opaque layer behind a fully transparent UI — cards, session rows, navigation icons, model-management card areas, buttons and inputs no longer block the picture (they carry a raised/inset **relief** with no background colour instead: raised at rest, inset when pressed or selected, with dark-mode shadows), and 40% looks like 40%. Moving the slider re-bakes and re-applies immediately; switching light/dark re-bakes against the measured theme colours. Animated images and live scenes use the slider as layer opacity. Floating panels stay frosted and legible instead of turning see-through. The first-run guide card stays above every dialog and menu until you dismiss it. In Settings, the plugin / skill / tool blocks start **collapsed** — click the section heading to expand or collapse them. Dark mode forces readable text colours even where a component hard-codes black.
- **Markdown formatting within reach.** Press Ctrl+Space in the chat input, the text editor or the nm markdown editor to pick a format from a frequency-sorted list; chosen formats render inline as you type, and nested formats can be cancelled one by one or all at once. The trigger and the two navigation key pairs are configurable in Settings → Shortcuts.
- **Optional desktop control.** Use the built-in system-level mouse/keyboard injection (each action asks again, high-risk windows are guarded, and a banner at the top of the screen says Computer Use is running), or connect an external Computer Use MCP server for window listing, screenshots, clicks, typing, dragging and scrolling. Both are off by default.
- **A phone browser as a remote window.** The mobile button shows one QR code (or a copyable address): scan or paste it in a phone browser, approve the request in Messages → Requests, and the phone can read sessions, approve cards and change settings. Only one phone browser stays connected at a time — approving a new pairing disconnects the previous one. Three routes are offered (LAN, public direct when enabled and self-tested, and a relay boot page when a relay tunnel is configured); unavailable routes are labelled as unavailable, never faked.

Model output still needs review. Different models and services support different tools, document formats and media capabilities.

## Your account, your keys

Create a local identity, save its 24-word mnemonic, and set a PIN. WArmy does not run an account-recovery service. Keep the mnemonic privately: it is needed to recover your identity, and sharing it gives someone else access.

Your workspace data is stored on your machine. A cloud model receives the prompts and attachments sent to it. Network discovery and optional integrations have their own data boundaries, described below and in the [privacy notice](docs/PRIVACY.md).

![First-run language selection with the flower-field scene](docs/screenshots/readme-chat.png)

## What you can do

Use voice input, read documents, browse sources, prepare Office files and follow a plan through tool calls. Add skills, plugins or MCP connections for tasks beyond the built-in tools. Local speech and other optional capabilities may need additional components.

For recurring work, configure scheduled tasks and exports. For shared work, use contacts, project networking and remote-operation permissions. Account-level multi-device record sync is not yet claimed; availability depends on reachable devices, service accounts and the integrations you configure. Computer Use can use the built-in injection or a separately installed compatible MCP server; the external server remains third-party software you must trust.

Workhorses can suggest a next step through self-drive, which is enabled per session by default and can be switched off. Proposals have output checks and ask for your decision; they do not grant themselves new permissions. Optional self-evolution and feedback-based tuning are experimental, and can produce changes that need review.

![First-run language selection with the marching-workhorses scene](docs/screenshots/readme-mimic.png)

## Control and safety

- Choose permissions per session. Normal permission mode asks for approval where required; full permission mode permits more actions automatically. Use it only when you trust the task and its tools.
- Decision cards can mark a recommended option. With auto-select enabled, the recommendation is chosen only after a visible 23-second countdown; clicking any option (or opening "Other") cancels the automatic choice for that card.
- A group conversation does not automatically gain access to private sessions or their files. Protected application and account paths have additional restrictions.
- Choose a host or container workspace. Container use requires a working container environment.
- Control device access separately. Active conversation use takes priority over the desktop companion.
- Computer Use has its own authorization. Full permission mode does not silently approve desktop control. WArmy models see only the six mapped capabilities; the built-in injection asks per action and guards high-risk windows; an external server remains third-party software you must trust.

Review generated files before sharing them. Output checks can catch specific problems; they cannot establish that every answer is accurate or that every action is safe.

![First-run language selection with the grazing-workhorses scene](docs/screenshots/readme-settings.png)

## How it works

Describe the result you need and attach the relevant material. Select a workhorse or use a project room to divide the work. Follow the plan, respond to approval requests, then open and review the output files.

Keep instructions in the session's requirements and use source records to check a disputed fact. The [Chinese manual](./说明.md) covers setup, permissions, tools and recovery.

## The system and your data

WArmy stores its workspace locally and uses the model endpoints you configure. Connecting a cloud endpoint sends selected conversation context, instructions and attachments to that provider. Interactive replies make an additional call to the provider used for the normal reply, sending the question and reply text. Web search, social adapters and remote operations also contact their configured services.

DHT discovery is enabled by default and can be switched off in Settings → Network & Host. It publishes address, port, identity fingerprint and online-time metadata, not chat content. LAN and relay networking are optional. Review these settings before using WArmy for confidential work.

## Small details and technical notes

The conventional local service port is **59599**. Network reachability and remote-operation permissions are configured separately. See the [privacy notice](docs/PRIVACY.md) and [terms](docs/TERMS.md) before connecting third-party services.

## Install

Install WArmy, then connect the model endpoint you want to use.

1. Download the latest `WArmy-Setup-<version>.exe` from the [latest release](https://github.com/Pondsi/WArmy/releases).
2. Run the installer, choose a folder, launch **WArmy / 无限牛马**.
3. First run: choose a language, create your self-custodied identity, save the 24-word mnemonic, set a PIN; add a model provider and create your first workhorse.

Data lives in `WArmyData` inside the install folder and survives upgrades/uninstall. The installer is unsigned (SmartScreen may warn); the release page lists SHA-256 for verification.

**Environment:** Windows 10/11 x64 and a compatible model endpoint (Ollama, OpenAI-compatible, or Anthropic). Add the endpoint address and any credentials it requires. Running a local model requires suitable hardware; WArmy does not include a general-purpose language model.

**Languages / 语言 — 27 UI languages:** 简体中文 · 繁體中文 · English · 日本語 · 한국어 · Русский · Español · Français · Português · Esperanto · Deutsch · Italiano · Nederlands · Polski · Svenska · Čeština · Magyar · Dansk · Norsk bokmål · Türkçe · Українська · Bahasa Indonesia · Tiếng Việt · ไทย · हिन्दी · العربية · فارسی.

## Status and honesty

Windows x64 is the published desktop target. Other platforms and third-party integrations require their own compatibility checks. Local storage does not by itself mean offline use: discovery, models, update checks and integrations may contact external services.

AI-generated content can be incomplete or wrong. Keep backups of important files, inspect proposed changes and use the permissions appropriate to the task. Improvements measured in a test do not guarantee better results on every future task.

## Acknowledgments

WArmy stands on open-source work. Resolved dependency versions are listed in `pnpm-lock.yaml`; package manifests and bundled upstream notices identify their licenses. The main projects are linked below.

**Bundled runtime & UI** (ordered by share of use)

- **DeepSeek Harness (dsh)** —MIT —<https://github.com/deepseek-ai/deepseek-harness> —the agent harness WArmy builds on: bundled runtime + plugin-first compatibility. Companions: **@nanmicoder/dsh-agent-teams** —<https://www.npmjs.com/package/@nanmicoder/dsh-agent-teams>; **node-pty** —MIT —<https://github.com/microsoft/node-pty>; **koffi** —MIT —<https://github.com/Koromix/koffi>; **protobufjs** —BSD-3-Clause —<https://github.com/protobufjs/protobuf.js>; **@google/genai** —Apache-2.0 —<https://github.com/googleapis/js-genai>.
- **Electron** —MIT —<https://github.com/electron/electron>; **Chromium** —BSD-3-Clause —<https://github.com/chromium/chromium>; **Node.js** —MIT —<https://github.com/nodejs/node> —the desktop shell and runtime (a bundled `node.exe` runs the memory service in its own process).
- **SQLite** —Public Domain —<https://www.sqlite.org/>; **better-sqlite3** —MIT —<https://github.com/WiseLibs/better-sqlite3>; **better-sqlite3-multiple-ciphers** —MIT —<https://github.com/m4heshd/better-sqlite3-multiple-ciphers>; **SQLCipher** —BSD-style —<https://github.com/sqlcipher/sqlcipher>; **bindings** —MIT —<https://github.com/TooTallNate/node-bindings>; **file-uri-to-path** —MIT —<https://github.com/TooTallNate/file-uri-to-path> —the memory store (FTS5 + optional encryption, subprocess only).
- **Diwen** —[CC BY 4.0](https://creativecommons.org/licenses/by/4.0/) —by **Pondsi**, <https://github.com/Pondsi/Diwen> —concept-coordinate layer, integrated as pinned npm `diwen@6.30.0`. The upstream LICENSE is included unchanged. Mechanical mapping is not semantic approval; uncertain content stays as the original text.
- **hash-wasm** —MIT —<https://github.com/Daninet/hash-wasm> —argon2id/hashing in pure WASM (identity & keys).
- **franc-all** —MIT —<https://github.com/wooorm/franc> —language detection for the AI output-language guard (with **trigram-utils**, **collapse-white-space**, **n-gram**, all MIT).
- **three.js** —MIT —<https://github.com/mrdoob/three.js>; **@pixiv/three-vrm** —MIT —<https://github.com/pixiv/three-vrm> —3D/VRM rendering for the mimic (license text bundled beside the vendor bundle).
- **ONNX Runtime Web** —MIT —<https://github.com/microsoft/onnxruntime> —local embeddings via WASM SIMD/WebGPU.
- **sherpa-onnx / sherpa-onnx-node** —Apache-2.0 —<https://github.com/k2-fsa/sherpa-onnx> —local speech (subprocess only).
- **DuckDB** —MIT —<https://github.com/duckdb/duckdb> + **@duckdb/node-api** —MIT —<https://github.com/duckdb/duckdb-node-neo> —local analytics (subprocess only).
- **qrcode-generator** —MIT —© Kazuhiko Arase —<https://github.com/kazuhikoarase/qrcode-generator>; **jsQR** —Apache-2.0 —<https://github.com/cozmo/jsQR> —QR encode/decode.

**Companion projects**

- **FWArmy** —<https://github.com/Pondsi/FWArmy> —the companion **relay service station** for WArmy: deploy a voluntary public relay site for the community, or run a private one for your own team. It pairs with WArmy's optional relay networking when direct connections aren't possible.

**Build & installer**

- **TypeScript** —Apache-2.0 —<https://github.com/microsoft/TypeScript>; **pnpm** —MIT —<https://github.com/pnpm/pnpm>; **electron-builder** —MIT —<https://github.com/electron-userland/electron-builder>; **esbuild** —MIT —<https://github.com/evanw/esbuild>; **NSIS** —zlib/libpng-style —<https://nsis.sourceforge.io/>.

**On-demand subprocess tools** (downloaded/installed only with consent, hash-pinned)

- **whisper.cpp** —MIT —<https://github.com/ggml-org/whisper.cpp>; **TripoSR** —MIT —<https://github.com/VAST-AI-Research/TripoSR> on **PyTorch** —BSD-3-Clause —<https://github.com/pytorch/pytorch> under **Python** —PSF —<https://www.python.org/>, weights from **Hugging Face** —<https://huggingface.co/>; **Docling** —MIT —<https://github.com/docling-project/docling>; **Tree-sitter / web-tree-sitter** —MIT —<https://github.com/tree-sitter/tree-sitter>.

**Protocols & optional external services** (own licenses/terms)

- **A2UI** —Apache-2.0 —<https://github.com/a2ui-project/a2ui> —official `@a2ui/agent`, `@a2ui/lit` and `@a2ui/web_core` packages power the optional interactive reply layer.
- **Model Context Protocol** —<https://modelcontextprotocol.io/> (bundled mcp-bridge implements the stdio JSON-RPC contract); **Ollama** —MIT —<https://github.com/ollama/ollama>; **ComfyUI** —GPL-3.0 —<https://github.com/comfyanonymous/ComfyUI>; **LibreOffice** —MPL-2.0 —<https://www.libreoffice.org/>; **WPS / Office** —proprietary —<https://www.wps.com/>.
- Every other dependency retains its own copyright/license; keep upstream notices when redistributing.

**无限牛马** is the Chinese name. The pixel ox is the mascot. The work is the point.

## Documentation and license

- [说明.md](./说明.md): full Chinese manual.
- [LICENSE](./LICENSE): Pondsi Attribution License —any use (original, modified, snippets, personal or distributed) is allowed with a single condition: credit **Pondsi**. No repository link or full-license retention is required. Third-party dependencies, model weights and assets keep their own licenses.
- [SPONSORS.md](./SPONSORS.md): support the project.
- [Issues](https://github.com/Pondsi/WArmy/issues): bug reports and feature requests.
