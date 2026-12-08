/**
 * dht —— 最小 Kademlia 风格发现层（UDP）
 *
 * 目标（ADR R7 / 附三.2 / 附五.2 第 3 步）：
 *  - 发布 / 查询 **公钥指纹 → 当前地址**（IP 变了、端口变了，重新宣告即可被查到）；
 *  - 记录**必须签名**（Ed25519，防伪造 / 防篡改 / 防回滚）；
 *  - 记录**内容用群组密钥加密**（AES-256-GCM，无群密钥者读不到内容）；
 *  - 事件驱动：收到他人宣告（store）时立即回调，不需要轮询。
 *
 * 与既有 `LanDiscovery`（内网 UDP 广播，明文 HELLO）的关系：
 *  - `LanDiscovery` 保留用于**同网局域网**兜底（连接阶梯最后一级）；
 *  - 本模块是跨网发现，键空间用 XOR 距离，路由表是 k-bucket。
 *
 * 诚实标注：本实现是**可用最小子集**，不是完整 Kademlia。已实现：
 * PING / FIND_NODE / STORE / GET / 迭代查询（alpha 并行、k 桶、LRU 淘汰）。
 * 未实现：节点超时驱逐的严格收敛、FIND_VALUE 缓存、多跳转发中的节点 ID 校验
 * （自报 ID 不做工作量证明 → 可被 Sybil 攻击；见报告「未做/风险」）。
 *
 * 线格式：单个 UDP 报文一段 JSON（base64url 承载二进制），k=8、alpha=3。
 */
import dgram from 'node:dgram';
import {
  type Zijie,
  b64u,
  mlDsaFromSeed,
  ML_DSA_PUBLIC_KEY_LENGTH,
  fromB64u,
  hmacSha256Hash,
  pinJieZiduan,
  daKai,
  suiJiShiLiuJin,
  fengyin,
  sha256,
  sha256ShiLiuJin,
  signMlDsaLocal,
  zhuanZiJieZu,
  verifyMlDsaLocal,
} from './codec.js';
import {
  type ZhiWenTuiDao,
  type ShenfenGongyingshang,
  type GuifanShenfen,
  warmyZhiWen,
  guiFanShenFen,
  yanZhengDuiDuanQianMing,
} from './identity.js';

export const DHT_PROTOCOL = 'warmy-dht/1';
export const DHT_ID_LENGTH = 32;
export const DEFAULT_K = 8;
export const DEFAULT_ALPHA = 3;
export const DEFAULT_RPC_TIMEOUT_MS = 1500;
/**
 * R337：DHT 节点**防滥用边界**（与 FWArmy 0.8.4 §2.6 同口径）。
 * 没有这些，客户端内嵌节点会成为 UDP 反射放大与存储膨胀的入口。
 */
export const MAX_DGRAM_BYTES = 16 * 1024;
export const PER_IP_RATE_PER_MIN = 60;
export const PER_IP_BURST = 20;
export const STORE_MAX_KEYS = 512;
export const STORE_MAX_BYTES = 4 * 1024 * 1024;
export const SEQ_SEEN_MAX_KEYS = 50_000;
export const GC_INTERVAL_MS = 5 * 60_000;
export const JILU_BANBEN = 1;
/**
 * 记录新鲜度上限（毫秒）：超过这个年龄的记录视为过期，不再接受（store）也不再返回（query）。
 * 为什么必须有：DHT 记录的 ts 是签名覆盖的，若无限期接受，攻击者可以把很久以前的
 * 合法记录当作"当前地址"反复投喂（配合 IP 变化场景会指向错误地址）。
 * 代价：**长期在线的节点必须周期性重新宣告**（见 `AnnounceService.startRefresh()`）。
 * 这与 ADR 附三.2 的「宣告失败即放弃」不冲突 —— 那是"不为失败重试"，
 * 这是"DHT 记录保活"，两件事。
 */
export const DEFAULT_RECORD_TTL_MS = 30 * 60_000;

export interface DhtDiZhi {
  host: string;
  port: number;
}

export interface DhtLianXi extends DhtDiZhi {
  id: Buffer;
  lastSeen: number;
  /** R350④：是否真正通过包（直接 RPC/入站）；第三方转述＝false，find_node 不回未验证条目 */
  verified?: boolean;
  /** 对端身份指纹（若宣告过） */
  zhiWen?: string;
  /** R353（R177n §2.3）：首次入表时刻——未验证条目到期清除的计算基准 */
  addedAt?: number;
}

/** R353（R177n §2.3）：未验证联系人 TTL＝10 分钟；必须 ≤ 记录 TTL（门禁机械不变式）。 */
export const WEI_YAN_ZHENG_LIAN_XI_TTL_MS = 10 * 60_000;

/* ────────────────────────────── 键空间 ────────────────────────────── */

/** 节点 ID 由指纹推出（身份即路由身份） */
export function youZhiWenQuDhtId(zhiWen: string): Buffer {
  return sha256(Buffer.from(`${DHT_PROTOCOL}|node-id|${zhiWen}`, 'utf8'));
}

/** 记录键：由"被宣告者指纹"推出，DHT 上看不到明文指纹 */
export function jiLuJianYouZhiWen(zhiWen: string): string {
  return sha256ShiLiuJin(Buffer.from(`${DHT_PROTOCOL}|record|${zhiWen}`, 'utf8'));
}

export function yihuoJuli(a: Zijie, b: Zijie): Buffer {
  const ba = zhuanZiJieZu(a);
  const bb = zhuanZiJieZu(b);
  const out = Buffer.alloc(Math.min(ba.length, bb.length));
  for (let i = 0; i < out.length; i += 1) out[i] = (ba[i] as number) ^ (bb[i] as number);
  return out;
}

/** common prefix length（0..256），用于 k 桶划分 */
export function gongGongQianZhuiChangDu(a: Zijie, b: Zijie): number {
  const ba = zhuanZiJieZu(a);
  const bb = zhuanZiJieZu(b);
  let wei = 0;
  for (let i = 0; i < Math.min(ba.length, bb.length); i += 1) {
    const x = (ba[i] as number) ^ (bb[i] as number);
    if (x === 0) {
      wei += 8;
      continue;
    }
    for (let bit = 7; bit >= 0; bit -= 1) {
      if ((x >> bit) & 1) return wei + (7 - bit);
    }
  }
  return wei;
}

/* ────────────────────────────── 路由表（k-bucket） ────────────────────────────── */

export class LuyouBiao {
  private buckets = new Map<number, DhtLianXi[]>();

  constructor(
    private readonly selfId: Buffer,
    private readonly k: number = DEFAULT_K,
    /* R353：入表时刻时钟（可注入假时钟供 GC 断言） */
    private readonly now: () => number = () => Date.now()
  ) {}

  get size(): number {
    let n = 0;
    for (const b of this.buckets.values()) n += b.length;
    return n;
  }

  LieBiao(): DhtLianXi[] {
    return [...this.buckets.values()].flat();
  }

