# WArmy · 无限牛马

**WArmy = Workhorse Army.** *An army that's yours.*

### Put a small AI team on your desktop.

Give one workhorse the research, another the draft, and a third the review. Keep their conversations, plans and finished files together in WArmy. Choose the models they use and the work they are allowed to do.

WArmy is a local-first desktop workspace for people carrying a project from brief to deliverable. Bring your own local or cloud models; cloud usage is billed by your provider.

![First run: choose your interface language (27 locales)](docs/screenshots/readme-hero.png)

[Download for Windows](https://github.com/Pondsi/WArmy/releases) · [Chinese manual](./说明.md) · [Acknowledgments](#acknowledgments) · [License](#documentation-and-license)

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

## New in 0.4.85

- **Complete and error email notices now actually send.** The three switches under Settings → Notifications → Email (complete / request / error) all work: a finished round or a final failure sends one notice per sending mailbox × receiving address, once per round, using the same plain-text format as request notices.
- **Sending and receiving mailboxes are now separate.** Settings → Notifications → Email labels the SMTP accounts as "Sending mailbox" and adds a "Receiving mailbox" list below it (up to 10, email address only). Every email notification is sent from every sending mailbox to every receiving address, so one notice reaches all of your inboxes through all of your configured senders.
- **Your background picture is actually visible now.** The slider controls how strong the picture looks: 0% is the plain theme colour, 100% is the full picture. Cards and panels stay readable on top of it, and the window never turns see-through to your desktop or other apps.
- **The plugin market opens with sources already in it.** A bundled offline catalogue, live npm search for cordis plugins, and the official MCP registry (browse it and copy a bridge config; MCP servers are not installed as cordis plugins). Add your own index URL, or restore the built-in ones from Manage sources.
- **Phone browser access lives in one place.** The duplicate block under Settings → Network → Host mode is gone. The phone button at the top opens pairing plus the browser address, QR code and countdown.
- **The recycle bin stops stretching the page.** Ten rows stay visible; anything older scrolls inside the list.
- **System message titles read normally in a narrow drawer.** The title takes its own line, the "click to expand" caption is gone, and after you decide both buttons grey out while the chosen one keeps no strikethrough.
- **Mail icon colours match their meaning.** Enabled uses the text colour; disabled uses the theme colour with a slash.
- **The voice clone panel is quieter.** The two-engine explainer and the hardware recommendation line are removed; the picked sample name shows in the theme colour.
- **The chat mic no longer starts listening by itself.** In smart voice mode, interruption only triggers while audio is playing (or just after); idle room noise no longer turns the mic into dictation. In always mode the idle threshold is higher and needs longer sustained speech.
- **The send button no longer spins forever.** Every exit path of the send routine (including the group/project early return and invalidated-generation return) now resets the button in a finally block.
- **Cross-network phone access now works over the FWArmy tunnel.** The tiny immutable bootstrap page lives on static hosting; the real shell travels desktop-to-phone as end-to-end ciphertext (application-layer chunks, each an independent masked FIN=1 frame), with the shell hash carried out-of-band in the QR fragment. LAN and public direct remain manual fallbacks.
- **Inochi2D replaces Live2D entirely.** Drop an `.inp` puppet into the 2D model folder and the desktop companion renders it for real (bundled BSD-2 WASM runtime, WebGL2). Models whose parameter grids use two axis points are normalized on load so motion stays smooth; if the runtime or a model is missing, the companion says so and shows a stand-in instead of pretending.
- **Phone browser access.** Open the move dialog, scan or type the address, submit; the request lands in Messages → join requests as an important item with a badge (no popup). After you approve, the phone gets a session token: it stays valid while you keep using it (up to two years) and expires after 72 idle hours. The phone sees what you see on the desktop — messages, authorization cards, choice cards, system notices — and can approve cards and send to projects/group chats; writes go through the same desktop paths, never a second source of truth.
- **Host mode listens on up to ten ports.** The port box next to "no confirmation" accepts digits and spaces only; empty means 59599. Extra ports are really bound, and a port that cannot bind is reported with its errno instead of being silently skipped. The old "host addresses" list is gone; relay providers are typed (FWArmy relay vs WArmy host) so they configure correctly.
- **Recycle bin covers hand-entered configuration.** Deleting a provider, a relay provider or an SMTP account by hand now lands in Settings → Security → Recycle bin (30 days) with secrets stripped; restore writes the entry back and tells you which secret to re-enter.
- **Media gets a plan → tool → feedback loop.** New tools: `media_plan` (deterministic storyboard/timeline), `media_verify` (container, even dimensions, fps/frame/duration consistency, WAV peak), `media_inspect` (evenly spaced frames + yes/no questions to a vision model), `media_asr_check` (transcribe the dub back and compare per sentence). Video keeps the external-service-first route with a local procedural fallback; music stays a zero-dependency synthesizer with its ceiling stated plainly.
- Audio no longer keeps the output device hot all the time: it wakes the device on demand with a brief silent warm-up before the first sound, then lets the speaker rest — no faint idle buzz, and the attack of the first sound is preserved.
- Workhorse preset names: the Thirteen Red Caps, the Strategist and the General are unique (one each, no suffix variants); the other preset names prefer unused ones and only take a numeric suffix once all are used. Names you create or rename yourself are unrestricted.
- Menus are mutually exclusive: opening one dropdown closes the others (submenus excepted).
- The clone-voice button shows a theme-colored hint to install the clone engine first when it is missing; installing the engine now shows continuous byte-level progress with a percentage.
- The "allow escalation" tooltip now explains: allow generating an authorization card when permissions are insufficient; unchecked denies out-of-permission operations directly.
- Soft-gate settings: removed the redundant add-button and hint (add gates by dropping scripts into the auto-discovery folder); the empty state clarifies that the built-in runtime policies are the shipped soft gates.

## New in 0.4.76

- The faint continuous buzzing while running is gone: the audio keep-alive uses a 1-second aperiodic buffer instead of a short looped tone.
- Intermediate replies no longer carry a theme-colored vertical bar, in any session or form.
- Clicking an interactive option now behaves exactly like typing the same request: it follows the evolution routing, dedup and busy queue, so the reply lands in the right column, is not duplicated, and the authorization card appears on the first click.
- Project and group-chat default names now come from name groups: built-in names form one group, summaries keep one to two unused groups replenished in your recent chat style, names are consumed group-by-group without repeats (letter suffixes when all are used), and a weekly check refreshes groups that no longer match your style.

## New in 0.4.75

- Right-clicking a fetched model opens its settings window reliably: settings-derived IPC replies are sanitized to cloneable plain values, and the quota window reports failures instead of staying silent.
- The periodic `EPIPE: broken pipe, write` popup is fixed at every child-process source (instance runtime, memory service, dsh entry); pipe-teardown errors go to diagnostics only and no longer raise a user-facing error dialog.
- Every soft-gate runtime policy row has a real enable checkbox. Harness guards toggle the guard itself; unchecking a parameter policy freezes its current parameters and stops its learning/observation while basic features keep running.
- The long security-level explanation paragraph in Settings → Security is removed; the level names and their tooltips carry the meaning.
- A disk-space leak is fixed: Diwen 6.30 extracted its data container into a new temp directory on every import and never cleaned it up; workers and the bridge now clean up on exit/restart, verified zero new leaks.

## New in 0.4.74

- Regenerating text or interactive replies follows the same model/provider route as the original chat, including local Ollama, whether reply boost is on or off. A2UI transport normalization corrects surface IDs and common field aliases before strict protocol validation.
- Project duty replies stream their reasoning and answer incrementally. The fourth column shows only the current project's members and duty candidates, without duplicate names or raw `idle` labels, and refreshes when you switch sessions.
- Cache hit rate excludes turns where the provider did not report cache details and shows feedback coverage, so “unknown” is no longer counted as a miss. Executable soft gates have enable/delete controls and auto-discovery directories live inside the soft-gate section.
- Search shortcut moves from Ctrl+S to Ctrl+F (old defaults migrate). Long-term authorization reads “always allow in this session”. Wake-word mode adds the mimic's current name by default. Message menus can be resized from the top and right edges and remember the size. Help opens as correctly rendered Markdown. Clone engines A and C are side by side with explicit scheme selection. Diwen is updated to 6.30.0.

## New in 0.4.72

- Device sync is now docking-driven: contacts and group chats always sync; your workhorses and projects sync only when you enable docking for them. The separate per-session "sync" toggle is gone.
- Model-provider sync carries the API key over the encrypted channel and stores it in the OS secure store on the receiving device — usable there, never shown in settings. The private knowledge tier now syncs too, as do per-session persona, short-memory, impression draft, security mode, trusted folders and blacklist.
- The capability-whitelist settings card is removed; proposals now surface as a system message for you to verify.
- Voice cloning gains a built-in WASM zero-shot engine that is not bundled: an install button downloads the model pack on demand; until installed the other clone controls stay disabled, and once installed the button reads "Reinstall".

## New in 0.4.71

- Settings gain three sections: **Network** (web search, remote devices, network & host), **Capabilities** (skills, tools and plugins merged, collapsed by default) and **Security** (gates, trusted folders, security mode and blacklist). The old separate entries are gone.
- The audio card is now **Audio & Video**. Voices list as “name (model · provider)”; choosing **Local voices** opens a second dropdown fed by a folder you can open from a folder icon — drop wav/mp3/flac/m4a/ogg/webm files in and they are recognized automatically.
- **Clone a voice** from a chosen audio file or a short recording (read the prompted passage, then confirm / re-record / cancel). A name is required and must not duplicate an existing local voice; on success the clone is saved into the local-voice folder and the form clears. Cloning uses a local zero-shot engine you configure; without one it says so instead of pretending.
- Model names everywhere show **model · provider**, including the unified chain. Right-clicking a pulled or added model opens its quota/settings window.
- Long-term authorizations last for the whole session until you revoke them; one-time grants no longer clutter the authorization card. File writes no longer show inline “roll back / keep” buttons — a restore point is taken before creation and you roll back from the restore-point list; the summary reads whether you used it.
- The fourth column’s “recent changes” lists only this session’s task files (including your screenshots), not program or other-session files.
- Group and project replies now show the thinking chain and tool usage just like a private workhorse chat, and the pending-message logo keeps its natural proportions.
- Paired devices sync the global Dao / Shu / Impression prompts, model metadata (never keys) and the shareable knowledge tiers; the private knowledge tier never leaves your machine.

## What you get

- **A team you can configure.** Separate roles, instructions and model chains for researchers, builders and reviewers. A duty agent can coordinate project work; project rooms show a dismissible reminder at the top of the chat (it stays put while you scroll) explaining when the duty agent responds and when you must @ it.
- **A place for work in progress.** Conversations, plans, knowledge and output files stay linked to the session.
- **Memory you can inspect.** Search earlier work, open source records, and edit the knowledge used by the team. Summaries are navigation aids, not proof that a fact is correct.
- **A choice of models.** Connect local, self-hosted or cloud endpoints. Input/output types cover text, image, audio (listening models take audio in; speaking models output audio), video and classification. You control which models are enabled and can select one explicitly.
- **A desktop companion.** Customize its appearance and interaction; the 2D form can be turned to other angles, and Inochi2D `.inp` puppets animate with their own parameters. Camera, microphone, speaker and network controls are separate.
- **Interactive replies.** A ready interactive result replaces the plain text in the chat while preserving selection, copy, quote and translation. Every final reply shows a horse head: font-colored when there is no artifact, a bottom-up theme ripple while generating, and solid theme color when ready. Left-click opens the text copy or interactive result in the nm viewer, with a browser fallback; right-click offers regenerate-text, regenerate-interactive and cancel. Failed generation keeps the readable text and shows a self-dismissing notice.
- **A background that follows you.** Choose one of five built-in scenes or add your own images (the five most recent are kept for one-click switching). Set opacity and fit —fill, tile with adjustable size, stretch, or keep-ratio —and the same background applies to the main window, the nm viewer and every separate window except the desktop companion.
- **Markdown formatting within reach.** Press Ctrl+Space in the chat input, the text editor or the nm markdown editor to pick a format from a frequency-sorted list; chosen formats render inline as you type, and nested formats can be cancelled one by one or all at once. The trigger and the two navigation key pairs are configurable in Settings → Shortcuts.
- **Optional desktop control.** Use the built-in system-level mouse/keyboard injection (each action asks again, high-risk windows are guarded, and a banner at the top of the screen says Computer Use is running), or connect an external Computer Use MCP server for window listing, screenshots, clicks, typing, dragging and scrolling. Both are off by default.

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

1. Download `WArmy-Setup-0.4.78.exe` from the [latest release](https://github.com/Pondsi/WArmy/releases).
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
