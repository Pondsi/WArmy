/* R322 声音限频排队（经典脚本；渲染层与单测共用同一实现）。
 * 同音 2 秒内忽略；异音至少间隔 1.7 秒；每次播放后清除队列里所有同音，其余保持先进先出。
 * 只控制开始播放时刻，不改变原有音频通道与权限开关。 */
(() => {
  'use strict';
  const TONG_YIN_MS = 2000;
  const BU_TONG_YIN_MS = 1700;
  const ZUI_DA_DENG_DAI = 64;

  function chuangJian(peiZhi) {
    const pz = peiZhi || {};
    const now = typeof pz.now === 'function' ? pz.now : () => Date.now();
    const setTimer = typeof pz.setTimeout === 'function' ? pz.setTimeout : (fn, ms) => setTimeout(fn, ms);
    const clearTimer = typeof pz.clearTimeout === 'function' ? pz.clearTimeout : (id) => clearTimeout(id);
    const queue = [];
    let lastKind = null;
    let lastAt = -Infinity;
    let timer = null;
    let serial = 0;

    function clear() {
      if (timer != null) {
        try { clearTimer(timer); } catch { /* noop */ }
        timer = null;
      }
    }
    function schedule(delay) {
      if (timer != null) return;
      timer = setTimer(() => {
        timer = null;
        pump();
      }, Math.max(0, delay));
    }
    /** 每次响完一个音：整个等待队列里的同音一次性全部忽略。 */
    function dropSame(kind) {
      for (let i = queue.length - 1; i >= 0; i--) {
        if (queue[i].kind === kind) queue.splice(i, 1);
      }
    }
    function pump() {
      if (timer != null) return;
      while (queue.length) {
        const job = queue[0];
        const t = now();
        if (job.kind === lastKind && t - lastAt < TONG_YIN_MS) {
          dropSame(job.kind);
          continue;
        }
        if (lastKind !== null && t - lastAt < BU_TONG_YIN_MS) {
          schedule(BU_TONG_YIN_MS - (t - lastAt));
          return;
        }
        queue.shift();
        lastKind = job.kind;
        lastAt = t;
        dropSame(job.kind);
        try {
          const out = job.play();
          if (out && typeof out.then === 'function') out.then(() => {}, () => {});
        } catch { /* 实际播放器自行记录失败；调度器不让异常打断队列。 */ }
      }
    }
    function enqueue(kind, play) {
      const k = String(kind || 'complete');
      if (typeof play !== 'function') return { queued: false, deduped: false, dropped: 'invalid' };
      const t = now();
      if (k === lastKind && t - lastAt < TONG_YIN_MS) return { queued: false, deduped: true };
      if (queue.length >= ZUI_DA_DENG_DAI) return { queued: false, deduped: false, dropped: 'queue-full' };
      queue.push({ kind: k, play, id: ++serial, enqueuedAt: t });
      pump();
      return { queued: true, deduped: false };
    }
    return {
      enqueue,
      clear,
      state: () => ({
        pending: queue.length,
        lastKind,
        lastAt: Number.isFinite(lastAt) ? lastAt : null,
        timer: timer != null,
      }),
    };
  }

  const api = { create: chuangJian, TONG_YIN_MS, BU_TONG_YIN_MS, ZUI_DA_DENG_DAI };
  const gen = typeof globalThis !== 'undefined' ? globalThis : (typeof window !== 'undefined' ? window : this);
  gen.WarmyYinXiangDiaoDu = api;
  if (typeof module !== 'undefined' && module.exports) module.exports = api;
})();