  /** 加入/更新；桶满时淘汰最久未见（LRU） */
  add(contact: DhtLianXi): void {
    if (contact.id.equals(this.selfId)) return;
    const suoYin = gongGongQianZhuiChangDu(this.selfId, contact.id);
    let tong = this.buckets.get(suoYin);
    if (!tong) {
      tong = [];
      this.buckets.set(suoYin, tong);
    }
    const cunzai = tong.find((c) => c.id.equals(contact.id));
    if (cunzai) {
      /* R353（R177n §2.1 安全守卫）：已验证条目的地址**只能由直接观察（verified）更新**；
         第三方转述（verified=false）不得改写已验证条目的 host/port，否则被劫持条目仍享可信外观。 */
      if (contact.verified || !cunzai.verified) {
        cunzai.host = contact.host;
        cunzai.port = contact.port;
      }
      /* R350④：验证态只升不降；未验证不得把已验证条目的 lastSeen 冲成 0/旧值。 */
      if (contact.verified) {
        cunzai.verified = true;
        cunzai.lastSeen = contact.lastSeen;
      } else if (!cunzai.verified) {
        cunzai.lastSeen = Math.max(cunzai.lastSeen || 0, contact.lastSeen || 0);
      }
      if (contact.zhiWen) cunzai.zhiWen = contact.zhiWen;
      return;
    }
    if (tong.length >= this.k) {
      tong.sort((a, b) => a.lastSeen - b.lastSeen);
      /* R353（R177n §2.2）：满桶全为已验证时，未验证新条目**不得挤掉活节点**；
         已验证新条目仍正常走 LRU 淘汰（正向功能保留）。 */
      const shou = tong[0];
      if (shou && (shou.lastSeen || 0) > 0 && (contact.lastSeen || 0) === 0) return;
      tong.shift();
    }
    tong.push({ ...contact, addedAt: contact.addedAt || this.now() });
  }

  remove(id: Buffer): void {
    const suoYin = gongGongQianZhuiChangDu(this.selfId, id);
    const tong = this.buckets.get(suoYin);
    if (!tong) return;
    const next = tong.filter((c) => !c.id.equals(id));
    this.buckets.set(suoYin, next);
  }

  /** R350④：按 id 取联系人（learn 合并验证态用） */
  get(id: Buffer): DhtLianXi | undefined {
    const suoYin = gongGongQianZhuiChangDu(this.selfId, id);
    return (this.buckets.get(suoYin) || []).find((c) => c.id.equals(id));
  }

  /** 距离 target 最近的 n 个联系人（含未验证过的） */
  closest(target: Zijie, n = this.k): DhtLianXi[] {
    return this.LieBiao()
      .sort((a, b) => Buffer.compare(yihuoJuli(a.id, target), yihuoJuli(b.id, target)))
      .slice(0, n);
  }
}

/* ────────────────────────────── 记录（签名 + 群密钥加密） ────────────────────────────── */

/** 宣告内容（明文，只有持有群密钥的人能解） */
export interface DuiduanDizhiJilu {
  /** 被宣告者的身份指纹 */
  fp: string;
  /** 当前可达地址（IP 或域名） */
  host: string;
  /** TCP 服务端口 */
  port: number;
  /** 该地址的性质：公网 / 局域网 / 中继 */
  scope: 'public' | 'lan' | 'relay';
  announcedAt: number;
  bieMing?: string;
  extra?: Record<string, unknown>;
}

export interface DhtJiLuFeng {
  v: number;
  /** 记录键 hex */
  k: string;
  /** 序列号（单调递增 → 防回滚） */
  s: number;
  /** 发布时间 */
  t: number;
  /** 签名者指纹（identity 模式 = 真实指纹；pseudonymous 模式 = 假名指纹） */
  sg: string;
  /** 签名者公钥 b64u */
  pk: string;
  /** 加密内容 b64u(iv || ct+tag) */
  sl: string;
  /** 签名 b64u（覆盖 k/s/t/sg/pk/sl） */
  sig: string;
}

export type JiluQianmingMoshi = 'identity' | 'pseudonymous';

/** R411：ML-DSA 不支持种子派生⇒假名密钥每群随机生成并缓存（调用方可注入持久化缓存） */
export interface JiaMingHuanCun {
  get(k: string): { publicKey: Buffer; privateKey: Buffer } | undefined;
  set(k: string, v: { publicKey: Buffer; privateKey: Buffer }): void;
}
const MO_REN_JIA_MING_HUAN_CUN: JiaMingHuanCun = (() => {
  const m = new Map<string, { publicKey: Buffer; privateKey: Buffer }>();
  return { get: (k) => m.get(k), set: (k, v) => { m.set(k, v); } };
})();

export function jiluQianmingJiaoyi(env: DhtJiLuFeng): string {
  return pinJieZiduan([DHT_PROTOCOL, 'RECORD', env.v, env.k, env.s, env.t, env.sg, env.pk, env.sl]);
}

export function jiluAad(env: Pick<DhtJiLuFeng, 'v' | 'k' | 's' | 't' | 'sg' | 'pk'>): Buffer {
  return Buffer.from(pinJieZiduan([DHT_PROTOCOL, 'RECORD-AAD', env.v, env.k, env.s, env.t, env.sg, env.pk]), 'utf8');
}

/**
 * 群组密钥环：允许同时存在多把（轮换期）。
 * **没有密钥就读不到记录内容** —— 这是记录加密的全部意义。
 */
export class QunMiyaoHuan {
  private keys: Buffer[] = [];

  constructor(keys: Array<Zijie> = []) {
    for (const k of keys) this.add(k);
  }

  add(key: Zijie, makeActive = true): void {
    const k = zhuanZiJieZu(key);
    if (k.length !== 32) throw new Error(`群组密钥必须 32 字节（AES-256），实际 ${k.length}`);
    if (makeActive) this.keys.unshift(k);
    else this.keys.push(k);
  }

  /** 当前活跃密钥（新发布用） */
  get jiHuo(): Buffer | null {
    return this.keys[0] ?? null;
  }

  get size(): number {
    return this.keys.length;
  }

  /** 依次尝试所有密钥；全部失败返回 null（无密钥 / 被篡改） */
  tryOpen(env: DhtJiLuFeng): DuiduanDizhiJilu | null {
    for (const key of this.keys) {
      try {
        const chunWenBen = daKai(key, { iv: fromB64u(env.sl).subarray(0, 12), ct: fromB64u(env.sl).subarray(12) }, jiluAad(env));
        const jiLu = JSON.parse(chunWenBen.toString('utf8')) as DuiduanDizhiJilu;
        if (jiLu && typeof jiLu.fp === 'string' && typeof jiLu.host === 'string') return jiLu;
      } catch {
        /* 试下一把 */
      }
    }
    return null;
  }
}

export interface QianMingJiLuXuanXiang2 {
  identity: ShenfenGongyingshang | GuifanShenfen;
  groupKey: Zijie;
  key: string;
  record: DuiduanDizhiJilu;
  seq: number;
  ts?: number;
  signing?: JiluQianmingMoshi;
  pseudonymCache?: JiaMingHuanCun;
}

