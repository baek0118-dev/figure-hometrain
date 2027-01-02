// 내 음악: 곡은 이 기기의 IndexedDB 에만 둔다(가족 맞추기·백업에 안 들어감). 운동하는 동안 고른 곡부터 차례로 이어 튼다.

export const MUSIC_KEY = 'music';
const NONE = 'none'; // 기기 저장소 'song': 시작 곡 번호, 또는 음악 없이

export function createMusic({ audio, media, local, win = globalThis, random = Math.random }) {
  // 사파리 때문에 <audio> 는 하나만 두고 src 만 바꾼다(소리 연결이 한 번뿐이고, 누른 적 있는 칸만 저절로 이어진다)
  let el = null, on = false, paused = false, turn = 0;
  let order = [], chosen = null, current = null, bag = []; // bag: 랜덤에서 이번 바퀴에 남은 곡
  const urls = new Map(), failed = new Set(), watchers = [];
  const shuffle = () => !!local.get('songShuffle');
  const changed = () => watchers.forEach(fn => fn());

  async function songs() {
    const all = await (await media()).getAllByExercise(MUSIC_KEY);
    all.sort((a, b) => a.createdAt - b.createdAt);
    const saved = local.get('song');
    // 저장값이 없으면 예전에 설정에서 넣은 한 곡. 사라진 곡이면 음악 없이
    const start = saved ? all.find(c => c.clipId === saved) : all[0];
    const at = new Map((local.get('songOrder') ?? []).map((id, i) => [id, i]));
    const rank = c => at.get(c.clipId) ?? at.size; // 새 곡은 맨 뒤
    return { songs: all.sort((a, b) => rank(a) - rank(b)), chosen: start?.clipId ?? null };
  }

  function mix(list) {
    const a = [...list];
    for (let i = a.length - 1; i > 0; i--) { const j = Math.floor(random() * (i + 1)); [a[i], a[j]] = [a[j], a[i]]; }
    return a;
  }
  const deal = () => { bag = mix(order.map(c => c.clipId).filter(id => id !== current)); };
  function next() {
    if (!shuffle()) return order[(order.findIndex(c => c.clipId === current) + 1) % order.length].clipId;
    if (!bag.length) {
      bag = mix(order.map(c => c.clipId));
      if (bag[0] === current) bag.push(bag.shift()); // 같은 곡이 바로 또 나오지 않게
    }
    return bag.shift();
  }

  function makeEl() {
    const a = Object.assign(new win.Audio(), { preload: 'auto' });
    a.addEventListener('ended', () => { if (on) go(next()); });
    a.addEventListener('playing', () => failed.clear());
    a.addEventListener('error', () => { if (on) skip(); });
    return a;
  }
  // 못 트는 곡은 건너뛴다. 모든 곡이 안 되면 멈춘다
  function skip() { if (failed.add(current).size < order.length) go(next()); }

  const play = () => { if (on && !paused && current) { audio.attach(el); el.play().catch(() => {}); } }; // 못 틀어도 운동은 그대로
  function go(id) {
    current = id;
    el ??= makeEl();
    el.src = urls.get(id);
    play();
    changed();
  }

  // 누르는 순간 바로 틀 수 있게(사파리) 모든 곡을 미리 준비해 둔다
  async function load() {
    const mine = ++turn;
    const got = await songs();
    if (mine !== turn) return; // 그사이 다른 곡을 골랐다
    order = got.songs;
    chosen = got.chosen;
    for (const [id, url] of urls) if (!order.some(c => c.clipId === id)) { win.URL.revokeObjectURL(url); urls.delete(id); }
    for (const c of order) if (!urls.has(c.clipId)) urls.set(c.clipId, win.URL.createObjectURL(c.blob));
    const keep = on && chosen && urls.has(current); // 운동 중에 곡이 더 들어와도 듣던 곡은 그대로
    if (chosen !== current && !keep) {
      el?.pause();
      if (chosen) go(chosen); else { current = null; el?.removeAttribute('src'); }
    }
    if (el) el.loop = order.length === 1;
    deal();
    changed();
  }
  const choose = clipId => { local.set('song', clipId ?? NONE); return load(); };

  async function add({ blob, name, durationSec }) {
    const first = !(await songs()).songs.length;
    const clipId = await (await media()).putClip({ exerciseId: MUSIC_KEY, blob, name, durationSec, keep: true });
    await (first ? choose(clipId) : load());
    return clipId;
  }
  async function remove(clipId) {
    const was = (await songs()).chosen;
    await (await media()).deleteClip(clipId);
    await (was === clipId ? choose(null) : load());
  }

  return {
    load, songs, add, choose, remove,
    rename: async (clipId, name) => { await (await media()).rename(clipId, name); await load(); },
    start() {
      on = true; paused = false; failed.clear();
      if (!current) return;
      deal();
      if (el.error) return skip();
      el.currentTime = 0;
      play();
    },
    stop() {
      on = false;
      el?.pause();
      if (current !== chosen) go(chosen); // 다음 운동은 고른 곡부터
    },
    pause() { paused = true; el?.pause(); },
    resume() { paused = false; play(); },
    // ---- 운동 화면의 재생 목록
    list: () => ({ songs: order, current, shuffle: shuffle() }),
    pick(id) { if (!urls.has(id)) return; failed.clear(); go(id); deal(); },
    move(id, step) {
      const i = order.findIndex(c => c.clipId === id), j = i + step;
      if (i < 0 || !order[j]) return;
      [order[i], order[j]] = [order[j], order[i]];
      local.set('songOrder', order.map(c => c.clipId));
      changed();
    },
    setShuffle(v) { local.set('songShuffle', v); deal(); changed(); },
    watch: fn => { watchers.push(fn); },
  };
}
