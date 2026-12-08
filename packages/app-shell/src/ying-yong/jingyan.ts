/**
 * R411：经验包（jingyan）——用迪文写的高度浓缩通用经验。
 *  · 总结时每 3–7 天（随机）生成/更新一次；版本号两位三段、99.99.99 循环回 00.00.01；
 *  · 只留逻辑/方法/原理/真理，**脱敏**：绝不含具体事件/人物/物品/时间；
 *  · 生成/更新后再验证一遍刚改的内容；过去的经验也定期重看；
 *  · 只用官方迪文包＋自己的私有包写；接收到的他人私有包只用于读对方迪文；
 *  · 学到他人经验：硬门禁类直接拒绝；软门禁类申请用户同意；无风险类直接执行，
 *    但总结时复盘确保正向，否则撤销（别人的经验不一定适合自己）。
 */
import fs from 'node:fs';
import path from 'node:path';
import { xiaYiBanBen } from './xue-xie-yi.js';

export interface JingYanTiao {
  id: string;
  wen: string;
  lei: 'logic' | 'method' | 'principle' | 'truth';
  ts: number;
  laiYuan?: string;
}
export interface JingYanZhuangTai {
  version: string;
  entries: JingYanTiao[];
  updatedAt: number;
  nextGenAt: number;
  nextReviewAt: number;
  ledger: Array<{ ts: number; from: string; ids: string[]; reverted: boolean }>;
}
export interface JingYanYiLai {
  wenJianLu: string;
  /** 模型生成/校验/复盘（迪文正文） */
  shengCheng: (prompt: string) => Promise<string>;
  /** 取当前所有已获取信息（供提炼；调用方负责脱敏前置） */
  quYuanXinXi: () => string;
  /** 无风险类直接应用（提示词/软门禁/工具/规则等） */
  yingYong: (t: JingYanTiao) => void;
  /** 撤销应用 */
  cheXiao: (t: JingYanTiao) => void;
  /** 软门禁类申请用户同意 */
  qingQiuYongHu: (title: string, body: string) => Promise<boolean>;
  now?: () => number;
  audit?: (op: string, d: unknown) => void;
}

const SAN_TIAN = 3 * 24 * 3600000;
const QI_TIAN = 7 * 24 * 3600000;
const suiJiTian = () => SAN_TIAN + Math.floor(Math.random() * (QI_TIAN - SAN_TIAN + 1));

/** 脱敏校验：出现具体人名/时间/地点/物品事件词⇒不合格 */
export function tuoMinJianYan(wen: string): boolean {
  const s = String(wen || '');
  if (/\d{4}[-/年]\d{1,2}[-/月]\d{1,2}|昨天|今天|明天|上周|下周|去年|明年/.test(s)) return false;
  if (/某某|张三|李四|王五|用户\d|客户\d|项目[A-Z0-9]{3,}/.test(s)) return false;
  return true;
}