/** 组装记录信封：内容加密（群密钥）+ 头部签名（身份密钥或假名密钥） */
export async function qianMingJiLuFeng(opts: QianMingJiLuXuanXiang2): Promise<DhtJiLuFeng> {
  const identity = await guiFanShenFen(opts.identity);
  const groupKey = zhuanZiJieZu(opts.groupKey);
  const ts = opts.ts ?? Date.now();
  const mode = opts.signing ?? 'identity';

  let sg: string;
  let pk: Buffer;
  let signKey: Buffer | null = null;
  if (mode === 'pseudonymous') {
    // 假名密钥 = Ed25519(HMAC(群密钥, 'pseudonym|' + 真实指纹))
    // 效果：公共 DHT 上无法把记录关联回真实身份（只有群成员能算出来）
    const seed = hmacSha256Hash(groupKey, Buffer.from(`${DHT_PROTOCOL}|pseudonym|${identity.zhiWen}`, 'utf8'));
    const yiTuiDao = mlDsaFromSeed(seed, opts.pseudonymCache ?? MO_REN_JIA_MING_HUAN_CUN);
    pk = yiTuiDao.publicKey;
    signKey = yiTuiDao.privateKey;
    sg = warmyZhiWen(pk);
  } else {
    pk = identity.publicKey;
    sg = identity.zhiWen;
  }

  const touBu: DhtJiLuFeng = {
    v: JILU_BANBEN,
    k: opts.key,
    s: opts.seq,
    t: ts,
    sg,
    pk: b64u(pk),
    sl: '',
    sig: '',
  };
  const sealed = fengyin(groupKey, Buffer.from(JSON.stringify(opts.record), 'utf8'), jiluAad(touBu));
  touBu.sl = b64u(Buffer.concat([sealed.iv, sealed.ct]));
  const transcript = Buffer.from(jiluQianmingJiaoyi(touBu), 'utf8');
  touBu.sig = b64u(signKey ? signMlDsaLocal(transcript, signKey) : await identity.sign(transcript));
  return touBu;
}

export type JiluJujueYuanyin =
  | 'bad-version'
  | 'key-mismatch'
  | 'signer-mismatch'
  | 'signature-invalid'
  | 'stale-seq'
  | 'decrypt-failed'
  | 'malformed';

export interface YanZhengJiLuJieGuo {
  ok: boolean;
  reason?: JiluJujueYuanyin;
  detail?: string;
  /** 签名者指纹（假名模式下也是假名指纹） */
  signer?: string;
  record?: DuiduanDizhiJilu;
  /** 解不开内容时的信封（签名合法但无密钥） */
  envelope?: DhtJiLuFeng;
}

export interface YanZhengJiLuXuanXiang {
  /** 校验公钥/指纹的推导函数（默认 base32(sha256(pub))） */
  derivation?: ZhiWenTuiDao;
  /** 注入验签实现（可选；假名模式必须传，因为本地只有公钥） */
  verifier?: ((message: Zijie, signature: Zijie, publicKey: Zijie) => Promise<boolean>) | null;
  /** 期望的记录键（防"把别的键的记录塞进来"） */
  expectKey?: string;
  /** 同一键已见最大 seq（防回滚/重放旧记录） */
  lastSeq?: number;
  /** 群组密钥环：无 → 内容读不到，但签名仍可校验 */
  groupKeys?: QunMiyaoHuan | null;
  /** 不接受早于这个时间之前发布的记录（可选，默认与 now 比，容差 10 分钟） */
  tsToleranceMs?: number;
  now?: () => number;
  /** 是否需要成功解密才算通过 */
  requireDecrypt?: boolean;
}

/**
 * 校验记录：版本 → 键 → 签名者 fingerprint↔公钥 → 签名 → seq 回滚 → 解密。
 * 任一步失败都会给出**具体原因**（便于审计与测试断言）。
 */
export async function yanZhengJiLuFeng(
  env: DhtJiLuFeng,
  opts: YanZhengJiLuXuanXiang = {}
): Promise<YanZhengJiLuJieGuo> {
  const now = opts.now ?? (() => Date.now());
  if (!env || typeof env !== 'object') return { ok: false, reason: 'malformed', detail: '信封不是对象' };
  if (env.v !== JILU_BANBEN) return { ok: false, reason: 'bad-version', detail: `版本 ${env.v}` };
  if (typeof env.k !== 'string' || typeof env.sl !== 'string' || typeof env.sig !== 'string') {
    return { ok: false, reason: 'malformed', detail: '缺少必要字段' };
  }
  if (opts.expectKey && env.k !== opts.expectKey) {
    return { ok: false, reason: 'key-mismatch', detail: `记录键 ${env.k} ≠ 期望 ${opts.expectKey}` };
  }
  if (!Number.isSafeInteger(env.s) || env.s <= 0) return { ok: false, reason: 'malformed', detail: `seq 非法：${env.s}` };
  const pk = (() => {
    try {
      return fromB64u(env.pk);
    } catch {
      return null;
    }
  })();
  if (!pk || pk.length !== ML_DSA_PUBLIC_KEY_LENGTH) return { ok: false, reason: 'malformed', detail: '签名公钥长度非法（R411：ML-DSA-65）' };
  const derivation = opts.derivation ?? warmyZhiWen;
  const tuidaoQianmingzhe = derivation(pk);
  if (tuidaoQianmingzhe !== env.sg) {
    return { ok: false, reason: 'signer-mismatch', detail: `签名者指纹 ${env.sg} 与公钥推出 ${tuidaoQianmingzhe} 不符` };
  }
  const transcript = Buffer.from(jiluQianmingJiaoyi(env), 'utf8');
  const sig = fromB64u(env.sig);
  const sigOk = await yanZhengDuiDuanQianMing(
    opts.verifier
      ? {
          normalizedIdentity: true,
          zhiWen: env.sg,
          publicKey: pk,
          sign: async () => {
            throw new Error('verifier-only identity cannot sign');
          },
          verify: opts.verifier,
          enforceLocalMlDsa: true,
          requireInjectedVerify: false,
          selfTested: false,
        }
      : null,
    transcript,
    sig,
    pk
  );
  if (!sigOk.ok) return { ok: false, reason: 'signature-invalid', detail: `签名校验失败（${sigOk.via}）`, signer: env.sg };
  if (typeof opts.lastSeq === 'number' && env.s <= opts.lastSeq) {
    return {
      ok: false,
      reason: 'stale-seq',
      detail: `记录 seq ${env.s} <= 已见 ${opts.lastSeq}（拒绝回滚 / 重放旧地址）`,
      signer: env.sg,
    };
  }
  const rongcha = opts.tsToleranceMs ?? 10 * 60_000;
  if (Math.abs(now() - env.t) > rongcha) {
    return { ok: false, reason: 'malformed', detail: `记录时间戳超出容差：${env.t}`, signer: env.sg };
  }
  const jiLu = opts.groupKeys ? opts.groupKeys.tryOpen(env) : null;
  if (!jiLu) {
    if (opts.requireDecrypt) {
      return { ok: false, reason: 'decrypt-failed', detail: '无群组密钥或内容被篡改，无法解密', signer: env.sg, envelope: env };
    }
    return { ok: true, signer: env.sg, envelope: env };
  }
  return { ok: true, signer: env.sg, record: jiLu, envelope: env };
}

/* ────────────────────────────── 节点 ────────────────────────────── */

export interface DhtShiJian {
  type: 'rpc-sent' | 'rpc-recv' | 'rpc-failed' | 'stored' | 'record-received' | 'error';
  detail?: string;
  peer?: string;
  ts: number;
}

