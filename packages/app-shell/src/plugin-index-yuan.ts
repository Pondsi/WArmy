/**
 * plugin-index-yuan —— R343⑥：插件市场**内置索引源**与主流市场适配（纯函数，门禁可离线真跑）。
 *
 * 为什么之前「没有索引源」：索引源列表初始为空数组，市场发现页只能手动添加 URL，
 * 而 format=1 索引是 dsh 规范的小众格式，公网几乎没有现成文件 ⇒ 用户看到的就是空市场。
 *
 * 内置三条源（首启自动播种，可删可加，删光不回填）：
 *  1. `builtin:warmy` —— 随包离线索引（scripts/make-plugin-index.mjs 从 npm 真数据生成的快照），
 *     断网 / 网络模式 off 时市场仍有内容；
 *  2. npm 官方 registry 搜索（keywords:cordis-plugin）—— 与本项目 cordis 运行时真正兼容的主流市场；
 *  3. 官方 MCP Registry（registry.modelcontextprotocol.io）—— 主流 MCP 目录；只收有 npm 包的条目，
 *     标 `mcp` 标签：**仅浏览/复制配置**，不当 cordis 插件安装（装了也加载不了，不假装能装）。
 *
 * 其余主流目录（Smithery / Glama / mcp.so / PulseMCP / Docker MCP Catalog / GitHub MCP Registry）
 * 多为网页目录或自有 API，没有 format=1 索引；界面如实说明，用户可自行添加适配后的索引 URL。
 */
import type { SuoYin, SuoYinChaJian } from './plugin-market.js';

export const NEI_ZHI_SOU_YIN_URL = 'builtin:warmy';
export const NPM_SOU_YIN_URL = 'https://registry.npmjs.org/-/v1/search?text=keywords:cordis-plugin&size=250';
export const MCP_SOU_YIN_URL = 'https://registry.modelcontextprotocol.io/v0/servers?limit=100';

export interface SouYinYuanTiao { url: string; ming: string }
export const MO_REN_SOU_YIN: SouYinYuanTiao[] = [
  { url: NEI_ZHI_SOU_YIN_URL, ming: 'WArmy 精选（随包离线）' },
  { url: NPM_SOU_YIN_URL, ming: 'npm · cordis 插件' },
  { url: MCP_SOU_YIN_URL, ming: '官方 MCP Registry（仅浏览）' },
];

export function isNpmSuoYinUrl(url: string): boolean { return /^https:\/\/registry\.npmjs\.org\/-\/v1\/search\?/.test(String(url || '')); }
export function isMcpSuoYinUrl(url: string): boolean { return /^https:\/\/registry\.modelcontextprotocol\.io\/v0\/servers/.test(String(url || '')); }
export function isNeiZhiSuoYinUrl(url: string): boolean { return String(url || '') === NEI_ZHI_SOU_YIN_URL; }

const NPM_MING = /^(@[a-z0-9][a-z0-9._-]*\/)?[a-z0-9][a-z0-9._-]*$/;
const tsOf = (x: unknown): number => { const n = Date.parse(String(x || '')); return Number.isFinite(n) ? Math.floor(n / 1000) : 0; };

/** npm search JSON → format=1 索引。只收名字符合 npm 文法、有版本与时间的条目。 */
export function npmSuoYinShiPei(json: unknown): SuoYin | null {
  const o = (json && typeof json === 'object' ? json : {}) as { objects?: unknown[] };
  if (!Array.isArray(o.objects)) return null;
  const plugins: SuoYinChaJian[] = [];
  const seen = new Set<string>();
  for (const it of o.objects) {
    const p = ((it as { package?: Record<string, unknown> })?.package || {}) as Record<string, unknown>;
    const name = String(p.name || '');
    const ver = String(p.version || '');
    if (!NPM_MING.test(name) || !/^\d+\.\d+\.\d+/.test(ver) || seen.has(name)) continue;
    seen.add(name);
    const links = (p.links || {}) as Record<string, unknown>;
    const pub = (p.publisher || {}) as Record<string, unknown>;
    plugins.push({
      name,
      title: name,
      description: String(p.description || ''),
      author: String(pub.username || ''),
      homepage: typeof links.homepage === 'string' && /^https?:\/\//.test(links.homepage) ? links.homepage : undefined,
      repository: typeof links.repository === 'string' && /^https:\/\//.test(links.repository) ? { url: links.repository } : undefined,
      keywords: Array.isArray(p.keywords) ? p.keywords.map(String).slice(0, 12) : [],
      metadata: { category: 'cordis', labels: ['npm'] },
      versions: [{ version: ver, publishTimestamp: tsOf(p.date), source: { type: 'npm' } }],
    });
  }
  return {
    format: 1,
    title: { en: 'npm · cordis plugins', zh: 'npm · cordis 插件' },
    description: { en: 'Live search of the npm registry for keyword cordis-plugin.', zh: 'npm 官方注册表按关键词 cordis-plugin 的实时搜索（第三方内容，安装前核对来源）。' },
    metadata: {
      categories: { cordis: { title: { en: 'cordis plugins', zh: 'cordis 插件' } } },
      labels: { npm: { title: { en: 'npm', zh: 'npm' } } },
      sortKeys: { publishTimestamp: { title: { en: 'Newest', zh: '最新发布' }, order: 'desc' } },
    },
    plugins,
  };
}