export function chuangJianJingYan(yiLai: JingYanYiLai) {
  const now = yiLai.now || (() => Date.now());
  const lu = yiLai.wenJianLu;
  function du(): JingYanZhuangTai {
    try {
      const j = JSON.parse(fs.readFileSync(lu, 'utf8')) as Partial<JingYanZhuangTai>;
      return {
        version: String(j.version || '00.00.00'),
        entries: Array.isArray(j.entries) ? j.entries : [],
        updatedAt: Number(j.updatedAt) || 0,
        nextGenAt: Number(j.nextGenAt) || 0,
        nextReviewAt: Number(j.nextReviewAt) || 0,
        ledger: Array.isArray(j.ledger) ? j.ledger : [],
      };
    } catch {
      return { version: '00.00.00', entries: [], updatedAt: 0, nextGenAt: 0, nextReviewAt: 0, ledger: [] };
    }
  }
  function cun(st: JingYanZhuangTai): void {
    try {
      fs.mkdirSync(path.dirname(lu), { recursive: true });
      const tmp = lu + '.tmp';
      fs.writeFileSync(tmp, JSON.stringify(st, null, 2), 'utf8');
      fs.renameSync(tmp, lu);
    } catch { /* 写盘失败保留内存态 */ }
  }
  /** 总结时调用：到点才生成/更新＋重看旧经验；生成后再验证一遍 */
  async function maybeShengCheng(): Promise<{ ran: boolean; version?: string; added?: number }> {
    const st = du();
    const n = now();
    if (st.nextGenAt && n < st.nextGenAt) return { ran: false };
    const yuan = yiLai.quYuanXinXi();
    const prompt = '你是经验提炼器。把以下信息提炼成高度通用、高度浓缩的经验条目（逻辑/方法/原理/真理）。'
      + '绝对不要包含具体事件、人物、物品、时间、地点、项目名；只写可复用的道理。'
      + '输出 JSON 数组 [{"wen":"...","lei":"logic|method|principle|truth"}]，最多 8 条。\n\n信息：\n' + yuan.slice(0, 12000);
    let tiao: JingYanTiao[] = [];
    try {
      const txt = await yiLai.shengCheng(prompt);
      const m = txt.match(/\[[\s\S]*\]/);
      const arr = m ? JSON.parse(m[0]) as Array<{ wen?: string; lei?: string }> : [];
      tiao = arr.filter((x) => x && typeof x.wen === 'string' && x.wen.trim() && tuoMinJianYan(x.wen))
        .slice(0, 8)
        .map((x, i) => ({ id: 'j' + n + '_' + i, wen: String(x.wen).trim(), lei: (['logic', 'method', 'principle', 'truth'].includes(String(x.lei)) ? String(x.lei) : 'logic') as JingYanTiao['lei'], ts: n }));
    } catch { tiao = []; }
    if (tiao.length) {
      // 生成后再验证一遍刚改的内容
      try {
        const yan = await yiLai.shengCheng('校验以下经验条目是否仍含具体事件/人物/物品/时间（脱敏是否彻底），只回答 JSON {"ok":true|false}:\n' + JSON.stringify(tiao.map((x) => x.wen)));
        const ok = /"ok"\s*:\s*true/.test(yan);
        if (!ok) tiao = tiao.filter((x) => tuoMinJianYan(x.wen));
      } catch { /* 校验失败保留已过滤结果 */ }
    }
    // 重看过去的经验：让模型挑出不再成立/不够通用的
    let keep = st.entries;
    if (st.nextReviewAt && n >= st.nextReviewAt && st.entries.length) {
      try {
        const fu = await yiLai.shengCheng('重看以下经验，挑出不再成立或不够通用/含具体事件的条目 id，输出 JSON 数组（无则 []）：\n' + JSON.stringify(st.entries.map((x) => ({ id: x.id, wen: x.wen }))));
        const mm = fu.match(/\[[\s\S]*\]/);
        const drop = new Set(mm ? JSON.parse(mm[0]) as string[] : []);
        keep = st.entries.filter((x) => !drop.has(x.id) && tuoMinJianYan(x.wen));
      } catch { keep = st.entries.filter((x) => tuoMinJianYan(x.wen)); }
      st.nextReviewAt = n + suiJiTian();
    } else if (!st.nextReviewAt) {
      st.nextReviewAt = n + suiJiTian();
    }
    const he = [...keep];
    for (const t of tiao) if (!he.some((x) => x.wen === t.wen)) he.push(t);
    st.entries = he.slice(-200);
    st.version = xiaYiBanBen(st.version);
    st.updatedAt = n;
    st.nextGenAt = n + suiJiTian();
    cun(st);
    try { yiLai.audit?.('jingyan.generated', { version: st.version, added: tiao.length }); } catch { /* noop */ }
    return { ran: true, version: st.version, added: tiao.length };
  }
  /** 学到他人经验：硬拒绝／软申请／无风险直接执行＋台账待复盘 */
  async function xueXi(entries: JingYanTiao[], from: string): Promise<{ applied: string[]; asked: string[]; rejected: string[] }> {
    const applied: string[] = []; const asked: string[] = []; const rejected: string[] = [];
    for (const t of entries) {
      if (!tuoMinJianYan(t.wen)) { rejected.push(t.id); continue; }
      const hard = /硬门禁|安全规则|设备权限|仲裁|密钥|凭据/.test(t.wen);
      const soft = /软门禁|权限|授权|工具启用/.test(t.wen);
      if (hard) { rejected.push(t.id); continue; }
      if (soft) {
        const ok = await yiLai.qingQiuYongHu('学习他人经验（软门禁类）', '来自 ' + from + '：\n' + t.wen + '\n是否同意应用？');
        if (!ok) { rejected.push(t.id); continue; }
        asked.push(t.id);
      }
      try { yiLai.yingYong(t); applied.push(t.id); } catch { rejected.push(t.id); }
    }
    const st = du();
    st.ledger = [...st.ledger, { ts: now(), from, ids: applied, reverted: false }].slice(-100);
    st.entries = [...st.entries, ...entries.filter((x) => applied.includes(x.id)).map((x) => ({ ...x, laiYuan: from }))].slice(-200);
    st.version = xiaYiBanBen(st.version);
    st.updatedAt = now();
    cun(st);
    try { yiLai.audit?.('jingyan.learned', { from, applied: applied.length, asked: asked.length, rejected: rejected.length }); } catch { /* noop */ }
    return { applied, asked, rejected };
  }
  /** 总结复盘：别人的经验不一定适合自己；非正向⇒撤销 */
  async function fuPan(): Promise<{ reverted: string[] }> {
    const st = du();
    const wei = st.ledger.filter((l) => !l.reverted && l.ids.length);
    const reverted: string[] = [];
    for (const l of wei.slice(-5)) {
      const tiao = st.entries.filter((x) => l.ids.includes(x.id));
      if (!tiao.length) { l.reverted = true; continue; }
      try {
        const pan = await yiLai.shengCheng('复盘：以下学自 ' + l.from + ' 的经验应用后是否带来正向改进？只回答 JSON {"positive":true|false}:\n' + JSON.stringify(tiao.map((x) => x.wen)));
        if (!/"positive"\s*:\s*true/.test(pan)) {
          for (const t of tiao) { try { yiLai.cheXiao(t); } catch { /* noop */ } reverted.push(t.id); }
          st.entries = st.entries.filter((x) => !l.ids.includes(x.id));
          l.reverted = true;
        } else l.reverted = true; // 已复盘确认正向，不再重复复盘
      } catch { /* 复盘失败下轮再试 */ }
    }
    cun(st);
    try { yiLai.audit?.('jingyan.reviewed', { reverted }); } catch { /* noop */ }
    return { reverted };
  }
  return { du, cun, maybeShengCheng, xueXi, fuPan };
}