export interface DhtJieDianXuanXiang {
  identity: ShenfenGongyingshang | GuifanShenfen;
  /** 节点别名（人读用；路由身份是 id） */
  nodeId: string;
  /** 覆盖节点 ID（默认由身份指纹推出） */
  id?: Buffer;
  /** 绑定地址，默认 127.0.0.1；组网时用 0.0.0.0 */
  host?: string;
  /** 对外宣告地址；绑定 0.0.0.0 且作为种子/中继时必须给出，否则对端只能学到 127.0.0.1 */
  advertiseHost?: string;
  /** 绑定端口，0 = 随机（测试用） */
  port?: number;
  /** 本机 TCP 服务端口（宣告记录里用） */
  tcpPort?: number;
  k?: number;
  alpha?: number;
  rpcTimeoutMs?: number;
  /** 记录新鲜度上限（默认 30 分钟，见 DEFAULT_RECORD_TTL_MS） */
  recordTtlMs?: number;
  /** 群组密钥环（发布用 jiHuo，读取时逐个尝试） */
  groupKeys?: QunMiyaoHuan;
  /** 记录签名模式（默认 identity；pseudonymous 可隐藏身份） */
  signing?: JiluQianmingMoshi;
  pseudonymCache?: JiaMingHuanCun;
  now?: () => number;
  onEvent?: (e: DhtShiJian) => void;
  /** 收到记录（store RPC 或本机发布）时的回调 —— 事件驱动宣告的入口 */
  onRecord?: (env: DhtJiLuFeng, from: DhtDiZhi | null) => void;
}

interface DengdaiRpc {
  resolve: (v: Record<string, unknown>) => void;
  reject: (e: Error) => void;
  jiShiQi: NodeJS.Timeout;
  replyType: string;
  /** 只接受来自该地址的回包（否则"自己给自己发 RPC"会被误判成回包） */
  target: DhtDiZhi;
}

export class DhtJieDian {
  id: Buffer;
  private socket: dgram.Socket | null = null;
  private table: LuyouBiao;
  private identity!: GuifanShenfen;
  private readonly ready: Promise<void>;
  private readonly k: number;
  private readonly alpha: number;
  private readonly rpcTimeoutMs: number;
  private readonly recordTtlMs: number;
  private readonly now: () => number;
  private bound: DhtDiZhi = { host: '127.0.0.1', port: 0 };
  private tcpPort: number;
  private store = new Map<string, DhtJiLuFeng>();
  private storeBytes = 0;
  private ipRate = new Map<string, { tokens: number; at: number }>();
  private gcTimer: NodeJS.Timeout | null = null;
  private seqSeen = new Map<string, number>();
  private seqLocal = new Map<string, number>();
  private pending = new Map<string, DengdaiRpc>();
  private rpcHandlers = new Map<string, (xiaoXi: Record<string, unknown>, from: DhtLianXi) => Promise<Record<string, unknown> | null>>();
  private watchers = new Map<string, ((env: DhtJiLuFeng, from: DhtDiZhi | null) => void)[]>();
  private readonly stats = {
    rpcSent: 0,
    rpcRecv: 0,
    rpcFailed: 0,
    rpcTimeout: 0,
    nodesLearned: 0,
    storesAccepted: 0,
    storesRejected: 0,
    recordsStored: 0,
    dgramDropped: 0,
    dgramRateLimited: 0,
    storeEvicted: 0,
  };

  constructor(private readonly opts: DhtJieDianXuanXiang) {
    this.k = opts.k ?? DEFAULT_K;
    this.alpha = opts.alpha ?? DEFAULT_ALPHA;
    this.rpcTimeoutMs = opts.rpcTimeoutMs ?? DEFAULT_RPC_TIMEOUT_MS;
    this.recordTtlMs = opts.recordTtlMs ?? DEFAULT_RECORD_TTL_MS;
    this.now = opts.now ?? (() => Date.now());
    this.tcpPort = opts.tcpPort ?? 0;
    this.id = opts.id ?? Buffer.alloc(DHT_ID_LENGTH);
    this.table = new LuyouBiao(this.id, this.k, this.now);
    this.ready = this.init();
    this.ready.catch(() => {});
  }

  private async init(): Promise<void> {
    this.identity = await guiFanShenFen(this.opts.identity);
    if (this.opts.id && this.opts.id.length !== DHT_ID_LENGTH) throw new Error('DhtNode.id 必须 32 字节');
    const tuidaoId = this.opts.id ?? youZhiWenQuDhtId(this.identity.zhiWen);
    this.id = tuidaoId;
    this.table = new LuyouBiao(tuidaoId, this.k, this.now);
  }

  get zhiWen(): string {
    return this.identity.zhiWen;
  }
  get address(): DhtDiZhi {
    return { ...this.bound };
  }
  get listening(): boolean {
    return !!this.socket;
  }
  get contactCount(): number {
    return this.table.size;
  }
  get statsSnapshot(): typeof this.stats {
    return { ...this.stats };
  }
  get groupKeys(): QunMiyaoHuan {
    if (!this.opts.groupKeys) this.opts.groupKeys = new QunMiyaoHuan();
    return this.opts.groupKeys;
  }

  setTcpPort(port: number): void {
    this.tcpPort = port;
  }
  get advertisedTcpPort(): number {
    return this.tcpPort;
  }

  /** 注册自定义 RPC（例如 autonat 式拨回探测） */
  onRpc(type: string, handler: (xiaoXi: Record<string, unknown>, from: DhtLianXi) => Promise<Record<string, unknown> | null>): void {
    this.rpcHandlers.set(type, handler);
  }

  /** 订阅某个记录键（hex）；'*' 订阅全部 —— 事件驱动，无轮询 */
  watch(keyHex: string, cb: (env: DhtJiLuFeng, from: DhtDiZhi | null) => void): () => void {
    const LieBiao = this.watchers.get(keyHex) ?? [];
    LieBiao.push(cb);
    this.watchers.set(keyHex, LieBiao);
    return () => {
      const cur = this.watchers.get(keyHex) ?? [];
      this.watchers.set(
        keyHex,
        cur.filter((f) => f !== cb)
      );
    };
  }

  start(): Promise<DhtDiZhi> {
    return new Promise((resolve, reject) => {
      void this.ready.then(() => {
        const sock = dgram.createSocket({ type: 'udp4', reuseAddr: true });
        this.socket = sock;
        /* R337：5 分钟 GC（删 TTL 过期 + 存储超限淘汰） */
        if (!this.gcTimer) {
          this.gcTimer = setInterval(() => this.gc(), GC_INTERVAL_MS);
          this.gcTimer.unref?.();
        }
        sock.on('error', (e) => {
          this.emit('error', String(e.message ?? e));
          reject(e);
        });
        sock.on('message', (xiaoXi, rinfo) => {
          /* R337：单报文上限 + 每来源 IP 限速（静默丢弃并计数，与 FWArmy 同口径） */
          if (xiaoXi.length > MAX_DGRAM_BYTES) { this.stats.dgramDropped += 1; return; }
          if (!this.ipYunXu(rinfo.address)) { this.stats.dgramRateLimited += 1; return; }
          void this.handleDatagram(xiaoXi, rinfo.address, rinfo.port);
        });
        sock.bind({ port: this.opts.port ?? 0, address: this.opts.host ?? '127.0.0.1' }, () => {
          const a = sock.address();
          this.bound = { host: this.opts.host ?? '127.0.0.1', port: a.port };
          resolve(this.address);
        });
      }, reject);
    });
  }

