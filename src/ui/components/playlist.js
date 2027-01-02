// 운동 화면의 작은 재생 목록: 위 줄의 곡 이름(button)을 누르면 옆에 목록(panel)이 열린다. 운동은 멈추지 않는다.
import { esc } from '../format.js';
import { icon } from '../icons.js';

const nameOf = s => esc(s.name || '내 노래');
const SQ = 'h-12 w-12 shrink-0 rounded-xl flex items-center justify-center disabled:opacity-30';

export function mountPlaylist({ button, panel, music }) {
  let open = false;

  function render() {
    const { songs, current, shuffle } = music.list();
    const now = songs.find(s => s.clipId === current);
    if (!now) open = false;
    button.classList.toggle('hidden', !now);
    panel.classList.toggle('hidden', !open);
    button.setAttribute('aria-expanded', String(open));
    button.setAttribute('aria-label', now ? `재생 목록, 지금 곡 ${now.name || '내 노래'}` : '재생 목록');
    button.innerHTML = now ? `${icon('music')}<span class="truncate">${nameOf(now)}</span>` : '';
    if (!open) return;
    const many = songs.length > 1;
    const arrow = (s, act, ico, label, off) => `<button data-action="${act}" data-id="${esc(s.clipId)}" aria-label="${nameOf(s)} ${label}" class="${SQ}"${off ? ' disabled' : ''}>${icon(ico)}</button>`;
    panel.innerHTML = `<div class="flex items-center gap-2 pb-1">
      <div class="flex-1 text-lg font-bold pl-2">재생 목록</div>
      ${many ? `<button data-action="mshuffle" aria-pressed="${shuffle}" class="h-12 px-4 rounded-xl text-base font-bold flex items-center gap-2 ${shuffle ? 'bg-accent text-white' : 'bg-surface2'}">${icon('shuffle')}랜덤</button>` : ''}
      <button data-action="mlist" aria-label="재생 목록 닫기" class="${SQ} bg-surface2">${icon('x')}</button></div>
      ${songs.map((s, i) => `<div class="flex items-center">
        <button data-action="mpick" data-id="${esc(s.clipId)}" aria-current="${s === now}" class="h-12 flex-1 min-w-0 px-2 rounded-xl flex items-center gap-2 text-left text-base font-semibold ${s === now ? 'text-accent' : ''}"><span class="w-5 shrink-0 flex justify-center">${s === now ? icon('music') : ''}</span><span class="truncate">${nameOf(s)}</span></button>
        ${many ? arrow(s, 'mup', 'up', '위로', shuffle || i === 0) + arrow(s, 'mdown', 'down', '아래로', shuffle || i === songs.length - 1) : ''}</div>`).join('')}`;
  }
  function set(v) { const was = open; open = v; if (was !== v) render(); return was; }

  music.watch(render);
  render();
  return {
    close: () => set(false), // 열려 있었으면 true
    act({ action, id }) {
      if (action === 'mlist') set(!open);
      else if (action === 'mpick') music.pick(id);
      else if (action === 'mup') music.move(id, -1);
      else if (action === 'mdown') music.move(id, 1);
      else if (action === 'mshuffle') music.setShuffle(!music.list().shuffle);
      else return false;
      return true;
    },
  };
}