/** 官方 MCP Registry JSON → format=1 索引（只收有 npm 包的条目；标 mcp 标签＝仅浏览）。 */
export function mcpSuoYinShiPei(json: unknown): SuoYin | null {
  const o = (json && typeof json === 'object' ? json : {}) as { servers?: unknown[] };
  if (!Array.isArray(o.servers)) return null;
  const plugins: SuoYinChaJian[] = [];
  const seen = new Set<string>();
  for (const it of o.servers) {
    const row = (it || {}) as { server?: Record<string, unknown>; _meta?: Record<string, unknown> };
    const s = (row.server || {}) as Record<string, unknown>;
    const pkgs = Array.isArray(s.packages) ? (s.packages as Array<Record<string, unknown>>) : [];
    const npmPkg = pkgs.find((x) => String(x.registryType || '') === 'npm' && NPM_MING.test(String(x.identifier || '')));
    if (!npmPkg) continue;
    const name = String(npmPkg.identifier || '');
    const ver = String(npmPkg.version || s.version || '');
    if (!/^\d+\.\d+\.\d+/.test(ver) || seen.has(name)) continue;
    seen.add(name);
    const meta = ((row._meta || {})['io.modelcontextprotocol.registry/official'] || {}) as Record<string, unknown>;
    const repo = (s.repository || {}) as Record<string, unknown>;
    plugins.push({
      name,
      title: String(s.title || s.name || name),
      description: '〔MCP 服务器 · 经 MCP 桥接使用，非 cordis 插件〕' + String(s.description || ''),
      homepage: typeof s.websiteUrl === 'string' && /^https?:\/\//.test(s.websiteUrl) ? s.websiteUrl : undefined,
      repository: typeof repo.url === 'string' && /^https:\/\//.test(repo.url) ? { url: repo.url } : undefined,
      keywords: ['mcp'],
      metadata: { category: 'mcp', labels: ['mcp'] },
      versions: [{ version: ver, publishTimestamp: tsOf(meta.publishedAt), source: { type: 'npm' } }],
    });
  }
  return {
    format: 1,
    title: { en: 'Official MCP Registry', zh: '官方 MCP Registry' },
    description: { en: 'Browse-only directory of MCP servers with npm packages; configure them via the MCP bridge.', zh: '官方 MCP 目录（仅浏览/复制配置）：这些是 MCP 服务器，请在 MCP 桥接里配置，不要当 cordis 插件安装。' },
    metadata: {
      categories: { mcp: { title: { en: 'MCP servers', zh: 'MCP 服务器' } } },
      labels: { mcp: { title: { en: 'MCP (browse only)', zh: 'MCP（仅浏览）' } } },
      sortKeys: { publishTimestamp: { title: { en: 'Newest', zh: '最新发布' }, order: 'desc' } },
    },
    plugins,
  };
}

/** 生成 MCP 桥接配置片段（详情框「复制 MCP 配置」用；不替用户写盘）。 */
export function mcpPeiZhiPianDuan(name: string, version: string): string {
  return JSON.stringify({ servers: { [name.split('/').pop() || name]: { command: 'npx', args: ['-y', `${name}@${version}`], enabled: false } } }, null, 2);
}