  stop(): Promise<void> {
    return new Promise((resolve) => {
      for (const p of this.pending.values()) {
        clearTimeout(p.jiShiQi);
        p.reject(new Error('node stopped'));
      }
      this.pending.clear();
      if (this.gcTimer) { clearInterval(this.gcTimer); this.gcTimer = null; }
      if (!this.socket) return resolve();
      const s = this.socket;
      this.socket = null;
      s.close(() => resolve());
    });
  }

  /** 引导：PING + FIND_NODE(self) 播种路由表 */
  async yindao(seeds: DhtDiZhi[]): Promise<{ ok: number; failed: number }> {
    let ok = 0;
    let failed = 0;
    for (const seed of seeds) {
      try {
        await this.ping(seed);
        await this.findNode(seed, this.id);
        ok += 1;
      } catch {
        failed += 1;
      }
    }
    return { ok, failed };
  }

  /* ── 基础 RPC ── */

  private contactOf(from: DhtLianXi): Record<string, unknown> {
    return { id: b64u(from.id), host: from.host, port: from.port };
  }

  contactFromWire(v: unknown): DhtLianXi | null {
    if (typeof v !== 'object' || v === null) return null;
    const o = v as { id?: string; host?: string; port?: number; fp?: string };
    if (typeof o.id !== 'string' || typeof o.port !== 'number') return null;
    let id: Buffer;
    try {
      id = fromB64u(o.id);
    } catch {
      return null;
    }
    if (id.length !== DHT_ID_LENGTH) return null;
    return {
      id,
      host: typeof o.host === 'string' && o.host.length > 0 ? o.host : '',
      port: o.port,
      /* R350④（回应 R177l §6.1）：从回包解析的联系人**未验证**，lastSeen 不盖当前时间（0＝未知）；
         只有真正通过包的对方才在 learn(zhiJie=true) 里盖 now。 */
      lastSeen: 0,
      verified: false,
      zhiWen: typeof o.fp === 'string' ? o.fp : undefined,
    };
  }

  /** 发送一条 RPC 并等待回复（单次，超时即失败；**不重试**） */
  async call(addr: DhtDiZhi, xiaoXi: Record<string, unknown>, replyType: string, timeoutMs = this.rpcTimeoutMs): Promise<Record<string, unknown>> {
    if (!this.socket) throw new Error('DhtNode 未启动');
    const rid = suiJiShiLiuJin(6);
    const payload = Buffer.from(JSON.stringify({ ...xiaoXi, id: b64u(this.id), rid, reply: replyType }), 'utf8');
    this.stats.rpcSent += 1;
    return new Promise<Record<string, unknown>>((resolve, reject) => {
      const jiShiQi = setTimeout(() => {
        this.pending.delete(rid);
        this.stats.rpcFailed += 1;
        this.stats.rpcTimeout += 1;
        this.emit('rpc-failed', `${replyType} → ${addr.host}:${addr.port} 超时`);
        reject(new Error(`RPC ${replyType} 超时`));
      }, timeoutMs);
      this.pending.set(rid, { resolve, reject, jiShiQi, replyType, target: { host: addr.host, port: addr.port } });
      try {
        this.socket!.send(payload, addr.port, addr.host);
      } catch (e) {
        clearTimeout(jiShiQi);
        this.pending.delete(rid);
        this.stats.rpcFailed += 1;
        reject(e as Error);
      }
    }).finally(() => {
      this.emit('rpc-sent', `${replyType} → ${addr.host}:${addr.port}`);
    });
  }

  async ping(addr: DhtDiZhi): Promise<DhtLianXi | null> {
    const res = await this.call(addr, { t: 'ping' }, 'pong');
    const from = this.contactFromWire(res['from']);
    if (from) this.learn(from, addr, true);
    return from;
  }

  async findNode(addr: DhtDiZhi, target: Buffer): Promise<DhtLianXi[]> {
    const res = await this.call(addr, { t: 'find_node', target: b64u(target) }, 'nodes');
    const out: DhtLianXi[] = [];
    const shuZu = Array.isArray(res['nodes']) ? (res['nodes'] as unknown[]) : [];
    for (const n of shuZu) {
      const c = this.contactFromWire(n);
      if (c) {
        out.push(c);
        this.learn(c, addr, false);
      }
    }
    return out;
  }

  /**
   * 学一条联系人。R348③（回应 R177i §5 的自查请求）：
   *  · `zhiJie=true`＝这条就是**刚跟我们通过包的对方**（ping/pong、入站 RPC）⇒ 以**观察到的源地址**为准。
   *    原写法让自报 host/port 压过观察值，任何对端都能把任意地址（例如 `171.113.250.40:445`
   *    这类非 DHT 端口）塞进我们的路由表，再经我们的 find_node 回包散播出去。
   *  · `zhiJie=false`＝find_node 回来的**第三方**联系人 ⇒ 只有自报地址可用；
   *    缺 host/port 就**丢弃**，绝不拿「回答我们的那个节点」的地址去补（会把回答者地址错记到第三方头上）。
   *  · 不学自己的绑定地址：本机地址进表只会让扇出打回自己，白等一轮 RPC 超时。
   */
  private learn(contact: DhtLianXi, observedAddr: DhtDiZhi, zhiJie = false): void {
    const host = zhiJie ? observedAddr.host : (contact.host && contact.host !== '0.0.0.0' ? contact.host : '');
    const port = zhiJie ? observedAddr.port : contact.port;
    if (!host || !port) return;
    if (port === this.bound.port && (this.bound.host === '0.0.0.0' || host === this.bound.host)) return;
    const before = this.table.size;
    /* R350④：直接通过包的对方⇒verified＋lastSeen=now；第三方转述⇒保持 unverified，
       lastSeen 沿用对方自报（缺省 0），**不盖当前时间**；已验证条目不被第三方降级。 */
    const jiu = this.table.get(contact.id);
    /* R356（R177p §2/§3）：verified 两义分离——
       ① 存储态 mergedVerified（可合并）只用于算 lastSeen；
       ② 入站态 zhiJie（本次是否直接观察）传给 add() 作地址守卫判据。
       旧写法把合并态传下去⇒老条目已验证时守卫恒真⇒转述可改写已验证地址（跨实现真 UDP 实证）。 */
    const mergedVerified = zhiJie || !!(jiu && jiu.verified);
    const lastSeen = zhiJie ? this.now() : (mergedVerified && jiu ? jiu.lastSeen : (contact.lastSeen || 0));
    this.table.add({ ...contact, host, port, verified: zhiJie, lastSeen, addedAt: (jiu && jiu.addedAt) || this.now() });
    if (this.table.size > before) this.stats.nodesLearned += 1;
  }

