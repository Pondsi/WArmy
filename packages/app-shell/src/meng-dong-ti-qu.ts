/**
 * 懵懂确定性提取器（R492 完善）+ 自我完善（单调正向，严禁越改越差）。
 *
 * 完善：从"仅引号 term"扩到三路高精度提取——
 *   ① 引号/书名号/方括号包裹 term（最高精度）；
 *   ② 情感/动作动词后的名词短语（喜欢/讨厌/买/吃… 后接事物，止于助词/标点）；
 *   ③ 定义句主语（X是Y / X叫Y 的 X）。
 *   停用词/代词过滤 + 去重。确定性：同输入同输出，无 LLM 无随机。
 *
 * 自我完善（总结时）：以**固定基准样本**算 precision/recall/F1，
 *   **单调棘轮**：只接受 F1 严格提升的变更，任何劣化一律拒绝 ⇒ F1 随时间非递减。
 *   自动提案：把误报词加入停用词候选，逐一评估，取最优改进。
 */

import type { LiaoTianXiaoXi } from './meng-dong-fan-bu.js';

export interface TiQuPeiZhi {
  version: number;
  useQuoted: boolean;
  useVerb: boolean;
  useDefinitional: boolean;
  verbs: string[];
  stopwords: string[];
}

export const MO_REN_TI_QU: TiQuPeiZhi = {
  version: 1,
  useQuoted: true, useVerb: true, useDefinitional: true,
  verbs: ['喜欢', '讨厌', '爱', '恨', '想要', '买', '吃', '喝', '用', '读', '看', '听', '玩', '养', '种', '做', '煮', '泡'],
  stopwords: ['我', '你', '他', '她', '它', '我们', '你们', '他们', '今天', '昨天', '明天', '天气', '现在', '时候', '东西', '事情', '这个', '那个', '什么', '怎么', '因为', '所以', '但是', '然后', '觉得', '感觉', '自己', '大家', '这里', '那里'],
};

/** 名词短语止于这些助词/标点/引号（保证精度）。 */
const ZHI_FU = new Set(['了', '的', '吗', '呢', '吧', '啊', '嘛', '呀', '哦', '哟', '，', '。', '！', '？', '、', '；', '：', '“', '”', '"', "'", '《', '》', '【', '】', '(', ')', '（', '）', ' ', '\n', '\t', '和', '与', '跟', '或']);

function isStop(name: string, stopwords: string[]): boolean {
  return stopwords.includes(name);
}

