/**
 * budget-over-predict —— 「连续超出模型预测」台账的**读取与分析**。
 *
 * 背景（R337 项22）：工具循环撞顶时不再静默封顶，而是落台账 + 弹选项卡。
 * 用户要求：**总结时要记录这个情况，分析后写入预测文本，更新预测文本中此类情况的预测方法**，
 * 以便下次预测更准。
 *
 * 本模块只做**确定性的统计与修订建议**（不靠模型猜），产出给总结流程写入预测文本。
 */
import fs from 'node:fs';

export interface ChaoYuCeTiao {
  ts: number;
  sessionId: string;
  xuCi: number;
  lianXuChaoShi: number;
  chaoShiCiShu: number;
  reason: string;
}

export interface ChaoYuCeFenXi {
  entries: ChaoYuCeTiao[];
  zongShu: number;
  /** 按撞顶原因分组计数 */
  byReason: Record<string, number>;
  /** 占比最高的原因（没有则空串） */
  zhuYaoYuanYin: string;
  zhuYaoZhanBi: number;
  pingJunLianXu: number;
  maxLianXu: number;
  pingJunXuCi: number;
  /** 给预测文本的**确定性**修订建议（每条一句话，可直接写入预测文本） */
  tuiJian: string[];
}

/** 读台账（只取窗口内的；坏行跳过，绝不抛错） */
export function duTaiZhang(file: string, now: number = Date.now(), chuangKouMs = 30 * 24 * 60 * 60 * 1000): ChaoYuCeTiao[] {
  let raw = '';
  try { raw = fs.readFileSync(file, 'utf8'); } catch { return []; }
  const out: ChaoYuCeTiao[] = [];
  for (const line of raw.split('\n')) {
    const s = line.trim();
    if (!s) continue;
    try {
      const j = JSON.parse(s) as Partial<ChaoYuCeTiao>;
      const ts = Number(j.ts);
      if (!Number.isFinite(ts) || now - ts > chuangKouMs || ts > now + 60_000) continue;
      out.push({
        ts,
        sessionId: String(j.sessionId || ''),
        xuCi: Number(j.xuCi) || 0,
        lianXuChaoShi: Number(j.lianXuChaoShi) || 0,
        chaoShiCiShu: Number(j.chaoShiCiShu) || 0,
        reason: String(j.reason || 'unknown'),
      });
    } catch { /* 坏行跳过 */ }
  }
  return out;
}

/** 统计分析 + 产出预测修订建议（纯函数） */
export function fenXi(entries: ChaoYuCeTiao[]): ChaoYuCeFenXi {
  const zongShu = entries.length;
  const byReason: Record<string, number> = {};
  let sumLianXu = 0, maxLianXu = 0, sumXuCi = 0;
  for (const e of entries) {
    byReason[e.reason] = (byReason[e.reason] || 0) + 1;
    sumLianXu += e.lianXuChaoShi;
    if (e.lianXuChaoShi > maxLianXu) maxLianXu = e.lianXuChaoShi;
    sumXuCi += e.xuCi;
  }
  let zhuYaoYuanYin = '';
  let zhuYaoZhanBi = 0;
  for (const [k, v] of Object.entries(byReason)) {
    const bi = zongShu ? v / zongShu : 0;
    if (bi > zhuYaoZhanBi) { zhuYaoZhanBi = bi; zhuYaoYuanYin = k; }
  }
  const pingJunLianXu = zongShu ? sumLianXu / zongShu : 0;
  const pingJunXuCi = zongShu ? sumXuCi / zongShu : 0;

  const tuiJian: string[] = [];
  if (!zongShu) {
    tuiJian.push('近 30 天没有「连续超出预测」记录：保持当前预测方法不变。');
  } else {
    if (zhuYaoZhanBi >= 0.5) {
      tuiJian.push(`撞顶原因集中在「${zhuYaoYuanYin}」（占 ${Math.round(zhuYaoZhanBi * 100)}%）：这类任务的初始预估至少按历史超期倍数放大，不再按理想路径估。`);
    }
    if (pingJunLianXu >= 3) {
      tuiJian.push(`连续超期平均 ${pingJunLianXu.toFixed(1)} 次（最高 ${maxLianXu} 次）：初始轮数/时长预算按 ×${(1 + 0.3 * pingJunLianXu).toFixed(2)} 预留。`);
    }
    if (pingJunXuCi >= 2) {
      tuiJian.push(`平均续期 ${pingJunXuCi.toFixed(1)} 次：这类任务在计划阶段就按「需要续期」规划，并预先写明续期条件。`);
    }
    tuiJian.push(`近 30 天累计 ${zongShu} 次超预测：把上述修正写进预测文本的「工具循环/续期」小节，下次预测按修正后的口径给。`);
  }

  return { entries, zongShu, byReason, zhuYaoYuanYin, zhuYaoZhanBi, pingJunLianXu, maxLianXu, pingJunXuCi, tuiJian };
}

/** 生成可写入预测文本的 Markdown 段落（确定性） */
export function yuCeWenBenDuan(an: ChaoYuCeFenXi, at: number = Date.now()): string {
  const ri = new Date(at).toISOString().slice(0, 10);
  const xing = an.zongShu
    ? an.entries.slice(-10).map((e) => `- ${new Date(e.ts).toISOString().slice(0, 16).replace('T', ' ')} · 原因 ${e.reason} · 续期 ${e.xuCi} 次 · 连续超 ${e.lianXuChaoShi} 次`).join('\n')
    : '- （无）';
  return [
    `## 工具循环连续超预测（${ri} 总结更新）`,
    '',
    `近 30 天共 ${an.zongShu} 次；主要撞顶原因：${an.zhuYaoYuanYin || '（无）'}（占 ${Math.round(an.zhuYaoZhanBi * 100)}%）；`,
    `平均连续超 ${an.pingJunLianXu.toFixed(1)} 次（最高 ${an.maxLianXu}）；平均续期 ${an.pingJunXuCi.toFixed(1)} 次。`,
    '',
    '### 预测方法修订（下次预测按此执行）',
    ...an.tuiJian.map((x, i) => `${i + 1}. ${x}`),
    '',
    '### 最近记录',
    xing,
    '',
  ].join('\n');
}