  /** 迭代 FIND_NODE（alpha 并行，非阻塞收敛）。R348③：`limit` 可调——发布/查询要拿比 k 更多的候选，
   *  因为路由表里可能混着「XOR 更近但已死」的第三方残留条目，只取 k 个会全落在死条目上。 */
  async iterativeLookup(target: Buffer, maxRpc = 48, limit = this.k): Promise<DhtLianXi[]> {
    const shortlist = new Map<string, DhtLianXi>();
    const yiChaXun = new Set<string>();
    for (const c of this.table.closest(target, this.k)) shortlist.set(b64u(c.id), c);
    let rpcJishu = 0;

    for (;;) {
      const candidates = [...shortlist.values()]
        .filter((c) => !yiChaXun.has(b64u(c.id)))
        .sort((a, b) => Buffer.compare(yihuoJuli(a.id, target), yihuoJuli(b.id, target)))
        .slice(0, this.alpha);
      if (candidates.length === 0 || rpcJishu >= maxRpc) break;
      const results = await Promise.all(
        candidates.map(async (c) => {
          yiChaXun.add(b64u(c.id));
          rpcJishu += 1;
          try {
            return await this.findNode({ host: c.host, port: c.port }, target);
          } catch {
            this.table.remove(c.id);
            return [] as DhtLianXi[];
          }
        })
      );
      for (const LieBiao of results) {
        for (const c of LieBiao) {
          const key = b64u(c.id);
          if (!shortlist.has(key)) shortlist.set(key, c);
        }
      }
    }
    return [...shortlist.values()]
      .sort((a, b) => Buffer.compare(yihuoJuli(a.id, target), yihuoJuli(b.id, target)))
      .slice(0, limit);
  }

  /* ── 发布 / 查询 ── */

  /** 本地已有的记录（含自己发布的） */
  localRecord(keyHex: string): DhtJiLuFeng | null {
    return this.store.get(keyHex) ?? null;
  }

  seenSeq(keyHex: string): number {
    return this.seqSeen.get(keyHex) ?? 0;
  }

  /** 本端下一序列号（严格递增：本地计数与已见最大值的较大者 + 1） */
  nextSeq(keyHex: string, seenFromNetwork = this.seenSeq(keyHex)): number {
    const local = this.seqLocal.get(keyHex) ?? 0;
    const next = Math.max(local, seenFromNetwork, this.seqSeen.get(keyHex) ?? 0) + 1;
    this.seqLocal.set(keyHex, next);
    return next;
  }

  /** 发布：内容加密 + 签名 → 本机存一份 → PUT 给距离最近的 k 个节点 */
  async publish(args: { zhiWen: string; record?: DuiduanDizhiJilu; seq?: number; signing?: JiluQianmingMoshi }): Promise<{
    key: string;
    seq: number;
    storedOn: DhtDiZhi[];
    envelope: DhtJiLuFeng;
  }> {
    await this.ready;
    const key = jiLuJianYouZhiWen(args.zhiWen);
    const groupKey = this.groupKeys.jiHuo;
    if (!groupKey) throw new Error('发布记录需要群组密钥（groupKeys.jiHuo）');
    const record: DuiduanDizhiJilu =
      args.record ??
      ({
        fp: args.zhiWen,
        host: this.opts.advertiseHost?.trim() || (this.bound.host === '0.0.0.0' ? '127.0.0.1' : this.bound.host),
        port: this.tcpPort,
        scope: 'lan',
        announcedAt: this.now(),
        bieMing: this.opts.nodeId,
      } satisfies DuiduanDizhiJilu);
    const seq = args.seq ?? this.nextSeq(key);
    const env = await qianMingJiLuFeng({
      identity: this.identity,
      groupKey,
      key,
      record,
      seq,
      ts: this.now(),
      signing: args.signing ?? this.opts.signing ?? 'identity',
    });
    this.acceptRecord(env, null);

    const target = youZhiWenQuDhtId(args.zhiWen);
    const closest = (await this.iterativeLookup(target, 48, this.k * 2)).filter((c) => !c.id.equals(this.id));
    const storedOn: DhtDiZhi[] = [];
    /* R348③：按距离顺序试到**凑满 k 个成功**为止（上限 2k）。
       原来只试最近 k 个：对端 find_node 回包里的残留死条目若 XOR 更近，存储就全超时、storedOn 空。 */
    for (const c of closest) {
      if (storedOn.length >= this.k) break;
      try {
        await this.call({ host: c.host, port: c.port }, { t: 'store', key, env }, 'stored');
        storedOn.push({ host: c.host, port: c.port });
      } catch {
        this.table.remove(c.id);
      }
    }
    this.emit('record-received', `本机发布 ${key.slice(0, 12)} seq=${seq}`);
    return { key, seq, storedOn, envelope: env };
  }

  /**
   * 查询：迭代查询最近的 k 个节点 → GET → 逐个验签/解密，返回 seq 最高的合法记录。
   * `attempts` 记录每个候选的结果（含失败原因），便于排障（ADR A7）。
   */
  async query(
    zhiWen: string,
    opts: { requireDecrypt?: boolean } = {}
  ): Promise<{
    ok: boolean;
    key: string;
    record?: DuiduanDizhiJilu;
    envelope?: DhtJiLuFeng;
    signer?: string;
    from?: DhtDiZhi;
    attempts: { addr: DhtDiZhi; status: 'ok' | 'empty' | 'reject' | 'rpc-failed'; reason?: string; seq?: number }[];
    rejected: { addr: DhtDiZhi; reason: string; detail?: string }[];
  }> {
    await this.ready;
    const key = jiLuJianYouZhiWen(zhiWen);
    const attempts: { addr: DhtDiZhi; status: 'ok' | 'empty' | 'reject' | 'rpc-failed'; reason?: string; seq?: number }[] = [];
    const rejected: { addr: DhtDiZhi; reason: string; detail?: string }[] = [];
    const target = youZhiWenQuDhtId(zhiWen);
    const candidates = await this.iterativeLookup(target, 48, this.k * 2);
    const zuiJia = { env: null as DhtJiLuFeng | null, record: undefined as DuiduanDizhiJilu | undefined, signer: undefined as string | undefined, from: undefined as DhtDiZhi | undefined, seq: 0 };

    const kaoLv = async (env: DhtJiLuFeng, addr: DhtDiZhi): Promise<void> => {
      const result = await yanZhengJiLuFeng(env, {
        expectKey: key,
        groupKeys: this.groupKeys,
        requireDecrypt: opts.requireDecrypt ?? true,
        now: this.now,
      });
      if (!result.ok) {
        attempts.push({ addr, status: 'reject', reason: result.reason });
        rejected.push({ addr, reason: result.reason ?? 'unknown', detail: result.detail });
        return;
      }
      /**
       * R337：两条**完整性校验**（与 FWArmy 0.8.4 §2.5 逐条对齐，**不可关闭**）。
       *
       * 为什么必须有：公开发现群密钥 `sha256('warmy-public-discovery/1')` 是**公开的**，
       * 任何人都能加密内容 ⇒ 攻击者可以造出一条「记录键正确、签名正确（用自己密钥）、
       * 但 record.fp 指向别人」的记录，仅靠 expectKey + 验签**挡不住**。
       *
       * ① `record.fp` 必须等于查询指纹（否则 `record-target-mismatch`）；
       * ② `extra.kind === 'fwarmy-client-locator'` 时 `extra.relayFingerprint` 必须等于签名者
       *    指纹 `env.sg`（否则 `record-signer-mismatch`）—— 挡住「A 站谎称 B 在我这」。
       *
       * 两侧判定必须一致，否则会出现「客户端显示能连、中继拒绝转发」的分裂行为。
       */
      if (result.record) {
        if (result.record.fp !== zhiWen) {
          attempts.push({ addr, status: 'reject', reason: 'record-target-mismatch' });
          rejected.push({ addr, reason: 'record-target-mismatch', detail: `record.fp ${result.record.fp} ≠ 查询指纹 ${zhiWen}` });
          return;
        }
        const extra = result.record.extra as { kind?: unknown; relayFingerprint?: unknown } | undefined;
        if (extra && extra.kind === 'fwarmy-client-locator' && String(extra.relayFingerprint ?? '') !== env.sg) {
          attempts.push({ addr, status: 'reject', reason: 'record-signer-mismatch' });
          rejected.push({ addr, reason: 'record-signer-mismatch', detail: `locator relayFingerprint ${String(extra.relayFingerprint ?? '')} ≠ 签名者 ${env.sg}` });
          return;
        }
      }
      if (env.s > zuiJia.seq) {
        zuiJia.env = env;
        zuiJia.record = result.record;
        zuiJia.signer = result.signer;
        zuiJia.from = addr;
        zuiJia.seq = env.s;
      }
      attempts.push({ addr, status: 'ok', seq: env.s });
    };

    // 本机副本先算候选
    const local = this.store.get(key);
    if (local) await kaoLv(local, { host: this.bound.host, port: this.bound.port });

    for (const c of candidates) {
      const addr = { host: c.host, port: c.port };
      if (c.id.equals(this.id)) continue;
      try {
        const res = await this.call(addr, { t: 'get', key }, 'found');
        const envs = Array.isArray(res['envs']) ? (res['envs'] as DhtJiLuFeng[]) : [];
        if (envs.length === 0) {
          attempts.push({ addr, status: 'empty' });
          continue;
        }
        for (const env of envs) await kaoLv(env, addr);
      } catch (e) {
        attempts.push({ addr, status: 'rpc-failed', reason: String((e as Error).message ?? e) });
        this.table.remove(c.id);
      }
    }

    if (!zuiJia.env) return { ok: false, key, attempts, rejected };
    this.learnSeen(key, zuiJia.seq);
    return { ok: true, key, record: zuiJia.record, envelope: zuiJia.env, signer: zuiJia.signer, from: zuiJia.from, attempts, rejected };
  }

