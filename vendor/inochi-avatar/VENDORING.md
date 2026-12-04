# vendoring 台账：inochi-avatar（Inochi2D 浏览器运行时）

> 引入时间：2026-12-04（R338）
> 决策口径：主人拍板「先查 npm 有可信产物就用（A2）；没有就装工具链自己编译（A1）」。
> **A2 命中**，未走 A1（本机无 Rust/cargo/wasm-pack，且 `Inochi2D/inox2d` 官方**没有任何 release**）。

---

## 1. 来源与许可

| 项 | 值 |
|---|---|
| 包名 | `inochi-avatar` |
| 版本 | **1.0.1**（固定，不随上游浮动） |
| 许可 | **BSD-2-Clause**（与本项目兼容） |
| 上游仓库 | `https://github.com/ethand91/inochi-avatar` |
| npm tarball | `https://registry.npmjs.org/inochi-avatar/-/inochi-avatar-1.0.1.tgz` |
| tarball sha256 | `2d300717c91eb9865f706c0756054c18b9bc0e9ca736864773fefc76eec3e8a8` |
| tarball 大小 | 268362 字节（解包 727183 字节） |
| 传递依赖 | **无**（`dependencies: {}`）—— 无供应链传递风险 |

**为什么选它而不是自己编译 inox2d**：
- 官方 `Inochi2D/inox2d` 没有任何 release（无预编译产物）；
- 本机没有 Rust / cargo / wasm-pack，走 A1 要先装几百 MB 工具链并首次编译数分钟；
- 这个包是「浏览器里跑 Inochi2D 模型」的现成库，**零依赖 + BSD-2 + 含 WASM**，解包仅 727 KB；
- 它的 API（`setParameter` / `setParameter2D` / `onCustomAnimate`）正好能接我们的拟态动作库。

**供应链缓解**（第三方打包，不是 Inochi2D 官方）：
- 固定版本 1.0.1，**不随上游浮动**；
- 逐文件 sha256 落台账（见下），升级必须重新核对并更新本文件；
- 零传递依赖，攻击面只有这一个包；
- 上游仓库公开可查，许可明确。

---

## 2. 逐文件 sha256（升级时必须重新核对）

| 文件 | 字节 | sha256 |
|---|---|---|
| `dist/inochi-avatar.js` | 12725 | `d2b4c26c2135ed3ab0f9997af970ef8173c7491e8f7a1c090f70b737606c60f3` |
| `dist/inochi_fox_demo.js` | 42040 | `c25a0bd27d02cba2b144de1321667efe9b5d6c716b2755660585a64494d7febd` |
| `dist/inochi_fox_demo_bg.wasm` | 657439 | `0049a02c32234cb99f02fad62c2b2fc175082c3cd2917f67edcc2604ace87dcb` |
| `dist/inochi-avatar.d.ts` | 3652 | `176f968e72678870c5bbec684c29f61c8f626541de49109f4eb52b937d8f55ad` |
| `package.json` | 1729 | `b88720a3d72ff603a3f0ec27d0ee7e27d0d0363178ae001f14f5d395e53761c3` |

---

## 3. API（接入用）

```ts
const avatar = new InochiAvatar(canvasId, modelPath /* .inp */, {
  autoPlay: true, defaultMode: 'idle', enableMouseTracking: true,
  onLoad: (a) => {}, onError: (e) => {},
});
await avatar.load(wasmPath?);   // 默认 './inochi_fox_demo.js'
avatar.play('random' | 'idle' | 'custom');
avatar.stop();
avatar.setParameter('Eye:: Right:: Blink', 0..1);      // 眨眼 / 嘴型等单值参数
avatar.setParameter2D('Head:: Yaw-Pitch', x, y);        // 头部朝向
avatar.setCameraPosition(x, y); avatar.setCameraZoom(scale);
avatar.onCustomAnimate = (dt, state) => { /* 接我们的动作库 */ };
```

---

## 4. 接入状态（如实）

| 步骤 | 状态 |
|---|---|
| 下载 + 解包 + vendoring 到 `vendor/inochi-avatar/` | ✅ 完成 |
| 逐文件 sha256 台账 | ✅ 本文件 |
| CSP 加 `wasm-unsafe-eval`（**未**放开 unsafe-eval） | ✅ 完成 |
| 打包带运行时：`copy-assets.mjs` 复制 `dist/` → `dist/renderer/inochi/`（随 `files: dist/**` 进安装包） | ✅ 完成 |
| IPC：`warmy:mimicInochiYunXingShi`（WASM 字节）+ `warmy:mimicInpZiJie`（模型字节，限拟态目录 + 归一化） | ✅ 完成 |
| 渲染层：`mimic-render.js` 真构造 `InoxModel` + `InochiAvatar.play('custom')`，动作由现有动作库驱动 | ✅ 完成 |
| 载入前归一化：`ying-yong/inochi-gui-yi-hua.ts`（2 点轴插中点） | ✅ 完成 |
| 真机验证：`dev/r338/verify-inochi-wire.mjs` **52 项 ALL PASS**（真应用真拟态窗渲染 54759 像素） | ✅ 完成 |

**当前行为**：`.inp` 模型真渲染（WASM + WebGL2）；只有运行时/模型真拿不到时才诚实降级为程序化替身形象 + 字幕说明。

### 4.1 实测发现的两条上游限制（不是本项目 bug，已绕开/如实降级）

1. **2 点轴网格退化成常量**：该快照对只有 2 个轴点的参数，任何非零值都给满位移、0 才回基准；
   3 点轴插值完全正确（实测 0→0 / 0.25→50 / 0.75→150 / 1→200 单位，线性）。
   ⇒ 主进程载入前把 2 点轴插中点变 3 点（`inochi-gui-yi-hua.ts`），语义等价、画面恢复平滑；纹理字节原样不动、幂等。
2. **只消费 deform 绑定**：`draw_textured_mesh_content` 签名里没有节点 transform，所以 `transform.t.x / r.z / s.y`
   这类绑定不进画面。Inochi Creator 导出的脸部参数绝大多数是 deform 绑定，正常模型可用；
   纯 transform 绑定的模型会「能加载但不动」——渲染层探测不到可用参数时如实降级。

### 4.2 测试资产（自有，不随第三方）

官方示例模型拿不到（`Inochi2D/example-models` 只有 Git LFS 指针、真身在 itch.io 交互下载；
`inox2d` 的 `examples/render-webgl/assets/` 被 gitignore；npm 包不带模型）。
⇒ `dev/r338/make-inochi-test-puppet.mjs` 按 INP 规范自造最小合法木偶（纯 Node PNG 编码 + 容器装配），
产物 `dev/r338/inochi-assets/warmy-test.inp`（3 点轴）与 `warmy-test-2dian.inp`（2 点轴，验证归一化）。
**不进入内置角色目录**（内置 2D/3D 各只留一个，见 R337 项2）。

---

## 5. 变更记录

- **R338（2026-12-04）**：按主人拍板的 A2 路线，从 npm 引入 `inochi-avatar@1.0.1`（BSD-2、零依赖、含 WASM），vendoring 到 `vendor/inochi-avatar/` 并落逐文件 sha256 台账。官方 inox2d 无 release、本机无 Rust 工具链，故未走 A1。
- **R338（同日，真接入）**：CSP `wasm-unsafe-eval`、copy-assets 带运行时、两条 IPC、渲染层真渲染 + 动作库驱动、载入前 2 点轴归一化；真机 52 项 ALL PASS。实测并记录两条上游限制（2 点轴退化 / 只消费 deform）。
