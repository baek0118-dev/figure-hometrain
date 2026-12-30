// 두 기기(아이패드·엄마 핸드폰)의 기록 합치기 — 설계 2026-12-27-family-sync-design §2.
// 순서와 횟수에 상관없이 같은 결과가 나와야 어느 기기에서 먼저 맞춰도 기록이 같아진다. 지우지 않는다.

// 칸 순서와 상관없는 글자 — 두 기기가 같은 기록을 같다고 알아보게 (sync/sync.js 도 씀)
export const stableJson = x => JSON.stringify(x, (_, v) =>
  (v && typeof v === 'object' && !Array.isArray(v) ? Object.fromEntries(Object.keys(v).sort().map(k => [k, v[k]])) : v));

export const sessionAt = s => s.updatedAt ?? Math.max(s.evaluation?.at ?? 0, s.endedAt ?? 0, s.startedAt ?? 0);

// 늦은 쪽. 시각이 같으면 내용으로 정해 두 기기가 다른 답을 내지 않게
function later(a, b, at) {
  if (at(a) !== at(b)) return at(a) > at(b) ? a : b;
  return stableJson(a) >= stableJson(b) ? a : b;
}

// 칸마다 따로: 일지 글은 아이가, 빙상 시간은 엄마도 고치므로 서로 덮지 않게
// 고치기 전 글 { k: 'note'|'memo', v, t }: 같은 글은 하나만(늦은 시각), 빈 글과 지금 글은 뺀다
export function keepOld(entries, now) {
  const last = new Map();
  for (const { k, v, t } of entries) {
    const id = `${k}:${v}`;
    if (v && v !== now[k] && !(last.get(id)?.t >= t)) last.set(id, { k, v, t });
  }
  const order = (x, y) => (x < y ? -1 : x > y ? 1 : 0);
  const old = [...last.values()].sort((x, y) => x.t - y.t || order(x.k, y.k) || order(x.v, y.v));
  return old.length ? { old } : {};
}

function mergeDay(a, b) {
  const cell = (d, value, at) => ({ v: d[value], t: d[at] ?? (d[value] == null ? 0 : d.updatedAt ?? 0) });
  const pick = (value, at) => {
    const { v, t } = later(cell(a, value, at), cell(b, value, at), c => c.t);
    return v == null ? {} : { [value]: v, [at]: t };
  };
  const now = { ...pick('note', 'noteAt'), ...pick('iceMin', 'iceAt'), ...pick('memo', 'memoAt') };
  const texts = [a, b].flatMap(d => [...(d.old ?? []), { k: 'note', ...cell(d, 'note', 'noteAt') }, { k: 'memo', ...cell(d, 'memo', 'memoAt') }]);
  return { date: a.date, ...now, ...keepOld(texts, now), updatedAt: Math.max(a.updatedAt ?? 0, b.updatedAt ?? 0) };
}

export function mergeRecords(a, b) {
  const sessions = new Map(a.sessions.map(s => [s.id, s]));
  for (const s of b.sessions) sessions.set(s.id, sessions.has(s.id) ? later(sessions.get(s.id), s, sessionAt) : s);
  const days = { ...a.days };
  for (const [date, d] of Object.entries(b.days)) days[date] = days[date] ? mergeDay(days[date], d) : d;
  const shared = { ...a.shared }; // 함께 쓰는 설정 { [이름]: { v, t } }
  for (const [k, c] of Object.entries(b.shared ?? {})) shared[k] = shared[k] ? later(shared[k], c, x => x.t) : c;
  // 쿠폰(선물·신청·답) { [id]: 내용 } — 늦게 고친 쪽
  const byId = kind => {
    const out = { ...a[kind] };
    for (const [id, x] of Object.entries(b[kind] ?? {})) out[id] = out[id] ? later(out[id], x, o => o.updatedAt ?? 0) : x;
    return out;
  };
  return {
    sessions: [...sessions.values()].sort((x, y) => x.date.localeCompare(y.date) || x.id.localeCompare(y.id)),
    days,
    shared,
    gifts: byId('gifts'),
    requests: byId('requests'),
    answers: byId('answers'),
    opinions: byId('opinions'),
    recipes: byId('recipes'),
  };
}