  private learnSeen(keyHex: string, seq: number): void {
    const cur = this.seqSeen.get(keyHex) ?? 0;
    if (seq > cur) this.seqSeen.set(keyHex, seq);
    /* R337：seq 已见表上限（LRU：Map 保持插入序，删最旧） */
    while (this.seqSeen.size > SEQ_SEEN_MAX_KEYS) {
      const oldest = this.seqSeen.keys().next().value as string | undefined;
      if (oldest === undefined) break;
      this.seqSeen.delete(oldest);
    }
  }

  /** R337：每来源 IP 令牌桶（60 次/分、突发 20）。超限返回 false（调用方静默丢弃并计数）。 */
  private ipYunXu(ip: string): boolean {
    const now = this.now();
    const key = String(ip || '');
    let b = this.ipRate.get(key);
    if (!b) { b = { tokens: PER_IP_BURST, at: now }; this.ipRate.set(key, b); }
    const elapsedMin = Math.max(0, (now - b.at) / 60_000);
    b.tokens = Math.min(PER_IP_BURST, b.tokens + elapsedMin * PER_IP_RATE_PER_MIN);
    b.at = now;
    if (b.tokens < 1) return false;
    b.tokens -= 1;
    /* 桶表本身也要有界：超过 4096 个来源时删最旧 */
    if (this.ipRate.size > 4096) {
      const oldest = this.ipRate.keys().next().value as string | undefined;
      if (oldest !== undefined && oldest !== key) this.ipRate.delete(oldest);
    }
    return true;
  }

  private envBytes(env: DhtJiLuFeng): number {
    try { return Buffer.byteLength(JSON.stringify(env), 'utf8'); } catch { return 0; }
  }

  /** R337：存储条数/字节上限 + LRU 淘汰（按 env.t 最旧优先）。可指定更紧的目标以便为新记录腾位。 */
  private trimStore(maxKeys = STORE_MAX_KEYS, maxBytes = STORE_MAX_BYTES): void {
    while (this.store.size > maxKeys || this.storeBytes > maxBytes) {
      let oldestK: string | undefined;
      let oldestT = Infinity;
      for (const [k, env] of this.store) { if (env.t < oldestT) { oldestT = env.t; oldestK = k; } }
      if (oldestK === undefined) break;
      const env = this.store.get(oldestK);
      this.store.delete(oldestK);
      if (env) this.storeBytes -= this.envBytes(env);
      this.stats.storeEvicted += 1;
    }
    if (this.storeBytes < 0) this.storeBytes = 0;
  }

  /** R337：5 分钟 GC —— 删 TTL 过期记录 + 存储超限淘汰。
   *  R353（R177n §2.3）：同时清**未验证联系人**（入表超 10 分钟）；已验证不受此限。 */
  private gc(): void {
    const now = this.now();
    for (const [k, env] of [...this.store.entries()]) {
      if (now - env.t > this.recordTtlMs) {
        this.store.delete(k);
        this.storeBytes -= this.envBytes(env);
        this.stats.storeEvicted += 1;
      }
    }
    for (const c of this.table.LieBiao()) {
      if (c.verified || (c.lastSeen || 0) > 0) continue;
      if (now - (c.addedAt || now) > WEI_YAN_ZHENG_LIAN_XI_TTL_MS) this.table.remove(c.id);
    }
    this.trimStore();
  }

  /** 接受一条记录（来自网络或本机）：验签 + 防回滚，然后回调订阅者 */
  acceptRecord(env: DhtJiLuFeng, from: DhtDiZhi | null): { accepted: boolean; reason?: string } {
    const yiKanDao = this.seqSeen.get(env.k) ?? 0;
    if (env.s <= yiKanDao) {
      this.stats.storesRejected += 1;
      return { accepted: false, reason: `stale-seq（${env.s} <= ${yiKanDao}）` };
    }
    /* R337：存储条数/字节上限（与 FWArmy 同口径）；超限先 LRU 淘汰，仍放不下则拒绝 */
    const bytes = this.envBytes(env);
    const jiu = this.store.get(env.k);
    if (jiu) this.storeBytes -= this.envBytes(jiu);
    const chaoTiao = () => (this.store.size >= STORE_MAX_KEYS && !this.store.has(env.k)) || this.storeBytes + bytes > STORE_MAX_BYTES;
    if (chaoTiao()) {
      /* 新键要先腾出一个位置；字节上限也要给新记录留出空间 */
      this.trimStore(STORE_MAX_KEYS - (this.store.has(env.k) ? 0 : 1), Math.max(0, STORE_MAX_BYTES - bytes));
      if (chaoTiao()) {
        if (jiu) this.storeBytes += this.envBytes(jiu);
        this.stats.storesRejected += 1;
        return { accepted: false, reason: this.storeBytes + bytes > STORE_MAX_BYTES ? 'store-bytes-exceeded' : 'store-full' };
      }
    }
    this.store.set(env.k, env);
    this.storeBytes += bytes;
    this.learnSeen(env.k, env.s);
    if (env.s > (this.seqLocal.get(env.k) ?? 0)) this.seqLocal.set(env.k, env.s);
    this.stats.storesAccepted += 1;
    this.stats.recordsStored += 1;
    this.notifyWatchers(env, from);
    this.opts.onRecord?.(env, from);
    return { accepted: true };
  }

