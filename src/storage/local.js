// LocalStorage 래퍼 — 설계 §2.5. 키 접두사 'yuha.', 스키마 버전, 백업, 오류는 던지지 않고 돌려준다.
// iPad 사파리: 개인정보 보호 모드·저장소 막힘이면 접근 자체가 예외 → 'unavailable'.

export const SCHEMA_VERSION = 2; // 2: 하루 기록 'days' 추가(2026-12-27). 옛 내용은 그대로 읽힌다
const PREFIX = 'yuha.'; // 시험 모드(?sandbox=1)는 'yuha-test.' — 진짜 기록과 섞이지 않게

export function createLocalStore(backend = globalThis.localStorage, { now = () => Date.now(), prefix = PREFIX } = {}) {
  const k = key => prefix + key;

  function rawGet(key) {
    try { return backend.getItem(k(key)); } catch { return null; }
  }

  function parse(text) {
    if (text == null) return { ok: false };
    try { return { ok: true, value: JSON.parse(text) }; } catch { return { ok: false, broken: true }; }
  }

  function get(key, fallback = null) {
    const main = parse(rawGet(key));
    if (main.ok) return main.value;
    if (main.broken) {
      const bak = parse(rawGet(`${key}.bak`));
      if (bak.ok) return bak.value;
    }
    return fallback;
  }

  function set(key, value, { backup = false } = {}) {
    try {
      if (backup) {
        const prev = rawGet(key);
        if (prev != null && parse(prev).ok) backend.setItem(k(`${key}.bak`), prev);
      }
      backend.setItem(k(key), JSON.stringify(value));
      return { ok: true };
    } catch (e) {
      const quota = e?.name === 'QuotaExceededError' || /quota/i.test(e?.message ?? '');
      return { ok: false, error: quota ? 'quota' : 'unavailable' };
    }
  }

  function remove(key) {
    try { backend.removeItem(k(key)); } catch { /* 무시 */ }
  }

  // 처음 열 때 스키마 버전 기록 (나중에 버전이 오르면 여기서 마이그레이션)
  const meta = get('meta');
  if (!meta) set('meta', { schemaVersion: SCHEMA_VERSION, createdAt: now() });

  return { get, set, remove };
}
