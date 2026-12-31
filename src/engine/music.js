// 내 음악: 곡은 이 기기의 IndexedDB 에만 둔다(가족 맞추기·백업에 안 들어감). 고른 한 곡을 운동하는 동안 되풀이한다.

export const MUSIC_KEY = 'music';
const NONE = 'none'; // 기기 저장소 'song': 곡 번호, 또는 음악 없이

export function createMusic({ audio, media, local, win = globalThis }) {
  let el = null, url = null, on = false, turn = 0;

  async function songs() {
    const all = await (await media()).getAllByExercise(MUSIC_KEY);
    all.sort((a, b) => a.createdAt - b.createdAt);
    const saved = local.get('song');
    // 저장값이 없으면 예전에 설정에서 넣은 한 곡. 사라진 곡이면 음악 없이
    const chosen = saved ? all.find(c => c.clipId === saved) : all[0];
    return { songs: all, chosen: chosen?.clipId ?? null };
  }

  // 누르는 순간 바로 틀 수 있게(사파리) 미리 준비해 둔다
  async function load() {
    const mine = ++turn;
    const { chosen } = await songs();
    const clip = chosen && await (await media()).getClip(chosen);
    if (mine !== turn) return; // 그사이 다른 곡을 골랐다
    el?.pause();
    if (url) win.URL.revokeObjectURL(url);
    url = clip ? win.URL.createObjectURL(clip.blob) : null;
    if (!url) { el?.removeAttribute('src'); return; }
    el ??= Object.assign(new win.Audio(), { loop: true, preload: 'auto' });
    el.src = url;
  }
  const choose = clipId => { local.set('song', clipId ?? NONE); return load(); };

  async function add({ blob, name, durationSec }) {
    const first = !(await songs()).songs.length;
    const clipId = await (await media()).putClip({ exerciseId: MUSIC_KEY, blob, name, durationSec, keep: true });
    if (first) await choose(clipId);
    return clipId;
  }
  async function remove(clipId) {
    const { chosen } = await songs();
    await (await media()).deleteClip(clipId);
    if (chosen === clipId) await choose(null);
  }

  const play = () => { if (on && url) { audio.attach(el); el.play().catch(() => {}); } }; // 못 틀어도 운동은 그대로
  return {
    load, songs, add, choose, remove,
    rename: async (clipId, name) => (await media()).rename(clipId, name),
    start() { on = true; if (url) el.currentTime = 0; play(); },
    stop() { on = false; el?.pause(); },
    pause() { el?.pause(); },
    resume: play,
  };
}