  private notifyWatchers(env: DhtJiLuFeng, from: DhtDiZhi | null): void {
    for (const [key, LieBiao] of this.watchers) {
      if (key !== '*' && key !== env.k) continue;
      for (const cb of LieBiao) {
        try {
          cb(env, from);
        } catch {
          /* 订阅者异常不影响节点 */
        }
      }
    }
  }

  /* ── 收包处理 ── */

  private async handleDatagram(raw: Buffer, host: string, port: number): Promise<void> {
    let xiaoXi: Record<string, unknown>;
    try {
      xiaoXi = JSON.parse(raw.toString('utf8')) as Record<string, unknown>;
    } catch {
      return;
    }
    this.stats.rpcRecv += 1;
    const t = typeof xiaoXi['t'] === 'string' ? xiaoXi['t'] : '';
    const rid = typeof xiaoXi['rid'] === 'string' ? xiaoXi['rid'] : '';
    const sender = this.contactFromWire({ id: xiaoXi['id'], host, port });
    if (sender) this.learn(sender, { host, port }, true);

    // 0) 这是我发出的某条 RPC 的回包？直接结算，不再当请求处理
    //    判别依据（三重）：带 rid + 目标地址匹配 + **不是请求**（请求必带 reply 字段）
    //    这样"给本机自己发 RPC"不会被误判成回包。
    const p = rid ? this.pending.get(rid) : undefined;
    const shiFouQingQiu = Object.prototype.hasOwnProperty.call(xiaoXi, 'reply');
    if (
      rid &&
      p &&
      !shiFouQingQiu &&
      (xiaoXi['t'] === p.replyType || xiaoXi['t'] === 'error') &&
      p.target.host === host &&
      p.target.port === port
    ) {
      this.resolvePending(rid, xiaoXi);
      return;
    }

    // 1) 应用层自定义 RPC
    const handler = this.rpcHandlers.get(t);
    if (handler && sender) {
      const result = await handler(xiaoXi, { ...sender, host, port });
      if (result) {
        const replyType = typeof xiaoXi['reply'] === 'string' ? xiaoXi['reply'] : 'resp';
        const payload = Buffer.from(JSON.stringify({ t: replyType, rid, id: b64u(this.id), ...result }), 'utf8');
        this.socket?.send(payload, port, host);
      }
      return;
    }

    // 2) 内置 RPC
    switch (t) {
      case 'ping':
        this.reply(port, host, rid, 'pong', { from: this.selfWireContact() });
        return;
      case 'find_node': {
        const target = typeof xiaoXi['target'] === 'string' ? fromB64u(xiaoXi['target']) : this.id;
        /* R350④（回应 R177l §6.2）：find_node **只回验证过的节点**（＋自己），
           未验证的第三方转述不再散播，断掉污染循环。 */
        const nodes = this.table.closest(target, this.k * 3).filter((c) => c.verified).slice(0, this.k).map((c) => this.contactOf(c));
        if (!nodes.some((n) => (n as { id: string }).id === b64u(this.id))) nodes.push(this.selfWireContact());
        this.reply(port, host, rid, 'nodes', { nodes: nodes.slice(0, this.k) });
        return;
      }
      case 'store': {
        const env = xiaoXi['env'] as DhtJiLuFeng | undefined;
        if (!env || typeof env !== 'object') {
          this.reply(port, host, rid, 'error', { reason: 'malformed' });
          return;
        }
        const yiYanZheng = await yanZhengJiLuFeng(env, {
          expectKey: typeof xiaoXi['key'] === 'string' ? (xiaoXi['key'] as string) : undefined,
          groupKeys: null, // 存储方无需群密钥：只验签，不解密（守得住内容机密性）
          requireDecrypt: false,
          now: this.now,
        });
        if (!yiYanZheng.ok) {
          this.stats.storesRejected += 1;
          this.emit('error', `拒绝记录：${yiYanZheng.reason} ${yiYanZheng.detail ?? ''}`);
          this.reply(port, host, rid, 'error', { reason: yiYanZheng.reason });
          return;
        }
        const leiJi = this.acceptRecord(env, { host, port });
        if (!leiJi.accepted) {
          this.reply(port, host, rid, 'error', { reason: leiJi.reason });
          return;
        }
        this.emit('stored', `接受 ${env.k.slice(0, 12)} seq=${env.s}`);
        this.reply(port, host, rid, 'stored', { key: env.k });
        return;
      }
      case 'get': {
        const key = typeof xiaoXi['key'] === 'string' ? xiaoXi['key'] : '';
        const env = this.store.get(key);
        this.reply(port, host, rid, 'found', { key, envs: env ? [env] : [] });
        return;
      }
      default:
        if (rid) this.reply(port, host, rid, 'error', { reason: `unknown-rpc:${t}` });
        return;
    }
  }

  private selfWireContact(): Record<string, unknown> {
    // 绑定 0.0.0.0 时本机不知道对外地址；种子/中继必须显式给出 advertiseHost，
    // 否则对端只会学到 127.0.0.1，引导回来的 RPC 全部打空。
    const host = this.opts.advertiseHost?.trim() || (this.bound.host === '0.0.0.0' ? '127.0.0.1' : this.bound.host);
    return { id: b64u(this.id), host, port: this.bound.port, fp: this.identity.zhiWen };
  }

  private reply(port: number, host: string, rid: string, type: string, ti: Record<string, unknown>): void {
    if (!rid) return;
    try {
      this.socket?.send(Buffer.from(JSON.stringify({ t: type, rid, id: b64u(this.id), ...ti }), 'utf8'), port, host);
    } catch {
      /* ignore */
    }
  }

  private emit(type: DhtShiJian['type'], detail?: string, peer?: string): void {
    this.opts.onEvent?.({ type, detail, peer, ts: this.now() });
  }

  /** 处理一条已收到的 RPC 回包（由 socket 主循环调用；此处供测试直接注入） */
  resolvePending(rid: string, reply: Record<string, unknown>): void {
    const p = this.pending.get(rid);
    if (!p) return;
    clearTimeout(p.jiShiQi);
    this.pending.delete(rid);
    if (reply['t'] === 'error') {
      p.reject(new Error(`RPC ${p.replyType} 被拒绝：${JSON.stringify(reply)}`));
      return;
    }
    p.resolve(reply);
  }

  /** 通用：把一条原始报文喂给节点（测试 / 自定义传输用） */
  async feedDatagram(raw: Zijie, host: string, port: number): Promise<void> {
    await this.handleDatagram(zhuanZiJieZu(raw), host, port);
  }
}

/* ────────────────────────────── 便捷函数 ────────────────────────────── */

/** 判断记录里的地址是否与本地地址相同（用于"地址变了要重新宣告"判定） */
export function tongYiDiZhi(a: DhtDiZhi, b: DhtDiZhi): boolean {
  return a.host === b.host && a.port === b.port;
}
