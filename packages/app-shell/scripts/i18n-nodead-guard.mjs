/** R369：i18n 写盘后"无死键"常设守卫（答 FWArmy R177aa §4 复发缺口）。
 *  用法：写盘前 snapshotI18n(i18nDir) 留备份；写盘后 assertNoDeadKeys(i18nDir, backup, root)。
 *  重跑死键审计，deadCount!=0 ⇒ 回滚备份并非零退出（防维护脚本把 R367 删掉的死键写回来）。 */
import fs from 'node:fs';
import path from 'node:path';
import { spawnSync } from 'node:child_process';
export function snapshotI18n(i18nDir) {
  const m = {};
  for (const f of fs.readdirSync(i18nDir)) if (f.endsWith('.json')) m[f] = fs.readFileSync(path.join(i18nDir, f), 'utf8');
  return m;
}
export function assertNoDeadKeys(i18nDir, backup, root) {
  const jsonPath = path.join(root, 'dev/r353/dead-key-audit-r364.json');
  const rollback = () => {
    for (const [f, content] of Object.entries(backup)) fs.writeFileSync(path.join(i18nDir, f), content);
    /* R371（答 R177ac §1.4）：回滚顺带删除写盘阶段新建的 .json（快照中不存在者），避免新文件残留 */
    for (const f of fs.readdirSync(i18nDir)) if (f.endsWith('.json') && !(f in backup)) fs.rmSync(path.join(i18nDir, f), { force: true });
  };
  /* R370（答 R177ab §2）：fail-closed——先删旧产物杜绝读上一轮结论；审计必须真跑成；产物必须可解析且合法非负；读不到/跑不成＝回滚＋非零，不放行 */
  fs.rmSync(jsonPath, { force: true });
  const r = spawnSync(process.execPath, [path.join(root, 'dev/r353/audit-dead-keys-r364.mjs')], { cwd: root, encoding: 'utf8', maxBuffer: 64 * 1024 * 1024 });
  if (r.error || r.status !== 0) { rollback(); console.error('I18N_GUARD_AUDIT_FAILED status=' + r.status + ' err=' + String(r.error || '').slice(0, 120) + ' → 回滚并非零退出'); process.exit(1); }
  let dead;
  try { dead = JSON.parse(fs.readFileSync(jsonPath, 'utf8')).deadCount; } catch { rollback(); console.error('I18N_GUARD_ARTIFACT_UNREADABLE → 回滚并非零退出'); process.exit(1); }
  if (typeof dead !== 'number' || !Number.isFinite(dead) || dead < 0) { rollback(); console.error('I18N_GUARD_ARTIFACT_INVALID dead=' + dead + ' → 回滚并非零退出'); process.exit(1); }
  if (dead > 0) {
    rollback();
    console.error(`I18N_DEAD_KEYS_REGRESSED dead=${dead} → 已回滚写盘前备份，非零退出`);
    process.exit(1);
  }
  console.log(`I18N_NODEAD_GUARD_OK dead=${dead}`);
}
/** R367 死键清单（供维护脚本跳过已废止键，防写回）。R370：读不到即非零退出（空集兜底＝关掉防护） */
export function deprecatedKeys(root) {
  const p = path.join(root, 'dev/r353/dead-key-deletion-r367.json');
  let j;
  try { j = JSON.parse(fs.readFileSync(p, 'utf8')); } catch { console.error('I18N_DEPRECATED_MANIFEST_UNREADABLE ' + p + ' → 非零退出（不返回空集兜底）'); process.exit(1); }
  if (!Array.isArray(j.deletedKeys)) { console.error('I18N_DEPRECATED_MANIFEST_INVALID → 非零退出'); process.exit(1); }
  return new Set(j.deletedKeys);
}