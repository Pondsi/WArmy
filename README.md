# WArmy · 无限牛马

**WArmy = Workhorse Army.** *An agent you fully control — and one that evolves itself.*

**Languages / 语言 — 27 UI languages**: [简体中文](./说明.md) · [繁體中文](#zh-TW) · [العربية](#ar) · [Polski](#pl) · [فارسی](#fa) · [Dansk](#da) · [Deutsch](#de) · [Русский](#ru) · [Français](#fr) · [한국어](#ko) · [Nederlands](#nl) · [Čeština](#cs) · [Norsk bokmål](#nb) · [Português](#pt) · [日本語](#ja) · [Svenska](#sv) · [Esperanto](#eo) · [ไทย](#th) · [Türkçe](#tr) · [Українська](#uk) · [Español](#es) · [Magyar](#hu) · [Italiano](#it) · [हिन्दी](#hi) · [English](#en-US) · [Bahasa Indonesia](#id) · [Tiếng Việt](#vi)

![First run: choose your interface language (27 locales)](docs/screenshots/47010b7744e0a237aeeb7eea174ec18e.png)

---

<a id="en-US"></a>

## English

### WArmy = Workhorse Army. An army that's yours.

| <strong>An agent you fully control — and one that evolves itself.</strong> |
| :---: |

> **Before the armies march, secrecy is never too much.**
>
> — *Zizhi Tongjian · Comprehensive Mirror for Aid in Government*

<strong>An agent project you fully control, built to keep your data safe.</strong> No cloud account, no cloud server, no silent reporting — WArmy runs entirely on your own machine. The transport layer is post-quantum: the sync handshake uses <strong>ML-KEM-768 / ML-DSA-65</strong> (FIPS 203/204), relay envelopes use a hybrid <strong>X25519‖ML-KEM-768</strong> KEM with dual signatures, and every payload is <strong>AES-256-GCM</strong>. Your local data is sealed with AES-256-GCM by DataVault when you lock or sign out, and can be exported and backed up on a schedule.

> **The more, the better. You do not lead soldiers — you lead those who lead.**
>
> — *Shiji · The Life of the Marquis of Huaiyin*

Your part is to see the whole picture and set the direction; how to execute and how to divide the work goes to dedicated agents — they plan it and lead more agents to finish it together. Let agents command agents: split the task, dispatch subagents, coordinate on a shared board. A project session can invite several people and several agents into one room, so a real project is completed by many people and many agents together — free from the confusion and friction of hand-offs.

> **Survival and ruin, safety and peril: do not seek them outside yourself.**
>
> — *Lüshi Chunqiu · On Knowing Oneself*

With a public IP or inside a LAN, <strong>SecureMesh direct connections</strong> (pure-PQ handshake, roster check, replay protection) carry multi-person collaboration with no middleman. And a built-in <strong>web control page</strong> keeps you in touch with your agents anytime, from any phone browser.

> **Three thousand men sworn to die were nurtured in secret, scattered among the crowd; one morning they gathered, and no one knew whence they came.**
>
> — *Book of Jin · Annals of Emperor Jing*

You can join the <strong>DHT network</strong> (Kademlia-style, signed and encrypted records, rollback-proof, rate-limited) and find one another by fingerprint; when a direct path fails, communicate through a self-hosted or third-party relay ([FWArmy](https://github.com/Pondsi/FWArmy)) — end-to-end encrypted envelopes the relay cannot interpret. Several public-interest relays are built in and work out of the box; we encourage publishing public-interest FWArmy credentials and F-relay credentials (for FWArmy-to-FWArmy networking), to form a truly decentralised basic network available to everyone.

> **A ruler who keeps no secret loses his ministers; a minister who keeps none loses himself; a matter not kept secret ends in harm. Therefore the noble man is discreet, and does not speak.**
>
> — *Zhouyi · Xici I (Book of Changes, Great Commentary)*

A multi-layer graded secrecy system ensures that an agent does not leak secrets in a multi-person session: knowledge is divided into <strong>three layers</strong>, content sensitivity sets the floor and the stricter layer wins. In a room with many people, an agent cannot give away what it was never entitled to read. Sessions can also run inside a <strong>container</strong>, isolated from the host.

> **Each day learn what you do not yet know; each month do not forget what you can already do.**
>
> — *Lunyu · Zizhang (Analects)*

A memory system with no context compression at all: nothing old is quietly squeezed away or thrown out. What matters settles by itself; whatever you are about to need is woken in advance; and from the faintest hint it traces all the way back to the original words and where they came from. It stays findable however much you know — knowledge bases in the tens of millions are supported — and it does not break down as data grows. In one phrase: memory that grows with you, brings only what is relevant into the conversation, and never loses where things came from.

World coordinates — <strong>Mengdong</strong>: with the agent itself as the origin, everything it encounters is placed inside, so it grasps how things are connected. As you use it, Mengdong grows, and your agent comes to have a worldview of its own.

<strong>Prediction, quality, behaviour, world coordinates and more each have their own self-evolution system: they keep improving while idle, and Pareto / monotonic ratchets ensure the measured metrics never regress.</strong>

> **Speech is the voice of the heart; writing is the picture of the heart.**
>
> — *Fayan · Asking About the Spirit*

Our own <strong>Diwen</strong> system: a machine-verifiable concept-coordinate system for agent-to-agent traffic, host-internal traffic and fact-class information. <strong>Zero drift</strong> (the same fact always renders as the same string — across turns and across models), <strong>zero loss</strong> (the original text always remains, readable anytime), and real <strong>token savings</strong> (measured −73.9% for structured references, −84.5% by id). What you read stays natural language; what machines read stays exact.

> **Be your own master. All things are already complete in me — what could be lacking?**
>
> — *Lu Jiuyuan · Recorded Sayings, Vol. 35*

The project itself is open source (the source code is public) under the <strong>Pondsi Attribution License</strong>: attribution must include <strong>Pondsi</strong> — add Pondsi's name to the credits; other authors and credits may be listed alongside (Pondsi must be included, not necessarily the only name) — original, modified or snippets, for personal use or distribution. Extensibility is equally open: install <strong>plugins, skills and MCP servers</strong>, and reshape the interface and the features yourself. This legion is yours — you are responsible for it, and for making it better.

#### Feature overview

[Development philosophy](./开发理念.md)

(to be added later)

#### Acknowledgments

WArmy stands on open-source work. Resolved dependency versions are listed in `pnpm-lock.yaml`; package manifests and bundled upstream notices identify their licenses.

**Bundled runtime & UI**

- **DeepSeek Harness (dsh)** — MIT — <https://github.com/deepseek-ai/deepseek-harness> — the agent harness WArmy builds on: bundled runtime + plugin-first compatibility. Companions: **@nanmicoder/dsh-agent-teams** — <https://www.npmjs.com/package/@nanmicoder/dsh-agent-teams>; **node-pty** — MIT — <https://github.com/microsoft/node-pty>; **koffi** — MIT — <https://github.com/Koromix/koffi>; **protobufjs** — BSD-3-Clause — <https://github.com/protobufjs/protobuf.js>; **@google/genai** — Apache-2.0 — <https://github.com/googleapis/js-genai>.
- **Electron** — MIT — <https://github.com/electron/electron>; **Chromium** — BSD-3-Clause — <https://github.com/chromium/chromium>; **Node.js** — MIT — <https://github.com/nodejs/node> — desktop shell and runtime (a bundled `node.exe` runs the memory service in its own process).
- **SQLite** — Public Domain — <https://www.sqlite.org/>; **better-sqlite3** — MIT — <https://github.com/WiseLibs/better-sqlite3>; **better-sqlite3-multiple-ciphers** — MIT — <https://github.com/m4heshd/better-sqlite3-multiple-ciphers>; **SQLCipher** — BSD-style — <https://github.com/sqlcipher/sqlcipher>; **bindings** — MIT — <https://github.com/TooTallNate/node-bindings>; **file-uri-to-path** — MIT — <https://github.com/TooTallNate/file-uri-to-path> — the memory store (FTS5 + optional encryption, subprocess only).
- **Diwen** — CC BY 4.0 — by Pondsi, <https://github.com/Pondsi/Diwen> — concept-coordinate layer used across tool results, task state, memory gates, KB entries, summaries, profiles and the deterministic sidecar. The upstream LICENSE is included unchanged. Mechanical mapping is not semantic approval; uncertain content stays as the original text.
- **ONNX Runtime Web** — MIT — <https://github.com/microsoft/onnxruntime> — local embeddings behind every recall (WASM SIMD/WebGPU).
- **three.js** — MIT — <https://github.com/mrdoob/three.js>; **@pixiv/three-vrm** — MIT — <https://github.com/pixiv/three-vrm> — 3D/VRM rendering for the desktop companion (license text bundled beside the vendor bundle).
- **sherpa-onnx / sherpa-onnx-node** — Apache-2.0 — <https://github.com/k2-fsa/sherpa-onnx> — local speech (subprocess only).
- **hash-wasm** — MIT — <https://github.com/Daninet/hash-wasm> — argon2id/hashing in pure WASM (identity & keys).
- **franc-all** — MIT — <https://github.com/wooorm/franc> — language detection for the AI output-language guard (with **trigram-utils**, **collapse-white-space**, **n-gram**, all MIT).
- **DuckDB** — MIT — <https://github.com/duckdb/duckdb> + **@duckdb/node-api** — MIT — <https://github.com/duckdb/duckdb-node-neo> — optional local analytics (subprocess only).
- **qrcode-generator** — MIT — © Kazuhiko Arase — <https://github.com/kazuhikoarase/qrcode-generator>; **jsQR** — Apache-2.0 — <https://github.com/cozmo/jsQR> — QR encode/decode for pairing.

**Companion projects**

- **FWArmy** — <https://github.com/Pondsi/FWArmy> — the companion relay service station for WArmy: deploy a voluntary public relay site for the community, or run a private one for your own team. It pairs with WArmy's optional relay networking when direct connections aren't possible.

**Build & installer**

- **TypeScript** — Apache-2.0 — <https://github.com/microsoft/TypeScript>; **pnpm** — MIT — <https://github.com/pnpm/pnpm>; **electron-builder** — MIT — <https://github.com/electron-userland/electron-builder>; **esbuild** — MIT — <https://github.com/evanw/esbuild>; **NSIS** — zlib/libpng-style — <https://nsis.sourceforge.io/>.

**On-demand subprocess tools** (downloaded/installed only with consent, hash-pinned)

- **whisper.cpp** — MIT — <https://github.com/ggml-org/whisper.cpp>; **TripoSR** — MIT — <https://github.com/VAST-AI-Research/TripoSR> on **PyTorch** — BSD-3-Clause — <https://github.com/pytorch/pytorch> under **Python** — PSF — <https://www.python.org/>, weights from **Hugging Face** — <https://huggingface.co/>; **Docling** — MIT — <https://github.com/docling-project/docling>; **Tree-sitter / web-tree-sitter** — MIT — <https://github.com/tree-sitter/tree-sitter>.

**Protocols & optional external services** (own licenses/terms)

- **A2UI** — Apache-2.0 — <https://github.com/a2ui-project/a2ui> — official `@a2ui/agent`, `@a2ui/lit` and `@a2ui/web_core` packages power the optional interactive reply layer.
- **Model Context Protocol** — <https://modelcontextprotocol.io/> (bundled mcp-bridge implements the stdio JSON-RPC contract); **Ollama** — MIT — <https://github.com/ollama/ollama>; **ComfyUI** — GPL-3.0 — <https://github.com/comfyanonymous/ComfyUI>; **LibreOffice** — MPL-2.0 — <https://www.libreoffice.org/>; **WPS / Office** — proprietary — <https://www.wps.com/>.
- Every other dependency retains its own copyright/license; keep upstream notices when redistributing.

**无限牛马** is the Chinese name. The pixel ox is the mascot. The work is the point.

#### Sponsorship & support

[SPONSORS.md](./SPONSORS.md) — the link for supporting this project.

#### Documentation & License

- [说明.md](./说明.md) — full Chinese manual
- [LICENSE](./LICENSE) — Pondsi Attribution License
- [Issues](https://github.com/Pondsi/WArmy/issues) — bug reports & feature requests

---

<a id="zh-TW"></a>

## 繁體中文

### WArmy ＝ 無限牛馬（Workhorse Army）。一支屬於你的軍隊。

| <strong>由你完全掌控並且會自我進化的智能體。</strong> |
| :---: |

> **軍事未發，不厭其密。**
>
> — *資治通鑑*

<strong>由你完全掌控的智能體專案，確保資料安全。</strong>沒有雲端帳號，沒有雲端伺服器，也沒有靜默上報——WArmy 完整跑在你自己的機器上。傳輸層是後量子的：同步握手用 <strong>ML-KEM-768 / ML-DSA-65</strong>（FIPS 203/204），中繼信封是 <strong>X25519‖ML-KEM-768 混合 KEM ＋ 雙簽名</strong>，載體一律 <strong>AES-256-GCM</strong>。本地資料在你鎖定／登出時由 DataVault 以 AES-256-GCM 封存，並可按排程匯出備份。

> **臣多多而益善耳。陛下不能將兵，而善將將。**
>
> — *史記·淮陰侯列傳*

你要做的是統籌全局、指引方向；具體怎麼執行、任務怎麼分配，交給專門的智能體去策劃——他們會帶著更多智能體協同完成。讓智能體指揮智能體：拆任務、派分身、在共享看板上協同。專案級會話可以邀請多人與多智能體同處一室，讓一個真實專案由多人多智能體共同完成，免去對接與協同的混亂和煩惱。

> **存亡安危，勿求於外。**
>
> — *呂氏春秋·不苟論·自知*

有公網 IP 或身處區域網路時，<strong>SecureMesh 直連</strong>（純 PQ 握手、名冊校驗、防重放）直接承載多人協作，不需中間人。內建 <strong>WEB 操控頁面</strong>：隨時随地，在任何手機瀏覽器裡與你的智能體保持聯繫。

> **陰養死士三千，散在人間；至是一朝而集，眾莫知所出也。**
>
> — *晉書·景帝紀*

可以加入 <strong>DHT 網絡</strong>（Kademlia 風格、記錄簽名＋加密、防回滾、限速），以指紋發現彼此；直連不通時，使用自建或第三方的<strong>中繼（[FWArmy](https://github.com/Pondsi/FWArmy)）</strong>通訊——端到端加密信封，中繼無法解讀。專案內建多個公益性中繼，開箱即用；我們鼓勵公開公益性的 FWArmy 憑證以及 F 中繼憑證（用於 FWArmy 間組網），組成真正去中心化、全民可用的基礎網絡。

> **君不密則失臣，臣不密則失身，幾事不密則害成——是以君子慎密而不出也。**
>
> — *周易·繫辭上*

多層分級保密系統，確保智能體不會在多人會話中洩露秘密：知識分<strong>三層</strong>，內容敏感度決定下限、取更嚴者。多人會話裡，智能體洩露不了它本就無權讀取的東西。會話還可以在<strong>容器</strong>內運行，與主機隔離。

> **日知其所亡，月無忘其所能。**
>
> — *論語·子張*

沒有壓縮上下文操作的記憶系統：舊事不會被悄悄揉碎丟棄。該沉澱的自動沉澱；你快要用到的，它提前喚醒；哪怕只有一絲線索，也能一路找回原話與出處。知道得再多也找得到——支援千萬級知識庫，不會因資料變大而崩壞。一句話：記憶與你一同生長，只帶相關的進對話，從不丟掉來處。

世界座標系統——<strong>懵懂</strong>：以智能體自身為原點，把所有遇見的事物都放入其中，讓智能體理解事物之間的關聯性。隨著你的使用，懵懂將逐漸壯大，讓智能體擁有自己的世界觀。

<strong>預測／品質／行為／世界座標等，都有各自的自我進化系統，在空閒時不斷自我改進，並以 Pareto／單調棘輪<strong>確保已度量指標不退化</strong>。</strong>

> **言，心聲也；書，心畫也。**
>
> — *法言·問神*

自有<strong>迪文系統</strong>：一套機器可校驗的概念座標系統，用於智能體之間通訊、宿主內部通訊與事實確定類資訊。<strong>零漂移</strong>（同一份事實永遠渲染成同一串字——跨輪次、跨模型不變）、<strong>零丟失</strong>（原文恆在，隨時可回看）、<strong>省 token</strong>（實測結構化引用 −73.9%、by id −84.5%）。你讀到的仍是自然語言，機器讀到的仍然精確。

> **自作主宰。萬物皆備於我，有何欠闕？**
>
> — *陸九淵集·語錄下*

專案本身開源（原始碼公開），採 <strong>Pondsi 署名授權</strong>：署名中須包含 <strong>Pondsi</strong>（添加 Pondsi 署名即可，允許同時標註其他署名／貢獻者，不是只能寫 Pondsi）——原版、改版、程式碼片段，自用或分發皆可。擴展性同樣開放：可安裝<strong>外掛、技能、MCP</strong>，也可以自行改造介面與功能。這就是你的軍團——你應對此負責，讓它變得更好。

#### 功能簡介

[開發理念](./开发理念.md)

（待補）

#### 致謝

WArmy stands on open-source work. Resolved dependency versions are listed in `pnpm-lock.yaml`; package manifests and bundled upstream notices identify their licenses.

**Bundled runtime & UI**

- **DeepSeek Harness (dsh)** — MIT — <https://github.com/deepseek-ai/deepseek-harness> — the agent harness WArmy builds on: bundled runtime + plugin-first compatibility. Companions: **@nanmicoder/dsh-agent-teams** — <https://www.npmjs.com/package/@nanmicoder/dsh-agent-teams>; **node-pty** — MIT — <https://github.com/microsoft/node-pty>; **koffi** — MIT — <https://github.com/Koromix/koffi>; **protobufjs** — BSD-3-Clause — <https://github.com/protobufjs/protobuf.js>; **@google/genai** — Apache-2.0 — <https://github.com/googleapis/js-genai>.
- **Electron** — MIT — <https://github.com/electron/electron>; **Chromium** — BSD-3-Clause — <https://github.com/chromium/chromium>; **Node.js** — MIT — <https://github.com/nodejs/node> — desktop shell and runtime (a bundled `node.exe` runs the memory service in its own process).
- **SQLite** — Public Domain — <https://www.sqlite.org/>; **better-sqlite3** — MIT — <https://github.com/WiseLibs/better-sqlite3>; **better-sqlite3-multiple-ciphers** — MIT — <https://github.com/m4heshd/better-sqlite3-multiple-ciphers>; **SQLCipher** — BSD-style — <https://github.com/sqlcipher/sqlcipher>; **bindings** — MIT — <https://github.com/TooTallNate/node-bindings>; **file-uri-to-path** — MIT — <https://github.com/TooTallNate/file-uri-to-path> — the memory store (FTS5 + optional encryption, subprocess only).
- **Diwen** — CC BY 4.0 — by Pondsi, <https://github.com/Pondsi/Diwen> — concept-coordinate layer used across tool results, task state, memory gates, KB entries, summaries, profiles and the deterministic sidecar. The upstream LICENSE is included unchanged. Mechanical mapping is not semantic approval; uncertain content stays as the original text.
- **ONNX Runtime Web** — MIT — <https://github.com/microsoft/onnxruntime> — local embeddings behind every recall (WASM SIMD/WebGPU).
- **three.js** — MIT — <https://github.com/mrdoob/three.js>; **@pixiv/three-vrm** — MIT — <https://github.com/pixiv/three-vrm> — 3D/VRM rendering for the desktop companion (license text bundled beside the vendor bundle).
- **sherpa-onnx / sherpa-onnx-node** — Apache-2.0 — <https://github.com/k2-fsa/sherpa-onnx> — local speech (subprocess only).
- **hash-wasm** — MIT — <https://github.com/Daninet/hash-wasm> — argon2id/hashing in pure WASM (identity & keys).
- **franc-all** — MIT — <https://github.com/wooorm/franc> — language detection for the AI output-language guard (with **trigram-utils**, **collapse-white-space**, **n-gram**, all MIT).
- **DuckDB** — MIT — <https://github.com/duckdb/duckdb> + **@duckdb/node-api** — MIT — <https://github.com/duckdb/duckdb-node-neo> — optional local analytics (subprocess only).
- **qrcode-generator** — MIT — © Kazuhiko Arase — <https://github.com/kazuhikoarase/qrcode-generator>; **jsQR** — Apache-2.0 — <https://github.com/cozmo/jsQR> — QR encode/decode for pairing.

**Companion projects**

- **FWArmy** — <https://github.com/Pondsi/FWArmy> — the companion relay service station for WArmy: deploy a voluntary public relay site for the community, or run a private one for your own team. It pairs with WArmy's optional relay networking when direct connections aren't possible.

**Build & installer**

- **TypeScript** — Apache-2.0 — <https://github.com/microsoft/TypeScript>; **pnpm** — MIT — <https://github.com/pnpm/pnpm>; **electron-builder** — MIT — <https://github.com/electron-userland/electron-builder>; **esbuild** — MIT — <https://github.com/evanw/esbuild>; **NSIS** — zlib/libpng-style — <https://nsis.sourceforge.io/>.

**On-demand subprocess tools** (downloaded/installed only with consent, hash-pinned)

- **whisper.cpp** — MIT — <https://github.com/ggml-org/whisper.cpp>; **TripoSR** — MIT — <https://github.com/VAST-AI-Research/TripoSR> on **PyTorch** — BSD-3-Clause — <https://github.com/pytorch/pytorch> under **Python** — PSF — <https://www.python.org/>, weights from **Hugging Face** — <https://huggingface.co/>; **Docling** — MIT — <https://github.com/docling-project/docling>; **Tree-sitter / web-tree-sitter** — MIT — <https://github.com/tree-sitter/tree-sitter>.

**Protocols & optional external services** (own licenses/terms)

- **A2UI** — Apache-2.0 — <https://github.com/a2ui-project/a2ui> — official `@a2ui/agent`, `@a2ui/lit` and `@a2ui/web_core` packages power the optional interactive reply layer.
- **Model Context Protocol** — <https://modelcontextprotocol.io/> (bundled mcp-bridge implements the stdio JSON-RPC contract); **Ollama** — MIT — <https://github.com/ollama/ollama>; **ComfyUI** — GPL-3.0 — <https://github.com/comfyanonymous/ComfyUI>; **LibreOffice** — MPL-2.0 — <https://www.libreoffice.org/>; **WPS / Office** — proprietary — <https://www.wps.com/>.
- Every other dependency retains its own copyright/license; keep upstream notices when redistributing.

**无限牛马** is the Chinese name. The pixel ox is the mascot. The work is the point.

#### 贊助支持

[SPONSORS.md](./SPONSORS.md) — 支持本專案的連結。

#### 文件與授權

- [说明.md](./说明.md) — 完整中文說明書
- [LICENSE](./LICENSE) — Pondsi 署名授權
- [Issues](https://github.com/Pondsi/WArmy/issues) — 報障與需求

---

<a id="ar"></a>

## العربية

### WArmy = فيالق الكادحين (Workhorse Army). جيشٌ يخصّك أنت.

| <strong>وكيلٌ تتحكّم به بالكامل — ويتطوّر من تلقاء نفسه.</strong> |
| :---: |

> **قبل أن تسير الجيوش، لا يُبالغ في الكتمان أبدًا.**
>
> — *تسي تونغ جيان · المرآة الشاملة للحكم*

<strong>مشروعُ وكلاء تتحكّم فيه بالكامل، ومصمَّمٌ ليحفظ بياناتك.</strong> لا حساب سحابي، ولا خادم سحابي، ولا إبلاغ صامت — يعمل WArmy كلّه على جهازك أنت. طبقة النقل ما بعد كمّية: مصافحة المزامنة <strong>ML-KEM-768 / ML-DSA-65</strong> (FIPS 203/204)، ومغلفات الترحيل هجينةُ <strong>X25519‖ML-KEM-768</strong> بتوقيعٍ مزدوج، والحمولة كلّها <strong>AES-256-GCM</strong>. وبياناتك المحلية يُحكم ختمها بـ AES-256-GCM عبر DataVault عند القفل أو الخروج، ويمكن تصديرها ونسخها وفق جدول.

> **كلّما كثروا كان ذلك خيرًا؛ فأنت لا تسوق الجنود، بل تسوق من يسوقهم.**
>
> — *شي جي · سيرة مركيز هواي ين*

أنت تمسك الصورة كلّها وترسم الاتجاه؛ أمّا كيف يُنفَّذ العمل وكيف تُوزَّع المهامّ، فيتولّاه وكلاءُ مختصّون يخطّطون له ويقودون وكلاءَ أكثر لإنجازه معًا. دَعِ الوكلاءَ يقودون الوكلاء: يقسّمون المهمّة، ويُرسلون فروعًا، ويتنسّقون على لوحة مشتركة. وغرفة المشروع تدعو عدّة بشرٍ وعدّة وكلاء إلى مجلسٍ واحد، فيُنجَز المشروعُ الحقيقيُّ بأيادٍ كثيرة وعقولٍ كثيرة معًا — بلا اضطراب التسليم ولا عناء التنسيق.

> **البقاء والفناء، والأمن والخطر: لا تطلبها من خارج نفسك.**
>
> — *لوشي تشونكيو · في معرفة النفس*

مع IP عامٍّ أو داخل شبكة محلية، تتولّى <strong>اتصالات SecureMesh المباشرة</strong> (مصافحةٌ ما بعد كمّية خالصة، تحقّقٌ من القائمة، حمايةٌ من إعادة الإرسال) حملَ التعاون الجماعيّ بلا وسيط. وصفحةُ تحكّم ويب مدمجة تُبقيك على صلةٍ بوكلائك في كلّ وقت، من أيّ متصفّح هاتف.

> **ربّى سرًّا ثلاثةَ آلاف رجلٍ بايعوا الموت، مشتّتين بين الناس؛ فلمّا اجتمعوا في صباحٍ واحد، لم يعلم أحدٌ من أين خرجوا.**
>
> — *كتاب جين · حوليات الإمبراطور جينغ*

يمكنك الانضمام إلى <strong>شبكة DHT</strong> (بطراز Kademlia، سجلّاتٌ موقّعة ومشفّرة، عصيّةٌ على الارتداد، محدودةُ المعدّل) واكتشاف بعضكم بالبصمة؛ فإذا تعذّر الطريق المباشر، تواصلوا عبر مُرحِّلٍ خاصٍّ بكم أو تابعٍ لغيركم ([FWArmy](https://github.com/Pondsi/FWArmy)) — مغلفاتٌ مشفّرة من الطرف إلى الطرف لا يقدر المُرحِّل على تفسيرها. ومحطّاتٌ عدّة للنفع العام مدمجةٌ تعمل من أول لحظة؛ ونشجّع نشرَ بيانات FWArmy التطوعية وبيانات مُرحِّلات F (للتشبيك بين محطات FWArmy) لتتشكّل شبكةٌ أساسيةٌ لامركزيةٌ حقًّا متاحةٌ للجميع.

> **من لم يكتم سرّه من الحكّام أضاع وزراءه، ومن لم يكتمه من الوزراء أضاع نفسه، وأمرٌ لم يُكتم ينتهي إلى الضرر؛ لذا كان الشريف حذرًا لا يُفشي.**
>
> — *تشو يي · شرح شي سي (كتاب التغييرات)*

نظامُ سرّيةٍ متدرّج الطبقات يضمن ألّا يُسرّب أيُّ وكيلٍ أسرارًا في جلسةٍ جماعية: المعرفة مقسّمة إلى <strong>ثلاث طبقات</strong>، وحساسيةُ المحتوى تحدّد الحدّ الأدنى فتغلظُ الطبقةُ الأشدّ. وفي مجلسٍ كثيرِ الناس لا يُذيع الوكيلُ ما لم يكن له حقٌّ في قراءته أصلًا. ويمكن للجلسات أن تعمل داخل <strong>حاوية</strong> معزولةٍ عن المضيف.

> **اعرف كلَّ يومٍ ما تجهله، ولا تنسَ كلَّ شهرٍ ما تُحسنه.**
>
> — *لون يو · تشانغ (المحاورات)*

نظامُ ذاكرةٍ لا يحتاج إلى ضغط السياق: لا يُعصر القديمُ ويُرمى في صمت. ما يهمّ يترسّب من تلقاء نفسه؛ وما ستحتاج إليه يُوقَظ قبل أن تسأل؛ ومن أدنى إشارة يتتبّع الطريق حتى الكلام الأصليّ ومصدره. يبقى قابلًا للإيجاد مهما اتّسع ما تعرف — تدعم قواعدَ معرفةٍ بعشرات الملايين — ولا ينكسر مع نموّ البيانات. بكلمة: ذاكرةٌ تنمو معك، لا تُدخل الحوارَ إلا ما يلزم، ولا تُضيع أبدًا من أين جاءت الأمور.

إحداثيات العالم — <strong>مِنگ‌دون</strong>: الوكيلُ نفسُه هو المركز، وكلُّ ما يلقاه يُوضَع فيه، فيُدرك كيف تتّصل الأشياء بعضها ببعض. ومع استعمالك ينمو مِنگ‌دون، حتى يصير للوكيل رؤيتُه الخاصّة للعالم.

<strong>التنبّؤ والجودة والسلوك وإحداثيات العالم وغيرها — لكلٍّ منها نظامُ تطوّرٍ ذاتيٍّ خاصّ يتحسّن بلا انقطاع في أوقات الفراغ، بمزالقَ باريتيّةٍ/أحاديّة تكفل ألّا تتراجع المقاييسُ المرصودة.</strong>

> **الكلامُ صوتُ القلب، والكتابةُ رسمُ القلب.**
>
> — *فايان · السؤال عن الروح*

<strong>ديون</strong> نظامُنا الخاص: منظومةُ إحداثياتٍ مفهومية قابلةٌ للتحقّق الآليّ، تُستعمل في اتصال الوكلاء فيما بينهم، وفي اتصال المضيف الداخليّ، وفي المعلومات القطعيّة. <strong>صفرُ انحراف</strong> (الحقيقة الواحدة تُصاغ دائمًا في السلسلة ذاتها — عبر الأدوار وعبر النماذج)، و<strong>صفرُ فقدان</strong> (النصّ الأصليّ باقٍ أبدًا يُقرأ متى شئت)، و<strong>توفيرٌ حقيقيّ للرموز</strong> (قياسًا: −73.9% للمراجع البنيوية، و−84.5% بالمعرّف). فما تقرؤه أنت يبقى لغةً طبيعية، وما تقرؤه الآلات يبقى دقيقًا.

> **كُن سيّدَ نفسك؛ فكلُّ شيءٍ موفورٌ فيّ، فأيَّ نقصٍ أخشى؟**
>
> — *لو جيو يوان · الأقوال المأثورة، ج35*

المشروع نفسُه مفتوح المصدر (كودُه منشور) تحت <strong>ترخيص Pondsi بالإسناد</strong>: يجب أن يتضمّن الإسنادُ ذِكرَ <strong>Pondsi</strong> (أضف اسم Pondsi إلى النسب؛ ويجوز ذكر أسماء أخرى إلى جانبه، فلا يلزم أن يكون Pondsi وحده) — الأصلَ والمعدَّلَ والمقتطفَ، للاستعمال الشخصيّ أو للتوزيع. والتوسعةُ مفتوحةٌ بالقدْر ذاته: ثبّت <strong>الإضافات والمهارات وخوادم MCP</strong>، وأعد تشكيل الواجهة والوظائف بنفسك. هذا الفيلقُ لك — وأنت المسؤول عنه، وعن أن تجعله أحسن.

#### نظرة عامة على الميزات

[فلسفة التطوير](./开发理念.md)

(ستُضاف لاحقًا)

#### شكر وتقدير

WArmy stands on open-source work. Resolved dependency versions are listed in `pnpm-lock.yaml`; package manifests and bundled upstream notices identify their licenses.

**Bundled runtime & UI**

- **DeepSeek Harness (dsh)** — MIT — <https://github.com/deepseek-ai/deepseek-harness> — the agent harness WArmy builds on: bundled runtime + plugin-first compatibility. Companions: **@nanmicoder/dsh-agent-teams** — <https://www.npmjs.com/package/@nanmicoder/dsh-agent-teams>; **node-pty** — MIT — <https://github.com/microsoft/node-pty>; **koffi** — MIT — <https://github.com/Koromix/koffi>; **protobufjs** — BSD-3-Clause — <https://github.com/protobufjs/protobuf.js>; **@google/genai** — Apache-2.0 — <https://github.com/googleapis/js-genai>.
- **Electron** — MIT — <https://github.com/electron/electron>; **Chromium** — BSD-3-Clause — <https://github.com/chromium/chromium>; **Node.js** — MIT — <https://github.com/nodejs/node> — desktop shell and runtime (a bundled `node.exe` runs the memory service in its own process).
- **SQLite** — Public Domain — <https://www.sqlite.org/>; **better-sqlite3** — MIT — <https://github.com/WiseLibs/better-sqlite3>; **better-sqlite3-multiple-ciphers** — MIT — <https://github.com/m4heshd/better-sqlite3-multiple-ciphers>; **SQLCipher** — BSD-style — <https://github.com/sqlcipher/sqlcipher>; **bindings** — MIT — <https://github.com/TooTallNate/node-bindings>; **file-uri-to-path** — MIT — <https://github.com/TooTallNate/file-uri-to-path> — the memory store (FTS5 + optional encryption, subprocess only).
- **Diwen** — CC BY 4.0 — by Pondsi, <https://github.com/Pondsi/Diwen> — concept-coordinate layer used across tool results, task state, memory gates, KB entries, summaries, profiles and the deterministic sidecar. The upstream LICENSE is included unchanged. Mechanical mapping is not semantic approval; uncertain content stays as the original text.
- **ONNX Runtime Web** — MIT — <https://github.com/microsoft/onnxruntime> — local embeddings behind every recall (WASM SIMD/WebGPU).
- **three.js** — MIT — <https://github.com/mrdoob/three.js>; **@pixiv/three-vrm** — MIT — <https://github.com/pixiv/three-vrm> — 3D/VRM rendering for the desktop companion (license text bundled beside the vendor bundle).
- **sherpa-onnx / sherpa-onnx-node** — Apache-2.0 — <https://github.com/k2-fsa/sherpa-onnx> — local speech (subprocess only).
- **hash-wasm** — MIT — <https://github.com/Daninet/hash-wasm> — argon2id/hashing in pure WASM (identity & keys).
- **franc-all** — MIT — <https://github.com/wooorm/franc> — language detection for the AI output-language guard (with **trigram-utils**, **collapse-white-space**, **n-gram**, all MIT).
- **DuckDB** — MIT — <https://github.com/duckdb/duckdb> + **@duckdb/node-api** — MIT — <https://github.com/duckdb/duckdb-node-neo> — optional local analytics (subprocess only).
- **qrcode-generator** — MIT — © Kazuhiko Arase — <https://github.com/kazuhikoarase/qrcode-generator>; **jsQR** — Apache-2.0 — <https://github.com/cozmo/jsQR> — QR encode/decode for pairing.

**Companion projects**

- **FWArmy** — <https://github.com/Pondsi/FWArmy> — the companion relay service station for WArmy: deploy a voluntary public relay site for the community, or run a private one for your own team. It pairs with WArmy's optional relay networking when direct connections aren't possible.

**Build & installer**

- **TypeScript** — Apache-2.0 — <https://github.com/microsoft/TypeScript>; **pnpm** — MIT — <https://github.com/pnpm/pnpm>; **electron-builder** — MIT — <https://github.com/electron-userland/electron-builder>; **esbuild** — MIT — <https://github.com/evanw/esbuild>; **NSIS** — zlib/libpng-style — <https://nsis.sourceforge.io/>.

**On-demand subprocess tools** (downloaded/installed only with consent, hash-pinned)

- **whisper.cpp** — MIT — <https://github.com/ggml-org/whisper.cpp>; **TripoSR** — MIT — <https://github.com/VAST-AI-Research/TripoSR> on **PyTorch** — BSD-3-Clause — <https://github.com/pytorch/pytorch> under **Python** — PSF — <https://www.python.org/>, weights from **Hugging Face** — <https://huggingface.co/>; **Docling** — MIT — <https://github.com/docling-project/docling>; **Tree-sitter / web-tree-sitter** — MIT — <https://github.com/tree-sitter/tree-sitter>.

**Protocols & optional external services** (own licenses/terms)

- **A2UI** — Apache-2.0 — <https://github.com/a2ui-project/a2ui> — official `@a2ui/agent`, `@a2ui/lit` and `@a2ui/web_core` packages power the optional interactive reply layer.
- **Model Context Protocol** — <https://modelcontextprotocol.io/> (bundled mcp-bridge implements the stdio JSON-RPC contract); **Ollama** — MIT — <https://github.com/ollama/ollama>; **ComfyUI** — GPL-3.0 — <https://github.com/comfyanonymous/ComfyUI>; **LibreOffice** — MPL-2.0 — <https://www.libreoffice.org/>; **WPS / Office** — proprietary — <https://www.wps.com/>.
- Every other dependency retains its own copyright/license; keep upstream notices when redistributing.

**无限牛马** is the Chinese name. The pixel ox is the mascot. The work is the point.

#### الرعاية والدعم

[SPONSORS.md](./SPONSORS.md) — رابط دعم هذا المشروع.

#### الوثائق والترخيص

- [说明.md](./说明.md) — الدليل الصيني الكامل
- [LICENSE](./LICENSE) — ترخيص Pondsi بالإسناد
- [Issues](https://github.com/Pondsi/WArmy/issues) — البلاغات والطلبات

---

<a id="pl"></a>

## Polski

### WArmy = Armia wołów roboczych (Workhorse Army). Armia, która jest Twoja.

| <strong>Agent w pełni pod Twoją kontrolą — i który sam się rozwija.</strong> |
| :---: |

> **Zanim wojska wyruszą, tajemnicy nigdy za wiele.**
>
> — *Zizhi Tongjian · Wszechstronne zwierciadło wspomagające rządy*

<strong>Projekt agentowy w pełni pod Twoją kontrolą, stworzony po to, by chronić Twoje dane.</strong> Bez konta w chmurze, bez serwera w chmurze, bez cichego raportowania — WArmy działa w całości na Twojej maszynie. Warstwa transportowa jest postkwantowa: uścisk synchronizacji używa <strong>ML-KEM-768 / ML-DSA-65</strong> (FIPS 203/204), koperty przekazu to hybryda <strong>X25519‖ML-KEM-768</strong> z podwójnym podpisem, a każdy ładunek to <strong>AES-256-GCM</strong>. Dane lokalne są pieczętowane AES-256-GCM przez DataVault przy zablokowaniu lub wylogowaniu i mogą być eksportowane oraz kopiowane wg harmonogramu.

> **Im więcej, tym lepiej. Nie prowadzisz żołnierzy — prowadzisz tych, którzy prowadzą.**
>
> — *Shiji · Żywot markiza Huaiyin*

Ty trzymasz całość obrazu i wyznaczasz kierunek; jak wykonać i jak rozdzielić zadania, planują wyspecjalizowani agenci — prowadzą oni kolejnych agentów do wspólnego zakończenia. Niech agenci dowodzą agentami: dzielą zadanie, wysyłają podagentów, koordynują się na wspólnej tablicy. Sesja projektowa może zaprosić wiele osób i wielu agentów do jednego pokoju, więc prawdziwy projekt kończą wspólnie liczni ludzie i liczni agenci — bez chaosu i tarć przy przekazywaniu.

> **Przetrwania i zguby, bezpieczeństwa i niebezpieczeństwa nie szukaj poza sobą.**
>
> — *Lüshi Chunqiu · O poznaniu samego siebie*

Przy publicznym IP lub w LAN <strong>bezpośrednie połączenia SecureMesh</strong> (czysto postkwantowy uścisk, kontrola listy, ochrona przed powtórką) niosą współpracę wielu osób bez pośrednika. A wbudowana <strong>strona sterowania web</strong> utrzymuje kontakt z Twoimi agentami zawsze i wszędzie, z dowolnej przeglądarki telefonu.

> **Potajemnie chował trzy tysiące zaprzysiężonych śmierci, rozproszonych w tłumie; pewnego poranka zebrali się i nikt nie wiedział, skąd wyszli.**
>
> — *Księga Jin · Roczniki cesarza Jinga*

Możesz dołączyć do <strong>sieci DHT</strong> (styl Kademlii, rekordy podpisane i szyfrowane, odporne na cofanie, z limitem tempa) i odnajdywać się po odcisku; gdy droga bezpośrednia zawiedzie, rozmawiajcie przez własną lub cudzą <strong>stację przekaźnikową ([FWArmy](https://github.com/Pondsi/FWArmy))</strong> — koperty szyfrowane end-to-end, których przekaźnik nie potrafi odczytać. Kilka przekaźników dobra publicznego jest wbudowanych i działa od razu; zachęcamy do publikowania dobrowolnych poświadczeń FWArmy oraz poświadczeń przekaźników F (do łączenia FWArmy między sobą), aby powstała prawdziwie zdecentralizowana, powszechnie dostępna sieć podstawowa.

> **Władca, który nie dochowa tajemnicy, traci ministrów; minister, który jej nie dochowa, traci samego siebie; sprawa niedochowana kończy się szkodą. Dlatego szlachetny jest ostrożny i nie rozgłasza.**
>
> — *Zhouyi · Xici I (Księga Przemian)*

Wielowarstwowy, stopniowany system tajemnicy sprawia, że agent nie wypuści sekretów w sesji wieloosobowej: wiedza dzieli się na <strong>trzy warstwy</strong>, wrażliwość treści wyznacza minimum i wygrywa warstwa surowsza. W pokoju pełnym ludzi agent nie odda tego, czego nigdy nie miał prawa czytać. Sesje mogą też działać w <strong>kontenerze</strong>, odizolowane od hosta.

> **Każdego dnia ucz się tego, czego jeszcze nie wiesz; każdego miesiąca nie zapominaj tego, co już umiesz.**
>
> — *Lunyu · Zizhang (Dialogi)*

System pamięci, który nie potrzebuje kompresji kontekstu: nic starego nie jest po cichu wyciskane ani wyrzucane. Co ważne, osiada samo; to, czego zaraz potrzebujesz, budzi się wcześniej; a z najdrobniejszej wskazówki docierasz z powrotem do pierwotnych słów i ich źródła. Pozostaje odnajdywalny, choćbyś wiedział coraz więcej — obsługuje bazy wiedzy liczone w dziesiątkach milionów — i nie załamuje się, gdy danych przybywa. Jednym zdaniem: pamięć, która rośnie razem z Tobą, wnosi do rozmowy tylko to, co istotne, i nigdy nie gubi pochodzenia rzeczy.

Współrzędne świata — <strong>Mengdong</strong>: z samym agentem jako początkiem układu, wszystko, co napotyka, trafia do środka, dzięki czemu rozumie powiązania między rzeczami. W miarę używania Mengdong rośnie, aż agent zyska własny światopogląd.

<strong>Przewidywanie, jakość, zachowanie, współrzędne świata i inne — każdy obszar ma własny system samoewolucji, doskonalący się bez przerwy w bezczynności, z zapadkami Pareto/monotonicznymi gwarantującymi, że mierzone wskaźniki nigdy się nie cofają.</strong>

> **Mowa jest głosem serca, pismo jego obrazem.**
>
> — *Fayan · Pytając o ducha*

Nasz własny system <strong>Diwen</strong>: maszynowo weryfikowalny układ współrzędnych pojęć dla komunikacji agent–agent, komunikacji wewnętrznej hosta i informacji faktograficznych. <strong>Zero dryfu</strong> (ten sam fakt zawsze renderuje się do tego samego ciągu — między turami i między modelami), <strong>zero strat</strong> (oryginał zawsze pozostaje, do odczytania w każdej chwili) i realna <strong>oszczędność tokenów</strong> (zmierzone −73,9% dla odniesień strukturalnych, −84,5% po id). To, co czytasz Ty, pozostaje językiem naturalnym; to, co czytają maszyny, pozostaje dokładne.

> **Bądź własnym panem. Wszystko jest już we mnie gotowe — czegóż miałoby brakować?**
>
> — *Lu Jiuyuan · Zapisane słowa, t. 35*

Sam projekt jest otwarty (kod źródłowy publiczny) na <strong>licencji Pondsi Attribution</strong>: w zaznaczeniu autorstwa musi znaleźć się <strong>Pondsi</strong> — dodaj nazwę Pondsi do oznaczeń autorstwa; obok niej mogą występować inne osoby i podziękowania (nie musi być to wyłącznie Pondsi) — oryginał, wersje zmodyfikowane i fragmenty, do użytku własnego i do rozpowszechniania. Rozszerzalność jest równie otwarta: instaluj <strong>wtyczki, umiejętności i serwery MCP</strong> oraz samodzielnie przekształcaj interfejs i funkcje. Ta legia jest Twoja — jesteś za nią odpowiedzialny i za to, by stawała się lepsza.

#### Przegląd funkcji

[Filozofia rozwoju](./开发理念.md)

(do dodania później)

#### Podziękowania

WArmy stands on open-source work. Resolved dependency versions are listed in `pnpm-lock.yaml`; package manifests and bundled upstream notices identify their licenses.

**Bundled runtime & UI**

- **DeepSeek Harness (dsh)** — MIT — <https://github.com/deepseek-ai/deepseek-harness> — the agent harness WArmy builds on: bundled runtime + plugin-first compatibility. Companions: **@nanmicoder/dsh-agent-teams** — <https://www.npmjs.com/package/@nanmicoder/dsh-agent-teams>; **node-pty** — MIT — <https://github.com/microsoft/node-pty>; **koffi** — MIT — <https://github.com/Koromix/koffi>; **protobufjs** — BSD-3-Clause — <https://github.com/protobufjs/protobuf.js>; **@google/genai** — Apache-2.0 — <https://github.com/googleapis/js-genai>.
- **Electron** — MIT — <https://github.com/electron/electron>; **Chromium** — BSD-3-Clause — <https://github.com/chromium/chromium>; **Node.js** — MIT — <https://github.com/nodejs/node> — desktop shell and runtime (a bundled `node.exe` runs the memory service in its own process).
- **SQLite** — Public Domain — <https://www.sqlite.org/>; **better-sqlite3** — MIT — <https://github.com/WiseLibs/better-sqlite3>; **better-sqlite3-multiple-ciphers** — MIT — <https://github.com/m4heshd/better-sqlite3-multiple-ciphers>; **SQLCipher** — BSD-style — <https://github.com/sqlcipher/sqlcipher>; **bindings** — MIT — <https://github.com/TooTallNate/node-bindings>; **file-uri-to-path** — MIT — <https://github.com/TooTallNate/file-uri-to-path> — the memory store (FTS5 + optional encryption, subprocess only).
- **Diwen** — CC BY 4.0 — by Pondsi, <https://github.com/Pondsi/Diwen> — concept-coordinate layer used across tool results, task state, memory gates, KB entries, summaries, profiles and the deterministic sidecar. The upstream LICENSE is included unchanged. Mechanical mapping is not semantic approval; uncertain content stays as the original text.
- **ONNX Runtime Web** — MIT — <https://github.com/microsoft/onnxruntime> — local embeddings behind every recall (WASM SIMD/WebGPU).
- **three.js** — MIT — <https://github.com/mrdoob/three.js>; **@pixiv/three-vrm** — MIT — <https://github.com/pixiv/three-vrm> — 3D/VRM rendering for the desktop companion (license text bundled beside the vendor bundle).
- **sherpa-onnx / sherpa-onnx-node** — Apache-2.0 — <https://github.com/k2-fsa/sherpa-onnx> — local speech (subprocess only).
- **hash-wasm** — MIT — <https://github.com/Daninet/hash-wasm> — argon2id/hashing in pure WASM (identity & keys).
- **franc-all** — MIT — <https://github.com/wooorm/franc> — language detection for the AI output-language guard (with **trigram-utils**, **collapse-white-space**, **n-gram**, all MIT).
- **DuckDB** — MIT — <https://github.com/duckdb/duckdb> + **@duckdb/node-api** — MIT — <https://github.com/duckdb/duckdb-node-neo> — optional local analytics (subprocess only).
- **qrcode-generator** — MIT — © Kazuhiko Arase — <https://github.com/kazuhikoarase/qrcode-generator>; **jsQR** — Apache-2.0 — <https://github.com/cozmo/jsQR> — QR encode/decode for pairing.

**Companion projects**

- **FWArmy** — <https://github.com/Pondsi/FWArmy> — the companion relay service station for WArmy: deploy a voluntary public relay site for the community, or run a private one for your own team. It pairs with WArmy's optional relay networking when direct connections aren't possible.

**Build & installer**

- **TypeScript** — Apache-2.0 — <https://github.com/microsoft/TypeScript>; **pnpm** — MIT — <https://github.com/pnpm/pnpm>; **electron-builder** — MIT — <https://github.com/electron-userland/electron-builder>; **esbuild** — MIT — <https://github.com/evanw/esbuild>; **NSIS** — zlib/libpng-style — <https://nsis.sourceforge.io/>.

**On-demand subprocess tools** (downloaded/installed only with consent, hash-pinned)

- **whisper.cpp** — MIT — <https://github.com/ggml-org/whisper.cpp>; **TripoSR** — MIT — <https://github.com/VAST-AI-Research/TripoSR> on **PyTorch** — BSD-3-Clause — <https://github.com/pytorch/pytorch> under **Python** — PSF — <https://www.python.org/>, weights from **Hugging Face** — <https://huggingface.co/>; **Docling** — MIT — <https://github.com/docling-project/docling>; **Tree-sitter / web-tree-sitter** — MIT — <https://github.com/tree-sitter/tree-sitter>.

**Protocols & optional external services** (own licenses/terms)

- **A2UI** — Apache-2.0 — <https://github.com/a2ui-project/a2ui> — official `@a2ui/agent`, `@a2ui/lit` and `@a2ui/web_core` packages power the optional interactive reply layer.
- **Model Context Protocol** — <https://modelcontextprotocol.io/> (bundled mcp-bridge implements the stdio JSON-RPC contract); **Ollama** — MIT — <https://github.com/ollama/ollama>; **ComfyUI** — GPL-3.0 — <https://github.com/comfyanonymous/ComfyUI>; **LibreOffice** — MPL-2.0 — <https://www.libreoffice.org/>; **WPS / Office** — proprietary — <https://www.wps.com/>.
- Every other dependency retains its own copyright/license; keep upstream notices when redistributing.

**无限牛马** is the Chinese name. The pixel ox is the mascot. The work is the point.

#### Wsparcie i sponsoring

[SPONSORS.md](./SPONSORS.md) — link do wsparcia tego projektu.

#### Dokumentacja i licencja

- [说明.md](./说明.md) — pełny podręcznik po chińsku
- [LICENSE](./LICENSE) — licencja Pondsi Attribution
- [Issues](https://github.com/Pondsi/WArmy/issues) — błędy i propozycje

---

<a id="fa"></a>

## فارسی

### WArmy = ارتش بارکش‌ها (Workhorse Army). سپاهی که مال توست.

| <strong>عاملی که کاملاً در کنترل توست — و خودش تکامل می‌یابد.</strong> |
| :---: |

> **پیش از آنکه سپاهیان بجنبند، رازداری هرگز زیاد نیست.**
>
> — *زیتونگ تونگ‌جیان · آیینهٔ جامع یاری به فرمانروایی*

<strong>پروژه‌ای از عامل‌ها که کاملاً در کنترل توست و برای پاسداری از داده‌هایت ساخته شده.</strong> نه حساب ابری، نه سرور ابری، نه گزارش پنهان — WArmy تماماً روی ماشین خودت اجرا می‌شود. لایهٔ انتقال پسا‌کوانتومی است: دست‌دادن همگام‌سازی با <strong>ML-KEM-768 / ML-DSA-65</strong> (FIPS 203/204)، پاکت‌های رله هیبریدی <strong>X25519‖ML-KEM-768</strong> با امضای دوگانه، و همهٔ بارها <strong>AES-256-GCM</strong>. دادهٔ محلی تو هنگام قفل یا خروج به‌وسیلهٔ DataVault با AES-256-GCM مهر می‌شود و می‌توان آن را زمان‌بندی‌شده صادر و پشتیبان گرفت.

> **هرچه بیشتر، بهتر؛ چرا که تو سرباز نمی‌رانی، بلکه رهبران را می‌رانی.**
>
> — *شی‌جی · زندگی مارکیز هوآی‌یین*

تو کل تصویر را در دست داری و جهت را تعیین می‌کنی؛ اینکه کار چگونه اجرا شود و وظیفه‌ها چگونه بخش شوند، با عامل‌های تخصصی است — آنان طرح می‌ریزند و عامل‌های بیشتری را به انجامِ مشترک می‌برند. بگذار عامل‌ها فرماندهِ عامل‌ها باشند: کار را بخش کنند، زیرعامل بفرستند، و روی تخته‌ای مشترک هماهنگ شوند. نشستِ پروژه چند انسان و چند عامل را به یک اتاق می‌خواند تا پروژه‌ای واقعی را مردم و عاملانِ بسیار با هم به پایان برند — بی‌آشوبِ تحویل و بی‌رنجِ هماهنگی.

> **ماندن و رفتن، ایمنی و خطر را در بیرونِ خویش مجوی.**
>
> — *لو‌شی چون‌چیو · در شناخت خویش*

با IP عمومی یا درون شبکهٔ محلی، <strong>اتصال مستقیم SecureMesh</strong> (دست‌دادن کاملاً پسا‌کوانتومی، راستی‌آزمایی فهرست، محافظت از بازپخش) همکاری چند نفره را بی‌واسطه حمل می‌کند. و صفحهٔ کنترل وبِ داخلی تو را در هر زمان، از هر مرورگرِ موبایل، به عامل‌هایت پیوسته نگه می‌دارد.

> **سه هزار مردِ پیمان‌بسته با مرگ را نهانی پرورد و میان مردم پراکند؛ بامدادی گرد آمدند و هیچ‌کس ندانست از کجا برخاسته‌اند.**
>
> — *کتاب جین · سالنامهٔ امپراتور جینگ*

می‌توانی به <strong>شبکهٔ DHT</strong> بپیوندی (به سبک Kademlia، رکوردهای امضا و رمزنگاری‌شده، بازگشت‌ناپذیر، با محدودیت نرخ) و یکدیگر را با اثرِ انگشت بیابید؛ چون راهِ مستقیم نگرفت، از <strong>ایستگاه رلهٔ ([FWArmy](https://github.com/Pondsi/FWArmy))</strong> خودی یا شخصِ ثالث سخن بگویید — پاکت‌های رمزنگاری‌شدهٔ انتها‌به‌انتها که رله نمی‌تواند تفسیرشان کند. چند ایستگاهِ عام‌المنفعه داخلی است و بی‌درنگ کار می‌کند؛ ما انتشارِ داوطلبانهٔ اعتبارنامه‌های FWArmy و اعتبارنامه‌های رلهٔ F (برای شبکه‌سازی میان FWArmyها) را تشویق می‌کنیم تا شبکه‌ای پایه، راستی نامتمرکز و همگانی پدید آید.

> **شهریاری که راز نپوشد یارانش را بازد، یاوری که راز نپوشد جان را؛ و کاری که راز نپوشد به زیان انجامد — پس بزرگ‌مرد محتاط است و نمی‌پراکند.**
>
> — *ژو‌یی · شی‌تسی یکم (کتاب تغییرات)*

سامانهٔ رازداریِ چندلایه و درجه‌بندی‌شده تضمین می‌کند که هیچ عامل در نشستِ چند نفره راز را فاش نکند: دانش به <strong>سه لایه</strong> بخش شده، حساسیتِ محتوا کف را تعیین می‌کند و لایهٔ سخت‌گیرانه‌تر می‌برد. در اتاقی پر از آدم، عامل آنچه را هرگز حقِ خواندنش را نداشت باز نمی‌گوید. نشست‌ها همچنین می‌توانند درون <strong>کانتینر</strong>، جدا از میزبان، اجرا شوند.

> **هر روز آنچه نمی‌دانی بیاموز، و هر ماه آنچه می‌توانی از یاد مبر.**
>
> — *لون‌یو · تسی‌جانگ (گفتارها)*

سامانهٔ حافظه‌ای که نیازی به فشرده‌سازی بافت ندارد: هیچ کهنه‌ای بی‌صدا فشرده و دور افکنده نمی‌شود. آنچه مهم است خودش ته‌نشین می‌شود؛ آنچه به‌زودی لازم خواهی داشت از پیش بیدار می‌شود؛ و از دورترین نشانه راه را تا سخنِ اصلی و سرچشمهٔ آن می‌پیماید. هرچه بیشتر بدانی باز هم یافتنی می‌ماند — پایگاه‌های دانشِ ده‌میلیونی را پشتیبانی می‌کند — و با رشدِ داده فرونمی‌ریزد. به یک کلام: حافظه‌ای که با تو می‌روید، تنها آنچه را لازم است به گفت‌وگو می‌آورد، و هرگز سرچشمهٔ چیزها را گم نمی‌کند.

مختصاتِ جهان — <strong>مِنگ‌دون</strong>: خودِ عامل مبدأ است و هر آنچه به آن برمی‌خورد درونش نشانده می‌شود، تا پیوندِ چیزها با یکدیگر را دریابد. با به‌کارگیریِ تو مِنگ‌دون می‌بالد، تا عامل جهان‌بینیِ خاصِ خود را بیابد.

<strong>پیش‌بینی، کیفیت، رفتار، مختصاتِ جهان و دیگر حوزه‌ها — هرکدام سامانهٔ خود‌تکاملیِ خویش را دارند که در بیکاری پیوسته بهتر می‌شود، با چرخ‌دنده‌های پارتو/یکنوا که تضمین می‌کنند شاخص‌های سنجیده هرگز پس نروند.</strong>

> **سخن آوازِ دل است و نوشتار نقشِ دل.**
>
> — *فایان · پرسش از روح*

<strong>دی‌ون</strong>، سامانهٔ خودِ ما: دستگاهِ مختصاتِ مفهومیِ ماشین‌آزما برای ارتباط عامل‌با‌عامل، ارتباطِ درونیِ میزبان و اطلاعاتِ قطعی. <strong>صفرِ رانش</strong> (یک واقعیت همیشه به یک رشته بدل می‌شود — میان نوبت‌ها و میان مدل‌ها)، <strong>صفرِ اتلاف</strong> (متنِ اصلی همیشه باقی است و هر زمان خواندنی) و <strong>صرفهٔ واقعیِ توکن</strong> (سنجیده: −۷۳٫۹٪ برای ارجاع‌های ساخت‌یافته، −۸۴٫۵٪ با شناسه). آنچه تو می‌خوانی زبانِ طبیعی می‌ماند و آنچه ماشین می‌خواند دقیق.

> **خودت سرورِ خویش باش؛ همه چیز در من فراهم است، چه کم است؟**
>
> — *لو جیویوآن · سخنان ثبت‌شده، جلد ۳۵*

خودِ پروژه متن‌باز است (کدِ منبع عمومی است) با <strong>پروانهٔ استنادی Pondsi</strong>: نسبت‌دادن باید شامل نام <strong>Pondsi</strong> باشد (نام Pondsi را اضافه کن؛ امکان درج نام‌های دیگر کنار آن هست و لازم نیست فقط Pondsi ذکر شود) — اصل، دگرگون‌شده و پاره‌نوشته، برای مصرف شخصی یا توزیع. گسترش‌پذیری نیز به همان اندازه باز است: <strong>افزونه، مهارت و سرور MCP</strong> نصب کن و رابط و کارکردها را خودت بازسازی کن. این لژیون از توست — و تو مسئول آنی، و مسئولِ بهتر کردنش.

#### نگاهی به امکانات

[فلسفهٔ توسعه](./开发理念.md)

(بعداً افزوده می‌شود)

#### سپاسگزاری

WArmy stands on open-source work. Resolved dependency versions are listed in `pnpm-lock.yaml`; package manifests and bundled upstream notices identify their licenses.

**Bundled runtime & UI**

- **DeepSeek Harness (dsh)** — MIT — <https://github.com/deepseek-ai/deepseek-harness> — the agent harness WArmy builds on: bundled runtime + plugin-first compatibility. Companions: **@nanmicoder/dsh-agent-teams** — <https://www.npmjs.com/package/@nanmicoder/dsh-agent-teams>; **node-pty** — MIT — <https://github.com/microsoft/node-pty>; **koffi** — MIT — <https://github.com/Koromix/koffi>; **protobufjs** — BSD-3-Clause — <https://github.com/protobufjs/protobuf.js>; **@google/genai** — Apache-2.0 — <https://github.com/googleapis/js-genai>.
- **Electron** — MIT — <https://github.com/electron/electron>; **Chromium** — BSD-3-Clause — <https://github.com/chromium/chromium>; **Node.js** — MIT — <https://github.com/nodejs/node> — desktop shell and runtime (a bundled `node.exe` runs the memory service in its own process).
- **SQLite** — Public Domain — <https://www.sqlite.org/>; **better-sqlite3** — MIT — <https://github.com/WiseLibs/better-sqlite3>; **better-sqlite3-multiple-ciphers** — MIT — <https://github.com/m4heshd/better-sqlite3-multiple-ciphers>; **SQLCipher** — BSD-style — <https://github.com/sqlcipher/sqlcipher>; **bindings** — MIT — <https://github.com/TooTallNate/node-bindings>; **file-uri-to-path** — MIT — <https://github.com/TooTallNate/file-uri-to-path> — the memory store (FTS5 + optional encryption, subprocess only).
- **Diwen** — CC BY 4.0 — by Pondsi, <https://github.com/Pondsi/Diwen> — concept-coordinate layer used across tool results, task state, memory gates, KB entries, summaries, profiles and the deterministic sidecar. The upstream LICENSE is included unchanged. Mechanical mapping is not semantic approval; uncertain content stays as the original text.
- **ONNX Runtime Web** — MIT — <https://github.com/microsoft/onnxruntime> — local embeddings behind every recall (WASM SIMD/WebGPU).
- **three.js** — MIT — <https://github.com/mrdoob/three.js>; **@pixiv/three-vrm** — MIT — <https://github.com/pixiv/three-vrm> — 3D/VRM rendering for the desktop companion (license text bundled beside the vendor bundle).
- **sherpa-onnx / sherpa-onnx-node** — Apache-2.0 — <https://github.com/k2-fsa/sherpa-onnx> — local speech (subprocess only).
- **hash-wasm** — MIT — <https://github.com/Daninet/hash-wasm> — argon2id/hashing in pure WASM (identity & keys).
- **franc-all** — MIT — <https://github.com/wooorm/franc> — language detection for the AI output-language guard (with **trigram-utils**, **collapse-white-space**, **n-gram**, all MIT).
- **DuckDB** — MIT — <https://github.com/duckdb/duckdb> + **@duckdb/node-api** — MIT — <https://github.com/duckdb/duckdb-node-neo> — optional local analytics (subprocess only).
- **qrcode-generator** — MIT — © Kazuhiko Arase — <https://github.com/kazuhikoarase/qrcode-generator>; **jsQR** — Apache-2.0 — <https://github.com/cozmo/jsQR> — QR encode/decode for pairing.

**Companion projects**

- **FWArmy** — <https://github.com/Pondsi/FWArmy> — the companion relay service station for WArmy: deploy a voluntary public relay site for the community, or run a private one for your own team. It pairs with WArmy's optional relay networking when direct connections aren't possible.

**Build & installer**

- **TypeScript** — Apache-2.0 — <https://github.com/microsoft/TypeScript>; **pnpm** — MIT — <https://github.com/pnpm/pnpm>; **electron-builder** — MIT — <https://github.com/electron-userland/electron-builder>; **esbuild** — MIT — <https://github.com/evanw/esbuild>; **NSIS** — zlib/libpng-style — <https://nsis.sourceforge.io/>.

**On-demand subprocess tools** (downloaded/installed only with consent, hash-pinned)

- **whisper.cpp** — MIT — <https://github.com/ggml-org/whisper.cpp>; **TripoSR** — MIT — <https://github.com/VAST-AI-Research/TripoSR> on **PyTorch** — BSD-3-Clause — <https://github.com/pytorch/pytorch> under **Python** — PSF — <https://www.python.org/>, weights from **Hugging Face** — <https://huggingface.co/>; **Docling** — MIT — <https://github.com/docling-project/docling>; **Tree-sitter / web-tree-sitter** — MIT — <https://github.com/tree-sitter/tree-sitter>.

**Protocols & optional external services** (own licenses/terms)

- **A2UI** — Apache-2.0 — <https://github.com/a2ui-project/a2ui> — official `@a2ui/agent`, `@a2ui/lit` and `@a2ui/web_core` packages power the optional interactive reply layer.
- **Model Context Protocol** — <https://modelcontextprotocol.io/> (bundled mcp-bridge implements the stdio JSON-RPC contract); **Ollama** — MIT — <https://github.com/ollama/ollama>; **ComfyUI** — GPL-3.0 — <https://github.com/comfyanonymous/ComfyUI>; **LibreOffice** — MPL-2.0 — <https://www.libreoffice.org/>; **WPS / Office** — proprietary — <https://www.wps.com/>.
- Every other dependency retains its own copyright/license; keep upstream notices when redistributing.

**无限牛马** is the Chinese name. The pixel ox is the mascot. The work is the point.

#### حمایت و پشتیبانی

[SPONSORS.md](./SPONSORS.md) — پیوند حمایت از این پروژه.

#### مستندات و پروانه

- [说明.md](./说明.md) — راهنمای کامل چینی
- [LICENSE](./LICENSE) — پروانهٔ استنادی Pondsi
- [Issues](https://github.com/Pondsi/WArmy/issues) — گزارش اشکال و درخواست

---

<a id="da"></a>

## Dansk

### WArmy = Hær af arbejdsheste (Workhorse Army). En hær, der er din.

| <strong>En agent, du fuldt ud kontrollerer — og som udvikler sig selv.</strong> |
| :---: |

> **Før hærene marcherer, er hemmeligholdelse aldrig for meget.**
>
> — *Zizhi Tongjian · Det altomfattende spejl til hjælp for styret*

<strong>Et agentprojekt, du fuldt ud kontrollerer, bygget til at passe på dine data.</strong> Ingen cloud-konto, ingen cloud-server, ingen stille rapportering — WArmy kører helt og holdent på din egen maskine. Transportlaget er postkvantisk: synk-håndtrykket bruger <strong>ML-KEM-768 / ML-DSA-65</strong> (FIPS 203/204), relækonvolutter er hybride <strong>X25519‖ML-KEM-768</strong> med dobbelt signatur, og hele lasten er <strong>AES-256-GCM</strong>. Dine lokale data forsegles med AES-256-GCM af DataVault, når du låser eller logger ud, og kan eksporteres og sikkerhedskopieres efter plan.

> **Jo flere, jo bedre. Du fører ikke soldater — du fører dem, der fører.**
>
> — *Shiji · Markisen af Huaiyins liv*

Du holder hele billedet og stikker kursen ud; hvordan der udføres, og hvordan opgaverne fordeles, planlægges af dedikerede agenter — de fører flere agenter med til at fuldføre det sammen. Lad agenter kommandere agenter: dele opgaven, udsende underagenter, koordinere på en fælles tavle. En projektøkt kan invitere flere mennesker og flere agenter ind i samme rum, så et virkeligt projekt fuldføres af mange mennesker og mange agenter sammen — uden forvirring og gnidninger ved overlevering.

> **Bestand og undergang, tryghed og fare: søg dem ikke uden for dig selv.**
>
> — *Lüshi Chunqiu · Om selvkundskab*

Med offentlig IP eller i LAN bærer <strong>direkte SecureMesh-forbindelser</strong> (rent PQ-håndtryk, listekontrol, beskyttelse mod genafspilning) samarbejde mellem flere uden mellemmand. Og en indbygget <strong>webkontrollside</strong> holder dig i kontakt med dine agenter når som helst, fra enhver telefonbrowser.

> **I hemmelighed fostrede han tre tusind mænd, svorne til døden, spredt i mængden; en morgen samledes de, og ingen vidste, hvor de var kommet fra.**
>
> — *Jins bogen · Kejser Jings annaler*

Du kan tilslutte dig <strong>DHT-nettet</strong> (Kademlia-stil, signerede og krypterede poster, rollback-sikre, rate-begrænsede) og finde hinanden via fingeraftryk; når den direkte vej slår fejl, så tal gennem jeres egen eller en tredjeparts <strong>relæstation ([FWArmy](https://github.com/Pondsi/FWArmy))</strong> — end-to-end-krypterede konvolutter, som relæet ikke kan tyde. Flere almennyttige relæer er indbygget og virker med det samme; vi opfordrer til at offentliggøre frivillige FWArmy-legitimationsoplysninger og F-relæ-legitimationsoplysninger (til netdannelse mellem FWArmy-er), så der dannes et ægte decentralt grundnet, som alle kan bruge.

> **Den hersker, der ikke tier, mister sine ministre; den minister, der ikke tier, mister sig selv; et ærinde, der ikke ties om, ender i skade. Derfor er den ædle forsigtig og taler ikke.**
>
> — *Zhouyi · Xici I (Forandringernes bog)*

Et flerlags, graderet hemmelighedssystem sikrer, at en agent ikke lækker hemmeligheder i en økt med flere mennesker: viden deles i <strong>tre lag</strong>, indholdets følsomhed sætter gulvet, og det strengeste lag vinder. I et rum med mange mennesker giver en agent ikke videre, hvad den aldrig havde ret til at læse. Økter kan også køre i en <strong>container</strong>, isoleret fra værten.

> **Lær hver dag det, du endnu ikke ved; glem hver måned ikke det, du allerede kan.**
>
> — *Lunyu · Zizhang (Samtalerne)*

Et hukommelsessystem, der ikke behøver at komprimere kontekst: intet gammelt presses stille sammen eller smides væk. Det vigtige bundfælder sig selv; det, du snart får brug for, vækkes i forvejen; og fra det svageste vink følger det sporet helt tilbage til de oprindelige ord og deres kilde. Det forbliver findeligt, uanset hvor meget du ved — vidensbaser i titals millioner understøttes — og det bryder ikke sammen, når data vokser. I én sætning: hukommelse, der vokser med dig, kun tager det relevante med ind i samtalen og mister aldrig tingenes oprindelse.

Verdenskoordinater — <strong>Mengdong</strong>: med agenten selv som udgangspunkt anbringes alt, hvad den møder, derinde, så den forstår, hvordan ting hænger sammen. Efterhånden som du bruger den, vokser Mengdong, og din agent får sit eget verdenssyn.

<strong>Forudsigelse, kvalitet, adfærd, verdenskoordinater og mere har hver sit selvudviklingssystem: de forbedres uafbrudt i tomgang, og Pareto/monotone skralder sikrer, at de målte tal aldrig går tilbage.</strong>

> **Talen er hjertets røst, skriften hjertets billede.**
>
> — *Fayan · At spørge om ånden*

Vores eget <strong>Diwen</strong>-system: et maskinverificerbart begrebskoordinatsystem til agent-til-agent-trafik, vært-intern trafik og faktainformation. <strong>Nul drift</strong> (samme faktum renderes altid til samme streng — på tværs af runder og modeller), <strong>nul tab</strong> (originalen består altid og kan læses når som helst) og reel <strong>tokenbesparelse</strong> (målt −73,9% for strukturerede referencer, −84,5% efter id). Det, du læser, forbliver naturligt sprog; det, maskiner læser, forbliver præcist.

> **Vær din egen herre. Alt er fuldbragt i mig — hvad skulle der mangle?**
>
> — *Lu Jiuyuan · Nedskrevne ord, bd. 35*

Selve projektet er open source (kildekoden er offentlig) under <strong>Pondsi Attribution-licensen</strong>: krediteringen skal omfatte <strong>Pondsi</strong> — tilføj Pondsis navn til krediteringen; andre bidragydere må gerne stå ved siden af (det behøver ikke kun at være Pondsi) — original, modificeret eller uddrag, til eget brug eller distribution. Udvidelsesmulighederne er lige så åbne: installér <strong>plugins, skills og MCP-servere</strong>, og omskab selv grænsefladen og funktionerne. Denne legion er din — du har ansvaret for den, og for at gøre den bedre.

#### Funktionsoversigt

[Udviklingsfilosofi](./开发理念.md)

(tilføjes senere)

#### Anerkendelser

WArmy stands on open-source work. Resolved dependency versions are listed in `pnpm-lock.yaml`; package manifests and bundled upstream notices identify their licenses.

**Bundled runtime & UI**

- **DeepSeek Harness (dsh)** — MIT — <https://github.com/deepseek-ai/deepseek-harness> — the agent harness WArmy builds on: bundled runtime + plugin-first compatibility. Companions: **@nanmicoder/dsh-agent-teams** — <https://www.npmjs.com/package/@nanmicoder/dsh-agent-teams>; **node-pty** — MIT — <https://github.com/microsoft/node-pty>; **koffi** — MIT — <https://github.com/Koromix/koffi>; **protobufjs** — BSD-3-Clause — <https://github.com/protobufjs/protobuf.js>; **@google/genai** — Apache-2.0 — <https://github.com/googleapis/js-genai>.
- **Electron** — MIT — <https://github.com/electron/electron>; **Chromium** — BSD-3-Clause — <https://github.com/chromium/chromium>; **Node.js** — MIT — <https://github.com/nodejs/node> — desktop shell and runtime (a bundled `node.exe` runs the memory service in its own process).
- **SQLite** — Public Domain — <https://www.sqlite.org/>; **better-sqlite3** — MIT — <https://github.com/WiseLibs/better-sqlite3>; **better-sqlite3-multiple-ciphers** — MIT — <https://github.com/m4heshd/better-sqlite3-multiple-ciphers>; **SQLCipher** — BSD-style — <https://github.com/sqlcipher/sqlcipher>; **bindings** — MIT — <https://github.com/TooTallNate/node-bindings>; **file-uri-to-path** — MIT — <https://github.com/TooTallNate/file-uri-to-path> — the memory store (FTS5 + optional encryption, subprocess only).
- **Diwen** — CC BY 4.0 — by Pondsi, <https://github.com/Pondsi/Diwen> — concept-coordinate layer used across tool results, task state, memory gates, KB entries, summaries, profiles and the deterministic sidecar. The upstream LICENSE is included unchanged. Mechanical mapping is not semantic approval; uncertain content stays as the original text.
- **ONNX Runtime Web** — MIT — <https://github.com/microsoft/onnxruntime> — local embeddings behind every recall (WASM SIMD/WebGPU).
- **three.js** — MIT — <https://github.com/mrdoob/three.js>; **@pixiv/three-vrm** — MIT — <https://github.com/pixiv/three-vrm> — 3D/VRM rendering for the desktop companion (license text bundled beside the vendor bundle).
- **sherpa-onnx / sherpa-onnx-node** — Apache-2.0 — <https://github.com/k2-fsa/sherpa-onnx> — local speech (subprocess only).
- **hash-wasm** — MIT — <https://github.com/Daninet/hash-wasm> — argon2id/hashing in pure WASM (identity & keys).
- **franc-all** — MIT — <https://github.com/wooorm/franc> — language detection for the AI output-language guard (with **trigram-utils**, **collapse-white-space**, **n-gram**, all MIT).
- **DuckDB** — MIT — <https://github.com/duckdb/duckdb> + **@duckdb/node-api** — MIT — <https://github.com/duckdb/duckdb-node-neo> — optional local analytics (subprocess only).
- **qrcode-generator** — MIT — © Kazuhiko Arase — <https://github.com/kazuhikoarase/qrcode-generator>; **jsQR** — Apache-2.0 — <https://github.com/cozmo/jsQR> — QR encode/decode for pairing.

**Companion projects**

- **FWArmy** — <https://github.com/Pondsi/FWArmy> — the companion relay service station for WArmy: deploy a voluntary public relay site for the community, or run a private one for your own team. It pairs with WArmy's optional relay networking when direct connections aren't possible.

**Build & installer**

- **TypeScript** — Apache-2.0 — <https://github.com/microsoft/TypeScript>; **pnpm** — MIT — <https://github.com/pnpm/pnpm>; **electron-builder** — MIT — <https://github.com/electron-userland/electron-builder>; **esbuild** — MIT — <https://github.com/evanw/esbuild>; **NSIS** — zlib/libpng-style — <https://nsis.sourceforge.io/>.

**On-demand subprocess tools** (downloaded/installed only with consent, hash-pinned)

- **whisper.cpp** — MIT — <https://github.com/ggml-org/whisper.cpp>; **TripoSR** — MIT — <https://github.com/VAST-AI-Research/TripoSR> on **PyTorch** — BSD-3-Clause — <https://github.com/pytorch/pytorch> under **Python** — PSF — <https://www.python.org/>, weights from **Hugging Face** — <https://huggingface.co/>; **Docling** — MIT — <https://github.com/docling-project/docling>; **Tree-sitter / web-tree-sitter** — MIT — <https://github.com/tree-sitter/tree-sitter>.

**Protocols & optional external services** (own licenses/terms)

- **A2UI** — Apache-2.0 — <https://github.com/a2ui-project/a2ui> — official `@a2ui/agent`, `@a2ui/lit` and `@a2ui/web_core` packages power the optional interactive reply layer.
- **Model Context Protocol** — <https://modelcontextprotocol.io/> (bundled mcp-bridge implements the stdio JSON-RPC contract); **Ollama** — MIT — <https://github.com/ollama/ollama>; **ComfyUI** — GPL-3.0 — <https://github.com/comfyanonymous/ComfyUI>; **LibreOffice** — MPL-2.0 — <https://www.libreoffice.org/>; **WPS / Office** — proprietary — <https://www.wps.com/>.
- Every other dependency retains its own copyright/license; keep upstream notices when redistributing.

**无限牛马** is the Chinese name. The pixel ox is the mascot. The work is the point.

#### Støtte og sponsorering

[SPONSORS.md](./SPONSORS.md) — linket til at støtte dette projekt.

#### Dokumentation og licens

- [说明.md](./说明.md) — fuld kinesisk manual
- [LICENSE](./LICENSE) — Pondsi Attribution-licens
- [Issues](https://github.com/Pondsi/WArmy/issues) — fejl og ønsker

---

<a id="de"></a>

## Deutsch

### WArmy = Arbeitstier-Armee (Workhorse Army). Eine Armee, die dir gehört.

| <strong>Ein Agent ganz in deiner Kontrolle — und einer, der sich selbst weiterentwickelt.</strong> |
| :---: |

> **Ehe die Heere marschieren, ist Geheimhaltung niemals zu viel.**
>
> — *Zizhi Tongjian · Umfassender Spiegel zur Unterstützung der Regierung*

<strong>Ein Agentenprojekt vollständig unter deiner Kontrolle, gebaut um deine Daten zu schützen.</strong> Kein Cloud-Konto, kein Cloud-Server, keine stille Meldung — WArmy läuft vollständig auf deiner eigenen Maschine. Die Transportschicht ist postquanten: der Sync-Handshake nutzt <strong>ML-KEM-768 / ML-DSA-65</strong> (FIPS 203/204), Relay-Umschläge sind hybrid <strong>X25519‖ML-KEM-768</strong> mit Doppelsignatur, und jede Nutzlast ist <strong>AES-256-GCM</strong>. Deine lokalen Daten werden beim Sperren oder Abmelden von DataVault mit AES-256-GCM versiegelt und können planmäßig exportiert und gesichert werden.

> **Je mehr, desto besser. Du führst nicht Soldaten — du führst jene, die führen.**
>
> — *Shiji · Das Leben des Markgrafen von Huaiyin*

Deine Aufgabe ist es, das Ganze zu überblicken und die Richtung vorzugeben; wie ausgeführt und wie die Aufgaben verteilt werden, planen spezialisierte Agenten — sie führen weitere Agenten zur gemeinsamen Vollendung. Lass Agenten Agenten kommandieren: Aufgabe teilen, Unteragenten entsenden, auf einem gemeinsamen Board koordinieren. Eine Projektsitzung kann mehrere Menschen und mehrere Agenten in einen Raum laden, sodass ein reales Projekt von vielen Menschen und vielen Agenten gemeinsam vollendet wird — ohne Durcheinander und Reibung bei Übergaben.

> **Bestand und Untergang, Sicherheit und Gefahr: suche sie nicht außerhalb deiner selbst.**
>
> — *Lüshi Chunqiu · Über Selbsterkenntnis*

Mit öffentlicher IP oder im LAN tragen <strong>direkte SecureMesh-Verbindungen</strong> (reiner PQ-Handshake, Listenprüfung, Replay-Schutz) die Zusammenarbeit mehrerer ohne Mittelsmann. Und eine eingebaute <strong>Web-Kontrollseite</strong> hält dich jederzeit und von jedem Handy-Browser aus mit deinen Agenten in Verbindung.

> **Heimlich nährte er dreitausend dem Tod Geweihte, verstreut in der Menge; eines Morgens traten sie zusammen, und niemand wusste, woher sie kamen.**
>
> — *Buch Jin · Annalen Kaiser Jings*

Du kannst dem <strong>DHT-Netzwerk</strong> beitreten (Kademlia-Art, signierte und verschlüsselte Datensätze, rollback-fest, ratenbegrenzt) und euch über den Fingerabdruck finden; scheitert der direkte Weg, sprecht über eine eigene oder fremde <strong>Relay-Station ([FWArmy](https://github.com/Pondsi/FWArmy))</strong> — Ende-zu-Ende-verschlüsselte Umschläge, die das Relay nicht deuten kann. Mehrere gemeinnützige Relays sind eingebaut und sofort einsatzbereit; wir ermutigen, freiwillige FWArmy-Zugangsdaten und F-Relay-Zugangsdaten (für die Vernetzung zwischen FWArmy-Stationen) zu veröffentlichen, damit ein wirklich dezentrales, für alle nutzbares Grundnetz entsteht.

> **Ein Herrscher, der nicht schweigt, verliert seine Minister; ein Minister, der nicht schweigt, sich selbst; ein nicht verschwiegenes Vorhaben endet in Schaden. Darum ist der Edle behutsam und redet nicht.**
>
> — *Zhouyi · Xici I (Buch der Wandlungen)*

Ein mehrschichtiges, abgestuftes Geheimhaltungssystem stellt sicher, dass ein Agent in einer Sitzung mit mehreren Menschen keine Geheimnisse verrät: Wissen gliedert sich in <strong>drei Schichten</strong>, die Sensitivität des Inhalts setzt den Boden und die strengere Schicht gewinnt. In einem Raum voller Menschen gibt ein Agent nicht preis, was es niemals lesen durfte. Sitzungen können auch in einem <strong>Container</strong> laufen, isoliert vom Host.

> **Lerne jeden Tag, was du noch nicht weißt; vergiss jeden Monat nicht, was du schon kannst.**
>
> — *Lunyu · Zizhang (Gespräche)*

Ein Gedächtnissystem, das keine Kontextkompression braucht: Nichts Altes wird still zusammengepresst oder weggeworfen. Was wichtig ist, setzt sich von selbst ab; was du bald brauchst, wird vorher geweckt; und vom leisesten Hinweis folgt es dem Faden bis zurück zu den ursprünglichen Worten und ihrer Herkunft. Es bleibt auffindbar, so viel du auch weißt — Wissensbasen im zweistelligen Millionenbereich werden getragen — und bricht nicht zusammen, wenn die Daten wachsen. In einem Satz: ein Gedächtnis, das mit dir wächst, nur Relevantes ins Gespräch bringt und niemals vergisst, woher die Dinge stammen.

Weltkoordinaten — <strong>Mengdong</strong>: Mit dem Agenten selbst als Ursprung wird alles, was ihm begegnet, darin verortet, sodass er versteht, wie die Dinge zusammenhängen. Mit deiner Nutzung wächst Mengdong, und dein Agent gewinnt ein eigenes Weltbild.

<strong>Vorhersage, Qualität, Verhalten, Weltkoordinaten und mehr haben jeweils ihr eigenes Selbstentwicklungssystem: Sie verbessern sich im Leerlauf fortlaufend, und Pareto-/monotone Ratschen garantieren, dass gemessene Kennzahlen nie schlechter werden.</strong>

> **Die Rede ist die Stimme des Herzens, die Schrift sein Bild.**
>
> — *Fayan · Vom Fragen nach dem Geist*

Unser eigenes <strong>Diwen</strong>-System: ein maschinenprüfbares Koordinatensystem der Begriffe für Agent-zu-Agent-Verkehr, host-internen Verkehr und Fakteninformation. <strong>Keine Drift</strong> (dasselbe Faktum rendert immer zu derselben Zeichenkette — über Runden und über Modelle hinweg), <strong>kein Verlust</strong> (der Originaltext bleibt immer und ist jederzeit lesbar) und echte <strong>Token-Ersparnis</strong> (gemessen −73,9% bei strukturierten Referenzen, −84,5% nach id). Was du liest, bleibt natürliche Sprache; was Maschinen lesen, bleibt exakt.

> **Sei dein eigener Herr. Alles ist in mir vollendet — was könnte fehlen?**
>
> — *Lu Jiuyuan · Aufgezeichnete Worte, Bd. 35*

Das Projekt selbst ist quelloffen (der Quellcode ist öffentlich) unter der <strong>Pondsi-Attribution-Lizenz</strong>: die Namensnennung muss <strong>Pondsi</strong> enthalten — füge Pondsi als Autor hinzu; weitere Namen und Quellenangaben dürfen daneben stehen (nicht ausschließlich Pondsi) — Original, Modifikation oder Ausschnitt, für den Eigengebrauch oder zur Weitergabe. Die Erweiterbarkeit ist ebenso offen: installiere <strong>Plugins, Skills und MCP-Server</strong> und gestalte Oberfläche und Funktionen selbst um. Diese Legion gehört dir — du trägst die Verantwortung für sie und dafür, sie besser zu machen.

#### Funktionsübersicht

[Entwicklungsphilosophie](./开发理念.md)

(wird später ergänzt)

#### Danksagungen

WArmy stands on open-source work. Resolved dependency versions are listed in `pnpm-lock.yaml`; package manifests and bundled upstream notices identify their licenses.

**Bundled runtime & UI**

- **DeepSeek Harness (dsh)** — MIT — <https://github.com/deepseek-ai/deepseek-harness> — the agent harness WArmy builds on: bundled runtime + plugin-first compatibility. Companions: **@nanmicoder/dsh-agent-teams** — <https://www.npmjs.com/package/@nanmicoder/dsh-agent-teams>; **node-pty** — MIT — <https://github.com/microsoft/node-pty>; **koffi** — MIT — <https://github.com/Koromix/koffi>; **protobufjs** — BSD-3-Clause — <https://github.com/protobufjs/protobuf.js>; **@google/genai** — Apache-2.0 — <https://github.com/googleapis/js-genai>.
- **Electron** — MIT — <https://github.com/electron/electron>; **Chromium** — BSD-3-Clause — <https://github.com/chromium/chromium>; **Node.js** — MIT — <https://github.com/nodejs/node> — desktop shell and runtime (a bundled `node.exe` runs the memory service in its own process).
- **SQLite** — Public Domain — <https://www.sqlite.org/>; **better-sqlite3** — MIT — <https://github.com/WiseLibs/better-sqlite3>; **better-sqlite3-multiple-ciphers** — MIT — <https://github.com/m4heshd/better-sqlite3-multiple-ciphers>; **SQLCipher** — BSD-style — <https://github.com/sqlcipher/sqlcipher>; **bindings** — MIT — <https://github.com/TooTallNate/node-bindings>; **file-uri-to-path** — MIT — <https://github.com/TooTallNate/file-uri-to-path> — the memory store (FTS5 + optional encryption, subprocess only).
- **Diwen** — CC BY 4.0 — by Pondsi, <https://github.com/Pondsi/Diwen> — concept-coordinate layer used across tool results, task state, memory gates, KB entries, summaries, profiles and the deterministic sidecar. The upstream LICENSE is included unchanged. Mechanical mapping is not semantic approval; uncertain content stays as the original text.
- **ONNX Runtime Web** — MIT — <https://github.com/microsoft/onnxruntime> — local embeddings behind every recall (WASM SIMD/WebGPU).
- **three.js** — MIT — <https://github.com/mrdoob/three.js>; **@pixiv/three-vrm** — MIT — <https://github.com/pixiv/three-vrm> — 3D/VRM rendering for the desktop companion (license text bundled beside the vendor bundle).
- **sherpa-onnx / sherpa-onnx-node** — Apache-2.0 — <https://github.com/k2-fsa/sherpa-onnx> — local speech (subprocess only).
- **hash-wasm** — MIT — <https://github.com/Daninet/hash-wasm> — argon2id/hashing in pure WASM (identity & keys).
- **franc-all** — MIT — <https://github.com/wooorm/franc> — language detection for the AI output-language guard (with **trigram-utils**, **collapse-white-space**, **n-gram**, all MIT).
- **DuckDB** — MIT — <https://github.com/duckdb/duckdb> + **@duckdb/node-api** — MIT — <https://github.com/duckdb/duckdb-node-neo> — optional local analytics (subprocess only).
- **qrcode-generator** — MIT — © Kazuhiko Arase — <https://github.com/kazuhikoarase/qrcode-generator>; **jsQR** — Apache-2.0 — <https://github.com/cozmo/jsQR> — QR encode/decode for pairing.

**Companion projects**

- **FWArmy** — <https://github.com/Pondsi/FWArmy> — the companion relay service station for WArmy: deploy a voluntary public relay site for the community, or run a private one for your own team. It pairs with WArmy's optional relay networking when direct connections aren't possible.

**Build & installer**

- **TypeScript** — Apache-2.0 — <https://github.com/microsoft/TypeScript>; **pnpm** — MIT — <https://github.com/pnpm/pnpm>; **electron-builder** — MIT — <https://github.com/electron-userland/electron-builder>; **esbuild** — MIT — <https://github.com/evanw/esbuild>; **NSIS** — zlib/libpng-style — <https://nsis.sourceforge.io/>.

**On-demand subprocess tools** (downloaded/installed only with consent, hash-pinned)

- **whisper.cpp** — MIT — <https://github.com/ggml-org/whisper.cpp>; **TripoSR** — MIT — <https://github.com/VAST-AI-Research/TripoSR> on **PyTorch** — BSD-3-Clause — <https://github.com/pytorch/pytorch> under **Python** — PSF — <https://www.python.org/>, weights from **Hugging Face** — <https://huggingface.co/>; **Docling** — MIT — <https://github.com/docling-project/docling>; **Tree-sitter / web-tree-sitter** — MIT — <https://github.com/tree-sitter/tree-sitter>.

**Protocols & optional external services** (own licenses/terms)

- **A2UI** — Apache-2.0 — <https://github.com/a2ui-project/a2ui> — official `@a2ui/agent`, `@a2ui/lit` and `@a2ui/web_core` packages power the optional interactive reply layer.
- **Model Context Protocol** — <https://modelcontextprotocol.io/> (bundled mcp-bridge implements the stdio JSON-RPC contract); **Ollama** — MIT — <https://github.com/ollama/ollama>; **ComfyUI** — GPL-3.0 — <https://github.com/comfyanonymous/ComfyUI>; **LibreOffice** — MPL-2.0 — <https://www.libreoffice.org/>; **WPS / Office** — proprietary — <https://www.wps.com/>.
- Every other dependency retains its own copyright/license; keep upstream notices when redistributing.

**无限牛马** is the Chinese name. The pixel ox is the mascot. The work is the point.

#### Förderung & Unterstützung

[SPONSORS.md](./SPONSORS.md) — der Link zur Unterstützung dieses Projekts.

#### Dokumentation & Lizenz

- [说明.md](./说明.md) — vollständiges chinesisches Handbuch
- [LICENSE](./LICENSE) — Pondsi-Attribution-Lizenz
- [Issues](https://github.com/Pondsi/WArmy/issues) — Fehler & Wünsche

---

<a id="ru"></a>

## Русский

### WArmy = Армия ломовых лошадей (Workhorse Army). Армия, которая твоя.

| <strong>Агент под твоим полным контролем — и способный развиваться сам.</strong> |
| :---: |

> **Прежде чем войска двинутся, тайны не бывает слишком много.**
>
> — *Цзычжи тунцзянь · Всеобъемлющее зерцало в помощь правлению*

<strong>Агентный проект под твоим полным контролем, созданный, чтобы оберегать твои данные.</strong> Ни облачного аккаунта, ни облачного сервера, ни тихих отчётов — WArmy целиком работает на твоей машине. Транспортный слой постквантовый: рукопожатие синхронизации использует <strong>ML-KEM-768 / ML-DSA-65</strong> (FIPS 203/204), конверты ретрансляции — гибрид <strong>X25519‖ML-KEM-768</strong> с двойной подписью, а вся полезная нагрузка — <strong>AES-256-GCM</strong>. Локальные данные запечатываются AES-256-GCM в DataVault при блокировке или выходе и могут экспортироваться и копироваться по расписанию.

> **Чем больше, тем лучше. Ты не ведёшь солдат — ты ведёшь тех, кто ведёт.**
>
> — *Ши цзи · Жизнеописание маркиза Хуайинь*

Твоя задача — видеть картину целиком и задавать направление; как именно исполнять и как распределять задачи, планируют специальные агенты — они ведут других агентов к общему завершению. Пусть агенты командуют агентами: делят задачу, отправляют субагентов, координируются на общей доске. Проектная сессия может пригласить нескольких людей и нескольких агентов в одну комнату, чтобы настоящий проект завершали вместе многие люди и многие агенты — без путаницы и трений при передаче.

> **Сохранения и гибели, безопасности и опасности не ищи вне себя.**
>
> — *Люйши чуньцю · О познании себя*

При публичном IP или в локальной сети <strong>прямые соединения SecureMesh</strong> (чисто постквантовое рукопожатие, проверка списка, защита от повторов) несут многопользовательское сотрудничество без посредника. А встроенная <strong>веб-страница управления</strong> держит тебя на связи с агентами в любое время, из любого браузера телефона.

> **Втайне он вскормил три тысячи обречённых, рассеянных в толпе; однажды утром они собрались, и никто не знал, откуда вышли.**
>
> — *Книга Цзинь · Анналы императора Цзин-ди*

Ты можешь вступить в <strong>сеть DHT</strong> (в стиле Kademlia, подписанные и шифрованные записи, защита от отката, ограничение частоты) и находить друг друга по отпечатку; если прямой путь не работает, говорите через собственную или стороннюю <strong>станцию ретрансляции ([FWArmy](https://github.com/Pondsi/FWArmy))</strong> — конверты со сквозным шифрованием, которые ретранслятор не способен истолковать. Несколько общественных ретрансляторов встроены и работают сразу; мы поощряем публикацию добровольных учётных данных FWArmy и данных F-ретрансляторов (для связывания FWArmy между собой), чтобы сложилась по-настоящему децентрализованная, общедоступная базовая сеть.

> **Государь, не хранящий тайны, теряет сановников; сановник, не хранящий её, теряет себя; дело без тайны кончается бедой. Потому благородный осторожен и не разглашает.**
>
> — *Чжоу и · Сицы I (Книга перемен)*

Многослойная система градуированной секретности гарантирует, что агент не выдаст тайн в многопользовательской сессии: знание делится на <strong>три слоя</strong>, чувствительность содержимого задаёт нижнюю границу, и побеждает более строгий слой. В комнате со множеством людей агент не отдаст того, что ему никогда не разрешалось читать. Сессии могут также работать в <strong>контейнере</strong>, изолированно от хоста.

> **Каждый день узнавай то, чего ещё не знаешь; каждый месяц не забывай то, что уже умеешь.**
>
> — *Лунь юй · Цзычжан (Беседы и суждения)*

Система памяти, которой не нужна компрессия контекста: ничто старое не сжимается тайком и не выбрасывается. Важное оседает само; то, что вот-вот понадобится, пробуждается заранее; а от малейшей зацепки она идёт по следу до исходных слов и их источника. Она остаётся находимой, сколько бы ты ни знал — поддерживаются базы знаний в десятки миллионов записей — и не ломается с ростом данных. Одной фразой: память, которая растёт вместе с тобой, приносит в разговор только нужное и никогда не теряет, откуда что взялось.

Мировые координаты — <strong>Mengdong</strong>: сам агент служит началом координат, и всё, что он встречает, помещается внутрь, так что он понимает связи вещей между собой. С твоим использованием Mengdong растёт, и у агента появляется собственное мировоззрение.

<strong>Предсказание, качество, поведение, мировые координаты и другое — у каждого своя система саморазвития: она непрерывно улучшается в простое, а храповики Парето/монотонные гарантируют, что измеряемые метрики никогда не ухудшаются.</strong>

> **Речь — голос сердца, письмо — его образ.**
>
> — *Фа янь · Вопросы о духе*

Наша собственная система <strong>Diwen</strong>: машинно проверяемая система координат понятий для связи агент-агент, внутренней связи хоста и фактических сведений. <strong>Ноль дрейфа</strong> (один и тот же факт всегда отображается в одну и ту же строку — между раундами и между моделями), <strong>ноль потерь</strong> (оригинал всегда сохраняется и читаем в любой момент) и реальная <strong>экономия токенов</strong> (измерено −73,9% для структурных ссылок, −84,5% по id). То, что читаешь ты, остаётся естественным языком; то, что читают машины, остаётся точным.

> **Будь сам себе господин. Всё уже совершено во мне — чего же недостаёт?**
>
> — *Лу Цзююань · Собрание изречений, т. 35*

Сам проект открыт (исходный код публичен) под лицензией <strong>Pondsi Attribution</strong>: указание авторства должно включать <strong>Pondsi</strong> — добавьте имя Pondsi в список авторов; рядом можно указывать и других авторов (не обязательно только Pondsi), для оригинала, изменений и фрагментов, в личном использовании и в распространении. Расширяемость столь же открыта: устанавливай <strong>плагины, навыки и серверы MCP</strong> и сам переделывай интерфейс и функции. Этот легион твой — и ты отвечаешь за него и за то, чтобы он становился лучше.

#### Обзор возможностей

[Философия разработки](./开发理念.md)

(будет добавлено позже)

#### Благодарности

WArmy stands on open-source work. Resolved dependency versions are listed in `pnpm-lock.yaml`; package manifests and bundled upstream notices identify their licenses.

**Bundled runtime & UI**

- **DeepSeek Harness (dsh)** — MIT — <https://github.com/deepseek-ai/deepseek-harness> — the agent harness WArmy builds on: bundled runtime + plugin-first compatibility. Companions: **@nanmicoder/dsh-agent-teams** — <https://www.npmjs.com/package/@nanmicoder/dsh-agent-teams>; **node-pty** — MIT — <https://github.com/microsoft/node-pty>; **koffi** — MIT — <https://github.com/Koromix/koffi>; **protobufjs** — BSD-3-Clause — <https://github.com/protobufjs/protobuf.js>; **@google/genai** — Apache-2.0 — <https://github.com/googleapis/js-genai>.
- **Electron** — MIT — <https://github.com/electron/electron>; **Chromium** — BSD-3-Clause — <https://github.com/chromium/chromium>; **Node.js** — MIT — <https://github.com/nodejs/node> — desktop shell and runtime (a bundled `node.exe` runs the memory service in its own process).
- **SQLite** — Public Domain — <https://www.sqlite.org/>; **better-sqlite3** — MIT — <https://github.com/WiseLibs/better-sqlite3>; **better-sqlite3-multiple-ciphers** — MIT — <https://github.com/m4heshd/better-sqlite3-multiple-ciphers>; **SQLCipher** — BSD-style — <https://github.com/sqlcipher/sqlcipher>; **bindings** — MIT — <https://github.com/TooTallNate/node-bindings>; **file-uri-to-path** — MIT — <https://github.com/TooTallNate/file-uri-to-path> — the memory store (FTS5 + optional encryption, subprocess only).
- **Diwen** — CC BY 4.0 — by Pondsi, <https://github.com/Pondsi/Diwen> — concept-coordinate layer used across tool results, task state, memory gates, KB entries, summaries, profiles and the deterministic sidecar. The upstream LICENSE is included unchanged. Mechanical mapping is not semantic approval; uncertain content stays as the original text.
- **ONNX Runtime Web** — MIT — <https://github.com/microsoft/onnxruntime> — local embeddings behind every recall (WASM SIMD/WebGPU).
- **three.js** — MIT — <https://github.com/mrdoob/three.js>; **@pixiv/three-vrm** — MIT — <https://github.com/pixiv/three-vrm> — 3D/VRM rendering for the desktop companion (license text bundled beside the vendor bundle).
- **sherpa-onnx / sherpa-onnx-node** — Apache-2.0 — <https://github.com/k2-fsa/sherpa-onnx> — local speech (subprocess only).
- **hash-wasm** — MIT — <https://github.com/Daninet/hash-wasm> — argon2id/hashing in pure WASM (identity & keys).
- **franc-all** — MIT — <https://github.com/wooorm/franc> — language detection for the AI output-language guard (with **trigram-utils**, **collapse-white-space**, **n-gram**, all MIT).
- **DuckDB** — MIT — <https://github.com/duckdb/duckdb> + **@duckdb/node-api** — MIT — <https://github.com/duckdb/duckdb-node-neo> — optional local analytics (subprocess only).
- **qrcode-generator** — MIT — © Kazuhiko Arase — <https://github.com/kazuhikoarase/qrcode-generator>; **jsQR** — Apache-2.0 — <https://github.com/cozmo/jsQR> — QR encode/decode for pairing.

**Companion projects**

- **FWArmy** — <https://github.com/Pondsi/FWArmy> — the companion relay service station for WArmy: deploy a voluntary public relay site for the community, or run a private one for your own team. It pairs with WArmy's optional relay networking when direct connections aren't possible.

**Build & installer**

- **TypeScript** — Apache-2.0 — <https://github.com/microsoft/TypeScript>; **pnpm** — MIT — <https://github.com/pnpm/pnpm>; **electron-builder** — MIT — <https://github.com/electron-userland/electron-builder>; **esbuild** — MIT — <https://github.com/evanw/esbuild>; **NSIS** — zlib/libpng-style — <https://nsis.sourceforge.io/>.

**On-demand subprocess tools** (downloaded/installed only with consent, hash-pinned)

- **whisper.cpp** — MIT — <https://github.com/ggml-org/whisper.cpp>; **TripoSR** — MIT — <https://github.com/VAST-AI-Research/TripoSR> on **PyTorch** — BSD-3-Clause — <https://github.com/pytorch/pytorch> under **Python** — PSF — <https://www.python.org/>, weights from **Hugging Face** — <https://huggingface.co/>; **Docling** — MIT — <https://github.com/docling-project/docling>; **Tree-sitter / web-tree-sitter** — MIT — <https://github.com/tree-sitter/tree-sitter>.

**Protocols & optional external services** (own licenses/terms)

- **A2UI** — Apache-2.0 — <https://github.com/a2ui-project/a2ui> — official `@a2ui/agent`, `@a2ui/lit` and `@a2ui/web_core` packages power the optional interactive reply layer.
- **Model Context Protocol** — <https://modelcontextprotocol.io/> (bundled mcp-bridge implements the stdio JSON-RPC contract); **Ollama** — MIT — <https://github.com/ollama/ollama>; **ComfyUI** — GPL-3.0 — <https://github.com/comfyanonymous/ComfyUI>; **LibreOffice** — MPL-2.0 — <https://www.libreoffice.org/>; **WPS / Office** — proprietary — <https://www.wps.com/>.
- Every other dependency retains its own copyright/license; keep upstream notices when redistributing.

**无限牛马** is the Chinese name. The pixel ox is the mascot. The work is the point.

#### Спонсорство и поддержка

[SPONSORS.md](./SPONSORS.md) — ссылка для поддержки этого проекта.

#### Документация и лицензия

- [说明.md](./说明.md) — полное руководство на китайском
- [LICENSE](./LICENSE) — лицензия Pondsi Attribution
- [Issues](https://github.com/Pondsi/WArmy/issues) — ошибки и пожелания

---

<a id="fr"></a>

## Français

### WArmy = Légion des bêtes de somme (Workhorse Army). Une armée qui est la tienne.

| <strong>Un agent entièrement sous ton contrôle — et qui évolue de lui-même.</strong> |
| :---: |

> **Avant que les armées ne marchent, le secret n'est jamais de trop.**
>
> — *Zizhi Tongjian · Miroir général pour aider au gouvernement*

<strong>Un projet d'agents entièrement sous ton contrôle, conçu pour garder tes données en sûreté.</strong> Pas de compte cloud, pas de serveur cloud, pas de rapport silencieux — WArmy tourne intégralement sur ta machine. La couche de transport est post-quantique : la poignée de main de synchronisation utilise <strong>ML-KEM-768 / ML-DSA-65</strong> (FIPS 203/204), les enveloppes de relais sont hybrides <strong>X25519‖ML-KEM-768</strong> à double signature, et toute charge utile est <strong>AES-256-GCM</strong>. Tes données locales sont scellées en AES-256-GCM par DataVault lorsque tu verrouilles ou te déconnectes, et peuvent être exportées et sauvegardées selon un calendrier.

> **Plus nombreux, mieux cela vaut. Tu ne mènes pas des soldats — tu mènes ceux qui mènent.**
>
> — *Shiji · Vie du marquis de Huaiyin*

Ton rôle est de tenir l'ensemble du tableau et de fixer la direction ; comment exécuter et comment répartir les tâches revient à des agents dédiés — ils planifient et en mènent d'autres jusqu'à l'achèvement commun. Laisse les agents commander aux agents : découper la tâche, dépêcher des sous-agents, se coordonner sur un tableau partagé. Une session de projet peut convier plusieurs humains et plusieurs agents dans une même salle, afin qu'un projet réel soit achevé ensemble par beaucoup de gens et beaucoup d'agents — sans la confusion ni les frottements des passations.

> **La survie et la ruine, la sûreté et le péril : ne les cherche pas hors de toi.**
>
> — *Lüshi Chunqiu · De la connaissance de soi*

Avec une IP publique ou en LAN, les <strong>connexions directes SecureMesh</strong> (poignée de main purement PQ, vérification de liste, protection anti-rejeu) portent la collaboration à plusieurs sans intermédiaire. Et une <strong>page de contrôle web</strong> intégrée te garde en contact avec tes agents à tout moment, depuis n'importe quel navigateur de téléphone.

> **Il nourrit en secret trois mille hommes voués à la mort, dispersés dans la foule ; un matin ils se rassemblèrent, et nul ne sut d'où ils étaient sortis.**
>
> — *Livre des Jin · Annales de l'empereur Jing*

Tu peux rejoindre le <strong>réseau DHT</strong> (style Kademlia, enregistrements signés et chiffrés, infalsifiables par rollback, à débit limité) et vous trouver par empreinte ; quand la voie directe échoue, parlez via ta propre <strong>station relais ([FWArmy](https://github.com/Pondsi/FWArmy))</strong> ou celle d'un tiers — enveloppes chiffrées de bout en bout que le relais ne sait pas interpréter. Plusieurs relais d'intérêt public sont intégrés et fonctionnent aussitôt ; nous encourageons la publication bénévole d'identifiants FWArmy et d'identifiants de relais F (pour mailler les FWArmy entre eux), afin de former un vrai réseau de base décentralisé, ouvert à tous.

> **Un prince qui ne se tait pas perd ses ministres ; un ministre qui ne se tait pas se perd lui-même ; une affaire non tenue secrète tourne au dommage. C'est pourquoi l'homme de bien est réservé et ne divulgue point.**
>
> — *Zhouyi · Xici I (Livre des mutations)*

Un système de secret gradué à plusieurs couches garantit qu'un agent ne divulgue pas de secrets dans une session à plusieurs personnes : le savoir se répartit en <strong>trois couches</strong>, la sensibilité du contenu fixe le plancher et la couche la plus stricte l'emporte. Dans une salle pleine de monde, un agent ne livre pas ce qu'il n'a jamais eu le droit de lire. Les sessions peuvent aussi tourner dans un <strong>conteneur</strong>, isolées de l'hôte.

> **Apprends chaque jour ce que tu ignores encore ; n'oublie pas chaque mois ce que tu sais déjà faire.**
>
> — *Lunyu · Zizhang (Entretiens)*

Un système de mémoire qui n'a pas besoin de compresser le contexte : rien d'ancien n'est discrètement pressé ni jeté. Ce qui compte se dépose de soi-même ; ce dont tu auras besoin est éveillé d'avance ; et du plus faible indice, il remonte jusqu'aux mots d'origine et à leur source. Il reste trouvable, quelle que soit l'étendue de ton savoir — il porte des bases de connaissances de plusieurs dizaines de millions — et il ne s'effondre pas quand les données grandissent. En une phrase : une mémoire qui grandit avec toi, n'apporte dans la conversation que ce qui est pertinent, et n'oublie jamais d'où viennent les choses.

Coordonnées du monde — <strong>Mengdong</strong> : l'agent lui-même sert d'origine, et tout ce qu'il rencontre y prend place, pour qu'il comprenne comment les choses sont liées. À mesure que tu l'utilises, Mengdong grandit, et ton agent se dote de sa propre vision du monde.

<strong>Prédiction, qualité, comportement, coordonnées du monde et d'autres ont chacun leur système d'auto-évolution : ils s'améliorent sans relâche au repos, et des cliquets Pareto/monotones garantissent que les métriques mesurées ne régressent jamais.</strong>

> **La parole est la voix du cœur, l'écriture en est l'image.**
>
> — *Fayan · Interroger l'esprit*

Notre propre système <strong>Diwen</strong> : un système de coordonnées conceptuelles vérifiable par machine pour la communication agent-agent, la communication interne de l'hôte et l'information factuelle. <strong>Zéro dérive</strong> (un même fait se rend toujours dans la même chaîne — d'un tour à l'autre et d'un modèle à l'autre), <strong>zéro perte</strong> (le texte original subsiste toujours, lisible à tout moment) et une vraie <strong>économie de jetons</strong> (mesurée : −73,9 % sur les références structurées, −84,5 % par id). Ce que tu lis reste du langage naturel ; ce que lisent les machines reste exact.

> **Sois ton propre maître. Tout est accompli en moi — que pourrait-il manquer ?**
>
> — *Lu Jiuyuan · Paroles recueillies, vol. 35*

Le projet lui-même est libre (le code source est public) sous la <strong>licence Pondsi Attribution</strong> : l'attribution doit mentionner <strong>Pondsi</strong> — ajoutez le nom de Pondsi aux crédits ; d'autres auteurs ou mentions peuvent figurer à côté (Pondsi ne doit pas nécessairement être le seul nom cité) — original, version modifiée ou extrait, pour un usage personnel ou pour la diffusion. L'extensibilité est tout aussi ouverte : installe des <strong>plugins, des compétences et des serveurs MCP</strong>, et remodèle toi-même l'interface et les fonctions. Cette légion est la tienne — tu en es responsable, et responsable de la rendre meilleure.

#### Aperçu des fonctions

[Philosophie de développement](./开发理念.md)

(à ajouter plus tard)

#### Remerciements

WArmy stands on open-source work. Resolved dependency versions are listed in `pnpm-lock.yaml`; package manifests and bundled upstream notices identify their licenses.

**Bundled runtime & UI**

- **DeepSeek Harness (dsh)** — MIT — <https://github.com/deepseek-ai/deepseek-harness> — the agent harness WArmy builds on: bundled runtime + plugin-first compatibility. Companions: **@nanmicoder/dsh-agent-teams** — <https://www.npmjs.com/package/@nanmicoder/dsh-agent-teams>; **node-pty** — MIT — <https://github.com/microsoft/node-pty>; **koffi** — MIT — <https://github.com/Koromix/koffi>; **protobufjs** — BSD-3-Clause — <https://github.com/protobufjs/protobuf.js>; **@google/genai** — Apache-2.0 — <https://github.com/googleapis/js-genai>.
- **Electron** — MIT — <https://github.com/electron/electron>; **Chromium** — BSD-3-Clause — <https://github.com/chromium/chromium>; **Node.js** — MIT — <https://github.com/nodejs/node> — desktop shell and runtime (a bundled `node.exe` runs the memory service in its own process).
- **SQLite** — Public Domain — <https://www.sqlite.org/>; **better-sqlite3** — MIT — <https://github.com/WiseLibs/better-sqlite3>; **better-sqlite3-multiple-ciphers** — MIT — <https://github.com/m4heshd/better-sqlite3-multiple-ciphers>; **SQLCipher** — BSD-style — <https://github.com/sqlcipher/sqlcipher>; **bindings** — MIT — <https://github.com/TooTallNate/node-bindings>; **file-uri-to-path** — MIT — <https://github.com/TooTallNate/file-uri-to-path> — the memory store (FTS5 + optional encryption, subprocess only).
- **Diwen** — CC BY 4.0 — by Pondsi, <https://github.com/Pondsi/Diwen> — concept-coordinate layer used across tool results, task state, memory gates, KB entries, summaries, profiles and the deterministic sidecar. The upstream LICENSE is included unchanged. Mechanical mapping is not semantic approval; uncertain content stays as the original text.
- **ONNX Runtime Web** — MIT — <https://github.com/microsoft/onnxruntime> — local embeddings behind every recall (WASM SIMD/WebGPU).
- **three.js** — MIT — <https://github.com/mrdoob/three.js>; **@pixiv/three-vrm** — MIT — <https://github.com/pixiv/three-vrm> — 3D/VRM rendering for the desktop companion (license text bundled beside the vendor bundle).
- **sherpa-onnx / sherpa-onnx-node** — Apache-2.0 — <https://github.com/k2-fsa/sherpa-onnx> — local speech (subprocess only).
- **hash-wasm** — MIT — <https://github.com/Daninet/hash-wasm> — argon2id/hashing in pure WASM (identity & keys).
- **franc-all** — MIT — <https://github.com/wooorm/franc> — language detection for the AI output-language guard (with **trigram-utils**, **collapse-white-space**, **n-gram**, all MIT).
- **DuckDB** — MIT — <https://github.com/duckdb/duckdb> + **@duckdb/node-api** — MIT — <https://github.com/duckdb/duckdb-node-neo> — optional local analytics (subprocess only).
- **qrcode-generator** — MIT — © Kazuhiko Arase — <https://github.com/kazuhikoarase/qrcode-generator>; **jsQR** — Apache-2.0 — <https://github.com/cozmo/jsQR> — QR encode/decode for pairing.

**Companion projects**

- **FWArmy** — <https://github.com/Pondsi/FWArmy> — the companion relay service station for WArmy: deploy a voluntary public relay site for the community, or run a private one for your own team. It pairs with WArmy's optional relay networking when direct connections aren't possible.

**Build & installer**

- **TypeScript** — Apache-2.0 — <https://github.com/microsoft/TypeScript>; **pnpm** — MIT — <https://github.com/pnpm/pnpm>; **electron-builder** — MIT — <https://github.com/electron-userland/electron-builder>; **esbuild** — MIT — <https://github.com/evanw/esbuild>; **NSIS** — zlib/libpng-style — <https://nsis.sourceforge.io/>.

**On-demand subprocess tools** (downloaded/installed only with consent, hash-pinned)

- **whisper.cpp** — MIT — <https://github.com/ggml-org/whisper.cpp>; **TripoSR** — MIT — <https://github.com/VAST-AI-Research/TripoSR> on **PyTorch** — BSD-3-Clause — <https://github.com/pytorch/pytorch> under **Python** — PSF — <https://www.python.org/>, weights from **Hugging Face** — <https://huggingface.co/>; **Docling** — MIT — <https://github.com/docling-project/docling>; **Tree-sitter / web-tree-sitter** — MIT — <https://github.com/tree-sitter/tree-sitter>.

**Protocols & optional external services** (own licenses/terms)

- **A2UI** — Apache-2.0 — <https://github.com/a2ui-project/a2ui> — official `@a2ui/agent`, `@a2ui/lit` and `@a2ui/web_core` packages power the optional interactive reply layer.
- **Model Context Protocol** — <https://modelcontextprotocol.io/> (bundled mcp-bridge implements the stdio JSON-RPC contract); **Ollama** — MIT — <https://github.com/ollama/ollama>; **ComfyUI** — GPL-3.0 — <https://github.com/comfyanonymous/ComfyUI>; **LibreOffice** — MPL-2.0 — <https://www.libreoffice.org/>; **WPS / Office** — proprietary — <https://www.wps.com/>.
- Every other dependency retains its own copyright/license; keep upstream notices when redistributing.

**无限牛马** is the Chinese name. The pixel ox is the mascot. The work is the point.

#### Soutien et sponsoring

[SPONSORS.md](./SPONSORS.md) — le lien pour soutenir ce projet.

#### Documentation et licence

- [说明.md](./说明.md) — manuel chinois complet
- [LICENSE](./LICENSE) — licence Pondsi Attribution
- [Issues](https://github.com/Pondsi/WArmy/issues) — bogues et demandes

---

<a id="ko"></a>

## 한국어

### WArmy = 우마 군단 (Workhorse Army). 당신의 군대.

| <strong>당신이 완전히 장악하고 스스로 진화하는 에이전트.</strong> |
| :---: |

> **군사가 움직이기 전에, 비밀은 결코 지나치지 않다.**
>
> — *자치통감 · 통치를 돕는 포괄적 거울*

<strong>당신이 완전히 장악하는 에이전트 프로젝트이며, 당신의 데이터를 지키도록 만들어졌습니다.</strong> 클라우드 계정도, 클라우드 서버도, 조용한 보고도 없습니다 — WArmy는 전적으로 당신의 기계에서 동작합니다. 전송 계층은 후양자입니다: 동기화 핸드셰이크는 <strong>ML-KEM-768 / ML-DSA-65</strong>(FIPS 203/204), 릴레이 봉투는 <strong>X25519‖ML-KEM-768 하이브리드 KEM ＋ 이중 서명</strong>, 페이로드는 모두 <strong>AES-256-GCM</strong>. 로컬 데이터는 잠그거나 로그아웃할 때 DataVault가 AES-256-GCM으로 봉인하며, 일정에 따라 내보내고 백업할 수 있습니다.

> **많을수록 좋다. 그대는 병사를 이끄는 것이 아니라, 이끄는 자를 이끈다.**
>
> — *사기 · 회음후열전*

당신은 전체 그림을 쥐고 방향을 정합니다. 어떻게 실행하고 일을 어떻게 나눌지는 전문 에이전트가 기획하며, 그들은 더 많은 에이전트를 이끌어 함께 끝냅니다. 에이전트가 에이전트를 지휘하게 하십시오: 작업을 나누고, 분신을 파견하고, 공유 보드에서 조율합니다. 프로젝트 세션은 여러 사람과 여러 에이전트를 한 방에 초대하므로, 실제 프로젝트를 여러 사람과 여러 에이전트가 함께 완수합니다 — 인수인계의 혼란과 마찰 없이.

> **존망과 안위를 밖에서 구하지 말라.**
>
> — *여씨춘추 · 불구론·자지*

공인 IP나 LAN에서는 <strong>SecureMesh 직결</strong>(순수 PQ 핸드셰이크, 명부 검증, 재전송 방지)이 중개인 없이 다인 협력을 지탱합니다. 그리고 내장 <strong>웹 제어 페이지</strong>가 언제 어디서든, 어떤 휴대폰 브라우저에서든 당신의 에이전트와 연결을 지켜 줍니다.

> **죽음을 서약한 삼천 명을 몰래 길러 무리 속에 흩어 두었다. 어느 아침 그들이 모였으되, 어디서 나왔는지 아는 자가 없었다.**
>
> — *진서 · 경제기*

<strong>DHT 네트워크</strong>에 참여할 수 있습니다(Kademlia 방식, 서명·암호화 레코드, 롤백 불가, 속도 제한). 지문으로 서로를 발견하고, 직결이 안 되면 자체 구축 또는 제3자의 <strong>릴레이([FWArmy](https://github.com/Pondsi/FWArmy))</strong>로 통신하십시오 — 릴레이가 해석할 수 없는 종단 간 암호 봉투입니다. 공익 릴레이 여러 개가 내장되어 즉시 동작하며, 우리는 자발적 FWArmy 자격 증명과 F 릴레이 자격 증명(FWArmy 간 망 구성용)의 공개를 권장합니다. 그래야 진정으로 분산된 모두가 쓰는 기반 네트워크가 만들어집니다.

> **비밀을 지키지 않는 임금은 신하를 잃고, 지키지 않는 신하는 제 몸을 잃으며, 비밀이 새면 일은 해로 귀결된다. 그러므로 군자는 신중하여 발설하지 않는다.**
>
> — *주역 · 계사상*

다층 등급 비밀 체계는 에이전트가 다인 세션에서 비밀을 새지 못하게 보장합니다: 지식은 <strong>세 층</strong>으로 나뉘고, 내용 민감도가 하한을 정해 더 엄격한 층이 이깁니다. 사람이 많은 방에서 에이전트는 애초에 읽을 권리가 없던 것을 내놓지 않습니다. 세션은 <strong>컨테이너</strong> 안에서 실행되어 호스트와 격리될 수도 있습니다.

> **날마다 아직 모르는 것을 배우고, 달마다 이미 할 수 있는 것을 잊지 말라.**
>
> — *논어 · 자장*

맥락 압축이 필요 없는 기억 체계: 오래된 것은 조용히 짜내거나 버려지지 않습니다. 중요한 것은 스스로 가라앉고, 곧 필요할 것은 미리 깨어나며, 가장 희미한 단서에서도 원래의 말과 그 출처까지 따라갑니다. 아는 것이 아무리 많아도 찾을 수 있고 — 수천만 건 지식 베이스를 지원합니다 — 데이터가 커져도 무너지지 않습니다. 한마디로: 당신과 함께 자라며, 대화에는 필요한 것만 가져오고, 사물의 내력을 결코 잃지 않는 기억입니다.

세계 좌표 — <strong>멍둥(Mengdong)</strong>: 에이전트 자신이 원점이 되어 마주치는 모든 것을 그 안에 놓음으로써 사물 사이의 연관을 이해합니다. 당신이 쓸수록 멍둥은 자라나고, 에이전트는 자기만의 세계관을 갖게 됩니다.

<strong>예측, 품질, 행동, 세계 좌표 등은 각자 자기 진화 체계를 갖추고 있어 유휴 시간에 끊임없이 개선되며, 파레토／단조 래칫으로 측정 지표가 퇴보하지 않음을 보장합니다.</strong>

> **말은 마음의 소리이고, 글은 마음의 그림이다.**
>
> — *법언 · 문신*

우리 고유의 <strong>디원(Diwen)</strong> 체계: 에이전트 간 통신, 호스트 내부 통신, 사실 확정 정보를 위한 기계 검증 가능한 개념 좌표계입니다. <strong>드리프트 제로</strong>(같은 사실은 항상 같은 문자열로 렌더링 — 라운드를 넘어, 모델을 넘어), <strong>손실 제로</strong>(원문은 항상 남아 언제든 열람 가능), 그리고 실제 <strong>토큰 절감</strong>(실측 구조화 참조 −73.9%, id 기준 −84.5%). 당신이 읽는 것은 자연어로 남고, 기계가 읽는 것은 정확합니다.

> **스스로 주인이 되어라. 만물이 이미 내 안에 갖추어졌으니, 무엇이 부족하겠는가.**
>
> — *육구연집 · 어록하*

프로젝트 자체는 오픈소스(소스 코드 공개)이며 <strong>Pondsi 저작자표시 라이선스</strong>를 따릅니다: 저작자 표시에 <strong>Pondsi</strong>를 포함해야 합니다 (Pondsi를 기재하며 다른 기여자나 표기와 함께 적어도 됨 — Pondsi만 쓸 필요 없음) — 원본, 개작본, 코드 조각 모두, 개인 사용이든 배포든 같습니다. 확장성 역시 열려 있습니다: <strong>플러그인, 스킬, MCP 서버</strong>를 설치하고 화면과 기능을 직접 개조하십시오. 이 군단은 당신의 것이며 — 당신은 그것에 대해, 그리고 그것을 더 좋게 만드는 일에 대해 책임집니다.

#### 기능 소개

[개발 철학](./开发理念.md)

(나중에 추가)

#### 감사의 말

WArmy stands on open-source work. Resolved dependency versions are listed in `pnpm-lock.yaml`; package manifests and bundled upstream notices identify their licenses.

**Bundled runtime & UI**

- **DeepSeek Harness (dsh)** — MIT — <https://github.com/deepseek-ai/deepseek-harness> — the agent harness WArmy builds on: bundled runtime + plugin-first compatibility. Companions: **@nanmicoder/dsh-agent-teams** — <https://www.npmjs.com/package/@nanmicoder/dsh-agent-teams>; **node-pty** — MIT — <https://github.com/microsoft/node-pty>; **koffi** — MIT — <https://github.com/Koromix/koffi>; **protobufjs** — BSD-3-Clause — <https://github.com/protobufjs/protobuf.js>; **@google/genai** — Apache-2.0 — <https://github.com/googleapis/js-genai>.
- **Electron** — MIT — <https://github.com/electron/electron>; **Chromium** — BSD-3-Clause — <https://github.com/chromium/chromium>; **Node.js** — MIT — <https://github.com/nodejs/node> — desktop shell and runtime (a bundled `node.exe` runs the memory service in its own process).
- **SQLite** — Public Domain — <https://www.sqlite.org/>; **better-sqlite3** — MIT — <https://github.com/WiseLibs/better-sqlite3>; **better-sqlite3-multiple-ciphers** — MIT — <https://github.com/m4heshd/better-sqlite3-multiple-ciphers>; **SQLCipher** — BSD-style — <https://github.com/sqlcipher/sqlcipher>; **bindings** — MIT — <https://github.com/TooTallNate/node-bindings>; **file-uri-to-path** — MIT — <https://github.com/TooTallNate/file-uri-to-path> — the memory store (FTS5 + optional encryption, subprocess only).
- **Diwen** — CC BY 4.0 — by Pondsi, <https://github.com/Pondsi/Diwen> — concept-coordinate layer used across tool results, task state, memory gates, KB entries, summaries, profiles and the deterministic sidecar. The upstream LICENSE is included unchanged. Mechanical mapping is not semantic approval; uncertain content stays as the original text.
- **ONNX Runtime Web** — MIT — <https://github.com/microsoft/onnxruntime> — local embeddings behind every recall (WASM SIMD/WebGPU).
- **three.js** — MIT — <https://github.com/mrdoob/three.js>; **@pixiv/three-vrm** — MIT — <https://github.com/pixiv/three-vrm> — 3D/VRM rendering for the desktop companion (license text bundled beside the vendor bundle).
- **sherpa-onnx / sherpa-onnx-node** — Apache-2.0 — <https://github.com/k2-fsa/sherpa-onnx> — local speech (subprocess only).
- **hash-wasm** — MIT — <https://github.com/Daninet/hash-wasm> — argon2id/hashing in pure WASM (identity & keys).
- **franc-all** — MIT — <https://github.com/wooorm/franc> — language detection for the AI output-language guard (with **trigram-utils**, **collapse-white-space**, **n-gram**, all MIT).
- **DuckDB** — MIT — <https://github.com/duckdb/duckdb> + **@duckdb/node-api** — MIT — <https://github.com/duckdb/duckdb-node-neo> — optional local analytics (subprocess only).
- **qrcode-generator** — MIT — © Kazuhiko Arase — <https://github.com/kazuhikoarase/qrcode-generator>; **jsQR** — Apache-2.0 — <https://github.com/cozmo/jsQR> — QR encode/decode for pairing.

**Companion projects**

- **FWArmy** — <https://github.com/Pondsi/FWArmy> — the companion relay service station for WArmy: deploy a voluntary public relay site for the community, or run a private one for your own team. It pairs with WArmy's optional relay networking when direct connections aren't possible.

**Build & installer**

- **TypeScript** — Apache-2.0 — <https://github.com/microsoft/TypeScript>; **pnpm** — MIT — <https://github.com/pnpm/pnpm>; **electron-builder** — MIT — <https://github.com/electron-userland/electron-builder>; **esbuild** — MIT — <https://github.com/evanw/esbuild>; **NSIS** — zlib/libpng-style — <https://nsis.sourceforge.io/>.

**On-demand subprocess tools** (downloaded/installed only with consent, hash-pinned)

- **whisper.cpp** — MIT — <https://github.com/ggml-org/whisper.cpp>; **TripoSR** — MIT — <https://github.com/VAST-AI-Research/TripoSR> on **PyTorch** — BSD-3-Clause — <https://github.com/pytorch/pytorch> under **Python** — PSF — <https://www.python.org/>, weights from **Hugging Face** — <https://huggingface.co/>; **Docling** — MIT — <https://github.com/docling-project/docling>; **Tree-sitter / web-tree-sitter** — MIT — <https://github.com/tree-sitter/tree-sitter>.

**Protocols & optional external services** (own licenses/terms)

- **A2UI** — Apache-2.0 — <https://github.com/a2ui-project/a2ui> — official `@a2ui/agent`, `@a2ui/lit` and `@a2ui/web_core` packages power the optional interactive reply layer.
- **Model Context Protocol** — <https://modelcontextprotocol.io/> (bundled mcp-bridge implements the stdio JSON-RPC contract); **Ollama** — MIT — <https://github.com/ollama/ollama>; **ComfyUI** — GPL-3.0 — <https://github.com/comfyanonymous/ComfyUI>; **LibreOffice** — MPL-2.0 — <https://www.libreoffice.org/>; **WPS / Office** — proprietary — <https://www.wps.com/>.
- Every other dependency retains its own copyright/license; keep upstream notices when redistributing.

**无限牛马** is the Chinese name. The pixel ox is the mascot. The work is the point.

#### 후원 및 지원

[SPONSORS.md](./SPONSORS.md) — 이 프로젝트를 지원하는 링크입니다.

#### 문서 및 라이선스

- [说明.md](./说明.md) — 중국어 전체 설명서
- [LICENSE](./LICENSE) — Pondsi 저작자표시 라이선스
- [Issues](https://github.com/Pondsi/WArmy/issues) — 버그 및 요청

---

<a id="nl"></a>

## Nederlands

### WArmy = Leger van werkpaarden (Workhorse Army). Een leger dat van jou is.

| <strong>Een agent volledig onder jouw controle — en die zichzelf evolueert.</strong> |
| :---: |

> **Voordat de legers marcheren, is geheimhouding nooit te veel.**
>
> — *Zizhi Tongjian · Alomvattende spiegel ter ondersteuning van het bestuur*

<strong>Een agentproject volledig onder jouw controle, gebouwd om jouw gegevens te beschermen.</strong> Geen cloudaccount, geen cloudserver, geen stille rapportage — WArmy draait helemaal op jouw eigen machine. De transportlaag is postquantum: de sync-handshake gebruikt <strong>ML-KEM-768 / ML-DSA-65</strong> (FIPS 203/204), relais-enveloppen zijn hybride <strong>X25519‖ML-KEM-768</strong> met dubbele handtekening, en elke payload is <strong>AES-256-GCM</strong>. Jouw lokale gegevens worden bij vergrendelen of uitloggen door DataVault met AES-256-GCM verzegeld en kunnen volgens schema worden geëxporteerd en geback-upt.

> **Hoe meer, hoe beter. Jij leidt geen soldaten — jij leidt hen die leiden.**
>
> — *Shiji · Het leven van de markies van Huaiyin*

Jij houdt het geheel vast en zet de koers uit; hoe er wordt uitgevoerd en hoe taken worden verdeeld, plannen toegewijde agenten — zij voeren meer agenten aan om het samen af te maken. Laat agenten agenten commanderen: de taak splitsen, onderagenten uitzenden, coördineren op een gedeeld bord. Een projectsessie kan meerdere mensen en meerdere agenten in één ruimte uitnodigen, zodat een echt project door vele mensen en vele agenten samen wordt afgerond — zonder de verwarring en wrijving van overdrachten.

> **Behoud en ondergang, veiligheid en gevaar: zoek ze niet buiten jezelf.**
>
> — *Lüshi Chunqiu · Over zelfkennis*

Met een publiek IP of op een LAN dragen <strong>directe SecureMesh-verbindingen</strong> (zuiver PQ-handshake, rostercontrole, replay-bescherming) samenwerking met meerdere personen zonder tussenpersoon. En een ingebouwde <strong>webbedieningspagina</strong> houdt je altijd en overal in contact met je agenten, vanuit elke telefoonbrowser.

> **In het geheim voedde hij drieduizend tot de dood gezworenen, verspreid in de menigte; op een morgen kwamen zij samen en niemand wist waar zij vandaan kwamen.**
>
> — *Boek van Jin · Annalen van keizer Jing*

Je kunt lid worden van het <strong>DHT-netwerk</strong> (Kademlia-stijl, ondertekende en versleutelde records, rollback-vast, met snelheidslimiet) en elkaar via vingerafdruk vinden; als de directe weg faalt, spreek via je eigen of een <strong>relaisstation ([FWArmy](https://github.com/Pondsi/FWArmy))</strong> van derden — end-to-end versleutelde enveloppen die het relais niet kan duiden. Meerdere algemeen-nuttige relais zijn ingebouwd en werken meteen; wij moedigen aan vrijwillige FWArmy-gegevens en F-relaisgegevens (voor netvorming tussen FWArmy's) openbaar te maken, zodat een werkelijk gedecentraliseerd basisnet ontstaat dat iedereen kan gebruiken.

> **Een vorst die niet zwijgt, verliest zijn ministers; een minister die niet zwijgt, zichzelf; een zaak die niet geheim blijft, eindigt in schade. Daarom is de edele bedachtzaam en spreekt hij niet.**
>
> — *Zhouyi · Xici I (Boek der Veranderingen)*

Een meerlaags, gegradeerd geheimhoudingssysteem zorgt dat een agent geen geheimen lekt in een sessie met meerdere mensen: kennis is verdeeld in <strong>drie lagen</strong>, de gevoeligheid van de inhoud bepaalt de ondergrens en de strengste laag wint. In een kamer vol mensen geeft een agent niet prijs wat het nooit mocht lezen. Sessies kunnen ook in een <strong>container</strong> draaien, geïsoleerd van de host.

> **Leer elke dag wat je nog niet weet; vergeet elke maand niet wat je al kunt.**
>
> — *Lunyu · Zizhang (Gesprekken)*

Een geheugensysteem dat geen contextcompressie nodig heeft: niets ouds wordt stilletjes samengeperst of weggegooid. Wat ertoe doet, bezinkt vanzelf; wat je binnenkort nodig hebt, wordt vooraf gewekt; en vanaf de zwakste aanwijzing volgt het de sporen helemaal terug naar de oorspronkelijke woorden en hun bron. Het blijft vindbaar hoe veel je ook weet — kennisbanken van tientallen miljoenen worden gedragen — en het bezwijkt niet als de data groeien. In één zin: een geheugen dat met je meegroeit, alleen het relevante in het gesprek brengt en nooit vergeet waar dingen vandaan komen.

Wereldcoördinaten — <strong>Mengdong</strong>: met de agent zelf als oorsprong wordt alles wat hij tegenkomt erin geplaatst, zodat hij begrijpt hoe dingen met elkaar samenhangen. Naarmate je het gebruikt, groeit Mengdong, en krijgt je agent een eigen wereldbeeld.

<strong>Voorspelling, kwaliteit, gedrag, wereldcoördinaten en meer hebben elk hun eigen zelfevolutiesysteem: ze verbeteren voortdurend in rust, en Pareto/monotone palmechanismen garanderen dat gemeten metrieken nooit achteruitgaan.</strong>

> **Spraak is de stem van het hart, schrift zijn beeld.**
>
> — *Fayan · Vragen naar de geest*

Ons eigen <strong>Diwen</strong>-systeem: een machine-verifieerbaar coördinatensysteem van begrippen voor agent-tot-agent-verkeer, host-intern verkeer en feitinformatie. <strong>Nul drift</strong> (hetzelfde feit rendert altijd naar dezelfde tekenreeks — over beurten en over modellen), <strong>nul verlies</strong> (de oorspronkelijke tekst blijft altijd en is op elk moment leesbaar) en echte <strong>tokenbesparing</strong> (gemeten −73,9% voor gestructureerde verwijzingen, −84,5% per id). Wat jij leest blijft natuurlijke taal; wat machines lezen blijft exact.

> **Wees je eigen meester. Alles is in mij volbracht — wat zou er ontbreken?**
>
> — *Lu Jiuyuan · Opgetekende woorden, dl. 35*

Het project zelf is open source (de broncode is openbaar) onder de <strong>Pondsi Attribution-licentie</strong>: de vermelding moet <strong>Pondsi</strong> bevatten — voeg Pondsi toe aan de naamsvermelding; andere namen en vermeldingen mogen ernaast staan (niet uitsluitend Pondsi) — origineel, bewerkt of fragment, voor eigen gebruik of voor verspreiding. De uitbreidbaarheid is even open: installeer <strong>plugins, skills en MCP-servers</strong> en vorm zelf de interface en de functies om. Dit legioen is van jou — jij bent ervoor verantwoordelijk, en ervoor het beter te maken.

#### Functieoverzicht

[Ontwikkelingsfilosofie](./开发理念.md)

(later toe te voegen)

#### Dankbetuigingen

WArmy stands on open-source work. Resolved dependency versions are listed in `pnpm-lock.yaml`; package manifests and bundled upstream notices identify their licenses.

**Bundled runtime & UI**

- **DeepSeek Harness (dsh)** — MIT — <https://github.com/deepseek-ai/deepseek-harness> — the agent harness WArmy builds on: bundled runtime + plugin-first compatibility. Companions: **@nanmicoder/dsh-agent-teams** — <https://www.npmjs.com/package/@nanmicoder/dsh-agent-teams>; **node-pty** — MIT — <https://github.com/microsoft/node-pty>; **koffi** — MIT — <https://github.com/Koromix/koffi>; **protobufjs** — BSD-3-Clause — <https://github.com/protobufjs/protobuf.js>; **@google/genai** — Apache-2.0 — <https://github.com/googleapis/js-genai>.
- **Electron** — MIT — <https://github.com/electron/electron>; **Chromium** — BSD-3-Clause — <https://github.com/chromium/chromium>; **Node.js** — MIT — <https://github.com/nodejs/node> — desktop shell and runtime (a bundled `node.exe` runs the memory service in its own process).
- **SQLite** — Public Domain — <https://www.sqlite.org/>; **better-sqlite3** — MIT — <https://github.com/WiseLibs/better-sqlite3>; **better-sqlite3-multiple-ciphers** — MIT — <https://github.com/m4heshd/better-sqlite3-multiple-ciphers>; **SQLCipher** — BSD-style — <https://github.com/sqlcipher/sqlcipher>; **bindings** — MIT — <https://github.com/TooTallNate/node-bindings>; **file-uri-to-path** — MIT — <https://github.com/TooTallNate/file-uri-to-path> — the memory store (FTS5 + optional encryption, subprocess only).
- **Diwen** — CC BY 4.0 — by Pondsi, <https://github.com/Pondsi/Diwen> — concept-coordinate layer used across tool results, task state, memory gates, KB entries, summaries, profiles and the deterministic sidecar. The upstream LICENSE is included unchanged. Mechanical mapping is not semantic approval; uncertain content stays as the original text.
- **ONNX Runtime Web** — MIT — <https://github.com/microsoft/onnxruntime> — local embeddings behind every recall (WASM SIMD/WebGPU).
- **three.js** — MIT — <https://github.com/mrdoob/three.js>; **@pixiv/three-vrm** — MIT — <https://github.com/pixiv/three-vrm> — 3D/VRM rendering for the desktop companion (license text bundled beside the vendor bundle).
- **sherpa-onnx / sherpa-onnx-node** — Apache-2.0 — <https://github.com/k2-fsa/sherpa-onnx> — local speech (subprocess only).
- **hash-wasm** — MIT — <https://github.com/Daninet/hash-wasm> — argon2id/hashing in pure WASM (identity & keys).
- **franc-all** — MIT — <https://github.com/wooorm/franc> — language detection for the AI output-language guard (with **trigram-utils**, **collapse-white-space**, **n-gram**, all MIT).
- **DuckDB** — MIT — <https://github.com/duckdb/duckdb> + **@duckdb/node-api** — MIT — <https://github.com/duckdb/duckdb-node-neo> — optional local analytics (subprocess only).
- **qrcode-generator** — MIT — © Kazuhiko Arase — <https://github.com/kazuhikoarase/qrcode-generator>; **jsQR** — Apache-2.0 — <https://github.com/cozmo/jsQR> — QR encode/decode for pairing.

**Companion projects**

- **FWArmy** — <https://github.com/Pondsi/FWArmy> — the companion relay service station for WArmy: deploy a voluntary public relay site for the community, or run a private one for your own team. It pairs with WArmy's optional relay networking when direct connections aren't possible.

**Build & installer**

- **TypeScript** — Apache-2.0 — <https://github.com/microsoft/TypeScript>; **pnpm** — MIT — <https://github.com/pnpm/pnpm>; **electron-builder** — MIT — <https://github.com/electron-userland/electron-builder>; **esbuild** — MIT — <https://github.com/evanw/esbuild>; **NSIS** — zlib/libpng-style — <https://nsis.sourceforge.io/>.

**On-demand subprocess tools** (downloaded/installed only with consent, hash-pinned)

- **whisper.cpp** — MIT — <https://github.com/ggml-org/whisper.cpp>; **TripoSR** — MIT — <https://github.com/VAST-AI-Research/TripoSR> on **PyTorch** — BSD-3-Clause — <https://github.com/pytorch/pytorch> under **Python** — PSF — <https://www.python.org/>, weights from **Hugging Face** — <https://huggingface.co/>; **Docling** — MIT — <https://github.com/docling-project/docling>; **Tree-sitter / web-tree-sitter** — MIT — <https://github.com/tree-sitter/tree-sitter>.

**Protocols & optional external services** (own licenses/terms)

- **A2UI** — Apache-2.0 — <https://github.com/a2ui-project/a2ui> — official `@a2ui/agent`, `@a2ui/lit` and `@a2ui/web_core` packages power the optional interactive reply layer.
- **Model Context Protocol** — <https://modelcontextprotocol.io/> (bundled mcp-bridge implements the stdio JSON-RPC contract); **Ollama** — MIT — <https://github.com/ollama/ollama>; **ComfyUI** — GPL-3.0 — <https://github.com/comfyanonymous/ComfyUI>; **LibreOffice** — MPL-2.0 — <https://www.libreoffice.org/>; **WPS / Office** — proprietary — <https://www.wps.com/>.
- Every other dependency retains its own copyright/license; keep upstream notices when redistributing.

**无限牛马** is the Chinese name. The pixel ox is the mascot. The work is the point.

#### Sponsoring & steun

[SPONSORS.md](./SPONSORS.md) — de link om dit project te steunen.

#### Documentatie & licentie

- [说明.md](./说明.md) — volledige Chinese handleiding
- [LICENSE](./LICENSE) — Pondsi Attribution-licentie
- [Issues](https://github.com/Pondsi/WArmy/issues) — bugs en verzoeken

---

<a id="cs"></a>

## Čeština

### WArmy = Armáda soumarů (Workhorse Army). Armáda, která je tvoje.

| <strong>Agent plně pod tvou kontrolou — a který se sám vyvíjí.</strong> |
| :---: |

> **Dříve než vojska vyrazí, tajnůstkářství nikdy není příliš.**
>
> — *Zizhi Tongjian · Všeobecné zrcadlo ku pomoci vládě*

<strong>Agentní projekt plně pod tvou kontrolou, postavený tak, aby chránil tvá data.</strong> Žádný cloudový účet, žádný cloudový server, žádné tiché hlášení — WArmy běží celý na tvém vlastním stroji. Transportní vrstva je postkvantová: synchronizační handshake používá <strong>ML-KEM-768 / ML-DSA-65</strong> (FIPS 203/204), obálky přenosu jsou hybridní <strong>X25519‖ML-KEM-768</strong> s dvojitým podpisem a každá užitečná data jsou <strong>AES-256-GCM</strong>. Tvá lokální data pečetí DataVault při zamčení nebo odhlášení pomocí AES-256-GCM a lze je plánovaně exportovat a zálohovat.

> **Čím více, tím lépe. Nevedeš vojáky — vedeš ty, kdo vedou.**
>
> — *Shiji · Život markýze z Chuaj-jinu*

Tvým úkolem je držet celý obraz a určovat směr; jak se má pracovat a jak se mají úkoly rozdělit, plánují specializovaní agenti — ti vedou další agenty ke společnému dokončení. Nech agenty velet agentům: dělit úkol, vysílat podagenty, koordinovat se na sdílené desce. Projektová relace může pozvat několik lidí a několik agentů do jedné místnosti, takže skutečný projekt společně dokončí mnoho lidí a mnoho agentů — bez zmatku a tření při předávání.

> **Přežití a zkázu, bezpečí a nebezpečí nehledej mimo sebe.**
>
> — *Lüshi Chunqiu · O poznání sebe sama*

S veřejnou IP nebo v LAN nesou <strong>přímá spojení SecureMesh</strong> (čistě PQ handshake, kontrola seznamu, ochrana proti přehrání) spolupráci více lidí bez prostředníka. A vestavěná <strong>webová ovládací stránka</strong> tě kdykoli a z libovolného prohlížeče telefonu drží ve spojení s tvými agenty.

> **Tajně choval tři tisíce mužů zavázaných smrti, rozptýlených v zástupu; jednoho jitra se sešli a nikdo nevěděl, odkud vyšli.**
>
> — *Kniha Ťin · Letopisy císaře Ťinga*

Můžeš se připojit k <strong>síti DHT</strong> (styl Kademlia, podepsané a šifrované záznamy, odolné vůči rollbacku, s omezením rychlosti) a najít se podle otisku; když přímá cesta selže, mluvte přes vlastní nebo cizí <strong>přenosovou stanici ([FWArmy](https://github.com/Pondsi/FWArmy))</strong> — end-to-end šifrované obálky, které přenos nedokáže vyložit. Několik veřejně prospěšných přenosů je vestavěných a funguje ihned; doporučujeme zveřejňovat dobrovolná pověření FWArmy a pověření F přenosů (pro propojování FWArmy mezi sebou), aby vznikla skutečně decentralizovaná základní síť dostupná všem.

> **Vladař, který mlčí nedokáže, ztrácí ministry; ministr, který mlčí nedokáže, ztrácí sám sebe; věc neuchovaná v tajnosti končí škodou. Proto je ušlechtilý opatrný a nemluví.**
>
> — *Zhouyi · Si-c' I (Kniha proměn)*

Vícevrstvý, odstupňovaný systém tajnosti zajišťuje, že agent v relaci s více lidmi neprozradí tajemství: znalosti jsou rozděleny do <strong>tří vrstev</strong>, citlivost obsahu určuje spodní hranici a přísnější vrstva vyhrává. V místnosti plné lidí agent nevyzradí to, co nikdy nesměl číst. Relace mohou také běžet v <strong>kontejneru</strong>, izolovaně od hostitele.

> **Každý den poznávej, co ještě nevíš; každý měsíc nezapomínej, co už umíš.**
>
> — *Lunyu · Ce-čang (Rozhovory)*

Paměťový systém, který nepotřebuje kompresi kontextu: nic starého se tiše neslisuje ani nevyhazuje. Co je důležité, usadí se samo; co budeš brzy potřebovat, se probudí předem; a z nejslabší stopy se dostaneš až k původním slovům a jejich zdroji. Zůstává dohledatelný, ať toho víš sebevíc — unese znalostní báze v desítkách milionů — a s růstem dat se nehroutí. Jednou větou: paměť, která roste s tebou, přináší do hovoru jen to podstatné a nikdy neztrácí, odkud věci přišly.

Světové souřadnice — <strong>Mengdong</strong>: samotný agent je počátkem souřadnic a vše, co potká, se do nich ukládá, aby chápal souvislosti mezi věcmi. Jak ho používáš, Mengdong roste a tvůj agent získává vlastní světonázor.

<strong>Předpověď, kvalita, chování, světové souřadnice a další mají každý svůj systém sebezlepšování: v nečinnosti se nepřetržitě zdokonalují a Pareto/monotónní rohatky zaručují, že měřené metriky nikdy neustoupí.</strong>

> **Řeč je hlas mysli, písmo její obraz.**
>
> — *Fajan · Tázání se ducha*

Náš vlastní systém <strong>Diwen</strong>: strojově ověřitelný souřadnicový systém pojmů pro komunikaci agent–agent, interní komunikaci hostitele a faktické informace. <strong>Nulový drift</strong> (týž fakt se vždy vykreslí do téhož řetězce — napříč koly i napříč modely), <strong>nulová ztráta</strong> (originální text vždy zůstává a je kdykoli čitelný) a skutečná <strong>úspora tokenů</strong> (naměřeno −73,9 % u strukturovaných odkazů, −84,5 % podle id). Co čteš ty, zůstává přirozený jazyk; co čtou stroje, zůstává přesné.

> **Buď svým vlastním pánem. Vše je ve mně dovršeno — co by chybělo?**
>
> — *Lu Ťiou-jüan · Zapsaná slova, sv. 35*

Samotný projekt je open source (zdrojový kód je veřejný) pod licencí <strong>Pondsi Attribution</strong>: uvedení autora musí obsahovat <strong>Pondsi</strong> — přidejte jméno Pondsi do oznámení; vedle něj mohou být uvedena i jiná jména (nemusí být uvedeno pouze Pondsi) — originál, úprava i úryvek, pro vlastní použití i pro šíření. Rozšiřitelnost je stejně otevřená: instaluj <strong>pluginy, dovednosti a MCP servery</strong> a sám přetvářej rozhraní i funkce. Tato legie je tvoje — odpovídáš za ni i za to, aby byla lepší.

#### Přehled funkcí

[Filozofie vývoje](./开发理念.md)

(doplníme později)

#### Poděkování

WArmy stands on open-source work. Resolved dependency versions are listed in `pnpm-lock.yaml`; package manifests and bundled upstream notices identify their licenses.

**Bundled runtime & UI**

- **DeepSeek Harness (dsh)** — MIT — <https://github.com/deepseek-ai/deepseek-harness> — the agent harness WArmy builds on: bundled runtime + plugin-first compatibility. Companions: **@nanmicoder/dsh-agent-teams** — <https://www.npmjs.com/package/@nanmicoder/dsh-agent-teams>; **node-pty** — MIT — <https://github.com/microsoft/node-pty>; **koffi** — MIT — <https://github.com/Koromix/koffi>; **protobufjs** — BSD-3-Clause — <https://github.com/protobufjs/protobuf.js>; **@google/genai** — Apache-2.0 — <https://github.com/googleapis/js-genai>.
- **Electron** — MIT — <https://github.com/electron/electron>; **Chromium** — BSD-3-Clause — <https://github.com/chromium/chromium>; **Node.js** — MIT — <https://github.com/nodejs/node> — desktop shell and runtime (a bundled `node.exe` runs the memory service in its own process).
- **SQLite** — Public Domain — <https://www.sqlite.org/>; **better-sqlite3** — MIT — <https://github.com/WiseLibs/better-sqlite3>; **better-sqlite3-multiple-ciphers** — MIT — <https://github.com/m4heshd/better-sqlite3-multiple-ciphers>; **SQLCipher** — BSD-style — <https://github.com/sqlcipher/sqlcipher>; **bindings** — MIT — <https://github.com/TooTallNate/node-bindings>; **file-uri-to-path** — MIT — <https://github.com/TooTallNate/file-uri-to-path> — the memory store (FTS5 + optional encryption, subprocess only).
- **Diwen** — CC BY 4.0 — by Pondsi, <https://github.com/Pondsi/Diwen> — concept-coordinate layer used across tool results, task state, memory gates, KB entries, summaries, profiles and the deterministic sidecar. The upstream LICENSE is included unchanged. Mechanical mapping is not semantic approval; uncertain content stays as the original text.
- **ONNX Runtime Web** — MIT — <https://github.com/microsoft/onnxruntime> — local embeddings behind every recall (WASM SIMD/WebGPU).
- **three.js** — MIT — <https://github.com/mrdoob/three.js>; **@pixiv/three-vrm** — MIT — <https://github.com/pixiv/three-vrm> — 3D/VRM rendering for the desktop companion (license text bundled beside the vendor bundle).
- **sherpa-onnx / sherpa-onnx-node** — Apache-2.0 — <https://github.com/k2-fsa/sherpa-onnx> — local speech (subprocess only).
- **hash-wasm** — MIT — <https://github.com/Daninet/hash-wasm> — argon2id/hashing in pure WASM (identity & keys).
- **franc-all** — MIT — <https://github.com/wooorm/franc> — language detection for the AI output-language guard (with **trigram-utils**, **collapse-white-space**, **n-gram**, all MIT).
- **DuckDB** — MIT — <https://github.com/duckdb/duckdb> + **@duckdb/node-api** — MIT — <https://github.com/duckdb/duckdb-node-neo> — optional local analytics (subprocess only).
- **qrcode-generator** — MIT — © Kazuhiko Arase — <https://github.com/kazuhikoarase/qrcode-generator>; **jsQR** — Apache-2.0 — <https://github.com/cozmo/jsQR> — QR encode/decode for pairing.

**Companion projects**

- **FWArmy** — <https://github.com/Pondsi/FWArmy> — the companion relay service station for WArmy: deploy a voluntary public relay site for the community, or run a private one for your own team. It pairs with WArmy's optional relay networking when direct connections aren't possible.

**Build & installer**

- **TypeScript** — Apache-2.0 — <https://github.com/microsoft/TypeScript>; **pnpm** — MIT — <https://github.com/pnpm/pnpm>; **electron-builder** — MIT — <https://github.com/electron-userland/electron-builder>; **esbuild** — MIT — <https://github.com/evanw/esbuild>; **NSIS** — zlib/libpng-style — <https://nsis.sourceforge.io/>.

**On-demand subprocess tools** (downloaded/installed only with consent, hash-pinned)

- **whisper.cpp** — MIT — <https://github.com/ggml-org/whisper.cpp>; **TripoSR** — MIT — <https://github.com/VAST-AI-Research/TripoSR> on **PyTorch** — BSD-3-Clause — <https://github.com/pytorch/pytorch> under **Python** — PSF — <https://www.python.org/>, weights from **Hugging Face** — <https://huggingface.co/>; **Docling** — MIT — <https://github.com/docling-project/docling>; **Tree-sitter / web-tree-sitter** — MIT — <https://github.com/tree-sitter/tree-sitter>.

**Protocols & optional external services** (own licenses/terms)

- **A2UI** — Apache-2.0 — <https://github.com/a2ui-project/a2ui> — official `@a2ui/agent`, `@a2ui/lit` and `@a2ui/web_core` packages power the optional interactive reply layer.
- **Model Context Protocol** — <https://modelcontextprotocol.io/> (bundled mcp-bridge implements the stdio JSON-RPC contract); **Ollama** — MIT — <https://github.com/ollama/ollama>; **ComfyUI** — GPL-3.0 — <https://github.com/comfyanonymous/ComfyUI>; **LibreOffice** — MPL-2.0 — <https://www.libreoffice.org/>; **WPS / Office** — proprietary — <https://www.wps.com/>.
- Every other dependency retains its own copyright/license; keep upstream notices when redistributing.

**无限牛马** is the Chinese name. The pixel ox is the mascot. The work is the point.

#### Sponzoring a podpora

[SPONSORS.md](./SPONSORS.md) — odkaz na podporu tohoto projektu.

#### Dokumentace a licence

- [说明.md](./说明.md) — úplná čínská příručka
- [LICENSE](./LICENSE) — licence Pondsi Attribution
- [Issues](https://github.com/Pondsi/WArmy/issues) — chyby a návrhy

---

<a id="nb"></a>

## Norsk bokmål

### WArmy = Hær av arbeidshester (Workhorse Army). En hær som er din.

| <strong>En agent du har full kontroll over — og som utvikler seg selv.</strong> |
| :---: |

> **Før hærene marsjerer, er hemmelighold aldri for mye.**
>
> — *Zizhi Tongjian · Det altomfattende speil til hjelp for styret*

<strong>Et agentprosjekt helt under din kontroll, bygget for å verne dataene dine.</strong> Ingen skykonto, ingen skytjener, ingen stille rapportering — WArmy kjører helt og holdent på din egen maskin. Transportlaget er postkvantisk: synk-håndtrykket bruker <strong>ML-KEM-768 / ML-DSA-65</strong> (FIPS 203/204), relékonvolutter er hybride <strong>X25519‖ML-KEM-768</strong> med dobbel signatur, og hele lasten er <strong>AES-256-GCM</strong>. Dine lokale data forsegles med AES-256-GCM av DataVault når du låser eller logger ut, og kan eksporteres og sikkerhetskopieres etter plan.

> **Jo flere, jo bedre. Du fører ikke soldater — du fører dem som fører.**
>
> — *Shiji · Livet til markien av Huaiyin*

Du holder hele bildet og stikker ut kursen; hvordan det skal utføres og hvordan oppgavene skal fordeles, planlegges av dedikerte agenter — de fører flere agenter fram til felles fullførelse. La agenter kommandere agenter: dele oppgaven, sende underagenter, samordne på en felles tavle. En prosjektøkt kan invitere flere mennesker og flere agenter inn i samme rom, slik at et virkelig prosjekt fullføres av mange mennesker og mange agenter sammen — uten forvirring og gnidninger ved overlevering.

> **Bestand og undergang, trygghet og fare: søk dem ikke utenfor deg selv.**
>
> — *Lüshi Chunqiu · Om selvinnsikt*

Med offentlig IP eller i LAN bærer <strong>direkte SecureMesh-forbindelser</strong> (rent PQ-håndtrykk, listekontroll, vern mot gjenspill) samarbeid mellom flere uten mellommann. Og en innebygd <strong>nettkontrollside</strong> holder deg i kontakt med agentene dine når som helst, fra enhver mobilnettleser.

> **I hemmelighet fostret han tre tusen menn svorne til døden, spredt i mengden; en morgen samlet de seg, og ingen visste hvor de var kommet fra.**
>
> — *Jins bok · Keiser Jings annaler*

Du kan bli med i <strong>DHT-nettet</strong> (Kademlia-stil, signerte og krypterte poster, rollback-faste, med hastighetsgrense) og finne hverandre via fingeravtrykk; når den direkte veien svikter, tal gjennom din egen eller en tredjeparts <strong>reléstasjon ([FWArmy](https://github.com/Pondsi/FWArmy))</strong> — ende-til-ende-krypterte konvolutter som reléet ikke kan tyde. Flere allmennyttige reléer er innebygd og virker straks; vi oppfordrer til å publisere frivillige FWArmy-legitimasjoner og F-relé-legitimasjoner (for netting mellom FWArmy-enheter), slik at det dannes et virkelig desentralisert grunnnett som alle kan bruke.

> **En hersker som ikke tier, mister sine ministre; en minister som ikke tier, mister seg selv; et ærend som ikke ties om, ender i skade. Derfor er den edle varsom og taler ikke.**
>
> — *Zhouyi · Xici I (Forandringenes bok)*

Et flerlags, gradert taushetssystem sikrer at en agent ikke lekker hemmeligheter i en økt med flere mennesker: kunnskap deles i <strong>tre lag</strong>, innholdets sensitivitet setter gulvet og det strengste laget vinner. I et rom fullt av mennesker gir en agent ikke videre det den aldri hadde rett til å lese. Økter kan også kjøre i en <strong>container</strong>, isolert fra verten.

> **Lær hver dag det du ennå ikke vet; glem hver måned ikke det du allerede kan.**
>
> — *Lunyu · Zizhang (Samtalene)*

Et minnesystem som ikke trenger kontekstkompresjon: ingenting gammelt presses stille sammen eller kastes. Det viktige bunnfeller seg selv; det du snart trenger, vekkes på forhånd; og fra det svakeste hint følger det sporet helt tilbake til de opprinnelige ordene og kilden deres. Det forblir søkbart uansett hvor mye du vet — kunnskapsbaser i titalls millioner støttes — og det bryter ikke sammen når dataene vokser. I én setning: et minne som vokser med deg, bare tar med det relevante inn i samtalen, og aldri mister hvor tingene kom fra.

Verdenskoordinater — <strong>Mengdong</strong>: med agenten selv som origo plasseres alt den møter inni der, så den forstår hvordan ting henger sammen. Etter hvert som du bruker den, vokser Mengdong, og agenten din får sitt eget verdensbilde.

<strong>Prediksjon, kvalitet, atferd, verdenskoordinater og mer har hvert sitt selvutviklingssystem: de forbedres uavbrutt i tomgang, og Pareto/monotone skralle sikrer at målte tall aldri går tilbake.</strong>

> **Talen er hjertets røst, skriften dets bilde.**
>
> — *Fayan · Å spørre om ånden*

Vårt eget <strong>Diwen</strong>-system: et maskinverifiserbart koordinatsystem for begreper til agent-til-agent-trafikk, vert-intern trafikk og faktainformasjon. <strong>Null drift</strong> (samme faktum gjengis alltid til samme streng — på tvers av runder og modeller), <strong>null tap</strong> (originalteksten består alltid og er lesbar når som helst) og reell <strong>tokenbesparelse</strong> (målt −73,9 % for strukturerte referanser, −84,5 % etter id). Det du leser, forblir naturlig språk; det maskiner leser, forblir presist.

> **Vær din egen herre. Alt er fullbrakt i meg — hva skulle mangle?**
>
> — *Lu Jiuyuan · Nedtegnede ord, bd. 35*

Selve prosjektet er åpen kildekode (kildekoden er offentlig) under <strong>Pondsi Attribution-lisensen</strong>: krediteringen må inkludere <strong>Pondsi</strong> — legg til Pondsis navn i krediteringen; andre navn og bidrag kan stå ved siden av (det må ikke bare være Pondsi) — original, endret eller utdrag, til eget bruk eller til distribusjon. Utvidelsesmulighetene er like åpne: installer <strong>plugins, ferdigheter og MCP-tjenere</strong> og omskap selv grensesnitt og funksjoner. Denne legionen er din — du har ansvaret for den, og for å gjøre den bedre.

#### Funksjonsoversikt

[Utviklingsfilosofi](./开发理念.md)

(legges til senere)

#### Anerkjennelser

WArmy stands on open-source work. Resolved dependency versions are listed in `pnpm-lock.yaml`; package manifests and bundled upstream notices identify their licenses.

**Bundled runtime & UI**

- **DeepSeek Harness (dsh)** — MIT — <https://github.com/deepseek-ai/deepseek-harness> — the agent harness WArmy builds on: bundled runtime + plugin-first compatibility. Companions: **@nanmicoder/dsh-agent-teams** — <https://www.npmjs.com/package/@nanmicoder/dsh-agent-teams>; **node-pty** — MIT — <https://github.com/microsoft/node-pty>; **koffi** — MIT — <https://github.com/Koromix/koffi>; **protobufjs** — BSD-3-Clause — <https://github.com/protobufjs/protobuf.js>; **@google/genai** — Apache-2.0 — <https://github.com/googleapis/js-genai>.
- **Electron** — MIT — <https://github.com/electron/electron>; **Chromium** — BSD-3-Clause — <https://github.com/chromium/chromium>; **Node.js** — MIT — <https://github.com/nodejs/node> — desktop shell and runtime (a bundled `node.exe` runs the memory service in its own process).
- **SQLite** — Public Domain — <https://www.sqlite.org/>; **better-sqlite3** — MIT — <https://github.com/WiseLibs/better-sqlite3>; **better-sqlite3-multiple-ciphers** — MIT — <https://github.com/m4heshd/better-sqlite3-multiple-ciphers>; **SQLCipher** — BSD-style — <https://github.com/sqlcipher/sqlcipher>; **bindings** — MIT — <https://github.com/TooTallNate/node-bindings>; **file-uri-to-path** — MIT — <https://github.com/TooTallNate/file-uri-to-path> — the memory store (FTS5 + optional encryption, subprocess only).
- **Diwen** — CC BY 4.0 — by Pondsi, <https://github.com/Pondsi/Diwen> — concept-coordinate layer used across tool results, task state, memory gates, KB entries, summaries, profiles and the deterministic sidecar. The upstream LICENSE is included unchanged. Mechanical mapping is not semantic approval; uncertain content stays as the original text.
- **ONNX Runtime Web** — MIT — <https://github.com/microsoft/onnxruntime> — local embeddings behind every recall (WASM SIMD/WebGPU).
- **three.js** — MIT — <https://github.com/mrdoob/three.js>; **@pixiv/three-vrm** — MIT — <https://github.com/pixiv/three-vrm> — 3D/VRM rendering for the desktop companion (license text bundled beside the vendor bundle).
- **sherpa-onnx / sherpa-onnx-node** — Apache-2.0 — <https://github.com/k2-fsa/sherpa-onnx> — local speech (subprocess only).
- **hash-wasm** — MIT — <https://github.com/Daninet/hash-wasm> — argon2id/hashing in pure WASM (identity & keys).
- **franc-all** — MIT — <https://github.com/wooorm/franc> — language detection for the AI output-language guard (with **trigram-utils**, **collapse-white-space**, **n-gram**, all MIT).
- **DuckDB** — MIT — <https://github.com/duckdb/duckdb> + **@duckdb/node-api** — MIT — <https://github.com/duckdb/duckdb-node-neo> — optional local analytics (subprocess only).
- **qrcode-generator** — MIT — © Kazuhiko Arase — <https://github.com/kazuhikoarase/qrcode-generator>; **jsQR** — Apache-2.0 — <https://github.com/cozmo/jsQR> — QR encode/decode for pairing.

**Companion projects**

- **FWArmy** — <https://github.com/Pondsi/FWArmy> — the companion relay service station for WArmy: deploy a voluntary public relay site for the community, or run a private one for your own team. It pairs with WArmy's optional relay networking when direct connections aren't possible.

**Build & installer**

- **TypeScript** — Apache-2.0 — <https://github.com/microsoft/TypeScript>; **pnpm** — MIT — <https://github.com/pnpm/pnpm>; **electron-builder** — MIT — <https://github.com/electron-userland/electron-builder>; **esbuild** — MIT — <https://github.com/evanw/esbuild>; **NSIS** — zlib/libpng-style — <https://nsis.sourceforge.io/>.

**On-demand subprocess tools** (downloaded/installed only with consent, hash-pinned)

- **whisper.cpp** — MIT — <https://github.com/ggml-org/whisper.cpp>; **TripoSR** — MIT — <https://github.com/VAST-AI-Research/TripoSR> on **PyTorch** — BSD-3-Clause — <https://github.com/pytorch/pytorch> under **Python** — PSF — <https://www.python.org/>, weights from **Hugging Face** — <https://huggingface.co/>; **Docling** — MIT — <https://github.com/docling-project/docling>; **Tree-sitter / web-tree-sitter** — MIT — <https://github.com/tree-sitter/tree-sitter>.

**Protocols & optional external services** (own licenses/terms)

- **A2UI** — Apache-2.0 — <https://github.com/a2ui-project/a2ui> — official `@a2ui/agent`, `@a2ui/lit` and `@a2ui/web_core` packages power the optional interactive reply layer.
- **Model Context Protocol** — <https://modelcontextprotocol.io/> (bundled mcp-bridge implements the stdio JSON-RPC contract); **Ollama** — MIT — <https://github.com/ollama/ollama>; **ComfyUI** — GPL-3.0 — <https://github.com/comfyanonymous/ComfyUI>; **LibreOffice** — MPL-2.0 — <https://www.libreoffice.org/>; **WPS / Office** — proprietary — <https://www.wps.com/>.
- Every other dependency retains its own copyright/license; keep upstream notices when redistributing.

**无限牛马** is the Chinese name. The pixel ox is the mascot. The work is the point.

#### Sponsing og støtte

[SPONSORS.md](./SPONSORS.md) — lenken for å støtte dette prosjektet.

#### Dokumentasjon og lisens

- [说明.md](./说明.md) — full kinesisk håndbok
- [LICENSE](./LICENSE) — Pondsi Attribution-lisens
- [Issues](https://github.com/Pondsi/WArmy/issues) — feil og ønsker

---

<a id="pt"></a>

## Português

### WArmy = Exército de bestas de carga (Workhorse Army). Um exército que é teu.

| <strong>Um agente totalmente sob o teu controlo — e que evolui por si.</strong> |
| :---: |

> **Antes de os exércitos marcharem, o segredo nunca é demais.**
>
> — *Zizhi Tongjian · Espelho abrangente para auxiliar o governo*

<strong>Um projeto de agentes totalmente sob o teu controlo, feito para guardar os teus dados.</strong> Sem conta na nuvem, sem servidor na nuvem, sem relatórios silenciosos — o WArmy corre inteiramente na tua máquina. A camada de transporte é pós-quântica: o aperto de mão de sincronização usa <strong>ML-KEM-768 / ML-DSA-65</strong> (FIPS 203/204), os envelopes de retransmissão são híbridos <strong>X25519‖ML-KEM-768</strong> com assinatura dupla, e toda a carga útil é <strong>AES-256-GCM</strong>. Os teus dados locais são selados com AES-256-GCM pelo DataVault ao bloquear ou terminar sessão, e podem ser exportados e salvaguardados conforme calendário.

> **Quanto mais, melhor. Não conduzes soldados — conduzes aqueles que conduzem.**
>
> — *Shiji · A vida do marquês de Huaiyin*

A ti cabe segurar o quadro inteiro e definir a direção; como executar e como dividir as tarefas fica com agentes dedicados — eles planeiam e conduzem mais agentes até à conclusão conjunta. Deixa os agentes comandarem agentes: dividir a tarefa, despachar subagentes, coordenar num quadro partilhado. Uma sessão de projeto pode convidar várias pessoas e vários agentes para uma mesma sala, para que um projeto real seja concluído por muitas pessoas e muitos agentes em conjunto — sem a confusão e o atrito das passagens.

> **A sobrevivência e a ruína, a segurança e o perigo: não os procures fora de ti.**
>
> — *Lüshi Chunqiu · Sobre o conhecimento de si*

Com IP público ou em LAN, as <strong>ligações diretas SecureMesh</strong> (aperto de mão puramente PQ, verificação de lista, proteção contra repetição) suportam colaboração multiutilizador sem intermediário. E uma <strong>página de controlo web</strong> integrada mantém-te em contacto com os teus agentes a qualquer hora, a partir de qualquer navegador do telemóvel.

> **Criou em segredo três mil homens votados à morte, dispersos na multidão; numa manhã reuniram-se e ninguém soube donde tinham saído.**
>
> — *Livro dos Jin · Anais do imperador Jing*

Podes juntar-te à <strong>rede DHT</strong> (estilo Kademlia, registos assinados e cifrados, imunes a rollback, com limite de taxa) e encontrar-vos pela impressão digital; quando a via direta falha, falem através de uma <strong>estação retransmissora ([FWArmy](https://github.com/Pondsi/FWArmy))</strong> própria ou de terceiros — envelopes cifrados ponta a ponta que o retransmissor não consegue interpretar. Vários retransmissores de interesse público estão integrados e funcionam de imediato; encorajamos a publicação voluntária de credenciais FWArmy e de credenciais de retransmissores F (para interligar FWArmy entre si), para formar uma rede básica verdadeiramente descentralizada e aberta a todos.

> **Um príncipe que não se cala perde os ministros; um ministro que não se cala perde-se a si mesmo; um assunto não guardado acaba em dano. Por isso o nobre é reservado e não divulga.**
>
> — *Zhouyi · Xici I (Livro das Mutações)*

Um sistema de sigilo graduado e multicamada garante que um agente não revele segredos numa sessão com várias pessoas: o conhecimento divide-se em <strong>três camadas</strong>, a sensibilidade do conteúdo define o piso e a camada mais estrita vence. Numa sala cheia de gente, um agente não entrega aquilo que nunca teve licença de ler. As sessões também podem correr num <strong>contentor</strong>, isoladas do anfitrião.

> **Aprende cada dia o que ainda ignoras; não esqueças cada mês o que já sabes fazer.**
>
> — *Lunyu · Zizhang (Diálogos)*

Um sistema de memória que não precisa de comprimir o contexto: nada de antigo é espremido ou deitado fora em silêncio. O que importa assenta por si; o que vais precisar é despertado antes; e do mais ténue indício segue o rasto até às palavras originais e à sua fonte. Continua a encontrar-se por muito que saibas — suporta bases de conhecimento de dezenas de milhões — e não colapsa à medida que os dados crescem. Numa frase: memória que cresce contigo, traz para a conversa apenas o relevante e nunca perde de onde as coisas vieram.

Coordenadas do mundo — <strong>Mengdong</strong>: com o próprio agente como origem, tudo o que encontra é colocado lá dentro, para compreender como as coisas se ligam entre si. À medida que o usas, Mengdong cresce e o teu agente ganha uma visão do mundo própria.

<strong>Previsão, qualidade, comportamento, coordenadas do mundo e mais têm cada um o seu sistema de autoevolução: melhoram sem cessar em repouso, e catracas de Pareto/monotónicas garantem que as métricas medidas nunca regridem.</strong>

> **A palavra é a voz do coração, a escrita a sua imagem.**
>
> — *Fayan · Perguntando ao espírito*

O nosso próprio sistema <strong>Diwen</strong>: um sistema de coordenadas conceptuais verificável por máquina para comunicação agente-agente, comunicação interna do anfitrião e informação factual. <strong>Zero deriva</strong> (o mesmo facto é sempre renderizado na mesma cadeia — entre rondas e entre modelos), <strong>zero perda</strong> (o texto original permanece sempre, legível a qualquer momento) e <strong>poupança real de tokens</strong> (medido −73,9% nas referências estruturadas, −84,5% por id). O que tu lês continua a ser linguagem natural; o que as máquinas leem continua exato.

> **Sê senhor de ti mesmo. Tudo está consumado em mim — que poderia faltar?**
>
> — *Lu Jiuyuan · Palavras registadas, vol. 35*

O projeto em si é de código aberto (o código-fonte é público) sob a <strong>licença Pondsi Attribution</strong>: a atribuição deve incluir <strong>Pondsi</strong> — acrescente o nome de Pondsi aos créditos; outros autores ou créditos podem aparecer junto (Pondsi não precisa ser o único nome citado) — original, modificado ou excerto, para uso pessoal ou para distribuição. A extensibilidade é igualmente aberta: instala <strong>plugins, competências e servidores MCP</strong>, e remodela tu mesmo a interface e as funções. Esta legião é tua — és responsável por ela e por torná-la melhor.

#### Visão geral das funcionalidades

[Filosofia de desenvolvimento](./开发理念.md)

(a adicionar mais tarde)

#### Agradecimentos

WArmy stands on open-source work. Resolved dependency versions are listed in `pnpm-lock.yaml`; package manifests and bundled upstream notices identify their licenses.

**Bundled runtime & UI**

- **DeepSeek Harness (dsh)** — MIT — <https://github.com/deepseek-ai/deepseek-harness> — the agent harness WArmy builds on: bundled runtime + plugin-first compatibility. Companions: **@nanmicoder/dsh-agent-teams** — <https://www.npmjs.com/package/@nanmicoder/dsh-agent-teams>; **node-pty** — MIT — <https://github.com/microsoft/node-pty>; **koffi** — MIT — <https://github.com/Koromix/koffi>; **protobufjs** — BSD-3-Clause — <https://github.com/protobufjs/protobuf.js>; **@google/genai** — Apache-2.0 — <https://github.com/googleapis/js-genai>.
- **Electron** — MIT — <https://github.com/electron/electron>; **Chromium** — BSD-3-Clause — <https://github.com/chromium/chromium>; **Node.js** — MIT — <https://github.com/nodejs/node> — desktop shell and runtime (a bundled `node.exe` runs the memory service in its own process).
- **SQLite** — Public Domain — <https://www.sqlite.org/>; **better-sqlite3** — MIT — <https://github.com/WiseLibs/better-sqlite3>; **better-sqlite3-multiple-ciphers** — MIT — <https://github.com/m4heshd/better-sqlite3-multiple-ciphers>; **SQLCipher** — BSD-style — <https://github.com/sqlcipher/sqlcipher>; **bindings** — MIT — <https://github.com/TooTallNate/node-bindings>; **file-uri-to-path** — MIT — <https://github.com/TooTallNate/file-uri-to-path> — the memory store (FTS5 + optional encryption, subprocess only).
- **Diwen** — CC BY 4.0 — by Pondsi, <https://github.com/Pondsi/Diwen> — concept-coordinate layer used across tool results, task state, memory gates, KB entries, summaries, profiles and the deterministic sidecar. The upstream LICENSE is included unchanged. Mechanical mapping is not semantic approval; uncertain content stays as the original text.
- **ONNX Runtime Web** — MIT — <https://github.com/microsoft/onnxruntime> — local embeddings behind every recall (WASM SIMD/WebGPU).
- **three.js** — MIT — <https://github.com/mrdoob/three.js>; **@pixiv/three-vrm** — MIT — <https://github.com/pixiv/three-vrm> — 3D/VRM rendering for the desktop companion (license text bundled beside the vendor bundle).
- **sherpa-onnx / sherpa-onnx-node** — Apache-2.0 — <https://github.com/k2-fsa/sherpa-onnx> — local speech (subprocess only).
- **hash-wasm** — MIT — <https://github.com/Daninet/hash-wasm> — argon2id/hashing in pure WASM (identity & keys).
- **franc-all** — MIT — <https://github.com/wooorm/franc> — language detection for the AI output-language guard (with **trigram-utils**, **collapse-white-space**, **n-gram**, all MIT).
- **DuckDB** — MIT — <https://github.com/duckdb/duckdb> + **@duckdb/node-api** — MIT — <https://github.com/duckdb/duckdb-node-neo> — optional local analytics (subprocess only).
- **qrcode-generator** — MIT — © Kazuhiko Arase — <https://github.com/kazuhikoarase/qrcode-generator>; **jsQR** — Apache-2.0 — <https://github.com/cozmo/jsQR> — QR encode/decode for pairing.

**Companion projects**

- **FWArmy** — <https://github.com/Pondsi/FWArmy> — the companion relay service station for WArmy: deploy a voluntary public relay site for the community, or run a private one for your own team. It pairs with WArmy's optional relay networking when direct connections aren't possible.

**Build & installer**

- **TypeScript** — Apache-2.0 — <https://github.com/microsoft/TypeScript>; **pnpm** — MIT — <https://github.com/pnpm/pnpm>; **electron-builder** — MIT — <https://github.com/electron-userland/electron-builder>; **esbuild** — MIT — <https://github.com/evanw/esbuild>; **NSIS** — zlib/libpng-style — <https://nsis.sourceforge.io/>.

**On-demand subprocess tools** (downloaded/installed only with consent, hash-pinned)

- **whisper.cpp** — MIT — <https://github.com/ggml-org/whisper.cpp>; **TripoSR** — MIT — <https://github.com/VAST-AI-Research/TripoSR> on **PyTorch** — BSD-3-Clause — <https://github.com/pytorch/pytorch> under **Python** — PSF — <https://www.python.org/>, weights from **Hugging Face** — <https://huggingface.co/>; **Docling** — MIT — <https://github.com/docling-project/docling>; **Tree-sitter / web-tree-sitter** — MIT — <https://github.com/tree-sitter/tree-sitter>.

**Protocols & optional external services** (own licenses/terms)

- **A2UI** — Apache-2.0 — <https://github.com/a2ui-project/a2ui> — official `@a2ui/agent`, `@a2ui/lit` and `@a2ui/web_core` packages power the optional interactive reply layer.
- **Model Context Protocol** — <https://modelcontextprotocol.io/> (bundled mcp-bridge implements the stdio JSON-RPC contract); **Ollama** — MIT — <https://github.com/ollama/ollama>; **ComfyUI** — GPL-3.0 — <https://github.com/comfyanonymous/ComfyUI>; **LibreOffice** — MPL-2.0 — <https://www.libreoffice.org/>; **WPS / Office** — proprietary — <https://www.wps.com/>.
- Every other dependency retains its own copyright/license; keep upstream notices when redistributing.

**无限牛马** is the Chinese name. The pixel ox is the mascot. The work is the point.

#### Patrocínio e apoio

[SPONSORS.md](./SPONSORS.md) — o link para apoiar este projeto.

#### Documentação e licença

- [说明.md](./说明.md) — manual chinês completo
- [LICENSE](./LICENSE) — licença Pondsi Attribution
- [Issues](https://github.com/Pondsi/WArmy/issues) — erros e pedidos

---

<a id="ja"></a>

## 日本語

### WArmy ＝ 無限社畜（Workhorse Army）。あなたの軍団。

| <strong>あなたが完全に支配し、自ら進化するエージェント。</strong> |
| :---: |

> **軍が動く前に、密を厭うということはない。**
>
> — *資治通鑑*

<strong>あなたが完全に支配するエージェント・プロジェクトであり、あなたのデータを守るために作られています。</strong>クラウドアカウントも、クラウドサーバも、無言の送信もありません — WArmy は丸ごとあなたのマシンだけで動きます。伝送層はポスト量子です。同期ハンドシェイクは <strong>ML-KEM-768 / ML-DSA-65</strong>（FIPS 203/204）、中継エンベロープは <strong>X25519‖ML-KEM-768 ハイブリッド KEM ＋ 二重署名</strong>、ペイロードはすべて <strong>AES-256-GCM</strong>。ローカルデータはロック／ログアウト時に DataVault が AES-256-GCM で封緘し、スケジュールに従って書き出しとバックアップができます。

> **多ければ多いほどよい。あなたは兵を率いるのではない、率いる者を率いるのだ。**
>
> — *史記・淮陰侯列伝*

全体を見渡し方向を定めるのはあなたの役目。どう実行し、仕事をどう割り振るかは専門のエージェントが企画し、彼らはさらに多くのエージェントを率いて共に仕上げます。社畜に社畜を指揮させましょう — タスクを割り、分身を遣わし、共有ボードで協調する。プロジェクト会話は複数の人間と複数のエージェントを一室に招けるので、実際のプロジェクトは大勢の人と大勢の社畜が一緒に仕上げます — 引き継ぎの混乱と煩わしさから解放されて。

> **存亡と安危を、外に求めるな。**
>
> — *呂氏春秋・不苟論・自知*

グローバル IP や LAN があれば、<strong>SecureMesh 直接接続</strong>（純 PQ ハンドシェイク、名簿照合、リプレイ防御）が中間者なしに多人協働を支えます。そして内蔵の <strong>WEB 操控ページ</strong>が、いつでも、どの携帯ブラウザからでも、あなたのエージェントとの連絡を保ちます。

> **密かに死を誓った三千を養い、群衆の中に散らしておいた。ある朝それが集まり、誰もその出所を知らなかった。**
>
> — *晋書・景帝紀*

<strong>DHT ネットワーク</strong>に参加できます（Kademlia 風、署名＋暗号化レコード、ロールバック不可、レート制限）。フィンガープリントで互いを見つけ、直接経路が駄目なら自前または第三者の<strong>中継ステーション（[FWArmy](https://github.com/Pondsi/FWArmy)）</strong>でやり取りします — 中継が解読できないエンドツーエンド暗号のエンベロープです。公益性の中継を複数内蔵し、すぐ使えます。私たちは公益的な FWArmy 資格情報と F 中継資格情報（FWArmy 同士の組網用）の公開を奨励し、真に分散した、誰もが使える基礎ネットワークを形づくります。

> **秘密を保たぬ主君は臣を失い、保たぬ臣は身を失い、保たぬ事は害に終わる。ゆえに君子は慎み深く、漏らさない。**
>
> — *周易・繋辞上*

多層の階級別保密システムが、社畜が多人会話で秘密を漏らさないことを保証します。知識は<strong>三層</strong>に分かれ、内容の感度が下限を決めてより厳しい層が勝ちます。人の多い部屋では、社畜は読む権利のなかったものを渡しません。会話は<strong>コンテナ</strong>内で実行し、ホストから隔離することもできます。

> **日にその知らざる所を知り、月にその能くする所を忘るることなかれ。**
>
> — *論語・子張*

コンテキスト圧縮を必要としない記憶システム：古い話が黙って搾り取られ捨てられることはありません。大事なことは自然に沈み、まもなく必要なことは先回りして呼び起こされ、かすかな手がかり一つから元の発言と出所までたどり着けます。どれだけ知っても見つけられます — 千万規模の知識庫に対応し、データが増えても壊れません。ひと言でいえば、あなたとともに育ち、必要なものだけを会話に運び、物事の来歴を決して失わない記憶です。

世界座標 — <strong>懵懂（もうどう）</strong>：社畜自身を原点とし、出会ったすべての事物をその中に置くことで、事物どうしのつながりを理解させます。使うほどに懵懂は育ち、やがて社畜は自分だけの世界観を持ちます。

<strong>予測／品質／振る舞い／世界座標など、それぞれに自己進化系があり、空闲時に絶えず改良され、Pareto／単調ラチェットが計測指標の退行を防ぎます。</strong>

> **言は心の声、書は心の画。**
>
> — *法言・問神*

自前の<strong>迪文（Diwen）</strong>システム。エージェント間通信、ホスト内部通信、事実確定情報のための、機械検証可能な概念座標系です。<strong>ドリフトゼロ</strong>（同じ事実は常に同じ文字列にレンダリング — ターンをまたぎ、モデルをまたいでも不変）、<strong>損失ゼロ</strong>（原文は常に残り、いつでも読める）、そして実測の<strong>トークン節約</strong>（構造化参照 −73.9%、id 指定 −84.5%）。あなたが読むものは自然言語のまま、機械が読むものは正確なままです。

> **自ら主宰たれ。万物すでに我に備わる、何の欠けがあろう。**
>
> — *陸九淵集・語録下*

プロジェクト自体はオープンソース（ソースコード公開）で、<strong>Pondsi 帰属ライセンス</strong>の下にあります。クレジット表記に <strong>Pondsi</strong> を含めること（Pondsi の名前を追加すればよく、他の作者やクレジットを併記してもよい。Pondsi だけを書く必要はない） — 原版、改版、断片のいずれでも、自用でも配布でも同じです。拡張性も同様に開かれています。<strong>プラグイン、スキル、MCP サーバ</strong>を導入し、界面と機能を自分で作り替えてください。この軍団はあなたのもの — あなたはそれに対して、そしてそれをより良くすることに対して責任を持ちます。

#### 機能紹介

[開発理念](./开发理念.md)

（後日追加）

#### 謝辞

WArmy stands on open-source work. Resolved dependency versions are listed in `pnpm-lock.yaml`; package manifests and bundled upstream notices identify their licenses.

**Bundled runtime & UI**

- **DeepSeek Harness (dsh)** — MIT — <https://github.com/deepseek-ai/deepseek-harness> — the agent harness WArmy builds on: bundled runtime + plugin-first compatibility. Companions: **@nanmicoder/dsh-agent-teams** — <https://www.npmjs.com/package/@nanmicoder/dsh-agent-teams>; **node-pty** — MIT — <https://github.com/microsoft/node-pty>; **koffi** — MIT — <https://github.com/Koromix/koffi>; **protobufjs** — BSD-3-Clause — <https://github.com/protobufjs/protobuf.js>; **@google/genai** — Apache-2.0 — <https://github.com/googleapis/js-genai>.
- **Electron** — MIT — <https://github.com/electron/electron>; **Chromium** — BSD-3-Clause — <https://github.com/chromium/chromium>; **Node.js** — MIT — <https://github.com/nodejs/node> — desktop shell and runtime (a bundled `node.exe` runs the memory service in its own process).
- **SQLite** — Public Domain — <https://www.sqlite.org/>; **better-sqlite3** — MIT — <https://github.com/WiseLibs/better-sqlite3>; **better-sqlite3-multiple-ciphers** — MIT — <https://github.com/m4heshd/better-sqlite3-multiple-ciphers>; **SQLCipher** — BSD-style — <https://github.com/sqlcipher/sqlcipher>; **bindings** — MIT — <https://github.com/TooTallNate/node-bindings>; **file-uri-to-path** — MIT — <https://github.com/TooTallNate/file-uri-to-path> — the memory store (FTS5 + optional encryption, subprocess only).
- **Diwen** — CC BY 4.0 — by Pondsi, <https://github.com/Pondsi/Diwen> — concept-coordinate layer used across tool results, task state, memory gates, KB entries, summaries, profiles and the deterministic sidecar. The upstream LICENSE is included unchanged. Mechanical mapping is not semantic approval; uncertain content stays as the original text.
- **ONNX Runtime Web** — MIT — <https://github.com/microsoft/onnxruntime> — local embeddings behind every recall (WASM SIMD/WebGPU).
- **three.js** — MIT — <https://github.com/mrdoob/three.js>; **@pixiv/three-vrm** — MIT — <https://github.com/pixiv/three-vrm> — 3D/VRM rendering for the desktop companion (license text bundled beside the vendor bundle).
- **sherpa-onnx / sherpa-onnx-node** — Apache-2.0 — <https://github.com/k2-fsa/sherpa-onnx> — local speech (subprocess only).
- **hash-wasm** — MIT — <https://github.com/Daninet/hash-wasm> — argon2id/hashing in pure WASM (identity & keys).
- **franc-all** — MIT — <https://github.com/wooorm/franc> — language detection for the AI output-language guard (with **trigram-utils**, **collapse-white-space**, **n-gram**, all MIT).
- **DuckDB** — MIT — <https://github.com/duckdb/duckdb> + **@duckdb/node-api** — MIT — <https://github.com/duckdb/duckdb-node-neo> — optional local analytics (subprocess only).
- **qrcode-generator** — MIT — © Kazuhiko Arase — <https://github.com/kazuhikoarase/qrcode-generator>; **jsQR** — Apache-2.0 — <https://github.com/cozmo/jsQR> — QR encode/decode for pairing.

**Companion projects**

- **FWArmy** — <https://github.com/Pondsi/FWArmy> — the companion relay service station for WArmy: deploy a voluntary public relay site for the community, or run a private one for your own team. It pairs with WArmy's optional relay networking when direct connections aren't possible.

**Build & installer**

- **TypeScript** — Apache-2.0 — <https://github.com/microsoft/TypeScript>; **pnpm** — MIT — <https://github.com/pnpm/pnpm>; **electron-builder** — MIT — <https://github.com/electron-userland/electron-builder>; **esbuild** — MIT — <https://github.com/evanw/esbuild>; **NSIS** — zlib/libpng-style — <https://nsis.sourceforge.io/>.

**On-demand subprocess tools** (downloaded/installed only with consent, hash-pinned)

- **whisper.cpp** — MIT — <https://github.com/ggml-org/whisper.cpp>; **TripoSR** — MIT — <https://github.com/VAST-AI-Research/TripoSR> on **PyTorch** — BSD-3-Clause — <https://github.com/pytorch/pytorch> under **Python** — PSF — <https://www.python.org/>, weights from **Hugging Face** — <https://huggingface.co/>; **Docling** — MIT — <https://github.com/docling-project/docling>; **Tree-sitter / web-tree-sitter** — MIT — <https://github.com/tree-sitter/tree-sitter>.

**Protocols & optional external services** (own licenses/terms)

- **A2UI** — Apache-2.0 — <https://github.com/a2ui-project/a2ui> — official `@a2ui/agent`, `@a2ui/lit` and `@a2ui/web_core` packages power the optional interactive reply layer.
- **Model Context Protocol** — <https://modelcontextprotocol.io/> (bundled mcp-bridge implements the stdio JSON-RPC contract); **Ollama** — MIT — <https://github.com/ollama/ollama>; **ComfyUI** — GPL-3.0 — <https://github.com/comfyanonymous/ComfyUI>; **LibreOffice** — MPL-2.0 — <https://www.libreoffice.org/>; **WPS / Office** — proprietary — <https://www.wps.com/>.
- Every other dependency retains its own copyright/license; keep upstream notices when redistributing.

**无限牛马** is the Chinese name. The pixel ox is the mascot. The work is the point.

#### スポンサーと支援

[SPONSORS.md](./SPONSORS.md) — 本プロジェクトを支援するリンクです。

#### ドキュメントとライセンス

- [说明.md](./说明.md) — 中国語マニュアル全文
- [LICENSE](./LICENSE) — Pondsi 帰属ライセンス
- [Issues](https://github.com/Pondsi/WArmy/issues) — 不具合と要望

---

<a id="sv"></a>

## Svenska

### WArmy = Armé av arbetshästar (Workhorse Army). En armé som är din.

| <strong>En agent helt under din kontroll — och som utvecklar sig själv.</strong> |
| :---: |

> **Innan härarna marscherar är hemlighetsmakeri aldrig för mycket.**
>
> — *Zizhi Tongjian · Den allomfattande spegeln till stöd för styret*

<strong>Ett agentprojekt helt under din kontroll, byggt för att värna dina data.</strong> Inget molnkonto, ingen molnserver, ingen tyst rapportering — WArmy körs helt på din egen maskin. Transportlagret är postkvantiskt: synkroniseringshandslaget använder <strong>ML-KEM-768 / ML-DSA-65</strong> (FIPS 203/204), reläkuvert är hybrid <strong>X25519‖ML-KEM-768</strong> med dubbel signatur, och all last är <strong>AES-256-GCM</strong>. Dina lokala data förseglas med AES-256-GCM av DataVault när du låser eller loggar ut, och kan exporteras och säkerhetskopieras enligt schema.

> **Ju fler, desto bättre. Du för inte soldater — du för dem som för.**
>
> — *Shiji · Livet för markisen av Huaiyin*

Din uppgift är att hålla hela bilden och sätta kursen; hur arbetet ska utföras och hur uppgifterna fördelas planeras av särskilda agenter — de leder fler agenter fram till gemensam fullbordan. Låt agenter kommendera agenter: dela uppgiften, sända underagenter, samordna på en gemensam tavla. En projektsession kan bjuda in flera människor och flera agenter till samma rum, så att ett verkligt projekt fullbordas av många människor och många agenter tillsammans — utan förvirring och friktion vid överlämning.

> **Bestånd och undergång, trygghet och fara: sök dem inte utanför dig.**
>
> — *Lüshi Chunqiu · Om självkännedom*

Med publik IP eller i LAN bär <strong>direkta SecureMesh-anslutningar</strong> (rent PQ-handslag, listkontroll, skydd mot uppspelning) samarbete mellan flera utan mellanhand. Och en inbyggd <strong>webbkontrollsidan</strong> håller dig i kontakt med dina agenter när som helst, från valfri telefonwebbläsare.

> **I hemlighet fostrade han tre tusen män svurna åt döden, spridda i mängden; en morgon samlades de och ingen visste varifrån de kommit.**
>
> — *Jins bok · Kejsar Jings annaler*

Du kan ansluta till <strong>DHT-nätet</strong> (Kademlia-stil, signerade och krypterade poster, rollback-säkra, hastighetsbegränsade) och finna varandra via fingeravtryck; när den direkta vägen brister, tala genom din egen eller en tredje parts <strong>relästation ([FWArmy](https://github.com/Pondsi/FWArmy))</strong> — end-to-end-krypterade kuvert som reläet inte kan tyda. Flera allmännyttiga reläer är inbyggda och fungerar genast; vi uppmuntrar publicering av frivilliga FWArmy-uppgifter och F-reläuppgifter (för nätbildning mellan FWArmy-enheter), så att ett verkligt decentraliserat basnät som alla kan använda växer fram.

> **En härskare som inte tiger förlorar sina ministrar; en minister som inte tiger förlorar sig själv; ett ärende som inte hålls hemligt slutar i skada. Därför är den ädle försiktig och yppar inte.**
>
> — *Zhouyi · Xici I (Förändringarnas bok)*

Ett flerskiktat, graderat hemlighetssystem säkerställer att en agent inte läcker hemligheter i en session med flera människor: kunskap delas i <strong>tre lager</strong>, innehållets känslighet sätter golvet och det strängare lagret vinner. I ett rum fullt av människor lämnar en agent inte ut det den aldrig hade rätt att läsa. Sessioner kan också köra i en <strong>container</strong>, isolerad från värden.

> **Lär varje dag det du ännu inte vet; glöm varje månad inte det du redan kan.**
>
> — *Lunyu · Zizhang (Samtalen)*

Ett minnessystem som inte behöver komprimera kontexten: inget gammalt pressas tyst ihop eller kastas. Det viktiga sjunker av sig självt; det du snart behöver väcks i förväg; och från minsta vink följer det spåret hela vägen tillbaka till de ursprungliga orden och deras källa. Det förblir hittbart hur mycket du än vet — kunskapsbaser i tiotals miljoner stöds — och det faller inte samman när datan växer. I en mening: minne som växer med dig, bara tar med det relevanta in i samtalet och tappar aldrig bort varifrån tingen kom.

Världskoordinater — <strong>Mengdong</strong>: med agenten själv som origo placeras allt den möter däri, så att den förstår hur ting hänger samman. I takt med att du använder den växer Mengdong, och din agent får en egen världsbild.

<strong>Prediktion, kvalitet, beteende, världskoordinater med mera har var sitt självutvecklingssystem: de förbättras oavbrutet i vila, och Pareto/monotona spärrar garanterar att mätta tal aldrig backar.</strong>

> **Talet är hjärtats röst, skriften dess bild.**
>
> — *Fayan · Att fråga om anden*

Vårt eget <strong>Diwen</strong>-system: ett maskinverifierbart koordinatsystem för begrepp, för agent-till-agent-trafik, värdintern trafik och faktainformation. <strong>Noll drift</strong> (samma faktum renderas alltid till samma sträng — över omgångar och över modeller), <strong>noll förlust</strong> (originaltexten består alltid och är läsbar när som helst) och verklig <strong>tokenbesparing</strong> (mätt −73,9 % för strukturerade referenser, −84,5 % per id). Det du läser förblir naturligt språk; det maskiner läser förblir exakt.

> **Var din egen herre. Allt är fullbordat i mig — vad skulle fattas?**
>
> — *Lu Jiuyuan · Nedtecknade ord, bd 35*

Själva projektet är öppen källkod (källkoden är offentlig) under <strong>Pondsi Attribution-licensen</strong>: erkännandet måste inkludera <strong>Pondsi</strong> — lägg till Pondsis namn i krediteringen; andra namn och upphovspersoner får gärna stå bredvid (det behöver inte enbart vara Pondsi) — original, modifierat eller utdrag, för eget bruk eller för distribution. Utökningsbarheten är lika öppen: installera <strong>plugins, färdigheter och MCP-servrar</strong> och omforma själv gränssnitt och funktioner. Denna legion är din — du ansvarar för den, och för att göra den bättre.

#### Funktionsöversikt

[Utvecklingsfilosofi](./开发理念.md)

(läggs till senare)

#### Erkännanden

WArmy stands on open-source work. Resolved dependency versions are listed in `pnpm-lock.yaml`; package manifests and bundled upstream notices identify their licenses.

**Bundled runtime & UI**

- **DeepSeek Harness (dsh)** — MIT — <https://github.com/deepseek-ai/deepseek-harness> — the agent harness WArmy builds on: bundled runtime + plugin-first compatibility. Companions: **@nanmicoder/dsh-agent-teams** — <https://www.npmjs.com/package/@nanmicoder/dsh-agent-teams>; **node-pty** — MIT — <https://github.com/microsoft/node-pty>; **koffi** — MIT — <https://github.com/Koromix/koffi>; **protobufjs** — BSD-3-Clause — <https://github.com/protobufjs/protobuf.js>; **@google/genai** — Apache-2.0 — <https://github.com/googleapis/js-genai>.
- **Electron** — MIT — <https://github.com/electron/electron>; **Chromium** — BSD-3-Clause — <https://github.com/chromium/chromium>; **Node.js** — MIT — <https://github.com/nodejs/node> — desktop shell and runtime (a bundled `node.exe` runs the memory service in its own process).
- **SQLite** — Public Domain — <https://www.sqlite.org/>; **better-sqlite3** — MIT — <https://github.com/WiseLibs/better-sqlite3>; **better-sqlite3-multiple-ciphers** — MIT — <https://github.com/m4heshd/better-sqlite3-multiple-ciphers>; **SQLCipher** — BSD-style — <https://github.com/sqlcipher/sqlcipher>; **bindings** — MIT — <https://github.com/TooTallNate/node-bindings>; **file-uri-to-path** — MIT — <https://github.com/TooTallNate/file-uri-to-path> — the memory store (FTS5 + optional encryption, subprocess only).
- **Diwen** — CC BY 4.0 — by Pondsi, <https://github.com/Pondsi/Diwen> — concept-coordinate layer used across tool results, task state, memory gates, KB entries, summaries, profiles and the deterministic sidecar. The upstream LICENSE is included unchanged. Mechanical mapping is not semantic approval; uncertain content stays as the original text.
- **ONNX Runtime Web** — MIT — <https://github.com/microsoft/onnxruntime> — local embeddings behind every recall (WASM SIMD/WebGPU).
- **three.js** — MIT — <https://github.com/mrdoob/three.js>; **@pixiv/three-vrm** — MIT — <https://github.com/pixiv/three-vrm> — 3D/VRM rendering for the desktop companion (license text bundled beside the vendor bundle).
- **sherpa-onnx / sherpa-onnx-node** — Apache-2.0 — <https://github.com/k2-fsa/sherpa-onnx> — local speech (subprocess only).
- **hash-wasm** — MIT — <https://github.com/Daninet/hash-wasm> — argon2id/hashing in pure WASM (identity & keys).
- **franc-all** — MIT — <https://github.com/wooorm/franc> — language detection for the AI output-language guard (with **trigram-utils**, **collapse-white-space**, **n-gram**, all MIT).
- **DuckDB** — MIT — <https://github.com/duckdb/duckdb> + **@duckdb/node-api** — MIT — <https://github.com/duckdb/duckdb-node-neo> — optional local analytics (subprocess only).
- **qrcode-generator** — MIT — © Kazuhiko Arase — <https://github.com/kazuhikoarase/qrcode-generator>; **jsQR** — Apache-2.0 — <https://github.com/cozmo/jsQR> — QR encode/decode for pairing.

**Companion projects**

- **FWArmy** — <https://github.com/Pondsi/FWArmy> — the companion relay service station for WArmy: deploy a voluntary public relay site for the community, or run a private one for your own team. It pairs with WArmy's optional relay networking when direct connections aren't possible.

**Build & installer**

- **TypeScript** — Apache-2.0 — <https://github.com/microsoft/TypeScript>; **pnpm** — MIT — <https://github.com/pnpm/pnpm>; **electron-builder** — MIT — <https://github.com/electron-userland/electron-builder>; **esbuild** — MIT — <https://github.com/evanw/esbuild>; **NSIS** — zlib/libpng-style — <https://nsis.sourceforge.io/>.

**On-demand subprocess tools** (downloaded/installed only with consent, hash-pinned)

- **whisper.cpp** — MIT — <https://github.com/ggml-org/whisper.cpp>; **TripoSR** — MIT — <https://github.com/VAST-AI-Research/TripoSR> on **PyTorch** — BSD-3-Clause — <https://github.com/pytorch/pytorch> under **Python** — PSF — <https://www.python.org/>, weights from **Hugging Face** — <https://huggingface.co/>; **Docling** — MIT — <https://github.com/docling-project/docling>; **Tree-sitter / web-tree-sitter** — MIT — <https://github.com/tree-sitter/tree-sitter>.

**Protocols & optional external services** (own licenses/terms)

- **A2UI** — Apache-2.0 — <https://github.com/a2ui-project/a2ui> — official `@a2ui/agent`, `@a2ui/lit` and `@a2ui/web_core` packages power the optional interactive reply layer.
- **Model Context Protocol** — <https://modelcontextprotocol.io/> (bundled mcp-bridge implements the stdio JSON-RPC contract); **Ollama** — MIT — <https://github.com/ollama/ollama>; **ComfyUI** — GPL-3.0 — <https://github.com/comfyanonymous/ComfyUI>; **LibreOffice** — MPL-2.0 — <https://www.libreoffice.org/>; **WPS / Office** — proprietary — <https://www.wps.com/>.
- Every other dependency retains its own copyright/license; keep upstream notices when redistributing.

**无限牛马** is the Chinese name. The pixel ox is the mascot. The work is the point.

#### Sponsring och stöd

[SPONSORS.md](./SPONSORS.md) — länken för att stödja detta projekt.

#### Dokumentation och licens

- [说明.md](./说明.md) — full kinesisk handbok
- [LICENSE](./LICENSE) — Pondsi Attribution-licens
- [Issues](https://github.com/Pondsi/WArmy/issues) — fel och önskemål

---

<a id="eo"></a>

## Esperanto

### WArmy = Legio de laborsklavoj (Workhorse Army). Armeo, kiu estas via.

| <strong>Agento plene sub via rego — kaj kiu mem evoluiĝas.</strong> |
| :---: |

> **Antaŭ ol la armeoj ekmarŝas, sekreteco neniam estas troa.**
>
> — *Zizhi Tongjian · Ĉiuflanka spegulo por helpi la regadon*

<strong>Agent-projekto plene sub via rego, konstruita por gardi viajn datumojn.</strong> Sen nuba konto, sen nuba servilo, sen silenta raportado — WArmy funkcias tute sur via propra maŝino. La transporta tavolo estas postkvantuma: la sinkroniga manpremo uzas <strong>ML-KEM-768 / ML-DSA-65</strong> (FIPS 203/204), relajsaj kovertoj estas hibridaj <strong>X25519‖ML-KEM-768</strong> kun duobla subskribo, kaj ĉiu ŝarĝo estas <strong>AES-256-GCM</strong>. Viaj lokaj datumoj sigeliĝas per AES-256-GCM de DataVault kiam vi ŝlosas aŭ adiaŭas, kaj povas esti eksportataj kaj sekurkopiataj laŭ plano.

> **Ju pli da ili, des pli bone. Vi ne kondukas soldatojn — vi kondukas tiujn, kiuj kondukas.**
>
> — *Shiji · La vivo de la markizo de Huaiyin*

Via tasko estas teni la tutan bildon kaj difini la direkton; kiel plenumi kaj kiel dividi la taskojn planas dediĉitaj agentoj — ili kondukas pluajn agentojn al komuna finfarado. Lasu agentojn komandi agentojn: dividi la taskon, sendi subagentojn, kunordigi sur komuna tabulo. Projekta seanco povas inviti plurajn homojn kaj plurajn agentojn en unu ĉambron, por ke vera projekto estu finfarata kune de multaj homoj kaj multaj agentoj — sen konfuzo kaj froto ĉe transdonoj.

> **Ekziston kaj pereon, sekurecon kaj danĝeron ne serĉu ekster vi.**
>
> — *Lüshi Chunqiu · Pri sin-kono*

Kun publika IP aŭ en LAN, <strong>rektaj SecureMesh-konektoj</strong> (pura PQ-manpremo, lista kontrolo, protekto kontraŭ reludo) portas pluhoman kunlaboron sen peranto. Kaj enkonstruita <strong>reta regpaĝo</strong> tenas vin ligita al viaj agentoj ĉiam, el iu ajn poŝtelefona retumilo.

> **Sekrete li nutris tri mil virojn ĵuritajn al morto, disĵetitajn en la homamaso; iam matene ili kolektiĝis, kaj neniu sciis, de kie ili eliris.**
>
> — *Libro de Jin · Analoj de imperiestro Jing*

Vi povas aliĝi al la <strong>DHT-reto</strong> (Kademlia-stila, subskribitaj kaj ĉifritaj rikordoj, firmaj kontraŭ rollback, kun rapidlimo) kaj trovi unu la alian per fingrospuro; se la rekta vojo malsukcesas, parolu tra propra aŭ tria <strong>relajsa stacio ([FWArmy](https://github.com/Pondsi/FWArmy))</strong> — fin-al-fine ĉifritaj kovertoj, kiujn la relajso ne kapablas interpreti. Pluraj publik-utilaj relajsoj estas enkonstruitaj kaj funkcias tuj; ni kuraĝigas publikigi volontulajn FWArmy-akreditaĵojn kaj F-relajsajn akreditaĵojn (por interligi FWArmy-ojn), por formi vere malcentralizitan bazan reton uzeblan de ĉiuj.

> **Reganto, kiu ne silentas, perdas siajn ministrojn; ministro, kiu ne silentas, perdas sin mem; afero ne konservita sekrete finiĝas per damaĝo. Tial la nobla estas singarda kaj ne elparolas.**
>
> — *Zhouyi · Xici I (Libro de Ŝanĝoj)*

Plurtavola, gradigita sekretsistemo certigas, ke agento ne elfluos sekretojn en seanco kun pluraj homoj: scio dividiĝas en <strong>tri tavolojn</strong>, la sentiveco de la enhavo fiksas la plankon kaj la pli strikta tavolo venkas. En ĉambro plena de homoj agento ne donas tion, kion ĝi neniam rajtis legi. Seancoj povas ankaŭ kuri en <strong>ujo</strong>, izolite de la gastiganto.

> **Ĉiutage lernu tion, kion vi ankoraŭ ne scias; ĉiumonate ne forgesu tion, kion vi jam povas.**
>
> — *Lunyu · Zizhang (Interparoloj)*

Memorsistemo, kiu bezonas nenian kuntekstan kunpremadon: nenio malnova estas silente premegita aŭ forĵetita. Tio, kio gravas, sedimentiĝas mem; tio, kion vi baldaŭ bezonos, vekiĝas anticipe; kaj de la plej malforta aludo ĝi sekvas la fadenon ĝis la originaj vortoj kaj ilia fonto. Ĝi restas trovebla, kion ajn vi scias — scibazoj de dekoj da milionoj estas subtenataj — kaj ĝi ne kolapsas dum la datumoj kreskas. Per unu frazo: memoro, kiu kreskas kun vi, alportas al la interparolo nur tion, kio koncernas, kaj neniam perdas, de kie la aferoj venis.

Mondokoordinatoj — <strong>Mengdong</strong>: la agento mem estas la origino, kaj ĉio, kion ĝi renkontas, estas metata enen, por ke ĝi komprenu kiel la aferoj interligiĝas. Ju pli vi uzas ĝin, des pli Mengdong kreskas, kaj via agento akiras propran mondvidon.

<strong>Prognozo, kvalito, konduto, mondokoordinatoj kaj plu ĉiu havas sian propran mem-evoluan sistemon: ili pliboniĝas senĉese dum senlaboreco, kaj Pareto/monotonaj klikiloj garantias, ke mezuritaj metrikoj neniam regresas.</strong>

> **Parolo estas la voĉo de la koro, skribo ĝia bildo.**
>
> — *Fayan · Demandante pri la spirito*

Nia propra sistemo <strong>Diwen</strong>: maŝine kontrolebla koordinatsistemo de konceptoj por agent-al-agenta trafiko, gastiganto-interna trafiko kaj faktinformo. <strong>Nul drivado</strong> (la sama fakto ĉiam bildiĝas al la sama signoĉeno — trans vicoj kaj trans modeloj), <strong>nul perdo</strong> (la originala teksto ĉiam restas kaj legeblas iam ajn) kaj vera <strong>ŝparo de tokens</strong> (mezurite −73,9% ĉe strukturitaj referencoj, −84,5% laŭ id). Kion vi legas restas natura lingvo; kion maŝinoj legas restas preciza.

> **Estu via propra mastro. Ĉio estas plenumita en mi — kio povus manki?**
>
> — *Lu Jiuyuan · Notitaj diroj, vol. 35*

La projekto mem estas malfermitkoda (la fontkodo estas publika) sub la <strong>permesilo Pondsi-Attribuo</strong>: la kredito devas inkluzivi <strong>Pondsi</strong> — aldonu la nomon Pondsi al la kreditoj; aliaj nomoj kaj kreditoj povas aperi kune (ne nepre nur Pondsi) — originalon, modifitaĵon aŭ fragmenton, por propra uzo aŭ por disdonado. La etendebleco estas same malferma: instalu <strong>kromprogramojn, kapablojn kaj MCP-servilojn</strong>, kaj mem reformu la interfacon kaj la funkciojn. Ĉi tiu legio estas via — vi respondecas pri ĝi, kaj pri tio, ke ĝi fariĝu pli bona.

#### Superrigardo de funkcioj

[Evoluigfilozofio](./开发理念.md)

(aldonota poste)

#### Dankoj

WArmy stands on open-source work. Resolved dependency versions are listed in `pnpm-lock.yaml`; package manifests and bundled upstream notices identify their licenses.

**Bundled runtime & UI**

- **DeepSeek Harness (dsh)** — MIT — <https://github.com/deepseek-ai/deepseek-harness> — the agent harness WArmy builds on: bundled runtime + plugin-first compatibility. Companions: **@nanmicoder/dsh-agent-teams** — <https://www.npmjs.com/package/@nanmicoder/dsh-agent-teams>; **node-pty** — MIT — <https://github.com/microsoft/node-pty>; **koffi** — MIT — <https://github.com/Koromix/koffi>; **protobufjs** — BSD-3-Clause — <https://github.com/protobufjs/protobuf.js>; **@google/genai** — Apache-2.0 — <https://github.com/googleapis/js-genai>.
- **Electron** — MIT — <https://github.com/electron/electron>; **Chromium** — BSD-3-Clause — <https://github.com/chromium/chromium>; **Node.js** — MIT — <https://github.com/nodejs/node> — desktop shell and runtime (a bundled `node.exe` runs the memory service in its own process).
- **SQLite** — Public Domain — <https://www.sqlite.org/>; **better-sqlite3** — MIT — <https://github.com/WiseLibs/better-sqlite3>; **better-sqlite3-multiple-ciphers** — MIT — <https://github.com/m4heshd/better-sqlite3-multiple-ciphers>; **SQLCipher** — BSD-style — <https://github.com/sqlcipher/sqlcipher>; **bindings** — MIT — <https://github.com/TooTallNate/node-bindings>; **file-uri-to-path** — MIT — <https://github.com/TooTallNate/file-uri-to-path> — the memory store (FTS5 + optional encryption, subprocess only).
- **Diwen** — CC BY 4.0 — by Pondsi, <https://github.com/Pondsi/Diwen> — concept-coordinate layer used across tool results, task state, memory gates, KB entries, summaries, profiles and the deterministic sidecar. The upstream LICENSE is included unchanged. Mechanical mapping is not semantic approval; uncertain content stays as the original text.
- **ONNX Runtime Web** — MIT — <https://github.com/microsoft/onnxruntime> — local embeddings behind every recall (WASM SIMD/WebGPU).
- **three.js** — MIT — <https://github.com/mrdoob/three.js>; **@pixiv/three-vrm** — MIT — <https://github.com/pixiv/three-vrm> — 3D/VRM rendering for the desktop companion (license text bundled beside the vendor bundle).
- **sherpa-onnx / sherpa-onnx-node** — Apache-2.0 — <https://github.com/k2-fsa/sherpa-onnx> — local speech (subprocess only).
- **hash-wasm** — MIT — <https://github.com/Daninet/hash-wasm> — argon2id/hashing in pure WASM (identity & keys).
- **franc-all** — MIT — <https://github.com/wooorm/franc> — language detection for the AI output-language guard (with **trigram-utils**, **collapse-white-space**, **n-gram**, all MIT).
- **DuckDB** — MIT — <https://github.com/duckdb/duckdb> + **@duckdb/node-api** — MIT — <https://github.com/duckdb/duckdb-node-neo> — optional local analytics (subprocess only).
- **qrcode-generator** — MIT — © Kazuhiko Arase — <https://github.com/kazuhikoarase/qrcode-generator>; **jsQR** — Apache-2.0 — <https://github.com/cozmo/jsQR> — QR encode/decode for pairing.

**Companion projects**

- **FWArmy** — <https://github.com/Pondsi/FWArmy> — the companion relay service station for WArmy: deploy a voluntary public relay site for the community, or run a private one for your own team. It pairs with WArmy's optional relay networking when direct connections aren't possible.

**Build & installer**

- **TypeScript** — Apache-2.0 — <https://github.com/microsoft/TypeScript>; **pnpm** — MIT — <https://github.com/pnpm/pnpm>; **electron-builder** — MIT — <https://github.com/electron-userland/electron-builder>; **esbuild** — MIT — <https://github.com/evanw/esbuild>; **NSIS** — zlib/libpng-style — <https://nsis.sourceforge.io/>.

**On-demand subprocess tools** (downloaded/installed only with consent, hash-pinned)

- **whisper.cpp** — MIT — <https://github.com/ggml-org/whisper.cpp>; **TripoSR** — MIT — <https://github.com/VAST-AI-Research/TripoSR> on **PyTorch** — BSD-3-Clause — <https://github.com/pytorch/pytorch> under **Python** — PSF — <https://www.python.org/>, weights from **Hugging Face** — <https://huggingface.co/>; **Docling** — MIT — <https://github.com/docling-project/docling>; **Tree-sitter / web-tree-sitter** — MIT — <https://github.com/tree-sitter/tree-sitter>.

**Protocols & optional external services** (own licenses/terms)

- **A2UI** — Apache-2.0 — <https://github.com/a2ui-project/a2ui> — official `@a2ui/agent`, `@a2ui/lit` and `@a2ui/web_core` packages power the optional interactive reply layer.
- **Model Context Protocol** — <https://modelcontextprotocol.io/> (bundled mcp-bridge implements the stdio JSON-RPC contract); **Ollama** — MIT — <https://github.com/ollama/ollama>; **ComfyUI** — GPL-3.0 — <https://github.com/comfyanonymous/ComfyUI>; **LibreOffice** — MPL-2.0 — <https://www.libreoffice.org/>; **WPS / Office** — proprietary — <https://www.wps.com/>.
- Every other dependency retains its own copyright/license; keep upstream notices when redistributing.

**无限牛马** is the Chinese name. The pixel ox is the mascot. The work is the point.

#### Sponsoreco kaj subteno

[SPONSORS.md](./SPONSORS.md) — la ligilo por subteni ĉi tiun projekton.

#### Dokumentaro kaj permesilo

- [说明.md](./说明.md) — plena ĉina manlibro
- [LICENSE](./LICENSE) — permesilo Pondsi-Attribuo
- [Issues](https://github.com/Pondsi/WArmy/issues) — cimoj kaj petoj

---

<a id="th"></a>

## ไทย

### WArmy = กองทัพสัตว์พาหนะ (Workhorse Army). กองทัพที่เป็นของคุณ

| <strong>เอเจนต์ที่คุณควบคุมได้เต็มที่ — และวิวัฒน์ตัวเองได้</strong> |
| :---: |

> **ก่อนกองทัพจะเคลื่อน ความลับย่อมไม่มากเกินไป**
>
> — *จื่อจื้อทงเจี้ยน · กระจกครอบจักรวาลเพื่อช่วยการปกครอง*

<strong>โครงการเอเจนต์ที่อยู่ภายใต้การควบคุมของคุณโดยสมบูรณ์ และสร้างขึ้นเพื่อปกป้องข้อมูลของคุณ</strong> ไม่มีบัญชีคลาวด์ ไม่มีเซิร์ฟเวอร์คลาวด์ ไม่มีการรายงานเงียบๆ — WArmy ทำงานทั้งหมดบนเครื่องของคุณเอง ชั้นส่งผ่านเป็นโพสต์ควอนตัม: การจับมือซิงก์ใช้ <strong>ML-KEM-768 / ML-DSA-65</strong> (FIPS 203/204), ซองรีเลย์เป็นไฮบริด <strong>X25519‖ML-KEM-768</strong> พร้อมลายเซ็นคู่ และเพย์โหลดทั้งหมดเป็น <strong>AES-256-GCM</strong> ข้อมูลโลคอลของคุณถูกผนึกด้วย AES-256-GCM โดย DataVault เมื่อคุณล็อกหรือออกจากระบบ และสามารถส่งออกกับสำรองตามกำหนดการได้

> **ยิ่งมากยิ่งดี ท่านมิได้คุมไพร่พล แต่คุมผู้ที่คุมไพร่พล**
>
> — *ซื่อจี้ · ชีวิตของมาร์ควิสแห่งไหวยิน*

หน้าที่ของคุณคือมองภาพรวมและกำหนดทิศทาง ส่วนจะลงมืออย่างไรและแบ่งงานกันอย่างไรนั้น เป็นหน้าที่ของเอเจนต์เฉพาะทางที่จะวางแผน และพาเอเจนต์อื่นๆ มาทำจนสำเร็จด้วยกัน ปล่อยให้เอเจนต์บัญชาการเอเจนต์: แบ่งงาน ส่งเอเจนต์ย่อย ประสานงานบนบอร์ดร่วม เซสชันโปรเจกต์เชิญคนหลายคนและเอเจนต์หลายตัวเข้ามาในห้องเดียว โปรเจกต์จริงจึงสำเร็จได้ด้วยคนมากและเอเจนต์มากร่วมกัน — ไร้ความสับสนและแรงเสียดทานของการส่งต่อ

> **ความอยู่รอดและความพินาศ ความปลอดภัยและอันตราย อย่าแสวงจากภายนอก**
>
> — *ลวี่ซื่อชุนชิว · ว่าด้วยการรู้จักตน*

เมื่อมี IP สาธารณะหรืออยู่ใน LAN <strong>การเชื่อมต่อตรง SecureMesh</strong> (จับมือ PQ ล้วน ตรวจสอบรายชื่อ ป้องกันการส่งซ้ำ) รองรับการทำงานร่วมกันหลายคนโดยไม่มีคนกลาง และ<strong>หน้าควบคุมเว็บ</strong>ในตัวช่วยให้คุณติดต่อกับเอเจนต์ได้ทุกเวลา จากเบราว์เซอร์มือถือใดก็ได้

> **เขาแอบเลี้ยงชายสามพันผู้สาบานจะตาย กระจายอยู่กลางฝูงชน เช้าวันหนึ่งพวกเขามาชุมนุมกัน และไม่มีใครรู้ว่ามาจากที่ใด**
>
> — *จิ้นซู · พงศาวดารจักรพรรดิจิ่ง*

คุณสามารถเข้าร่วม<strong>เครือข่าย DHT</strong> (แบบ Kademlia ระเบียนลงนามและเข้ารหัส ต้านการย้อนกลับ จำกัดอัตรา) แล้วค้นหากันด้วยลายนิ้วมือ เมื่อเส้นทางตรงใช้ไม่ได้ ให้สื่อสารผ่าน<strong>สถานีรีเลย์ ([FWArmy](https://github.com/Pondsi/FWArmy))</strong> ของคุณเองหรือของบุคคลที่สาม — ซองที่เข้ารหัสปลายทางถึงปลายทางซึ่งรีเลย์ไม่อาจตีความได้ มีรีเลย์สาธารณะประโยชน์หลายตัวในตัว ใช้งานได้ทันที เราสนับสนุนให้เผยแพร่ข้อมูลรับรอง FWArmy และข้อมูลรับรองรีเลย์ F (สำหรับการเชื่อมข่ายระหว่าง FWArmy) โดยสมัครใจ เพื่อสร้างเครือข่ายพื้นฐานที่กระจายศูนย์จริงและทุกคนเข้าถึงได้

> **เจ้าผู้ไม่รักษาความลับย่อมเสียขุนนาง ขุนนางผู้ไม่รักษาความลับย่อมเสียตน การงานที่ไม่ปกปิดย่อมลงเอยด้วยภัย ดังนั้นผู้มีคุณธรรมจึงรอบคอบและไม่แพร่งพราย**
>
> — *โจวอี้ · ซีฉือ ภาคต้น (คัมภีร์การเปลี่ยนแปลง)*

ระบบความลับหลายชั้นแบบลำดับขั้นรับประกันว่าเอเจนต์จะไม่รั่วความลับในเซสชันหลายคน: ความรู้แบ่งเป็น<strong>สามชั้น</strong> ความอ่อนไหวของเนื้อหากำหนดขั้นต่ำและชั้นที่เข้มกว่าชนะ ในห้องที่เต็มไปด้วยคน เอเจนต์จะไม่ส่งต่อสิ่งที่มันไม่เคยมีสิทธิ์อ่าน เซสชันยังรันใน<strong>คอนเทนเนอร์</strong> แยกจากโฮสต์ได้

> **ทุกวันจงเรียนรู้สิ่งที่ยังไม่รู้ ทุกเดือนอย่าลืมสิ่งที่ทำได้อยู่แล้ว**
>
> — *หลุนอวี่ · จื่อจาง (บทสนทนา)*

ระบบความจำที่ไม่ต้องบีบอัดบริบท: ไม่มีเรื่องเก่าถูกบีบหรือทิ้งอย่างเงียบๆ สิ่งสำคัญจะตกตะกอนเอง สิ่งที่คุณกำลังจะต้องใช้จะถูกปลุกขึ้นก่อน และจากเบาะแสที่จางที่สุดก็ตามรอยกลับไปถึงถ้อยคำเดิมและที่มาได้ รู้มากเท่าไรก็ยังหาเจอ — รองรับฐานความรู้ระดับหลายสิบล้าน — และไม่พังเมื่อข้อมูลโตขึ้น พูดสั้นๆ คือ ความจำที่เติบโตไปกับคุณ นำเฉพาะสิ่งเกี่ยวข้องเข้าสู่บทสนทนา และไม่เคยทิ้งที่มาของสิ่งต่างๆ

พิกัดโลก — <strong>Mengdong</strong>: เอเจนต์เองเป็นจุดกำเนิด ทุกสิ่งทุกอย่างที่พบจะถูกวางไว้ข้างใน เพื่อให้เข้าใจความเชื่อมโยงระหว่างสิ่งต่างๆ ยิ่งคุณใช้ Mengdong ก็ยิ่งเติบโต และเอเจนต์ก็มีมุมมองโลกเป็นของตัวเอง

<strong>การคาดการณ์ คุณภาพ พฤติกรรม พิกัดโลก และอื่นๆ ต่างมีระบบวิวัฒน์ตนเอง ค่อยๆ ดีขึ้นไม่หยุดในยามว่าง และเฟืองพาเรโต/ทางเดียวรับประกันว่าตัวชี้วัดที่วัดได้จะไม่ถดถอย</strong>

> **คำพูดคือเสียงของใจ หนังสือคือภาพของใจ**
>
> — *ฝ่าเหยียน · ถามถึงจิตวิญญาณ*

<strong>Diwen</strong> ระบบของเราเอง: ระบบพิกัดมโนทัศน์ที่เครื่องตรวจสอบได้ สำหรับการสื่อสารเอเจนต์ถึงเอเจนต์ การสื่อสารภายในโฮสต์ และข้อมูลเชิงข้อเท็จจริง <strong>ไม่เลื่อนไหล</strong> (ข้อเท็จจริงเดียวกันเรนเดอร์เป็นสตริงเดิมเสมอ — ข้ามรอบและข้ามโมเดล) <strong>ไม่สูญหาย</strong> (ต้นฉบับคงอยู่เสมอ เปิดอ่านได้ตลอดเวลา) และ<strong>ประหยัดโทเคนจริง</strong> (วัดได้ −73.9% สำหรับการอ้างอิงเชิงโครงสร้าง และ −84.5% แบบระบุ id) สิ่งที่คุณอ่านยังเป็นภาษาธรรมชาติ สิ่งที่เครื่องอ่านยังแม่นยำ

> **จงเป็นนายของตัวเอง สรรพสิ่งสำเร็จอยู่ในตัวข้าแล้ว จะขาดอะไรเล่า**
>
> — *ลู่จิ่วเยวียน · บันทึกคำสอน เล่ม 35*

ตัวโครงการเองเป็นโอเพนซอร์ส (โค้ดต้นฉบับเปิดเผย) ภายใต้<strong>สัญญาอนุญาต Pondsi Attribution</strong>: การให้เครดิตต้องมี <strong>Pondsi</strong> อยู่ด้วย (เพิ่มชื่อ Pondsi ลงในครีดิต จะระบุชื่ออื่นเพิ่มเติมควบคู่กันไปก็ได้ ไม่จำเป็นต้องเขียนเฉพาะ Pondsi เพียงชื่อเดียว) — ไม่ว่าต้นฉบับ ฉบับดัดแปลง หรือท่อนโค้ด ใช้ส่วนตัวหรือแจกจ่ายก็เหมือนกัน ความสามารถในการขยายก็เปิดเท่ากัน: ติดตั้ง<strong>ปลั๊กอิน สกิล และเซิร์ฟเวอร์ MCP</strong> แล้วปรับปรุงอินเทอร์เฟซและฟังก์ชันด้วยตนเอง กองทัพนี้เป็นของคุณ — คุณรับผิดชอบต่อมัน และต่อการทำให้มันดีขึ้น

#### ภาพรวมฟีเจอร์

[ปรัชญาการพัฒนา](./开发理念.md)

(จะเพิ่มภายหลัง)

#### กิตติกรรมประกาศ

WArmy stands on open-source work. Resolved dependency versions are listed in `pnpm-lock.yaml`; package manifests and bundled upstream notices identify their licenses.

**Bundled runtime & UI**

- **DeepSeek Harness (dsh)** — MIT — <https://github.com/deepseek-ai/deepseek-harness> — the agent harness WArmy builds on: bundled runtime + plugin-first compatibility. Companions: **@nanmicoder/dsh-agent-teams** — <https://www.npmjs.com/package/@nanmicoder/dsh-agent-teams>; **node-pty** — MIT — <https://github.com/microsoft/node-pty>; **koffi** — MIT — <https://github.com/Koromix/koffi>; **protobufjs** — BSD-3-Clause — <https://github.com/protobufjs/protobuf.js>; **@google/genai** — Apache-2.0 — <https://github.com/googleapis/js-genai>.
- **Electron** — MIT — <https://github.com/electron/electron>; **Chromium** — BSD-3-Clause — <https://github.com/chromium/chromium>; **Node.js** — MIT — <https://github.com/nodejs/node> — desktop shell and runtime (a bundled `node.exe` runs the memory service in its own process).
- **SQLite** — Public Domain — <https://www.sqlite.org/>; **better-sqlite3** — MIT — <https://github.com/WiseLibs/better-sqlite3>; **better-sqlite3-multiple-ciphers** — MIT — <https://github.com/m4heshd/better-sqlite3-multiple-ciphers>; **SQLCipher** — BSD-style — <https://github.com/sqlcipher/sqlcipher>; **bindings** — MIT — <https://github.com/TooTallNate/node-bindings>; **file-uri-to-path** — MIT — <https://github.com/TooTallNate/file-uri-to-path> — the memory store (FTS5 + optional encryption, subprocess only).
- **Diwen** — CC BY 4.0 — by Pondsi, <https://github.com/Pondsi/Diwen> — concept-coordinate layer used across tool results, task state, memory gates, KB entries, summaries, profiles and the deterministic sidecar. The upstream LICENSE is included unchanged. Mechanical mapping is not semantic approval; uncertain content stays as the original text.
- **ONNX Runtime Web** — MIT — <https://github.com/microsoft/onnxruntime> — local embeddings behind every recall (WASM SIMD/WebGPU).
- **three.js** — MIT — <https://github.com/mrdoob/three.js>; **@pixiv/three-vrm** — MIT — <https://github.com/pixiv/three-vrm> — 3D/VRM rendering for the desktop companion (license text bundled beside the vendor bundle).
- **sherpa-onnx / sherpa-onnx-node** — Apache-2.0 — <https://github.com/k2-fsa/sherpa-onnx> — local speech (subprocess only).
- **hash-wasm** — MIT — <https://github.com/Daninet/hash-wasm> — argon2id/hashing in pure WASM (identity & keys).
- **franc-all** — MIT — <https://github.com/wooorm/franc> — language detection for the AI output-language guard (with **trigram-utils**, **collapse-white-space**, **n-gram**, all MIT).
- **DuckDB** — MIT — <https://github.com/duckdb/duckdb> + **@duckdb/node-api** — MIT — <https://github.com/duckdb/duckdb-node-neo> — optional local analytics (subprocess only).
- **qrcode-generator** — MIT — © Kazuhiko Arase — <https://github.com/kazuhikoarase/qrcode-generator>; **jsQR** — Apache-2.0 — <https://github.com/cozmo/jsQR> — QR encode/decode for pairing.

**Companion projects**

- **FWArmy** — <https://github.com/Pondsi/FWArmy> — the companion relay service station for WArmy: deploy a voluntary public relay site for the community, or run a private one for your own team. It pairs with WArmy's optional relay networking when direct connections aren't possible.

**Build & installer**

- **TypeScript** — Apache-2.0 — <https://github.com/microsoft/TypeScript>; **pnpm** — MIT — <https://github.com/pnpm/pnpm>; **electron-builder** — MIT — <https://github.com/electron-userland/electron-builder>; **esbuild** — MIT — <https://github.com/evanw/esbuild>; **NSIS** — zlib/libpng-style — <https://nsis.sourceforge.io/>.

**On-demand subprocess tools** (downloaded/installed only with consent, hash-pinned)

- **whisper.cpp** — MIT — <https://github.com/ggml-org/whisper.cpp>; **TripoSR** — MIT — <https://github.com/VAST-AI-Research/TripoSR> on **PyTorch** — BSD-3-Clause — <https://github.com/pytorch/pytorch> under **Python** — PSF — <https://www.python.org/>, weights from **Hugging Face** — <https://huggingface.co/>; **Docling** — MIT — <https://github.com/docling-project/docling>; **Tree-sitter / web-tree-sitter** — MIT — <https://github.com/tree-sitter/tree-sitter>.

**Protocols & optional external services** (own licenses/terms)

- **A2UI** — Apache-2.0 — <https://github.com/a2ui-project/a2ui> — official `@a2ui/agent`, `@a2ui/lit` and `@a2ui/web_core` packages power the optional interactive reply layer.
- **Model Context Protocol** — <https://modelcontextprotocol.io/> (bundled mcp-bridge implements the stdio JSON-RPC contract); **Ollama** — MIT — <https://github.com/ollama/ollama>; **ComfyUI** — GPL-3.0 — <https://github.com/comfyanonymous/ComfyUI>; **LibreOffice** — MPL-2.0 — <https://www.libreoffice.org/>; **WPS / Office** — proprietary — <https://www.wps.com/>.
- Every other dependency retains its own copyright/license; keep upstream notices when redistributing.

**无限牛马** is the Chinese name. The pixel ox is the mascot. The work is the point.

#### การสนับสนุนและสปอนเซอร์

[SPONSORS.md](./SPONSORS.md) — ลิงก์สำหรับสนับสนุนโครงการนี้

#### เอกสารและสัญญาอนุญาต

- [说明.md](./说明.md) — คู่มือภาษาจีนฉบับเต็ม
- [LICENSE](./LICENSE) — สัญญาอนุญาต Pondsi Attribution
- [Issues](https://github.com/Pondsi/WArmy/issues) — แจ้งบั๊กและข้อเสนอ

---

<a id="tr"></a>

## Türkçe

### WArmy = Yük Hayvanları Ordusu (Workhorse Army). Sizin olan bir ordu.

| <strong>Tamamen sizin denetiminizde — ve kendi kendine evrilen bir ajan.</strong> |
| :---: |

> **Ordular yürümeden önce gizlilik asla fazla olmaz.**
>
> — *Zizhi Tongjian · Yönetime yardım için kapsamlı ayna*

<strong>Tamamen sizin denetiminizde olan ve verilerinizi korumak için kurulmuş bir ajan projesi.</strong> Bulut hesabı yok, bulut sunucusu yok, sessiz raporlama yok — WArmy bütünüyle kendi makinenizde çalışır. Aktarım katmanı kuantum sonrasıdır: eşitleme el sıkışması <strong>ML-KEM-768 / ML-DSA-65</strong> (FIPS 203/204) kullanır, aktarıcı zarfları melez <strong>X25519‖ML-KEM-768</strong> ve çift imzalıdır, yükün tamamı <strong>AES-256-GCM</strong>'dir. Yerel verileriniz kilitlediğinizde veya çıkış yaptığınızda DataVault tarafından AES-256-GCM ile mühürlenir ve bir takvime göre dışa aktarılıp yedeklenebilir.

> **Ne kadar çoksa o kadar iyi. Sen askerleri değil, askerleri yönetenleri yönetirsin.**
>
> — *Shiji · Huaiyin Markisinin Hayatı*

Bütün resmi görmek ve yönü belirlemek sizin işiniz; nasıl yürütüleceği ve görevlerin nasıl dağıtılacağı, adanmış ajanlara kalır — onlar planlar ve daha fazla ajanı ortak bitirişe götürür. Bırakın ajanlar ajanları komuta etsin: görevi bölmek, alt ajan göndermek, ortak bir panoda eşgüdüm kurmak. Bir proje oturumu birkaç insanı ve birkaç ajanı aynı odaya çağırabilir; böylece gerçek bir proje çok sayıda insan ve çok sayıda ajan tarafından birlikte tamamlanır — devir teslimin kargaşası ve sürtünmesi olmadan.

> **Varlığı ve yokluğu, güvenliği ve tehlikeyi dışarıda arama.**
>
> — *Lüshi Chunqiu · Kendini Bilme Üzerine*

Genel IP ile veya LAN içinde <strong>doğrudan SecureMesh bağlantıları</strong> (saf PQ el sıkışması, liste doğrulaması, yeniden oynatma koruması) çok kişili iş birliğini aracı olmadan taşır. Ve yerleşik <strong>web denetim sayfası</strong>, ajanlarınızla her an, herhangi bir telefon tarayıcısından bağlantınızı korur.

> **Ölüme ant içmiş üç bin kişiyi gizlice besledi, kalabalığın içine dağıttı; bir sabah toplandılar ve nereden çıktıklarını kimse bilmedi.**
>
> — *Jin Kitabı · İmparator Jing Yıllıkları*

<strong>DHT ağına</strong> katılabilirsiniz (Kademlia tarzı, imzalı ve şifreli kayıtlar, geri almaya dayanıklı, hız sınırlı) ve parmak iziyle birbirinizi bulursunuz; doğrudan yol tutmadığında kendi veya üçüncü taraf <strong>aktarıcı istasyonu ([FWArmy](https://github.com/Pondsi/FWArmy))</strong> üzerinden konuşun — aktarıcının yorumlayamadığı uçtan uca şifreli zarflar. Birkaç kamu yararı aktarıcısı yerleşiktir ve hemen çalışır; gönüllü FWArmy kimlik bilgileri ile F aktarıcı kimlik bilgilerinin (FWArmy'ler arası ağ kurmak için) yayımlanmasını teşvik ediyoruz; böylece gerçekten merkeziyetsiz, herkese açık bir temel ağ doğar.

> **Sır tutmayan hükümdar bakanlarını yitirir; sır tutmayan bakan kendini; sır tutulmayan iş zararla biter. Bu yüzden soylu kişi sakınımlıdır ve açığa vurmaz.**
>
> — *Zhouyi · Xici I (Değişimler Kitabı)*

Çok katmanlı, dereceli bir gizlilik sistemi, bir ajanın çok kişili oturumda sır sızdırmamasını güvenceye alır: bilgi <strong>üç katmana</strong> ayrılır, içeriğin duyarlılığı alt sınırı belirler ve daha katı katman kazanır. İnsanla dolu bir odada bir ajan, okuma hakkı hiç olmadığı şeyi vermez. Oturumlar ayrıca bir <strong>kapsayıcıda</strong>, ana makineden yalıtılmış çalışabilir.

> **Her gün henüz bilmediğini öğren; her ay zaten yapabildiğini unutma.**
>
> — *Lunyu · Zizhang (Söyleşiler)*

Bağlam sıkıştırmasına ihtiyaç duymayan bir bellek sistemi: eski hiçbir şey sessizce sıkıştırılıp atılmaz. Önemli olan kendiliğinden çöker; birazdan gereksineceğiniz önceden uyandırılır; en silik ipucundan bile asıl sözlere ve kaynağına kadar iz sürülür. Ne kadar çok bilirseniz bilin bulunabilir kalır — on milyonlarca kayıtlık bilgi tabanlarını taşır — ve veri büyüdükçe çökmez. Tek cümleyle: sizinle büyüyen, sohbete yalnızca ilgili olanı getiren ve şeylerin nereden geldiğini asla yitirmeyen bir bellek.

Dünya koordinatları — <strong>Mengdong</strong>: ajanın kendisi orijin olur ve karşılaştığı her şey içine yerleşir; böylece şeylerin birbirine nasıl bağlandığını kavrar. Siz kullandıkça Mengdong büyür ve ajanınız kendine ait bir dünya görüşü edinir.

<strong>Öngörü, kalite, davranış, dünya koordinatları ve daha fazlası — her birinin kendi kendine evrim sistemi vardır: boştayken durmaksızın iyileşirler ve Pareto/monoton mandallar ölçülen metriklerin asla gerilememesini garanti eder.</strong>

> **Söz kalbin sesi, yazı onun resmidir.**
>
> — *Fayan · Ruha Dair Soruşturma*

Kendi <strong>Diwen</strong> sistemimiz: ajanlar arası iletişim, ana makine içi iletişim ve olgu bilgisi için makinece doğrulanabilir bir kavram koordinat sistemi. <strong>Sıfır sapma</strong> (aynı olgu her zaman aynı diziye dönüşür — turlar ve modeller arasında), <strong>sıfır kayıp</strong> (özgün metin hep kalır, her an okunabilir) ve gerçek <strong>token tasarrufu</strong> (ölçüldü: yapılandırılmış gönderimlerde −%73,9, kimlikle −%84,5). Sizin okuduğunuz doğal dil olarak kalır; makinelerin okuduğu kesin kalır.

> **Kendi kendinin efendisi ol. Her şey bende tamamlanmıştır — ne eksik olabilir?**
>
> — *Lu Jiuyuan · Kaydedilmiş Sözler, Cilt 35*

Projenin kendisi açık kaynaktır (kaynak kod kamusaldır) ve <strong>Pondsi Atıf Lisansı</strong> altındadır: atıf <strong>Pondsi</strong>'yi içermelidir — Pondsi adını atıflara ekleyin; yanında başka yazarlar ve atıflar da bulunabilir (yalnızca Pondsi yazmak zorunlu değildir) — özgün, değiştirilmiş ya da parça, kişisel kullanım ya da dağıtım fark etmez. Genişletilebilirlik de aynı ölçüde açıktır: <strong>eklentiler, beceriler ve MCP sunucuları</strong> kurun, arayüzü ve işlevleri kendiniz yeniden biçimlendirin. Bu lejyon sizin — ondan ve onu daha iyi yapmaktan siz sorumlusunuz.

#### Özellik özeti

[Geliştirme felsefesi](./开发理念.md)

(sonra eklenecek)

#### Teşekkürler

WArmy stands on open-source work. Resolved dependency versions are listed in `pnpm-lock.yaml`; package manifests and bundled upstream notices identify their licenses.

**Bundled runtime & UI**

- **DeepSeek Harness (dsh)** — MIT — <https://github.com/deepseek-ai/deepseek-harness> — the agent harness WArmy builds on: bundled runtime + plugin-first compatibility. Companions: **@nanmicoder/dsh-agent-teams** — <https://www.npmjs.com/package/@nanmicoder/dsh-agent-teams>; **node-pty** — MIT — <https://github.com/microsoft/node-pty>; **koffi** — MIT — <https://github.com/Koromix/koffi>; **protobufjs** — BSD-3-Clause — <https://github.com/protobufjs/protobuf.js>; **@google/genai** — Apache-2.0 — <https://github.com/googleapis/js-genai>.
- **Electron** — MIT — <https://github.com/electron/electron>; **Chromium** — BSD-3-Clause — <https://github.com/chromium/chromium>; **Node.js** — MIT — <https://github.com/nodejs/node> — desktop shell and runtime (a bundled `node.exe` runs the memory service in its own process).
- **SQLite** — Public Domain — <https://www.sqlite.org/>; **better-sqlite3** — MIT — <https://github.com/WiseLibs/better-sqlite3>; **better-sqlite3-multiple-ciphers** — MIT — <https://github.com/m4heshd/better-sqlite3-multiple-ciphers>; **SQLCipher** — BSD-style — <https://github.com/sqlcipher/sqlcipher>; **bindings** — MIT — <https://github.com/TooTallNate/node-bindings>; **file-uri-to-path** — MIT — <https://github.com/TooTallNate/file-uri-to-path> — the memory store (FTS5 + optional encryption, subprocess only).
- **Diwen** — CC BY 4.0 — by Pondsi, <https://github.com/Pondsi/Diwen> — concept-coordinate layer used across tool results, task state, memory gates, KB entries, summaries, profiles and the deterministic sidecar. The upstream LICENSE is included unchanged. Mechanical mapping is not semantic approval; uncertain content stays as the original text.
- **ONNX Runtime Web** — MIT — <https://github.com/microsoft/onnxruntime> — local embeddings behind every recall (WASM SIMD/WebGPU).
- **three.js** — MIT — <https://github.com/mrdoob/three.js>; **@pixiv/three-vrm** — MIT — <https://github.com/pixiv/three-vrm> — 3D/VRM rendering for the desktop companion (license text bundled beside the vendor bundle).
- **sherpa-onnx / sherpa-onnx-node** — Apache-2.0 — <https://github.com/k2-fsa/sherpa-onnx> — local speech (subprocess only).
- **hash-wasm** — MIT — <https://github.com/Daninet/hash-wasm> — argon2id/hashing in pure WASM (identity & keys).
- **franc-all** — MIT — <https://github.com/wooorm/franc> — language detection for the AI output-language guard (with **trigram-utils**, **collapse-white-space**, **n-gram**, all MIT).
- **DuckDB** — MIT — <https://github.com/duckdb/duckdb> + **@duckdb/node-api** — MIT — <https://github.com/duckdb/duckdb-node-neo> — optional local analytics (subprocess only).
- **qrcode-generator** — MIT — © Kazuhiko Arase — <https://github.com/kazuhikoarase/qrcode-generator>; **jsQR** — Apache-2.0 — <https://github.com/cozmo/jsQR> — QR encode/decode for pairing.

**Companion projects**

- **FWArmy** — <https://github.com/Pondsi/FWArmy> — the companion relay service station for WArmy: deploy a voluntary public relay site for the community, or run a private one for your own team. It pairs with WArmy's optional relay networking when direct connections aren't possible.

**Build & installer**

- **TypeScript** — Apache-2.0 — <https://github.com/microsoft/TypeScript>; **pnpm** — MIT — <https://github.com/pnpm/pnpm>; **electron-builder** — MIT — <https://github.com/electron-userland/electron-builder>; **esbuild** — MIT — <https://github.com/evanw/esbuild>; **NSIS** — zlib/libpng-style — <https://nsis.sourceforge.io/>.

**On-demand subprocess tools** (downloaded/installed only with consent, hash-pinned)

- **whisper.cpp** — MIT — <https://github.com/ggml-org/whisper.cpp>; **TripoSR** — MIT — <https://github.com/VAST-AI-Research/TripoSR> on **PyTorch** — BSD-3-Clause — <https://github.com/pytorch/pytorch> under **Python** — PSF — <https://www.python.org/>, weights from **Hugging Face** — <https://huggingface.co/>; **Docling** — MIT — <https://github.com/docling-project/docling>; **Tree-sitter / web-tree-sitter** — MIT — <https://github.com/tree-sitter/tree-sitter>.

**Protocols & optional external services** (own licenses/terms)

- **A2UI** — Apache-2.0 — <https://github.com/a2ui-project/a2ui> — official `@a2ui/agent`, `@a2ui/lit` and `@a2ui/web_core` packages power the optional interactive reply layer.
- **Model Context Protocol** — <https://modelcontextprotocol.io/> (bundled mcp-bridge implements the stdio JSON-RPC contract); **Ollama** — MIT — <https://github.com/ollama/ollama>; **ComfyUI** — GPL-3.0 — <https://github.com/comfyanonymous/ComfyUI>; **LibreOffice** — MPL-2.0 — <https://www.libreoffice.org/>; **WPS / Office** — proprietary — <https://www.wps.com/>.
- Every other dependency retains its own copyright/license; keep upstream notices when redistributing.

**无限牛马** is the Chinese name. The pixel ox is the mascot. The work is the point.

#### Sponsorluk ve destek

[SPONSORS.md](./SPONSORS.md) — bu projeyi destekleme bağlantısı.

#### Belgeler ve lisans

- [说明.md](./说明.md) — tam Çince kılavuz
- [LICENSE](./LICENSE) — Pondsi Atıf Lisansı
- [Issues](https://github.com/Pondsi/WArmy/issues) — hata ve istekler

---

<a id="uk"></a>

## Українська

### WArmy = Армія ломовиків (Workhorse Army). Армія, яка твоя.

| <strong>Агент під твоїм повним контролем — і здатний розвиватися сам.</strong> |
| :---: |

> **Перш ніж війська рушать, таємниці ніколи не буває забагато.**
>
> — *Цзичжи тунцзянь · Усеосяжне зерцало на поміч правлінню*

<strong>Агентний проєкт під твоїм повним контролем, створений берегти твої дані.</strong> Без хмарного акаунта, без хмарного сервера, без тихих звітів — WArmy працює цілком на твоїй машині. Транспортний шар постквантовий: рукостискання синхронізації використовує <strong>ML-KEM-768 / ML-DSA-65</strong> (FIPS 203/204), конверти ретрансляції — гібридні <strong>X25519‖ML-KEM-768</strong> із подвійним підписом, а все корисне навантаження — <strong>AES-256-GCM</strong>. Твої локальні дані запечатуються AES-256-GCM у DataVault під час блокування чи виходу та можуть експортуватися й копіюватися за розкладом.

> **Що більше, то краще. Ти не ведеш вояків — ти ведеш тих, хто веде.**
>
> — *Ши цзі · Життєпис маркіза Хуайїнь*

Твоє діло — бачити картину цілком і задавати напрям; як саме виконувати й як розподіляти завдання, планують спеціальні агенти — вони ведуть інших агентів до спільного завершення. Нехай агенти командують агентами: ділять завдання, відправляють субагентів, координуються на спільній дошці. Проєктна сесія може запросити кількох людей і кількох агентів до однієї кімнати, тож справжній проєкт разом завершують багато людей і багато агентів — без плутанини й тертя під час передавань.

> **Виживання й загибелі, безпеки й небезпеки не шукай поза собою.**
>
> — *Люйши чуньцю · Про пізнання себе*

За публічної IP або в локальній мережі <strong>прямі з'єднання SecureMesh</strong> (чисто постквантове рукостискання, перевірка списку, захист від відтворення) несуть багатокористувацьку співпрацю без посередника. А вбудована <strong>вебсторінка керування</strong> тримає тебе на зв'язку з агентами будь-коли, з будь-якого браузера телефона.

> **Потай він годував три тисячі присяглих на смерть, розсіяних у натовпі; одного ранку вони зібралися, і ніхто не знав, звідки вийшли.**
>
> — *Книга Цзінь · Аннали імператора Цзін-ді*

Ти можеш вступити до <strong>мережі DHT</strong> (у стилі Kademlia, підписані й шифровані записи, стійкі до відкату, з обмеженням частоти) і знаходити одне одного за відбитком; коли прямий шлях не працює, говоріть через власну або сторонню <strong>станцію ретрансляції ([FWArmy](https://github.com/Pondsi/FWArmy))</strong> — конверти з наскрізним шифруванням, які ретранслятор не здатен витлумачити. Кілька суспільних ретрансляторів вбудовано й працює одразу; ми заохочуємо публікувати добровільні облікові дані FWArmy і дані F-ретрансляторів (для зв'язування FWArmy між собою), щоб склалася справді децентралізована, загальнодоступна базова мережа.

> **Правитель, що не вміє мовчати, втрачає сановників; сановник, що не вміє мовчати, втрачає себе; справа без таємниці кінчається лихом. Тому шляхетний обережний і не розголошує.**
>
> — *Чжоу ї · Сіци I (Книга змін)*

Багатошарова система градованої таємності гарантує, що агент не видасть таємниць у сесії з кількома людьми: знання поділене на <strong>три шари</strong>, чутливість вмісту задає нижню межу й перемагає суворіший шар. У кімнаті, повній людей, агент не віддасть того, що йому ніколи не дозволялося читати. Сесії також можуть працювати в <strong>контейнері</strong>, ізольовано від хоста.

> **Щодня пізнавай те, чого ще не знаєш; щомісяця не забувай те, що вже вмієш.**
>
> — *Лунь юй · Цзичжан (Бесіди й судження)*

Система пам'яті, якій не потрібна компресія контексту: ніщо старе не зжимається потай і не викидається. Важливе осідає само; те, що ось-ось знадобиться, пробуджується заздалегідь; а від найслабшої зачіпки вона йде слідом аж до первісних слів і їхнього джерела. Вона лишається знахідною, хоч би скільки ти знав — підтримуються бази знань у десятки мільйонів записів — і не ламається з ростом даних. Однією фразою: пам'ять, що росте разом із тобою, приносить у розмову лише доречне й ніколи не губить, звідки взялося те чи інше.

Світові координати — <strong>Mengdong</strong>: сам агент править за початок координат, і все, що він зустрічає, вміщується всередину, тож він розуміє зв'язки речей між собою. З твоїм користуванням Mengdong росте, і агент набуває власного світогляду.

<strong>Передбачення, якість, поведінка, світові координати та інше — у кожного своя система саморозвитку: вона невпинно поліпшується в простої, а храповики Парето/монотонні гарантують, що виміряні метрики ніколи не погіршуються.</strong>

> **Мова — голос серця, письмо — його образ.**
>
> — *Фа янь · Питаючи про дух*

Наша власна система <strong>Diwen</strong>: машинно перевірна система координат понять для зв'язку агент-агент, внутрішнього зв'язку хоста та фактичних відомостей. <strong>Нульовий дрейф</strong> (той самий факт завжди відтворюється в той самий рядок — між раундами й між моделями), <strong>нульова втрата</strong> (оригінальний текст завжди лишається і читається будь-коли) і справжня <strong>економія токенів</strong> (виміряно −73,9% для структурованих посилань, −84,5% за id). Те, що читаєш ти, лишається природною мовою; те, що читають машини, лишається точним.

> **Будь сам собі господарем. Усе вже звершилося в мені — чого ж бракувало б?**
>
> — *Лу Цзююань · Зібрання слів, т. 35*

Сам проєкт відкритий (вихідний код публічний) за ліцензією <strong>Pondsi Attribution</strong>: зазначення авторства повинне включати <strong>Pondsi</strong> — додайте ім'я Pondsi до вказівки авторів; поруч можна вказувати й інших авторів (не обов'язково лише Pondsi), для оригіналу, змін і фрагментів, в особистому використанні та в поширенні. Розширюваність настільки ж відкрита: встановлюй <strong>плагіни, навички та сервери MCP</strong> і сам переробляй інтерфейс і функції. Цей легіон твій — ти відповідаєш за нього і за те, щоб він ставав кращим.

#### Огляд можливостей

[Філософія розробки](./开发理念.md)

(буде додано пізніше)

#### Подяки

WArmy stands on open-source work. Resolved dependency versions are listed in `pnpm-lock.yaml`; package manifests and bundled upstream notices identify their licenses.

**Bundled runtime & UI**

- **DeepSeek Harness (dsh)** — MIT — <https://github.com/deepseek-ai/deepseek-harness> — the agent harness WArmy builds on: bundled runtime + plugin-first compatibility. Companions: **@nanmicoder/dsh-agent-teams** — <https://www.npmjs.com/package/@nanmicoder/dsh-agent-teams>; **node-pty** — MIT — <https://github.com/microsoft/node-pty>; **koffi** — MIT — <https://github.com/Koromix/koffi>; **protobufjs** — BSD-3-Clause — <https://github.com/protobufjs/protobuf.js>; **@google/genai** — Apache-2.0 — <https://github.com/googleapis/js-genai>.
- **Electron** — MIT — <https://github.com/electron/electron>; **Chromium** — BSD-3-Clause — <https://github.com/chromium/chromium>; **Node.js** — MIT — <https://github.com/nodejs/node> — desktop shell and runtime (a bundled `node.exe` runs the memory service in its own process).
- **SQLite** — Public Domain — <https://www.sqlite.org/>; **better-sqlite3** — MIT — <https://github.com/WiseLibs/better-sqlite3>; **better-sqlite3-multiple-ciphers** — MIT — <https://github.com/m4heshd/better-sqlite3-multiple-ciphers>; **SQLCipher** — BSD-style — <https://github.com/sqlcipher/sqlcipher>; **bindings** — MIT — <https://github.com/TooTallNate/node-bindings>; **file-uri-to-path** — MIT — <https://github.com/TooTallNate/file-uri-to-path> — the memory store (FTS5 + optional encryption, subprocess only).
- **Diwen** — CC BY 4.0 — by Pondsi, <https://github.com/Pondsi/Diwen> — concept-coordinate layer used across tool results, task state, memory gates, KB entries, summaries, profiles and the deterministic sidecar. The upstream LICENSE is included unchanged. Mechanical mapping is not semantic approval; uncertain content stays as the original text.
- **ONNX Runtime Web** — MIT — <https://github.com/microsoft/onnxruntime> — local embeddings behind every recall (WASM SIMD/WebGPU).
- **three.js** — MIT — <https://github.com/mrdoob/three.js>; **@pixiv/three-vrm** — MIT — <https://github.com/pixiv/three-vrm> — 3D/VRM rendering for the desktop companion (license text bundled beside the vendor bundle).
- **sherpa-onnx / sherpa-onnx-node** — Apache-2.0 — <https://github.com/k2-fsa/sherpa-onnx> — local speech (subprocess only).
- **hash-wasm** — MIT — <https://github.com/Daninet/hash-wasm> — argon2id/hashing in pure WASM (identity & keys).
- **franc-all** — MIT — <https://github.com/wooorm/franc> — language detection for the AI output-language guard (with **trigram-utils**, **collapse-white-space**, **n-gram**, all MIT).
- **DuckDB** — MIT — <https://github.com/duckdb/duckdb> + **@duckdb/node-api** — MIT — <https://github.com/duckdb/duckdb-node-neo> — optional local analytics (subprocess only).
- **qrcode-generator** — MIT — © Kazuhiko Arase — <https://github.com/kazuhikoarase/qrcode-generator>; **jsQR** — Apache-2.0 — <https://github.com/cozmo/jsQR> — QR encode/decode for pairing.

**Companion projects**

- **FWArmy** — <https://github.com/Pondsi/FWArmy> — the companion relay service station for WArmy: deploy a voluntary public relay site for the community, or run a private one for your own team. It pairs with WArmy's optional relay networking when direct connections aren't possible.

**Build & installer**

- **TypeScript** — Apache-2.0 — <https://github.com/microsoft/TypeScript>; **pnpm** — MIT — <https://github.com/pnpm/pnpm>; **electron-builder** — MIT — <https://github.com/electron-userland/electron-builder>; **esbuild** — MIT — <https://github.com/evanw/esbuild>; **NSIS** — zlib/libpng-style — <https://nsis.sourceforge.io/>.

**On-demand subprocess tools** (downloaded/installed only with consent, hash-pinned)

- **whisper.cpp** — MIT — <https://github.com/ggml-org/whisper.cpp>; **TripoSR** — MIT — <https://github.com/VAST-AI-Research/TripoSR> on **PyTorch** — BSD-3-Clause — <https://github.com/pytorch/pytorch> under **Python** — PSF — <https://www.python.org/>, weights from **Hugging Face** — <https://huggingface.co/>; **Docling** — MIT — <https://github.com/docling-project/docling>; **Tree-sitter / web-tree-sitter** — MIT — <https://github.com/tree-sitter/tree-sitter>.

**Protocols & optional external services** (own licenses/terms)

- **A2UI** — Apache-2.0 — <https://github.com/a2ui-project/a2ui> — official `@a2ui/agent`, `@a2ui/lit` and `@a2ui/web_core` packages power the optional interactive reply layer.
- **Model Context Protocol** — <https://modelcontextprotocol.io/> (bundled mcp-bridge implements the stdio JSON-RPC contract); **Ollama** — MIT — <https://github.com/ollama/ollama>; **ComfyUI** — GPL-3.0 — <https://github.com/comfyanonymous/ComfyUI>; **LibreOffice** — MPL-2.0 — <https://www.libreoffice.org/>; **WPS / Office** — proprietary — <https://www.wps.com/>.
- Every other dependency retains its own copyright/license; keep upstream notices when redistributing.

**无限牛马** is the Chinese name. The pixel ox is the mascot. The work is the point.

#### Спонсорство та підтримка

[SPONSORS.md](./SPONSORS.md) — посилання для підтримки цього проєкту.

#### Документація та ліцензія

- [说明.md](./说明.md) — повний посібник китайською
- [LICENSE](./LICENSE) — ліцензія Pondsi Attribution
- [Issues](https://github.com/Pondsi/WArmy/issues) — помилки та побажання

---

<a id="es"></a>

## Español

### WArmy = Ejército de bestias de carga (Workhorse Army). Un ejército que es tuyo.

| <strong>Un agente totalmente bajo tu control — y que evoluciona por sí mismo.</strong> |
| :---: |

> **Antes de que los ejércitos marchen, el secreto nunca sobra.**
>
> — *Zizhi Tongjian · Espejo integral para auxiliar al gobierno*

<strong>Un proyecto de agentes bajo tu control total, hecho para resguardar tus datos.</strong> Sin cuenta en la nube, sin servidor en la nube, sin informes silenciosos — WArmy corre íntegramente en tu propia máquina. La capa de transporte es postcuántica: el apretón de manos de sincronización usa <strong>ML-KEM-768 / ML-DSA-65</strong> (FIPS 203/204), los sobres de retransmisión son híbridos <strong>X25519‖ML-KEM-768</strong> con firma doble y toda la carga útil es <strong>AES-256-GCM</strong>. Tus datos locales quedan sellados con AES-256-GCM por DataVault al bloquear o cerrar sesión, y pueden exportarse y copiarse según calendario.

> **Cuanto más, mejor. No conduces soldados — conduces a quienes conducen.**
>
> — *Shiji · Vida del marqués de Huaiyin*

A ti te toca sostener el cuadro entero y marcar el rumbo; cómo ejecutar y cómo repartir las tareas queda en manos de agentes dedicados — ellos lo planifican y llevan a más agentes hasta la conclusión conjunta. Deja que los agentes manden a agentes: dividir la tarea, despachar subagentes, coordinarse en un tablero común. Una sesión de proyecto puede invitar a varias personas y varios agentes a una misma sala, de modo que un proyecto real lo completan juntas muchas personas y muchos agentes — sin la confusión y la fricción de los traspasos.

> **La supervivencia y la ruina, la seguridad y el peligro: no los busques fuera de ti.**
>
> — *Lüshi Chunqiu · Sobre el conocimiento de sí mismo*

Con IP pública o en LAN, las <strong>conexiones directas SecureMesh</strong> (apretón puramente PQ, verificación de lista, protección contra reproducción) sostienen la colaboración de varias personas sin intermediario. Y una <strong>página de control web</strong> integrada te mantiene en contacto con tus agentes en todo momento, desde cualquier navegador del móvil.

> **Crió en secreto tres mil hombres jurados a la muerte, dispersos entre la muchedumbre; una mañana se reunieron y nadie supo de dónde habían salido.**
>
> — *Libro de los Jin · Anales del emperador Jing*

Puedes unirte a la <strong>red DHT</strong> (estilo Kademlia, registros firmados y cifrados, inmunes al rollback, con límite de tasa) y encontraros por huella; cuando la vía directa falla, comunicad a través de una <strong>estación de retransmisión ([FWArmy](https://github.com/Pondsi/FWArmy))</strong> propia o de terceros — sobres cifrados de extremo a extremo que el retransmisor no puede interpretar. Varios retransmisores de interés público están integrados y funcionan al instante; animamos a publicar credenciales voluntarias de FWArmy y de retransmisores F (para interconectar FWArmy entre sí), para formar una red básica verdaderamente descentralizada y abierta a todos.

> **Un príncipe que no calla pierde a sus ministros; un ministro que no calla se pierde a sí mismo; un asunto no guardado acaba en daño. Por eso el noble es reservado y no divulga.**
>
> — *Zhouyi · Xici I (Libro de las Mutaciones)*

Un sistema de sigilo graduado y multicapa garantiza que un agente no revele secretos en una sesión con varias personas: el conocimiento se divide en <strong>tres capas</strong>, la sensibilidad del contenido fija el suelo y gana la capa más estricta. En una sala llena de gente, un agente no entrega aquello que nunca tuvo permiso de leer. Las sesiones también pueden correr en un <strong>contenedor</strong>, aisladas del anfitrión.

> **Aprende cada día lo que aún ignoras; no olvides cada mes lo que ya sabes hacer.**
>
> — *Lunyu · Zizhang (Analectas)*

Un sistema de memoria que no necesita comprimir el contexto: nada viejo se exprime ni se tira en silencio. Lo que importa se asienta solo; lo que vas a necesitar se despierta de antemano; y desde el indicio más tenue sigue el rastro hasta las palabras originales y su procedencia. Sigue siendo hallable por mucho que sepas — admite bases de conocimiento de decenas de millones — y no se derrumba al crecer los datos. En una frase: una memoria que crece contigo, trae a la conversación solo lo pertinente y nunca pierde de dónde vienen las cosas.

Coordenadas del mundo — <strong>Mengdong</strong>: con el propio agente como origen, todo lo que encuentra se coloca dentro, para que comprenda cómo se relacionan las cosas. A medida que lo usas, Mengdong crece y tu agente adquiere una visión del mundo propia.

<strong>Predicción, calidad, comportamiento, coordenadas del mundo y más tienen cada uno su sistema de autoevolución: mejoran sin cesar en reposo, y trinquetes de Pareto/monotónicos garantizan que las métricas medidas nunca retroceden.</strong>

> **La palabra es la voz del corazón, la escritura su imagen.**
>
> — *Fayan · Preguntando al espíritu*

Nuestro propio sistema <strong>Diwen</strong>: un sistema de coordenadas conceptuales verificable por máquina para el tráfico agente-agente, el tráfico interno del anfitrión y la información factual. <strong>Cero deriva</strong> (el mismo hecho se renderiza siempre en la misma cadena — entre rondas y entre modelos), <strong>cero pérdida</strong> (el texto original permanece siempre y es legible en cualquier momento) y <strong>ahorro real de tokens</strong> (medido: −73,9 % en referencias estructuradas, −84,5 % por id). Lo que tú lees sigue siendo lenguaje natural; lo que leen las máquinas sigue siendo exacto.

> **Sé tu propio señor. Todo está consumado en mí — ¿qué podría faltar?**
>
> — *Lu Jiuyuan · Palabras registradas, vol. 35*

El proyecto en sí es de código abierto (el código fuente es público) bajo la <strong>licencia Pondsi Attribution</strong>: la atribución debe incluir a <strong>Pondsi</strong> — añade el nombre de Pondsi a los créditos; otros autores o créditos pueden aparecer junto a él (no tiene por qué figurar únicamente Pondsi) — original, versión modificada o fragmento, para uso personal o para distribución. La extensibilidad es igualmente abierta: instala <strong>complementos, habilidades y servidores MCP</strong>, y remodela tú mismo la interfaz y las funciones. Esta legión es tuya — eres responsable de ella, y de hacerla mejor.

#### Resumen de funciones

[Filosofía de desarrollo](./开发理念.md)

(se añadirán más adelante)

#### Agradecimientos

WArmy stands on open-source work. Resolved dependency versions are listed in `pnpm-lock.yaml`; package manifests and bundled upstream notices identify their licenses.

**Bundled runtime & UI**

- **DeepSeek Harness (dsh)** — MIT — <https://github.com/deepseek-ai/deepseek-harness> — the agent harness WArmy builds on: bundled runtime + plugin-first compatibility. Companions: **@nanmicoder/dsh-agent-teams** — <https://www.npmjs.com/package/@nanmicoder/dsh-agent-teams>; **node-pty** — MIT — <https://github.com/microsoft/node-pty>; **koffi** — MIT — <https://github.com/Koromix/koffi>; **protobufjs** — BSD-3-Clause — <https://github.com/protobufjs/protobuf.js>; **@google/genai** — Apache-2.0 — <https://github.com/googleapis/js-genai>.
- **Electron** — MIT — <https://github.com/electron/electron>; **Chromium** — BSD-3-Clause — <https://github.com/chromium/chromium>; **Node.js** — MIT — <https://github.com/nodejs/node> — desktop shell and runtime (a bundled `node.exe` runs the memory service in its own process).
- **SQLite** — Public Domain — <https://www.sqlite.org/>; **better-sqlite3** — MIT — <https://github.com/WiseLibs/better-sqlite3>; **better-sqlite3-multiple-ciphers** — MIT — <https://github.com/m4heshd/better-sqlite3-multiple-ciphers>; **SQLCipher** — BSD-style — <https://github.com/sqlcipher/sqlcipher>; **bindings** — MIT — <https://github.com/TooTallNate/node-bindings>; **file-uri-to-path** — MIT — <https://github.com/TooTallNate/file-uri-to-path> — the memory store (FTS5 + optional encryption, subprocess only).
- **Diwen** — CC BY 4.0 — by Pondsi, <https://github.com/Pondsi/Diwen> — concept-coordinate layer used across tool results, task state, memory gates, KB entries, summaries, profiles and the deterministic sidecar. The upstream LICENSE is included unchanged. Mechanical mapping is not semantic approval; uncertain content stays as the original text.
- **ONNX Runtime Web** — MIT — <https://github.com/microsoft/onnxruntime> — local embeddings behind every recall (WASM SIMD/WebGPU).
- **three.js** — MIT — <https://github.com/mrdoob/three.js>; **@pixiv/three-vrm** — MIT — <https://github.com/pixiv/three-vrm> — 3D/VRM rendering for the desktop companion (license text bundled beside the vendor bundle).
- **sherpa-onnx / sherpa-onnx-node** — Apache-2.0 — <https://github.com/k2-fsa/sherpa-onnx> — local speech (subprocess only).
- **hash-wasm** — MIT — <https://github.com/Daninet/hash-wasm> — argon2id/hashing in pure WASM (identity & keys).
- **franc-all** — MIT — <https://github.com/wooorm/franc> — language detection for the AI output-language guard (with **trigram-utils**, **collapse-white-space**, **n-gram**, all MIT).
- **DuckDB** — MIT — <https://github.com/duckdb/duckdb> + **@duckdb/node-api** — MIT — <https://github.com/duckdb/duckdb-node-neo> — optional local analytics (subprocess only).
- **qrcode-generator** — MIT — © Kazuhiko Arase — <https://github.com/kazuhikoarase/qrcode-generator>; **jsQR** — Apache-2.0 — <https://github.com/cozmo/jsQR> — QR encode/decode for pairing.

**Companion projects**

- **FWArmy** — <https://github.com/Pondsi/FWArmy> — the companion relay service station for WArmy: deploy a voluntary public relay site for the community, or run a private one for your own team. It pairs with WArmy's optional relay networking when direct connections aren't possible.

**Build & installer**

- **TypeScript** — Apache-2.0 — <https://github.com/microsoft/TypeScript>; **pnpm** — MIT — <https://github.com/pnpm/pnpm>; **electron-builder** — MIT — <https://github.com/electron-userland/electron-builder>; **esbuild** — MIT — <https://github.com/evanw/esbuild>; **NSIS** — zlib/libpng-style — <https://nsis.sourceforge.io/>.

**On-demand subprocess tools** (downloaded/installed only with consent, hash-pinned)

- **whisper.cpp** — MIT — <https://github.com/ggml-org/whisper.cpp>; **TripoSR** — MIT — <https://github.com/VAST-AI-Research/TripoSR> on **PyTorch** — BSD-3-Clause — <https://github.com/pytorch/pytorch> under **Python** — PSF — <https://www.python.org/>, weights from **Hugging Face** — <https://huggingface.co/>; **Docling** — MIT — <https://github.com/docling-project/docling>; **Tree-sitter / web-tree-sitter** — MIT — <https://github.com/tree-sitter/tree-sitter>.

**Protocols & optional external services** (own licenses/terms)

- **A2UI** — Apache-2.0 — <https://github.com/a2ui-project/a2ui> — official `@a2ui/agent`, `@a2ui/lit` and `@a2ui/web_core` packages power the optional interactive reply layer.
- **Model Context Protocol** — <https://modelcontextprotocol.io/> (bundled mcp-bridge implements the stdio JSON-RPC contract); **Ollama** — MIT — <https://github.com/ollama/ollama>; **ComfyUI** — GPL-3.0 — <https://github.com/comfyanonymous/ComfyUI>; **LibreOffice** — MPL-2.0 — <https://www.libreoffice.org/>; **WPS / Office** — proprietary — <https://www.wps.com/>.
- Every other dependency retains its own copyright/license; keep upstream notices when redistributing.

**无限牛马** is the Chinese name. The pixel ox is the mascot. The work is the point.

#### Patrocinio y apoyo

[SPONSORS.md](./SPONSORS.md) — el enlace para apoyar este proyecto.

#### Documentación y licencia

- [说明.md](./说明.md) — manual completo en chino
- [LICENSE](./LICENSE) — licencia Pondsi Attribution
- [Issues](https://github.com/Pondsi/WArmy/issues) — errores y peticiones

---

<a id="hu"></a>

## Magyar

### WArmy = Robotos légió (Workhorse Army). Egy hadsereg, amely a tiéd.

| <strong>Egy ügynök, amely teljesen a te irányításod alatt áll — és magától fejlődik.</strong> |
| :---: |

> **Mielőtt a seregek megindulnak, a titkolózás sosem túl sok.**
>
> — *Zizhi Tongjian · Átfogó tükör a kormányzás segítésére*

<strong>Ügynökprojekt teljesen a te irányításod alatt, arra építve, hogy megóvja az adataidat.</strong> Nincs felhőfiók, nincs felhőszerver, nincs néma jelentés — a WArmy teljes egészében a saját gépeden fut. Az átviteli réteg posztkvantum: a szinkron kézfogás <strong>ML-KEM-768 / ML-DSA-65</strong> (FIPS 203/204), a reléborítékok hibrid <strong>X25519‖ML-KEM-768</strong> kettős aláírással, és minden hasznos teher <strong>AES-256-GCM</strong>. A helyi adataidat a DataVault AES-256-GCM-mel pecsételi le zároláskor vagy kijelentkezéskor, és ütemezetten exportálhatók, menthetők.

> **Minél több, annál jobb. Te nem katonákat vezetsz — te azokat vezeted, akik vezetnek.**
>
> — *Shiji · Huaiyin márki élete*

A te dolgod az egész képet tartani és az irányt kijelölni; hogyan kell végrehajtani és hogyan kell a feladatokat elosztani, azt elhivatott ügynökök tervezik meg — ők további ügynököket vezetnek a közös befejezésig. Hagyd, hogy az ügynökök ügynököket irányítsanak: feladatot osztanak, alügynököket küldenek, közös táblán egyeztetnek. Egy projektszakasz több embert és több ügynököt hívhat egy terembe, így egy valódi projektet sok ember és sok ügynök együtt fejez be — az átadások zűrzavara és súrlódása nélkül.

> **A megmaradást és a pusztulást, a biztonságot és a veszedelmet ne magadon kívül keresd.**
>
> — *Lüshi Chunqiu · Az önismeretről*

Nyilvános IP-vel vagy LAN-ban a <strong>közvetlen SecureMesh-kapcsolatok</strong> (tisztán PQ kézfogás, névsorellenőrzés, visszajátszás elleni védelem) viszik a több személyes együttműködést közvetítő nélkül. És egy beépített <strong>webes vezérlőoldal</strong> bármikor, bármely telefonböngészőből kapcsolatban tart az ügynökeiddel.

> **Titokban nevelt három ezer halálra esküdt férfit, szétszórva a tömegben; egy reggel összegyűltek, és senki sem tudta, honnan léptek elő.**
>
> — *Jin könyve · Jing császár évkönyvei*

Csatlakozhatsz a <strong>DHT-hálózathoz</strong> (Kademlia-stílus, aláírt és titkosított rekordok, rollback-álló, sebességkorlátozott), és ujjlenyomat alapján találjátok meg egymást; ha a közvetlen út elbukik, beszéljetek saját vagy harmadik fél <strong>reléállomásán ([FWArmy](https://github.com/Pondsi/FWArmy))</strong> át — végpontok között titkosított borítékok, amelyeket a relé nem tud értelmezni. Több közhasznú relé beépített és azonnal működik; bátorítjuk az önkéntes FWArmy-hitelesítő adatok és F-relé-hitelesítő adatok (FWArmy-k összekapcsolására) közzétételét, hogy valóban decentralizált, mindenki számára nyitott alaphálózat jöjjön létre.

> **Az az uralkodó, aki nem hallgat, elveszti minisztereit; az a miniszter, aki nem hallgat, önmagát; a titokban nem tartott ügy kárba fordul. Ezért az előkelő óvatos, és nem szól ki.**
>
> — *Zhouyi · Xici I (A Változások könyve)*

Egy többrétegű, fokozatos titoktartási rendszer biztosítja, hogy egy ügynök ne szivárogtasson titkokat több személyes szakaszban: a tudás <strong>három rétegre</strong> tagolódik, a tartalom érzékenysége adja az alsó határt és a szigorúbb réteg győz. Egy emberekkel teli teremben az ügynök nem adja ki azt, amit soha nem volt joga elolvasni. A szakaszok <strong>konténerben</strong> is futhatnak, a gazdától elszigetelve.

> **Minden nap tanuld meg, amit még nem tudsz; minden hónapban ne feledd, amit már képes vagy megtenni.**
>
> — *Lunyu · Zizhang (Beszélgetések)*

Kontextus-tömörítést nem igénylő memóriarendszer: semmi régi nem préselődik és nem dobódik ki csendben. Ami fontos, magától leülepszik; amire hamarosan szükséged lesz, előre felébred; és a leghalványabb nyomtól is visszakövethető az eredeti szóig és annak forrásáig. Bármennyit tudsz, megtalálható marad — tízmilliós nagyságrendű tudásbázisokat is elvisel — és nem omlik össze az adatok növekedésével. Egy mondatban: veled együtt növő memória, amely csak a lényegeset hozza a beszélgetésbe, és sosem veszíti el, honnan származnak a dolgok.

Világkoordináták — <strong>Mengdong</strong>: maga az ügynök a kezdőpont, és minden, amivel találkozik, belekerül, hogy megértse a dolgok összefüggéseit. Ahogy használod, a Mengdong növekszik, és ügynököd saját világlátásra tesz szert.

<strong>Előrejelzés, minőség, viselkedés, világkoordináták és mások — mindegyiknek megvan a saját önevolúciós rendszere: üresjáratban szüntelenül javulnak, és Pareto/monotón reteszek garantálják, hogy a mért mutatók sosem romlanak.</strong>

> **A beszéd a szív hangja, az írás annak képe.**
>
> — *Fayan · A szellemről kérdezve*

A saját <strong>Diwen</strong> rendszerünk: géppel ellenőrizhető fogalomkoordináta-rendszer az ügynök–ügynök forgalomhoz, a gazda belső forgalmához és a tényinformációhoz. <strong>Nulla sodródás</strong> (ugyanaz a tény mindig ugyanarra a karakterláncra képződik le — körökön és modelleken át), <strong>nulla veszteség</strong> (az eredeti szöveg mindig megmarad és bármikor olvasható) és valódi <strong>token-megtakarítás</strong> (méréssel −73,9% a strukturált hivatkozásoknál, −84,5% azonosító szerint). Amit te olvasol, természetes nyelv marad; amit a gépek olvasnak, pontos marad.

> **Légy a saját urad. Minden már beteljesedett bennem — mi hiányozhatna?**
>
> — *Lu Jiuyuan · Feljegyzett mondások, 35. köt.*

Maga a projekt nyílt forrású (a forráskód nyilvános) a <strong>Pondsi Attribution licenc</strong> alatt: a feltüntetésnek tartalmaznia kell a <strong>Pondsi</strong> nevet — add hozzá Pondsit a feltüntetéshez; mellette más nevek és közreműködők is szerepelhetnek (nemcsak Pondsi neve szerepelhet) — eredeti, módosított vagy részlet esetén, saját használatra vagy terjesztésre egyaránt. A bővíthetőség ugyanennyire nyílt: telepíts <strong>bővítményeket, készségeket és MCP-kiszolgálókat</strong>, és magad formáld át a felületet és a funkciókat. Ez a légió a tiéd — felelsz érte, és azért is, hogy jobbá tedd.

#### Funkciók áttekintése

[Fejlesztési filozófia](./开发理念.md)

(később kerül be)

#### Köszönetnyilvánítás

WArmy stands on open-source work. Resolved dependency versions are listed in `pnpm-lock.yaml`; package manifests and bundled upstream notices identify their licenses.

**Bundled runtime & UI**

- **DeepSeek Harness (dsh)** — MIT — <https://github.com/deepseek-ai/deepseek-harness> — the agent harness WArmy builds on: bundled runtime + plugin-first compatibility. Companions: **@nanmicoder/dsh-agent-teams** — <https://www.npmjs.com/package/@nanmicoder/dsh-agent-teams>; **node-pty** — MIT — <https://github.com/microsoft/node-pty>; **koffi** — MIT — <https://github.com/Koromix/koffi>; **protobufjs** — BSD-3-Clause — <https://github.com/protobufjs/protobuf.js>; **@google/genai** — Apache-2.0 — <https://github.com/googleapis/js-genai>.
- **Electron** — MIT — <https://github.com/electron/electron>; **Chromium** — BSD-3-Clause — <https://github.com/chromium/chromium>; **Node.js** — MIT — <https://github.com/nodejs/node> — desktop shell and runtime (a bundled `node.exe` runs the memory service in its own process).
- **SQLite** — Public Domain — <https://www.sqlite.org/>; **better-sqlite3** — MIT — <https://github.com/WiseLibs/better-sqlite3>; **better-sqlite3-multiple-ciphers** — MIT — <https://github.com/m4heshd/better-sqlite3-multiple-ciphers>; **SQLCipher** — BSD-style — <https://github.com/sqlcipher/sqlcipher>; **bindings** — MIT — <https://github.com/TooTallNate/node-bindings>; **file-uri-to-path** — MIT — <https://github.com/TooTallNate/file-uri-to-path> — the memory store (FTS5 + optional encryption, subprocess only).
- **Diwen** — CC BY 4.0 — by Pondsi, <https://github.com/Pondsi/Diwen> — concept-coordinate layer used across tool results, task state, memory gates, KB entries, summaries, profiles and the deterministic sidecar. The upstream LICENSE is included unchanged. Mechanical mapping is not semantic approval; uncertain content stays as the original text.
- **ONNX Runtime Web** — MIT — <https://github.com/microsoft/onnxruntime> — local embeddings behind every recall (WASM SIMD/WebGPU).
- **three.js** — MIT — <https://github.com/mrdoob/three.js>; **@pixiv/three-vrm** — MIT — <https://github.com/pixiv/three-vrm> — 3D/VRM rendering for the desktop companion (license text bundled beside the vendor bundle).
- **sherpa-onnx / sherpa-onnx-node** — Apache-2.0 — <https://github.com/k2-fsa/sherpa-onnx> — local speech (subprocess only).
- **hash-wasm** — MIT — <https://github.com/Daninet/hash-wasm> — argon2id/hashing in pure WASM (identity & keys).
- **franc-all** — MIT — <https://github.com/wooorm/franc> — language detection for the AI output-language guard (with **trigram-utils**, **collapse-white-space**, **n-gram**, all MIT).
- **DuckDB** — MIT — <https://github.com/duckdb/duckdb> + **@duckdb/node-api** — MIT — <https://github.com/duckdb/duckdb-node-neo> — optional local analytics (subprocess only).
- **qrcode-generator** — MIT — © Kazuhiko Arase — <https://github.com/kazuhikoarase/qrcode-generator>; **jsQR** — Apache-2.0 — <https://github.com/cozmo/jsQR> — QR encode/decode for pairing.

**Companion projects**

- **FWArmy** — <https://github.com/Pondsi/FWArmy> — the companion relay service station for WArmy: deploy a voluntary public relay site for the community, or run a private one for your own team. It pairs with WArmy's optional relay networking when direct connections aren't possible.

**Build & installer**

- **TypeScript** — Apache-2.0 — <https://github.com/microsoft/TypeScript>; **pnpm** — MIT — <https://github.com/pnpm/pnpm>; **electron-builder** — MIT — <https://github.com/electron-userland/electron-builder>; **esbuild** — MIT — <https://github.com/evanw/esbuild>; **NSIS** — zlib/libpng-style — <https://nsis.sourceforge.io/>.

**On-demand subprocess tools** (downloaded/installed only with consent, hash-pinned)

- **whisper.cpp** — MIT — <https://github.com/ggml-org/whisper.cpp>; **TripoSR** — MIT — <https://github.com/VAST-AI-Research/TripoSR> on **PyTorch** — BSD-3-Clause — <https://github.com/pytorch/pytorch> under **Python** — PSF — <https://www.python.org/>, weights from **Hugging Face** — <https://huggingface.co/>; **Docling** — MIT — <https://github.com/docling-project/docling>; **Tree-sitter / web-tree-sitter** — MIT — <https://github.com/tree-sitter/tree-sitter>.

**Protocols & optional external services** (own licenses/terms)

- **A2UI** — Apache-2.0 — <https://github.com/a2ui-project/a2ui> — official `@a2ui/agent`, `@a2ui/lit` and `@a2ui/web_core` packages power the optional interactive reply layer.
- **Model Context Protocol** — <https://modelcontextprotocol.io/> (bundled mcp-bridge implements the stdio JSON-RPC contract); **Ollama** — MIT — <https://github.com/ollama/ollama>; **ComfyUI** — GPL-3.0 — <https://github.com/comfyanonymous/ComfyUI>; **LibreOffice** — MPL-2.0 — <https://www.libreoffice.org/>; **WPS / Office** — proprietary — <https://www.wps.com/>.
- Every other dependency retains its own copyright/license; keep upstream notices when redistributing.

**无限牛马** is the Chinese name. The pixel ox is the mascot. The work is the point.

#### Támogatás és szponzorálás

[SPONSORS.md](./SPONSORS.md) — a projekt támogatásának hivatkozása.

#### Dokumentáció és licenc

- [说明.md](./说明.md) — teljes kínai kézikönyv
- [LICENSE](./LICENSE) — Pondsi Attribution licenc
- [Issues](https://github.com/Pondsi/WArmy/issues) — hibák és kérések

---

<a id="it"></a>

## Italiano

### WArmy = Legione delle bestie da soma (Workhorse Army). Un esercito che è tuo.

| <strong>Un agente interamente sotto il tuo controllo — e che si evolve da sé.</strong> |
| :---: |

> **Prima che gli eserciti marcino, la segretezza non è mai troppa.**
>
> — *Zizhi Tongjian · Specchio universale per assistere il governo*

<strong>Un progetto di agenti interamente sotto il tuo controllo, costruito per custodire i tuoi dati.</strong> Nessun account cloud, nessun server cloud, nessuna segnalazione silenziosa — WArmy gira completamente sulla tua macchina. Lo strato di trasporto è post-quantistico: la stretta di mano di sincronizzazione usa <strong>ML-KEM-768 / ML-DSA-65</strong> (FIPS 203/204), le buste di inoltro sono ibride <strong>X25519‖ML-KEM-768</strong> con doppia firma, e ogni carico utile è <strong>AES-256-GCM</strong>. I tuoi dati locali vengono sigillati con AES-256-GCM da DataVault al blocco o all'uscita, e possono essere esportati e salvati secondo un calendario.

> **Più numerosi, meglio è. Non conduci soldati — conduci coloro che conducono.**
>
> — *Shiji · Vita del marchese di Huaiyin*

A te spetta tenere l'intero quadro e fissare la direzione; come eseguire e come distribuire i compiti spetta ad agenti dedicati — pianificano e conducono altri agenti fino al compimento comune. Lascia che gli agenti comandino gli agenti: dividere il compito, inviare sottoagenti, coordinarsi su una lavagna condivisa. Una sessione di progetto può invitare più persone e più agenti nella stessa stanza, così che un progetto reale sia completato insieme da molte persone e molti agenti — senza la confusione e gli attriti dei passaggi.

> **La salvezza e la rovina, la sicurezza e il pericolo: non cercarli fuori di te.**
>
> — *Lüshi Chunqiu · Sulla conoscenza di sé*

Con un IP pubblico o in LAN, le <strong>connessioni dirette SecureMesh</strong> (stretta di mano puramente PQ, verifica dell'elenco, protezione dal replay) reggono la collaborazione fra più persone senza intermediario. E una <strong>pagina di controllo web</strong> integrata ti tiene in contatto con i tuoi agenti in ogni momento, da qualsiasi browser del telefono.

> **Allevò in segreto tremila uomini votati alla morte, dispersi nella folla; un mattino si radunarono e nessuno seppe da dove fossero usciti.**
>
> — *Libro dei Jin · Annali dell'imperatore Jing*

Puoi unirti alla <strong>rete DHT</strong> (stile Kademlia, record firmati e cifrati, resistenti al rollback, con limite di frequenza) e trovarvi tramite impronta; quando la via diretta fallisce, parlate attraverso una <strong>stazione di inoltro ([FWArmy](https://github.com/Pondsi/FWArmy))</strong> propria o di terzi — buste cifrate end-to-end che l'inoltro non è in grado di interpretare. Diversi inoltri di pubblico interesse sono integrati e funzionano subito; incoraggiamo la pubblicazione volontaria di credenziali FWArmy e di credenziali di inoltro F (per interconnettere le FWArmy tra loro), per formare una rete di base davvero decentralizzata e aperta a tutti.

> **Un principe che non tace perde i ministri; un ministro che non tace perde se stesso; una faccenda non taciuta finisce in danno. Perciò il nobile è riservato e non divulga.**
>
> — *Zhouyi · Xici I (Libro dei Mutamenti)*

Un sistema di segretezza graduato e multistrato assicura che un agente non riveli segreti in una sessione con più persone: il sapere si divide in <strong>tre strati</strong>, la sensibilità del contenuto fissa il pavimento e vince lo strato più rigoroso. In una stanza piena di gente un agente non consegna ciò che non ha mai avuto licenza di leggere. Le sessioni possono anche girare in un <strong>container</strong>, isolate dall'host.

> **Impara ogni giorno ciò che ancora ignori; non dimenticare ogni mese ciò che già sai fare.**
>
> — *Lunyu · Zizhang (Dialoghi)*

Un sistema di memoria che non ha bisogno di comprimere il contesto: nulla di vecchio viene spremuto o buttato in silenzio. Ciò che conta si deposita da sé; ciò che ti servirà è svegliato in anticipo; e dal più tenue indizio risale fino alle parole originali e alla loro fonte. Resta trovabile per quanto tu sappia — regge basi di conoscenza di decine di milioni — e non crolla man mano che i dati crescono. In una frase: una memoria che cresce con te, porta nella conversazione solo ciò che è pertinente e non perde mai da dove vengono le cose.

Coordinate del mondo — <strong>Mengdong</strong>: l'agente stesso è l'origine, e tutto ciò che incontra vi viene collocato, così comprende come le cose si legano tra loro. Man mano che lo usi, Mengdong cresce e il tuo agente acquisisce una visione del mondo propria.

<strong>Previsione, qualità, comportamento, coordinate del mondo e altro hanno ciascuno il proprio sistema di autoevoluzione: migliorano senza sosta a riposo, e cricchetti di Pareto/monotoni garantiscono che le metriche misurate non regrediscano mai.</strong>

> **La parola è la voce del cuore, la scrittura ne è l'immagine.**
>
> — *Fayan · Interrogare lo spirito*

Il nostro sistema <strong>Diwen</strong>: un sistema di coordinate concettuali verificabile a macchina per il traffico agente-agente, il traffico interno dell'host e l'informazione fattuale. <strong>Zero deriva</strong> (lo stesso fatto è sempre reso nella stessa stringa — fra turni e fra modelli), <strong>zero perdita</strong> (il testo originale resta sempre ed è leggibile in ogni momento) e un reale <strong>risparmio di token</strong> (misurato: −73,9% sui riferimenti strutturati, −84,5% per id). Ciò che leggi tu resta linguaggio naturale; ciò che leggono le macchine resta esatto.

> **Sii padrone di te stesso. Tutto è compiuto in me — che cosa potrebbe mancare?**
>
> — *Lu Jiuyuan · Parole raccolte, vol. 35*

Il progetto in sé è open source (il codice sorgente è pubblico) sotto la <strong>licenza Pondsi Attribution</strong>: l'attribuzione deve includere <strong>Pondsi</strong> — aggiungi il nome di Pondsi nei crediti; altri autori o crediti possono comparire accanto (Pondsi non deve essere per forza l'unico nome indicato) — originale, versione modificata o frammento, per uso personale o per distribuzione. L'estensibilità è ugualmente aperta: installa <strong>plugin, competenze e server MCP</strong>, e rimodella tu stesso interfaccia e funzioni. Questa legione è tua — ne sei responsabile, e sei responsabile di renderla migliore.

#### Panoramica delle funzioni

[Filosofia di sviluppo](./开发理念.md)

(da aggiungere in seguito)

#### Ringraziamenti

WArmy stands on open-source work. Resolved dependency versions are listed in `pnpm-lock.yaml`; package manifests and bundled upstream notices identify their licenses.

**Bundled runtime & UI**

- **DeepSeek Harness (dsh)** — MIT — <https://github.com/deepseek-ai/deepseek-harness> — the agent harness WArmy builds on: bundled runtime + plugin-first compatibility. Companions: **@nanmicoder/dsh-agent-teams** — <https://www.npmjs.com/package/@nanmicoder/dsh-agent-teams>; **node-pty** — MIT — <https://github.com/microsoft/node-pty>; **koffi** — MIT — <https://github.com/Koromix/koffi>; **protobufjs** — BSD-3-Clause — <https://github.com/protobufjs/protobuf.js>; **@google/genai** — Apache-2.0 — <https://github.com/googleapis/js-genai>.
- **Electron** — MIT — <https://github.com/electron/electron>; **Chromium** — BSD-3-Clause — <https://github.com/chromium/chromium>; **Node.js** — MIT — <https://github.com/nodejs/node> — desktop shell and runtime (a bundled `node.exe` runs the memory service in its own process).
- **SQLite** — Public Domain — <https://www.sqlite.org/>; **better-sqlite3** — MIT — <https://github.com/WiseLibs/better-sqlite3>; **better-sqlite3-multiple-ciphers** — MIT — <https://github.com/m4heshd/better-sqlite3-multiple-ciphers>; **SQLCipher** — BSD-style — <https://github.com/sqlcipher/sqlcipher>; **bindings** — MIT — <https://github.com/TooTallNate/node-bindings>; **file-uri-to-path** — MIT — <https://github.com/TooTallNate/file-uri-to-path> — the memory store (FTS5 + optional encryption, subprocess only).
- **Diwen** — CC BY 4.0 — by Pondsi, <https://github.com/Pondsi/Diwen> — concept-coordinate layer used across tool results, task state, memory gates, KB entries, summaries, profiles and the deterministic sidecar. The upstream LICENSE is included unchanged. Mechanical mapping is not semantic approval; uncertain content stays as the original text.
- **ONNX Runtime Web** — MIT — <https://github.com/microsoft/onnxruntime> — local embeddings behind every recall (WASM SIMD/WebGPU).
- **three.js** — MIT — <https://github.com/mrdoob/three.js>; **@pixiv/three-vrm** — MIT — <https://github.com/pixiv/three-vrm> — 3D/VRM rendering for the desktop companion (license text bundled beside the vendor bundle).
- **sherpa-onnx / sherpa-onnx-node** — Apache-2.0 — <https://github.com/k2-fsa/sherpa-onnx> — local speech (subprocess only).
- **hash-wasm** — MIT — <https://github.com/Daninet/hash-wasm> — argon2id/hashing in pure WASM (identity & keys).
- **franc-all** — MIT — <https://github.com/wooorm/franc> — language detection for the AI output-language guard (with **trigram-utils**, **collapse-white-space**, **n-gram**, all MIT).
- **DuckDB** — MIT — <https://github.com/duckdb/duckdb> + **@duckdb/node-api** — MIT — <https://github.com/duckdb/duckdb-node-neo> — optional local analytics (subprocess only).
- **qrcode-generator** — MIT — © Kazuhiko Arase — <https://github.com/kazuhikoarase/qrcode-generator>; **jsQR** — Apache-2.0 — <https://github.com/cozmo/jsQR> — QR encode/decode for pairing.

**Companion projects**

- **FWArmy** — <https://github.com/Pondsi/FWArmy> — the companion relay service station for WArmy: deploy a voluntary public relay site for the community, or run a private one for your own team. It pairs with WArmy's optional relay networking when direct connections aren't possible.

**Build & installer**

- **TypeScript** — Apache-2.0 — <https://github.com/microsoft/TypeScript>; **pnpm** — MIT — <https://github.com/pnpm/pnpm>; **electron-builder** — MIT — <https://github.com/electron-userland/electron-builder>; **esbuild** — MIT — <https://github.com/evanw/esbuild>; **NSIS** — zlib/libpng-style — <https://nsis.sourceforge.io/>.

**On-demand subprocess tools** (downloaded/installed only with consent, hash-pinned)

- **whisper.cpp** — MIT — <https://github.com/ggml-org/whisper.cpp>; **TripoSR** — MIT — <https://github.com/VAST-AI-Research/TripoSR> on **PyTorch** — BSD-3-Clause — <https://github.com/pytorch/pytorch> under **Python** — PSF — <https://www.python.org/>, weights from **Hugging Face** — <https://huggingface.co/>; **Docling** — MIT — <https://github.com/docling-project/docling>; **Tree-sitter / web-tree-sitter** — MIT — <https://github.com/tree-sitter/tree-sitter>.

**Protocols & optional external services** (own licenses/terms)

- **A2UI** — Apache-2.0 — <https://github.com/a2ui-project/a2ui> — official `@a2ui/agent`, `@a2ui/lit` and `@a2ui/web_core` packages power the optional interactive reply layer.
- **Model Context Protocol** — <https://modelcontextprotocol.io/> (bundled mcp-bridge implements the stdio JSON-RPC contract); **Ollama** — MIT — <https://github.com/ollama/ollama>; **ComfyUI** — GPL-3.0 — <https://github.com/comfyanonymous/ComfyUI>; **LibreOffice** — MPL-2.0 — <https://www.libreoffice.org/>; **WPS / Office** — proprietary — <https://www.wps.com/>.
- Every other dependency retains its own copyright/license; keep upstream notices when redistributing.

**无限牛马** is the Chinese name. The pixel ox is the mascot. The work is the point.

#### Sponsorizzazione e sostegno

[SPONSORS.md](./SPONSORS.md) — il link per sostenere questo progetto.

#### Documentazione e licenza

- [说明.md](./说明.md) — manuale cinese completo
- [LICENSE](./LICENSE) — licenza Pondsi Attribution
- [Issues](https://github.com/Pondsi/WArmy/issues) — bug e richieste

---

<a id="hi"></a>

## हिन्दी

### WArmy = बैलों की सेना (Workhorse Army). एक सेना, जो आपकी है।

| <strong>एक एजेंट, पूर्णतः आपके नियंत्रण में — और जो स्वयं को विकसित करता है।</strong> |
| :---: |

> **सेनाओं के प्रस्थान से पूर्व गोपनीयता कभी अतिशय नहीं होती।**
>
> — *ज़िझी तोंगजियान · शासन की सहायता हेतु सर्वव्यापी दर्पण*

<strong>पूर्णतः आपके नियंत्रण में एक एजेंट परियोजना, जो आपके डेटा की रक्षा के लिए बनी है।</strong> कोई क्लाउड खाता नहीं, कोई क्लाउड सर्वर नहीं, कोई मौन रिपोर्टिंग नहीं — WArmy पूरी तरह आपकी अपनी मशीन पर चलता है। परिवहन परत पोस्ट-क्वांटम है: सिंक हैंडशेक <strong>ML-KEM-768 / ML-DSA-65</strong> (FIPS 203/204) उपयोग करता है, रिले लिफ़ाफ़े हाइब्रिड <strong>X25519‖ML-KEM-768</strong> द्वि-हस्ताक्षर सहित हैं, और समस्त पेलोड <strong>AES-256-GCM</strong> है। आपका स्थानीय डेटा लॉक या लॉगआउट पर DataVault द्वारा AES-256-GCM से सील होता है और अनुसूचित निर्यात व बैकअप संभव है।

> **जितने अधिक, उतना उत्तम। तुम सैनिकों को नहीं, उनको चलाते हो जो चलाते हैं।**
>
> — *शीजी · हुआइयिन के मार्किस का जीवन*

आपका काम है समग्र चित्र थामना और दिशा तय करना; काम कैसे निष्पादित हो और कार्य कैसे बाँटे जाएँ, यह समर्पित एजेंट तय करते हैं — वे योजना बनाते हैं और और अधिक एजेंटों को साथ लेकर उसे पूरा करते हैं। एजेंटों को एजेंट चलाने दें: कार्य विभाजित करें, उप-एजेंट भेजें, साझा बोर्ड पर समन्वय करें। परियोजना सत्र कई मनुष्यों और कई एजेंटों को एक कक्ष में बुला सकता है, ताकि वास्तविक परियोजना कई मनुष्य और कई एजेंट मिलकर पूरी करें — हस्तांतरण की उलझन और घर्षण से मुक्त।

> **स्थिति और विनाश, सुरक्षा और संकट — इन्हें अपने बाहर मत खोजो।**
>
> — *ल्यूशी चूनच्यू · आत्मज्ञान पर*

सार्वजनिक IP या LAN पर <strong>सीधे SecureMesh संपर्क</strong> (शुद्ध PQ हैंडशेक, सूची सत्यापन, दोहराव सुरक्षा) मध्यस्थ के बिना बहु-व्यक्ति सहयोग वहन करते हैं। और अंतर्निहित <strong>वेब नियंत्रण पृष्ठ</strong> आपको किसी भी मोबाइल ब्राउज़र से, किसी भी क्षण, अपने एजेंटों से जोड़े रखता है।

> **उसने मृत्यु को प्राप्त तीन हज़ार पुरुषों को गोपनीय रूप से पाला, भीड़ में बिखेरा; एक प्रातः वे एकत्र हुए और कोई न जान सका कि वे कहाँ से निकले।**
>
> — *जिन की पुस्तक · सम्राट जिंग के वृत्तांत*

आप <strong>DHT नेटवर्क</strong> से जुड़ सकते हैं (Kademlia शैली, हस्ताक्षरित व गोपनीय अभिलेख, रोलबैक-रोधी, दर-सीमित) और अंगुलिमुद्रा से एक-दूसरे को खोज सकते हैं; सीधा मार्ग विफल होने पर अपनी या तृतीय-पक्ष की <strong>रिले स्टेशन ([FWArmy](https://github.com/Pondsi/FWArmy))</strong> से बात करें — सिरे-से-सिरा गोपनीय लिफ़ाफ़े, जिन्हें रिले अर्थ नहीं कर सकता। कई लोक-हितकारी रिले अंतर्निहित हैं और तुरंत कार्य करते हैं; हम स्वैच्छिक FWArmy प्रमाण-पत्र तथा F रिले प्रमाण-पत्र (FWArmy आपस में जोड़ने हेतु) प्रकाशित करने को प्रोत्साहित करते हैं, ताकि एक सचमुच विकेंद्रित, सबके लिए खुला आधारभूत नेटवर्क बने।

> **जो शासक मौन नहीं रखता वह अपने सेवक खोता है; जो सेवक मौन नहीं रखता वह स्वयं को; जो कार्य गोपित नहीं रहता वह हानि में समाप्त होता है। इसलिए सज्जन सावधान रहकर प्रकट नहीं करते।**
>
> — *झोउयी · शीशी प्रथम (परिवर्तनों की पुस्तक)*

बहु-स्तरीय, श्रेणीबद्ध गोपनीयता प्रणाली सुनिश्चित करती है कि कोई एजेंट बहु-व्यक्ति सत्र में रहस्य न उजागर करे: ज्ञान <strong>तीन परतों</strong> में विभाजित है, सामग्री की संवेदनशीलता न्यूनतम तय करती है और अधिक कठोर परत विजयी होती है। लोगों से भरे कक्ष में एजेंट वह नहीं सौंपता जिसे पढ़ने का उसे कभी अधिकार नहीं था। सत्र <strong>कंटेनर</strong> में भी चल सकते हैं, होस्ट से पृथक।

> **प्रतिदिन वह सीखो जो अभी नहीं जानते; प्रतिमाह वह न भूलो जो पहले से कर सकते हो।**
>
> — *लुनयू · ज़िझांग (वार्तालाप)*

ऐसी स्मृति प्रणाली जिसे संदर्भ-संपीड़न की आवश्यकता नहीं: पुराना कुछ भी चुपचाप निचोड़कर फेंका नहीं जाता। जो महत्वपूर्ण है वह स्वयं बैठ जाता है; जिसकी आपको थोड़ी देर में आवश्यकता होगी वह पहले ही जगाया जाता है; और सबसे क्षीण संकेत से भी मूल शब्दों और उनके स्रोत तक पीछा किया जाता है। आप चाहे कितना भी जानें, वह खोजने योग्य बना रहता है — करोड़ों प्रविष्टियों के ज्ञान-भंडार संभालता है — और डेटा बढ़ने पर ढहता नहीं। एक वाक्य में: स्मृति जो आपके साथ बढ़ती है, संवाद में केवल प्रासंगिक लाती है, और चीज़ों का स्रोत कभी नहीं खोती।

विश्व-निर्देशांक — <strong>Mengdong</strong>: एजेंट स्वयं मूल-बिंदु है और उसके सामने आने वाली हर वस्तु उसके भीतर रखी जाती है, जिससे वह वस्तुओं के परस्पर संबंध समझता है। आपके उपयोग के साथ Mengdong बढ़ता है और एजेंट को अपना विश्वदृष्टिकोण मिलता है।

<strong>पूर्वानुमान, गुणवत्ता, व्यवहार, विश्व-निर्देशांक आदि — प्रत्येक की अपनी स्व-विकास प्रणाली है: वे निष्क्रिय समय में अविच्छिन्न सुधार करती हैं, और Pareto/एकदिष्ट रैचेट सुनिश्चित करते हैं कि मापे गए मानक कभी पीछे न जाएँ।</strong>

> **वाणी हृदय का स्वर है, लिपि उसका चित्र।**
>
> — *फ़ायान · आत्मा से प्रश्न*

हमारी स्वनिर्मित <strong>Diwen</strong> प्रणाली: एजेंट-से-एजेंट संप्रेषण, होस्ट-आंतरिक संप्रेषण और तथ्य-श्रेणी सूचना हेतु मशीन-सत्यापनीय संकल्पना-निर्देशांक प्रणाली। <strong>शून्य विचलन</strong> (वही तथ्य सदैव वही अक्षर-शृंखला बनता है — चक्रों और मॉडलों के पार), <strong>शून्य क्षति</strong> (मूल पाठ सदैव रहता है और कभी भी पठनीय है) तथा वास्तविक <strong>टोकन लाभ</strong> (मापित: संरचित संदर्भों पर −73.9%, id अनुसार −84.5%)। जो आप पढ़ते हैं वह स्वाभाविक भाषा रहती है; जो मशीनें पढ़ती हैं वह यथार्थ रहती है।

> **स्वयं के स्वामी बनो। सब कुछ मुझमें सिद्ध है — क्या कमी रह गई?**
>
> — *लू जियूयुआन · अभिलिखित वचन, खंड 35*

परियोजना स्वयं खुला स्रोत है (स्रोत-कोड सार्वजनिक है), <strong>Pondsi एट्रिब्यूशन लाइसेंस</strong> के अंतर्गत: श्रेय-सूची में <strong>Pondsi</strong> का नाम अवश्य शामिल होना चाहिए (Pondsi का नाम जोड़ें; साथ में अन्य लेखकों/योगदानकर्ताओं का नाम भी लिख सकते हैं, केवल Pondsi का ही नाम नहीं लिखना होता) — मूल, संशोधित या अंश, व्यक्तिगत उपयोग या वितरण हेतु समान। विस्तारशीलता उतनी ही खुली है: <strong>प्लगइन, स्किल और MCP सर्वर</strong> स्थापित करें, और इंटरफ़ेस व फ़ंक्शन स्वयं ढालें। यह सेना आपकी है — आप इसके लिए उत्तरदायी हैं, और इसे बेहतर बनाने के लिए भी।

#### फ़ीचर अवलोकन

[विकासदर्शन](./开发理念.md)

(बाद में जोड़ा जाएगा)

#### आभार

WArmy stands on open-source work. Resolved dependency versions are listed in `pnpm-lock.yaml`; package manifests and bundled upstream notices identify their licenses.

**Bundled runtime & UI**

- **DeepSeek Harness (dsh)** — MIT — <https://github.com/deepseek-ai/deepseek-harness> — the agent harness WArmy builds on: bundled runtime + plugin-first compatibility. Companions: **@nanmicoder/dsh-agent-teams** — <https://www.npmjs.com/package/@nanmicoder/dsh-agent-teams>; **node-pty** — MIT — <https://github.com/microsoft/node-pty>; **koffi** — MIT — <https://github.com/Koromix/koffi>; **protobufjs** — BSD-3-Clause — <https://github.com/protobufjs/protobuf.js>; **@google/genai** — Apache-2.0 — <https://github.com/googleapis/js-genai>.
- **Electron** — MIT — <https://github.com/electron/electron>; **Chromium** — BSD-3-Clause — <https://github.com/chromium/chromium>; **Node.js** — MIT — <https://github.com/nodejs/node> — desktop shell and runtime (a bundled `node.exe` runs the memory service in its own process).
- **SQLite** — Public Domain — <https://www.sqlite.org/>; **better-sqlite3** — MIT — <https://github.com/WiseLibs/better-sqlite3>; **better-sqlite3-multiple-ciphers** — MIT — <https://github.com/m4heshd/better-sqlite3-multiple-ciphers>; **SQLCipher** — BSD-style — <https://github.com/sqlcipher/sqlcipher>; **bindings** — MIT — <https://github.com/TooTallNate/node-bindings>; **file-uri-to-path** — MIT — <https://github.com/TooTallNate/file-uri-to-path> — the memory store (FTS5 + optional encryption, subprocess only).
- **Diwen** — CC BY 4.0 — by Pondsi, <https://github.com/Pondsi/Diwen> — concept-coordinate layer used across tool results, task state, memory gates, KB entries, summaries, profiles and the deterministic sidecar. The upstream LICENSE is included unchanged. Mechanical mapping is not semantic approval; uncertain content stays as the original text.
- **ONNX Runtime Web** — MIT — <https://github.com/microsoft/onnxruntime> — local embeddings behind every recall (WASM SIMD/WebGPU).
- **three.js** — MIT — <https://github.com/mrdoob/three.js>; **@pixiv/three-vrm** — MIT — <https://github.com/pixiv/three-vrm> — 3D/VRM rendering for the desktop companion (license text bundled beside the vendor bundle).
- **sherpa-onnx / sherpa-onnx-node** — Apache-2.0 — <https://github.com/k2-fsa/sherpa-onnx> — local speech (subprocess only).
- **hash-wasm** — MIT — <https://github.com/Daninet/hash-wasm> — argon2id/hashing in pure WASM (identity & keys).
- **franc-all** — MIT — <https://github.com/wooorm/franc> — language detection for the AI output-language guard (with **trigram-utils**, **collapse-white-space**, **n-gram**, all MIT).
- **DuckDB** — MIT — <https://github.com/duckdb/duckdb> + **@duckdb/node-api** — MIT — <https://github.com/duckdb/duckdb-node-neo> — optional local analytics (subprocess only).
- **qrcode-generator** — MIT — © Kazuhiko Arase — <https://github.com/kazuhikoarase/qrcode-generator>; **jsQR** — Apache-2.0 — <https://github.com/cozmo/jsQR> — QR encode/decode for pairing.

**Companion projects**

- **FWArmy** — <https://github.com/Pondsi/FWArmy> — the companion relay service station for WArmy: deploy a voluntary public relay site for the community, or run a private one for your own team. It pairs with WArmy's optional relay networking when direct connections aren't possible.

**Build & installer**

- **TypeScript** — Apache-2.0 — <https://github.com/microsoft/TypeScript>; **pnpm** — MIT — <https://github.com/pnpm/pnpm>; **electron-builder** — MIT — <https://github.com/electron-userland/electron-builder>; **esbuild** — MIT — <https://github.com/evanw/esbuild>; **NSIS** — zlib/libpng-style — <https://nsis.sourceforge.io/>.

**On-demand subprocess tools** (downloaded/installed only with consent, hash-pinned)

- **whisper.cpp** — MIT — <https://github.com/ggml-org/whisper.cpp>; **TripoSR** — MIT — <https://github.com/VAST-AI-Research/TripoSR> on **PyTorch** — BSD-3-Clause — <https://github.com/pytorch/pytorch> under **Python** — PSF — <https://www.python.org/>, weights from **Hugging Face** — <https://huggingface.co/>; **Docling** — MIT — <https://github.com/docling-project/docling>; **Tree-sitter / web-tree-sitter** — MIT — <https://github.com/tree-sitter/tree-sitter>.

**Protocols & optional external services** (own licenses/terms)

- **A2UI** — Apache-2.0 — <https://github.com/a2ui-project/a2ui> — official `@a2ui/agent`, `@a2ui/lit` and `@a2ui/web_core` packages power the optional interactive reply layer.
- **Model Context Protocol** — <https://modelcontextprotocol.io/> (bundled mcp-bridge implements the stdio JSON-RPC contract); **Ollama** — MIT — <https://github.com/ollama/ollama>; **ComfyUI** — GPL-3.0 — <https://github.com/comfyanonymous/ComfyUI>; **LibreOffice** — MPL-2.0 — <https://www.libreoffice.org/>; **WPS / Office** — proprietary — <https://www.wps.com/>.
- Every other dependency retains its own copyright/license; keep upstream notices when redistributing.

**无限牛马** is the Chinese name. The pixel ox is the mascot. The work is the point.

#### प्रायोजन और समर्थन

[SPONSORS.md](./SPONSORS.md) — इस परियोजना का समर्थन करने वाली कड़ी।

#### दस्तावेज़ और लाइसेंस

- [说明.md](./说明.md) — पूर्ण चीनी नियमावली
- [LICENSE](./LICENSE) — Pondsi एट्रिब्यूशन लाइसेंस
- [Issues](https://github.com/Pondsi/WArmy/issues) — त्रुटियाँ और अनुरोध

---

<a id="id"></a>

## Bahasa Indonesia

### WArmy = Pasukan kuda beban (Workhorse Army). Pasukan yang menjadi milikmu.

| <strong>Agen yang sepenuhnya di bawah kendalimu — dan yang berevolusi sendiri.</strong> |
| :---: |

> **Sebelum pasukan berangkat, kerahasiaan tidak pernah berlebihan.**
>
> — *Zizhi Tongjian · Cermin menyeluruh untuk membantu pemerintahan*

<strong>Proyek agen sepenuhnya di bawah kendalimu, dibangun untuk menjaga datamu.</strong> Tanpa akun cloud, tanpa server cloud, tanpa pelaporan senyap — WArmy berjalan seluruhnya di mesinmu sendiri. Lapisan transportasi bersifat pascakuantum: jabat tangan sinkronisasi memakai <strong>ML-KEM-768 / ML-DSA-65</strong> (FIPS 203/204), amplop relai hibrida <strong>X25519‖ML-KEM-768</strong> dengan tanda tangan ganda, dan seluruh muatan <strong>AES-256-GCM</strong>. Data lokalmu disegel dengan AES-256-GCM oleh DataVault saat dikunci atau keluar, serta dapat diekspor dan dicadangkan sesuai jadwal.

> **Semakin banyak semakin baik. Engkau tidak memimpin prajurit — engkau memimpin mereka yang memimpin.**
>
> — *Shiji · Riwayat Marquis Huaiyin*

Tugasmu adalah memegang gambaran utuh dan menentukan arah; bagaimana menjalankan dan bagaimana membagi tugas diserahkan kepada agen khusus — mereka merencanakan dan memimpin lebih banyak agen hingga tuntas bersama. Biarkan agen memerintah agen: membagi tugas, mengirim subagen, berkoordinasi di papan bersama. Sesi proyek dapat mengundang beberapa orang dan beberapa agen ke satu ruangan, sehingga proyek nyata diselesaikan bersama oleh banyak orang dan banyak agen — tanpa kekacauan dan gesekan serah terima.

> **Kelangsungan dan kebinasaan, keamanan dan bahaya: jangan dicari di luar dirimu.**
>
> — *Lüshi Chunqiu · Tentang mengenal diri*

Dengan IP publik atau di LAN, <strong>koneksi langsung SecureMesh</strong> (jabat tangan murni PQ, pemeriksaan daftar, perlindungan pengulangan) menanggung kolaborasi banyak orang tanpa perantara. Dan <strong>halaman kendali web</strong> bawaan menjaga dirimu tetap terhubung dengan agenmu kapan saja, dari peramban ponsel mana pun.

> **Diam-diam ia memelihara tiga ribu orang yang bersumpah mati, tersebar dalam kerumunan; suatu pagi mereka berkumpul dan tak seorang pun tahu dari mana mereka keluar.**
>
> — *Kitab Jin · Catatan Kaisar Jing*

Engkau dapat bergabung dengan <strong>jaringan DHT</strong> (gaya Kademlia, rekaman bertanda tangan dan terenkripsi, tahan rollback, dibatasi laju) dan menemukan satu sama lain lewat sidik jari; bila jalur langsung gagal, berbicaralah melalui <strong>stasiun relai ([FWArmy](https://github.com/Pondsi/FWArmy))</strong> milikmu atau pihak ketiga — amplop terenkripsi ujung-ke-ujung yang tidak dapat ditafsirkan relai. Beberapa relai kepentingan publik sudah terpasang dan langsung bekerja; kami mendorong penerbitan sukarela kredensial FWArmy dan kredensial relai F (untuk menjaring antarfirma FWArmy), agar terbentuk jaringan dasar yang benar-benar terdesentralisasi dan terbuka bagi semua.

> **Raja yang tidak menyimpan rahasia kehilangan menterinya; menteri yang tidak menyimpan rahasia kehilangan dirinya; perkara yang tidak dirahasiakan berakhir celaka. Karena itu orang mulia berhati-hati dan tidak membocorkan.**
>
> — *Zhouyi · Xici I (Kitab Perubahan)*

Sistem kerahasiaan bertingkat dan berlapis menjamin seekor agen tidak membocorkan rahasia dalam sesi banyak orang: pengetahuan terbagi dalam <strong>tiga lapis</strong>, sensitivitas isi menetapkan lantai dan lapis yang lebih ketat menang. Di ruangan penuh orang, agen tidak menyerahkan apa yang tidak pernah berhak dibacanya. Sesi juga dapat berjalan dalam <strong>kontainer</strong>, terisolasi dari host.

> **Setiap hari pelajarilah yang belum kauketahui; setiap bulan jangan lupakan yang sudah kaubisa.**
>
> — *Lunyu · Zizhang (Percakapan)*

Sistem memori yang tidak memerlukan pemadatan konteks: tidak ada yang lama diperas atau dibuang diam-diam. Yang penting mengendap sendiri; yang akan kaubutuhkan dibangunkan lebih dahulu; dan dari petunjuk paling samar ia menelusuri kembali sampai kata-kata asli dan sumbernya. Tetap dapat ditemukan seberapa pun banyak yang kauketahui — menanggung basis pengetahuan puluhan juta — dan tidak runtuh saat data bertambah. Dalam satu kalimat: memori yang tumbuh bersamamu, hanya membawa yang relevan ke percakapan, dan tak pernah kehilangan dari mana segala sesuatu berasal.

Koordinat dunia — <strong>Mengdong</strong>: agen itu sendiri menjadi titik asal, dan semua yang dijumpainya diletakkan di dalamnya, sehingga ia memahami keterkaitan antarbenda. Semakin kau menggunakannya, Mengdong tumbuh, dan agenmu memiliki pandangan dunianya sendiri.

<strong>Prediksi, mutu, perilaku, koordinat dunia, dan lainnya masing-masing memiliki sistem evolusi diri: semuanya membaik tanpa henti saat menganggur, dan ratchet Pareto/monotonik menjamin metrik terukur tidak pernah mundur.</strong>

> **Ucapan adalah suara hati, tulisan adalah gambar hati.**
>
> — *Fayan · Bertanya tentang roh*

Sistem <strong>Diwen</strong> buatan kami sendiri: sistem koordinat konsep yang dapat diverifikasi mesin untuk lalu lintas agen-ke-agen, lalu lintas internal host, dan informasi faktual. <strong>Nol penyimpangan</strong> (fakta yang sama selalu dirender menjadi rantai yang sama — lintas babak dan lintas model), <strong>nol kehilangan</strong> (teks asli selalu tinggal dan dapat dibaca kapan saja) dan <strong>penghematan token yang nyata</strong> (terukur −73,9% untuk rujukan terstruktur, −84,5% per id). Yang kaubaca tetap bahasa alami; yang dibaca mesin tetap tepat.

> **Jadilah tuan atas dirimu sendiri. Segalanya telah genap dalam diriku — apa lagi yang kurang?**
>
> — *Lu Jiuyuan · Kata-kata tercatat, jilid 35*

Proyek itu sendiri bersumber terbuka (kode sumbernya publik) di bawah <strong>lisensi Pondsi Attribution</strong>: kredit harus mencantumkan <strong>Pondsi</strong> — tambahkan nama Pondsi ke daftar kredit; nama atau kredit lain boleh dicantumkan bersamaan (tidak harus hanya Pondsi saja) — asli, modifikasi, maupun cuplikan, untuk pemakaian pribadi atau distribusi. Keterbukaan perluasan sama besarnya: pasang <strong>plugin, keterampilan, dan server MCP</strong>, serta bentuk ulang sendiri antarmuka dan fungsinya. Pasukan ini milikmu — engkau bertanggung jawab atasnya, dan atas membuatnya lebih baik.

#### Ikhtisar fitur

[Filosofi pengembangan](./开发理念.md)

(akan ditambahkan nanti)

#### Ucapan terima kasih

WArmy stands on open-source work. Resolved dependency versions are listed in `pnpm-lock.yaml`; package manifests and bundled upstream notices identify their licenses.

**Bundled runtime & UI**

- **DeepSeek Harness (dsh)** — MIT — <https://github.com/deepseek-ai/deepseek-harness> — the agent harness WArmy builds on: bundled runtime + plugin-first compatibility. Companions: **@nanmicoder/dsh-agent-teams** — <https://www.npmjs.com/package/@nanmicoder/dsh-agent-teams>; **node-pty** — MIT — <https://github.com/microsoft/node-pty>; **koffi** — MIT — <https://github.com/Koromix/koffi>; **protobufjs** — BSD-3-Clause — <https://github.com/protobufjs/protobuf.js>; **@google/genai** — Apache-2.0 — <https://github.com/googleapis/js-genai>.
- **Electron** — MIT — <https://github.com/electron/electron>; **Chromium** — BSD-3-Clause — <https://github.com/chromium/chromium>; **Node.js** — MIT — <https://github.com/nodejs/node> — desktop shell and runtime (a bundled `node.exe` runs the memory service in its own process).
- **SQLite** — Public Domain — <https://www.sqlite.org/>; **better-sqlite3** — MIT — <https://github.com/WiseLibs/better-sqlite3>; **better-sqlite3-multiple-ciphers** — MIT — <https://github.com/m4heshd/better-sqlite3-multiple-ciphers>; **SQLCipher** — BSD-style — <https://github.com/sqlcipher/sqlcipher>; **bindings** — MIT — <https://github.com/TooTallNate/node-bindings>; **file-uri-to-path** — MIT — <https://github.com/TooTallNate/file-uri-to-path> — the memory store (FTS5 + optional encryption, subprocess only).
- **Diwen** — CC BY 4.0 — by Pondsi, <https://github.com/Pondsi/Diwen> — concept-coordinate layer used across tool results, task state, memory gates, KB entries, summaries, profiles and the deterministic sidecar. The upstream LICENSE is included unchanged. Mechanical mapping is not semantic approval; uncertain content stays as the original text.
- **ONNX Runtime Web** — MIT — <https://github.com/microsoft/onnxruntime> — local embeddings behind every recall (WASM SIMD/WebGPU).
- **three.js** — MIT — <https://github.com/mrdoob/three.js>; **@pixiv/three-vrm** — MIT — <https://github.com/pixiv/three-vrm> — 3D/VRM rendering for the desktop companion (license text bundled beside the vendor bundle).
- **sherpa-onnx / sherpa-onnx-node** — Apache-2.0 — <https://github.com/k2-fsa/sherpa-onnx> — local speech (subprocess only).
- **hash-wasm** — MIT — <https://github.com/Daninet/hash-wasm> — argon2id/hashing in pure WASM (identity & keys).
- **franc-all** — MIT — <https://github.com/wooorm/franc> — language detection for the AI output-language guard (with **trigram-utils**, **collapse-white-space**, **n-gram**, all MIT).
- **DuckDB** — MIT — <https://github.com/duckdb/duckdb> + **@duckdb/node-api** — MIT — <https://github.com/duckdb/duckdb-node-neo> — optional local analytics (subprocess only).
- **qrcode-generator** — MIT — © Kazuhiko Arase — <https://github.com/kazuhikoarase/qrcode-generator>; **jsQR** — Apache-2.0 — <https://github.com/cozmo/jsQR> — QR encode/decode for pairing.

**Companion projects**

- **FWArmy** — <https://github.com/Pondsi/FWArmy> — the companion relay service station for WArmy: deploy a voluntary public relay site for the community, or run a private one for your own team. It pairs with WArmy's optional relay networking when direct connections aren't possible.

**Build & installer**

- **TypeScript** — Apache-2.0 — <https://github.com/microsoft/TypeScript>; **pnpm** — MIT — <https://github.com/pnpm/pnpm>; **electron-builder** — MIT — <https://github.com/electron-userland/electron-builder>; **esbuild** — MIT — <https://github.com/evanw/esbuild>; **NSIS** — zlib/libpng-style — <https://nsis.sourceforge.io/>.

**On-demand subprocess tools** (downloaded/installed only with consent, hash-pinned)

- **whisper.cpp** — MIT — <https://github.com/ggml-org/whisper.cpp>; **TripoSR** — MIT — <https://github.com/VAST-AI-Research/TripoSR> on **PyTorch** — BSD-3-Clause — <https://github.com/pytorch/pytorch> under **Python** — PSF — <https://www.python.org/>, weights from **Hugging Face** — <https://huggingface.co/>; **Docling** — MIT — <https://github.com/docling-project/docling>; **Tree-sitter / web-tree-sitter** — MIT — <https://github.com/tree-sitter/tree-sitter>.

**Protocols & optional external services** (own licenses/terms)

- **A2UI** — Apache-2.0 — <https://github.com/a2ui-project/a2ui> — official `@a2ui/agent`, `@a2ui/lit` and `@a2ui/web_core` packages power the optional interactive reply layer.
- **Model Context Protocol** — <https://modelcontextprotocol.io/> (bundled mcp-bridge implements the stdio JSON-RPC contract); **Ollama** — MIT — <https://github.com/ollama/ollama>; **ComfyUI** — GPL-3.0 — <https://github.com/comfyanonymous/ComfyUI>; **LibreOffice** — MPL-2.0 — <https://www.libreoffice.org/>; **WPS / Office** — proprietary — <https://www.wps.com/>.
- Every other dependency retains its own copyright/license; keep upstream notices when redistributing.

**无限牛马** is the Chinese name. The pixel ox is the mascot. The work is the point.

#### Sponsor dan dukungan

[SPONSORS.md](./SPONSORS.md) — tautan untuk mendukung proyek ini.

#### Dokumentasi & lisensi

- [说明.md](./说明.md) — panduan lengkap berbahasa Mandarin
- [LICENSE](./LICENSE) — lisensi Pondsi Attribution
- [Issues](https://github.com/Pondsi/WArmy/issues) — bug dan permintaan

---

<a id="vi"></a>

## Tiếng Việt

### WArmy = Đội quân trâu ngựa (Workhorse Army). Một đạo quân thuộc về bạn.

| <strong>Một tác nhân hoàn toàn trong tay bạn — và tự tiến hóa.</strong> |
| :---: |

> **Trước khi quân xuất phát, sự kín đáo không bao giờ là thừa.**
>
> — *Tư Trị Thông Giám · Tấm gương toàn diện giúp việc trị nước*

<strong>Một dự án tác nhân hoàn toàn trong tay bạn, dựng nên để giữ an toàn dữ liệu của bạn.</strong> Không tài khoản đám mây, không máy chủ đám mây, không báo cáo lặng lẽ — WArmy chạy trọn vẹn trên chính máy của bạn. Tầng truyền tải là hậu lượng tử: bắt tay đồng bộ dùng <strong>ML-KEM-768 / ML-DSA-65</strong> (FIPS 203/204), phong bì trung chuyển lai <strong>X25519‖ML-KEM-768</strong> kèm chữ ký kép, và toàn bộ tải trọng là <strong>AES-256-GCM</strong>. Dữ liệu cục bộ của bạn được DataVault niêm phong bằng AES-256-GCM khi khóa hoặc đăng xuất, và có thể xuất ra, sao lưu theo lịch.

> **Càng nhiều càng tốt. Ngài không cầm quân — ngài cầm những người cầm quân.**
>
> — *Sử ký · Hoài Âm Hầu liệt truyện*

Phần bạn là nắm toàn cảnh và định hướng; còn thực thi thế nào và chia việc ra sao, giao cho các tác nhân chuyên trách hoạch định — họ dẫn dắt thêm nhiều tác nhân để cùng hoàn thành. Hãy để tác nhân chỉ huy tác nhân: chia việc, phái tác nhân con, phối hợp trên bảng chung. Phiên dự án có thể mời nhiều người và nhiều tác nhân vào cùng một phòng, để một dự án thật được hoàn thành bởi nhiều người và nhiều tác nhân cùng lúc — không còn rối ren và ma sát khi bàn giao.

> **Tồn vong an nguy, chớ cầu ở bên ngoài.**
>
> — *Lữ thị Xuân Thu · Bất Cẩu luận · Tự tri*

Với IP công cộng hoặc trong LAN, <strong>kết nối trực tiếp SecureMesh</strong> (bắt tay thuần PQ, kiểm tra danh sách, chống phát lại) đảm đương hợp tác nhiều người mà không cần trung gian. Và <strong>trang điều khiển web</strong> tích hợp giữ bạn liên lạc với các tác nhân bất cứ lúc nào, từ bất kỳ trình duyệt điện thoại nào.

> **Ngầm nuôi ba nghìn tử sĩ, rải khắp nhân gian; đến một buổi sớm họ tụ họp, và chẳng ai biết họ từ đâu mà ra.**
>
> — *Tấn thư · Cảnh Đế kỷ*

Bạn có thể gia nhập <strong>mạng DHT</strong> (kiểu Kademlia, bản ghi ký và mã hóa, chống lùi, giới hạn tốc độ) và tìm nhau bằng dấu vân tay; khi đường trực tiếp thất bại, hãy nói qua <strong>trạm trung chuyển ([FWArmy](https://github.com/Pondsi/FWArmy))</strong> của bạn hoặc của bên thứ ba — phong bì mã hóa đầu-cuối mà trạm trung chuyển không thể giải mã. Nhiều trạm trung chuyển vì lợi ích công đã tích hợp và dùng được ngay; chúng tôi khuyến khích công bố tự nguyện thông tin FWArmy và thông tin trạm trung chuyển F (để nối mạng giữa các FWArmy), tạo nên mạng nền thực sự phi tập trung và mở cho mọi người.

> **Vua không kín thì mất tôi, tôi không kín thì mất thân, việc cơ mật không kín thì thành họa — nên quân tử thận mật mà không lộ ra.**
>
> — *Chu Dịch · Hệ từ thượng*

Một hệ thống bảo mật phân bậc nhiều tầng bảo đảm tác nhân không rò rỉ bí mật trong phiên nhiều người: tri thức chia làm <strong>ba tầng</strong>, độ nhạy của nội dung định mức sàn và tầng nghiêm khắc hơn thắng. Trong căn phòng đầy người, tác nhân không trao ra điều nó chưa từng có quyền đọc. Phiên còn có thể chạy trong <strong>container</strong>, cách ly khỏi máy chủ.

> **Mỗi ngày biết điều mình chưa biết, mỗi tháng đừng quên điều mình đã làm được.**
>
> — *Luận ngữ · Tử Trương*

Một hệ thống trí nhớ không cần nén ngữ cảnh: không có gì cũ bị âm thầm ép lại hay ném đi. Điều quan trọng tự lắng xuống; điều bạn sắp cần được đánh thức từ trước; và từ một manh mối mờ nhạt nhất nó lần ngược về tận lời nói ban đầu và nguồn gốc của chúng. Biết nhiều đến đâu vẫn tìm thấy — hỗ trợ kho tri thức hàng chục triệu — và không sụp đổ khi dữ liệu lớn dần. Một câu: trí nhớ lớn lên cùng bạn, chỉ mang điều liên quan vào cuộc trò chuyện, và không bao giờ đánh mất nguồn gốc của mọi thứ.

Tọa độ thế giới — <strong>Mengdong</strong>: chính tác nhân là gốc tọa độ, mọi thứ nó gặp đều được đặt vào trong, để nó hiểu mối liên hệ giữa các sự vật. Bạn càng dùng, Mengdong càng lớn dần, và tác nhân có được thế giới quan của riêng mình.

<strong>Dự báo, chất lượng, hành vi, tọa độ thế giới và nhiều mặt khác đều có hệ thống tự tiến hóa riêng: chúng cải thiện không ngừng lúc rảnh, và chốt Pareto/đơn điệu bảo đảm chỉ số đo được không bao giờ thụt lùi.</strong>

> **Lời là tiếng của lòng, chữ là hình của lòng.**
>
> — *Pháp Ngôn · Vấn Thần*

Hệ thống <strong>Diwen</strong> của chính chúng tôi: một hệ tọa độ khái niệm mà máy kiểm chứng được, dùng cho liên lạc tác nhân-tác nhân, liên lạc nội bộ máy chủ và thông tin xác thực. <strong>Không trôi lệch</strong> (cùng một sự thật luôn kết xuất thành cùng một chuỗi — qua các lượt và qua các mô hình), <strong>không mất mát</strong> (nguyên văn luôn còn đó, đọc được bất cứ lúc nào) và <strong>tiết kiệm token thực sự</strong> (đo được −73,9% với tham chiếu có cấu trúc, −84,5% theo id). Điều bạn đọc vẫn là ngôn ngữ tự nhiên; điều máy đọc vẫn chính xác.

> **Hãy tự làm chủ. Vạn vật đã đủ ở ta, còn thiếu gì đâu?**
>
> — *Lục Cửu Uyên tập · Ngữ lục hạ*

Bản thân dự án là mã nguồn mở (mã nguồn công khai) theo <strong>giấy phép Pondsi Attribution</strong>: phần ghi công phải bao gồm <strong>Pondsi</strong> — hãy thêm tên Pondsi vào phần ghi công; các tác giả và ghi công khác vẫn có thể đứng cạnh (không bắt buộc chỉ ghi mỗi Pondsi) — nguyên bản, bản sửa đổi hay đoạn trích, dùng cá nhân hay phân phối đều vậy. Khả năng mở rộng cũng rộng mở như thế: cài <strong>plugin, kỹ năng và máy chủ MCP</strong>, và tự mình cải tạo giao diện cùng chức năng. Đạo quân này là của bạn — bạn chịu trách nhiệm về nó, và về việc làm cho nó tốt hơn.

#### Tổng quan tính năng

[Triết lý phát triển](./开发理念.md)

(sẽ bổ sung sau)

#### Lời cảm ơn

WArmy stands on open-source work. Resolved dependency versions are listed in `pnpm-lock.yaml`; package manifests and bundled upstream notices identify their licenses.

**Bundled runtime & UI**

- **DeepSeek Harness (dsh)** — MIT — <https://github.com/deepseek-ai/deepseek-harness> — the agent harness WArmy builds on: bundled runtime + plugin-first compatibility. Companions: **@nanmicoder/dsh-agent-teams** — <https://www.npmjs.com/package/@nanmicoder/dsh-agent-teams>; **node-pty** — MIT — <https://github.com/microsoft/node-pty>; **koffi** — MIT — <https://github.com/Koromix/koffi>; **protobufjs** — BSD-3-Clause — <https://github.com/protobufjs/protobuf.js>; **@google/genai** — Apache-2.0 — <https://github.com/googleapis/js-genai>.
- **Electron** — MIT — <https://github.com/electron/electron>; **Chromium** — BSD-3-Clause — <https://github.com/chromium/chromium>; **Node.js** — MIT — <https://github.com/nodejs/node> — desktop shell and runtime (a bundled `node.exe` runs the memory service in its own process).
- **SQLite** — Public Domain — <https://www.sqlite.org/>; **better-sqlite3** — MIT — <https://github.com/WiseLibs/better-sqlite3>; **better-sqlite3-multiple-ciphers** — MIT — <https://github.com/m4heshd/better-sqlite3-multiple-ciphers>; **SQLCipher** — BSD-style — <https://github.com/sqlcipher/sqlcipher>; **bindings** — MIT — <https://github.com/TooTallNate/node-bindings>; **file-uri-to-path** — MIT — <https://github.com/TooTallNate/file-uri-to-path> — the memory store (FTS5 + optional encryption, subprocess only).
- **Diwen** — CC BY 4.0 — by Pondsi, <https://github.com/Pondsi/Diwen> — concept-coordinate layer used across tool results, task state, memory gates, KB entries, summaries, profiles and the deterministic sidecar. The upstream LICENSE is included unchanged. Mechanical mapping is not semantic approval; uncertain content stays as the original text.
- **ONNX Runtime Web** — MIT — <https://github.com/microsoft/onnxruntime> — local embeddings behind every recall (WASM SIMD/WebGPU).
- **three.js** — MIT — <https://github.com/mrdoob/three.js>; **@pixiv/three-vrm** — MIT — <https://github.com/pixiv/three-vrm> — 3D/VRM rendering for the desktop companion (license text bundled beside the vendor bundle).
- **sherpa-onnx / sherpa-onnx-node** — Apache-2.0 — <https://github.com/k2-fsa/sherpa-onnx> — local speech (subprocess only).
- **hash-wasm** — MIT — <https://github.com/Daninet/hash-wasm> — argon2id/hashing in pure WASM (identity & keys).
- **franc-all** — MIT — <https://github.com/wooorm/franc> — language detection for the AI output-language guard (with **trigram-utils**, **collapse-white-space**, **n-gram**, all MIT).
- **DuckDB** — MIT — <https://github.com/duckdb/duckdb> + **@duckdb/node-api** — MIT — <https://github.com/duckdb/duckdb-node-neo> — optional local analytics (subprocess only).
- **qrcode-generator** — MIT — © Kazuhiko Arase — <https://github.com/kazuhikoarase/qrcode-generator>; **jsQR** — Apache-2.0 — <https://github.com/cozmo/jsQR> — QR encode/decode for pairing.

**Companion projects**

- **FWArmy** — <https://github.com/Pondsi/FWArmy> — the companion relay service station for WArmy: deploy a voluntary public relay site for the community, or run a private one for your own team. It pairs with WArmy's optional relay networking when direct connections aren't possible.

**Build & installer**

- **TypeScript** — Apache-2.0 — <https://github.com/microsoft/TypeScript>; **pnpm** — MIT — <https://github.com/pnpm/pnpm>; **electron-builder** — MIT — <https://github.com/electron-userland/electron-builder>; **esbuild** — MIT — <https://github.com/evanw/esbuild>; **NSIS** — zlib/libpng-style — <https://nsis.sourceforge.io/>.

**On-demand subprocess tools** (downloaded/installed only with consent, hash-pinned)

- **whisper.cpp** — MIT — <https://github.com/ggml-org/whisper.cpp>; **TripoSR** — MIT — <https://github.com/VAST-AI-Research/TripoSR> on **PyTorch** — BSD-3-Clause — <https://github.com/pytorch/pytorch> under **Python** — PSF — <https://www.python.org/>, weights from **Hugging Face** — <https://huggingface.co/>; **Docling** — MIT — <https://github.com/docling-project/docling>; **Tree-sitter / web-tree-sitter** — MIT — <https://github.com/tree-sitter/tree-sitter>.

**Protocols & optional external services** (own licenses/terms)

- **A2UI** — Apache-2.0 — <https://github.com/a2ui-project/a2ui> — official `@a2ui/agent`, `@a2ui/lit` and `@a2ui/web_core` packages power the optional interactive reply layer.
- **Model Context Protocol** — <https://modelcontextprotocol.io/> (bundled mcp-bridge implements the stdio JSON-RPC contract); **Ollama** — MIT — <https://github.com/ollama/ollama>; **ComfyUI** — GPL-3.0 — <https://github.com/comfyanonymous/ComfyUI>; **LibreOffice** — MPL-2.0 — <https://www.libreoffice.org/>; **WPS / Office** — proprietary — <https://www.wps.com/>.
- Every other dependency retains its own copyright/license; keep upstream notices when redistributing.

**无限牛马** is the Chinese name. The pixel ox is the mascot. The work is the point.

#### Tài trợ và ủng hộ

[SPONSORS.md](./SPONSORS.md) — liên kết để ủng hộ dự án này.

#### Tài liệu và giấy phép

- [说明.md](./说明.md) — sách hướng dẫn tiếng Trung đầy đủ
- [LICENSE](./LICENSE) — giấy phép Pondsi Attribution
- [Issues](https://github.com/Pondsi/WArmy/issues) — báo lỗi và yêu cầu

---

Pondsi — developed with assistance from multiple AI agents.