/** 三路确定性提取。返回候选事物名（去重、过滤停用词）。引号term高精度允许单字（茶/酒）；模式提取须≥2字。 */
export function tiQuWanZheng(cfg: TiQuPeiZhi, messages: LiaoTianXiaoXi[]): string[] {
  const out: string[] = [];
  const seen = new Set<string>();
  const add = (name: string, allowShort = false) => {
    const n = name.trim();
    if (n && !seen.has(n) && !isStop(n, cfg.stopwords) && (allowShort || n.length >= 2)) { seen.add(n); out.push(n); }
  };
  for (const m of messages) {
    const text = String(m.text || '');
    // ① 引号/书名号/方括号
    if (cfg.useQuoted) {
      const re = /[“"《【]([^”"》】]{1,40})[”"》】]/g;
      let match: RegExpExecArray | null;
      while ((match = re.exec(text)) !== null) add(match[1]!, true);
    }
    // ② 动词后名词短语
    if (cfg.useVerb) {
      for (const verb of cfg.verbs) {
        let idx = text.indexOf(verb);
        while (idx >= 0) {
          let j = idx + verb.length;
          let name = '';
          while (j < text.length && name.length < 12) {
            const ch = text[j]!;
            if (ZHI_FU.has(ch)) break;
            name += ch; j++;
          }
          // 去掉开头可能残留的动词（如"喜欢喝咖啡"→"咖啡"）
          for (const v2 of cfg.verbs) { if (name.startsWith(v2)) { name = name.slice(v2.length); break; } }
          add(name);
          idx = text.indexOf(verb, idx + verb.length);
        }
      }
    }
    // ③ 定义句主语 X是Y / X叫Y
    if (cfg.useDefinitional) {
      const re = /([^\s，。！？、；：“”"《》【】]{2,12})(?:是|叫)/g;
      let match: RegExpExecArray | null;
      while ((match = re.exec(text)) !== null) {
        let subj = match[1]!;
        // 去掉主语前的动词/代词残留
        for (const v of cfg.verbs) { if (subj.startsWith(v)) subj = subj.slice(v.length); }
        add(subj);
      }
    }
  }
  return out;
}

/* ───────── 基准评估（precision/recall/F1） ───────── */
export interface YangBen { text: string; expected: string[]; }
export interface PingGuJieGuo { precision: number; recall: number; f1: number; tp: number; fp: number; fn: number; }

export function pingGuTiQu(cfg: TiQuPeiZhi, samples: YangBen[]): PingGuJieGuo {
  let tp = 0, fp = 0, fn = 0;
  for (const s of samples) {
    const got = new Set(tiQuWanZheng(cfg, [{ msgId: 'eval', text: s.text }]));
    const exp = new Set(s.expected);
    for (const g of got) { if (exp.has(g)) tp++; else fp++; }
    for (const e of exp) { if (!got.has(e)) fn++; }
  }
  const precision = tp + fp > 0 ? tp / (tp + fp) : 1;
  const recall = tp + fn > 0 ? tp / (tp + fn) : 1;
  const f1 = precision + recall > 0 ? 2 * precision * recall / (precision + recall) : 0;
  return { precision, recall, f1, tp, fp, fn };
}

/* ───────── 单调棘轮自我完善（严禁越改越差） ───────── */
export interface WanShanJieGuo {
  config: TiQuPeiZhi;
  improved: boolean;
  before: PingGuJieGuo;
  after: PingGuJieGuo;
  accepted: string[];   // 被接受的变更描述
  rejected: number;     // 被拒绝的劣化提案数
}

/**
 * 自动提案 + 单调棘轮：
 *   提案＝把当前误报词（fp）逐个加入停用词；也尝试移除挡住真阳的停用词。
 *   **只接受 F1 严格提升的提案**；任何使 F1 下降或持平的变更一律拒绝。
 *   数学保证：每步 F1 严格增（或不变则不动），故 F1 序列非递减 ⇒ 永不越改越差。
 */
export function ziWoWanShanTiQu(current: TiQuPeiZhi, samples: YangBen[]): WanShanJieGuo {
  const before = pingGuTiQu(current, samples);
  let best = current;
  let bestF1 = before.f1;
  const accepted: string[] = [];
  let rejected = 0;

  // 收集当前误报词（出现在提取结果但不在期望）作为停用词候选
  const fpWords = new Set<string>();
  const fnWords = new Set<string>();
  for (const s of samples) {
    const got = new Set(tiQuWanZheng(best, [{ msgId: 'eval', text: s.text }]));
    const exp = new Set(s.expected);
    for (const g of got) if (!exp.has(g)) fpWords.add(g);
    for (const e of exp) if (!got.has(e)) fnWords.add(e);
  }

  // 提案1：加停用词（消除误报）
  for (const w of fpWords) {
    if (best.stopwords.includes(w)) continue;
    const cand: TiQuPeiZhi = { ...best, version: best.version + 1, stopwords: [...best.stopwords, w] };
    const f1 = pingGuTiQu(cand, samples).f1;
    if (f1 > bestF1 + 1e-9) { best = cand; bestF1 = f1; accepted.push(`加停用词「${w}」`); }
    else rejected++;
  }
  // 提案2：移除挡住真阳的停用词（恢复召回）
  for (const w of [...best.stopwords]) {
    if (!fnWords.has(w)) continue;
    const cand: TiQuPeiZhi = { ...best, version: best.version + 1, stopwords: best.stopwords.filter((x) => x !== w) };
    const f1 = pingGuTiQu(cand, samples).f1;
    if (f1 > bestF1 + 1e-9) { best = cand; bestF1 = f1; accepted.push(`移除停用词「${w}」`); }
    else rejected++;
  }

  const after = pingGuTiQu(best, samples);
  return { config: best, improved: bestF1 > before.f1 + 1e-9, before, after, accepted, rejected };
}

/** 单调性守卫：断言新配置 F1 不低于旧配置（供门禁/运行时校验）。 */
export function danDiaoShouHeng(oldF1: number, newF1: number): boolean {
  return newF1 >= oldF1 - 1e-9;
}
