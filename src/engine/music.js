// 내가 고른 음악: 파일은 이 기기의 IndexedDB 에만 둔다(가족 맞추기·백업에 안 들어감). 운동하는 동안 되풀이한다.

export const MUSIC_KEY = 'music';

export function createMusic({ audio, media, win = globalThis }) {
  let el = null, url = null, on = false;

  // 누르는 순간 바로 틀 수 있게(사파리) 미리 준비해 둔다
  async function load() {
    const clip = await (await media()).getByExercise(MUSIC_KEY);
    el?.pause();
    if (url) win.URL.revokeObjectURL(url);
    url = clip ? win.URL.createObjectURL(clip.blob) : null;
    if (!url) { el?.removeAttribute('src'); return; }
    el ??= Object.assign(new win.Audio(), { loop: true, preload: 'auto' });
    el.src = url;
  }
  const play = () => { if (on && url) { audio.attach(el); el.play().catch(() => {}); } }; // 못 틀어도 운동은 그대로
  return {
    load,
    start() { on = true; if (url) el.currentTime = 0; play(); },
    stop() { on = false; el?.pause(); },
    pause() { el?.pause(); },
    resume: play,
  };
}
