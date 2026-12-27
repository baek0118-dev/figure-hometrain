// 맞추기 — 받기 → 합치기 → 달라진 것만 올리기. docs/plans/2026-12-27-family-sync-plan.md 4
// 기기 기록이 원본이라 실패해도 잃는 것이 없다. 다음 번에 다시 맞춘다.
import { stableJson } from '../domain/merge.js';

const STATE = 'sync.state'; // { at: 다음 받기 기준, docs: { [문서]: [rev, 내용 지문] } }
const CHUNK = 200;
const TRIES = 3;
const FULL_REST_MS = 30 * 60000; // 저장 공간이 부족하면 매번 전부 다시 받으므로 저절로는 이만큼 쉼

// 내용 지문(cyrb53) — 기록을 두 벌 저장하지 않고 '올린 뒤 바뀌었나'만 안다
function print(text) {
  let a = 0xdeadbeef, b = 0x41c6ce57;
  for (let i = 0; i < text.length; i++) {
    const c = text.charCodeAt(i);
    a = Math.imul(a ^ c, 2654435761);
    b = Math.imul(b ^ c, 1597334677);
  }
  a = Math.imul(a ^ (a >>> 16), 2246822507) ^ Math.imul(b ^ (b >>> 13), 3266489909);
  b = Math.imul(b ^ (b >>> 16), 2246822507) ^ Math.imul(a ^ (a >>> 13), 3266489909);
  return (4294967296 * (2097151 & b) + (a >>> 0)).toString(36);
}

function toDocs({ sessions, days, shared }) {
  const out = sessions.map(s => [`s_${s.id}`, s]).concat(Object.entries(days).map(([d, v]) => [`d_${d}`, v]));
  if (Object.keys(shared).length) out.push(['settings', shared]);
  return out.map(([id, v]) => ({ id, json: stableJson(v) }));
}

function fromDocs(docs) {
  const got = { sessions: [], days: {}, shared: {} };
  for (const { id, json } of docs) {
    let v;
    try { v = JSON.parse(json); } catch { continue; }
    if (v == null || typeof v !== 'object') continue;
    if (id === 'settings') got.shared = v;
    else if (id === `s_${v.id}`) got.sessions.push(v);
    else if (id === `d_${v.date}`) got.days[v.date] = v;
  }
  return got;
}

// onChange({ changed: 기록이 바뀜, state, role }) — 상태가 바뀔 때마다
export function createSync({ repo, local, cloud, now = () => Date.now(), onChange = () => {} }) {
  let state = 'off', okAt = null, fullAt = null, running = null, again = false, roleChecked = null;

  const tell = (next, changed = false) => { state = next; onChange({ changed, state, role: cloud.account()?.role ?? null }); };

  async function once(full) {
    const who = cloud.account()?.uid;
    const imports = repo.imports();
    // 기다리는 사이 로그아웃·초기화·백업 불러오기 → 여기서 멈춤(백업은 저장 알림이 곧 다시 부른다)
    const gone = () => !cloud.signedIn() || cloud.account()?.uid !== who || repo.imports() !== imports;
    const stopped = () => (cloud.signedIn() ? 'syncing' : 'off');
    const old = (!full && local.get(STATE)) || { at: null, docs: {} };
    const got = await cloud.pull(old.at);
    if (gone()) return stopped();
    const r = repo.mergeIn(fromDocs(got.docs.filter(d => old.docs[d.id]?.[0] !== d.rev)));
    if (r.changed) tell('syncing', true);
    if (!r.ok) return 'full';
    const st = { at: got.at, docs: { ...old.docs } };
    for (const d of got.docs) st.docs[d.id] = [d.rev, print(d.json)];
    if (!local.set(STATE, st).ok) return 'full';
    const mine = toDocs(repo.syncData()).filter(d => st.docs[d.id]?.[1] !== print(d.json));
    for (let i = 0; i < mine.length; i += CHUNK) {
      const part = mine.slice(i, i + CHUNK);
      const revs = await cloud.push(part.map(d => ({ ...d, rev: st.docs[d.id]?.[0] ?? null })));
      if (gone()) return stopped();
      part.forEach((d, k) => { st.docs[d.id] = [revs[k], print(d.json)]; });
      if (!local.set(STATE, st).ok) return 'full';
    }
    if (roleChecked !== who || !cloud.account().role) { await cloud.checkRole(); roleChecked = who; }
    return 'ok';
  }

  async function runOnce() {
    if (!cloud.signedIn()) return tell(cloud.account() ? 'signedOut' : 'off');
    tell('syncing');
    for (let i = 0; i < TRIES; i++) {
      try {
        const end = await once(i > 0); // 겹쳤으면 처음부터 다시 받아 합친다
        if (end === 'ok') okAt = now();
        fullAt = end === 'full' ? now() : null;
        return tell(end);
      } catch (e) {
        if (e.code !== 'conflict') {
          if (!e.code) console.error(e);
          return tell(cloud.account() ? e.code ?? 'failed' : 'off');
        }
      }
    }
    return tell('failed');
  }

  // 맞추는 중에 또 부르면 끝난 뒤 한 번 더
  function run() {
    if (running) { again = true; return running; }
    running = (async () => {
      do { again = false; await runOnce(); } while (again);
    })().finally(() => { running = null; });
    return running;
  }

  // 저절로 부르는 것(열 때·저장 뒤·1분마다)
  const auto = () => (fullAt != null && now() - fullAt < FULL_REST_MS ? Promise.resolve() : run());

  function signOut() { cloud.signOut(); local.remove(STATE); tell('off'); }

  return { run, auto, signOut, status: () => ({ state, okAt }) };
}
