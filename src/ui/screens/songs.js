// "내 음악" 창 — 아이가 작곡 앱에서 만든 곡을 가져와 운동 음악으로 고른다(docs/specs/2026-12-31-own-music-design.md)
import { esc } from '../format.js';
import { icon, backBtn } from '../icons.js';
import { MB, MAX_MB, fmtMB, videoDuration } from '../media-file.js';

const NAME_MAX = 30, NO_NAME = '내 노래';
// audio/* 만 적으면 아이패드 "파일"에서 mp3·m4a 가 흐리게 나올 수 있어 확장자도 적는다(WebKit 242110)
const ACCEPT = 'audio/*,.mp3,.m4a,.wav,.aac';
const clean = s => [...String(s ?? '').normalize('NFC').trim()].slice(0, NAME_MAX).join('').trim();
// 아이패드 파일 이름은 한글이 자모로 풀려 있어(NFD) 합친 뒤 자른다
export const songName = file => clean(String(file ?? '').replace(/\.(mp3|m4a|wav|aac|aiff?|caf|flac|ogg|mp4)$/i, '')) || NO_NAME;
const mmss = s => `${Math.floor(Math.round(s) / 60)}:${String(Math.round(s) % 60).padStart(2, '0')}`;

const BTN = 'h-14 short:h-11 px-5 rounded-2xl text-lg font-bold active:scale-95';

export function mountSongs(el, { music, win = globalThis, duration = videoDuration }) {
  let open = false, list = [], chosen = null, busy = false, msg = '';
  let asking = null, editing = null, text = ''; // 지울까 묻는 곡, 이름을 바꾸는 곡
  let playing = null, player = null, url = null;

  function hush() {
    player?.pause();
    if (url) win.URL.revokeObjectURL(url);
    player = url = playing = null;
  }
  function listen(song) {
    const same = playing === song.clipId;
    hush();
    if (same) return;
    playing = song.clipId;
    url = win.URL.createObjectURL(song.blob);
    const p = player = new win.Audio(url);
    const end = note => { if (player !== p) return; hush(); msg = note; render(); };
    p.onended = () => end('');
    p.play().catch(() => end('!소리가 안 나와요. 다시 눌러 보거나 다른 곡을 골라 주세요'));
  }

  async function refresh() {
    ({ songs: list, chosen } = await music.songs());
    render();
  }

  const row = s => {
    const id = esc(s.clipId), name = esc(s.name || NO_NAME);
    if (editing === s.clipId) return `<div class="flex items-center gap-3 flex-wrap py-3 border-t border-line first:border-t-0">
      <input data-ref="uname" value="${esc(text)}" maxlength="${NAME_MAX}" aria-label="곡 이름" class="h-14 short:h-11 flex-1 min-w-[180px] px-4 rounded-2xl bg-surface2 text-xl font-bold" style="-webkit-user-select:text;user-select:text">
      <button data-action="usave" data-id="${id}" class="${BTN} bg-accent text-white">저장</button><button data-action="ucancel" class="${BTN} bg-surface2">그만두기</button></div>`;
    if (asking === s.clipId) return `<div class="flex items-center gap-3 flex-wrap py-3 border-t border-line first:border-t-0">
      <div class="flex-1 min-w-[180px] text-xl font-bold break-words">"${name}" 곡을 지울까요?</div>
      <button data-action="udelyes" data-id="${id}" class="${BTN} bg-surface2 text-[color:var(--prep)]">지우기</button><button data-action="ucancel" class="${BTN} bg-surface2">그대로 두기</button></div>`;
    const on = chosen === s.clipId, live = playing === s.clipId;
    return `<div class="flex items-center gap-3 flex-wrap py-3 border-t border-line first:border-t-0">
      <button data-action="uplay" data-id="${id}" class="${BTN} bg-surface2 flex items-center gap-2">${icon(live ? 'pause' : 'play')}${live ? '멈춤' : '들어 보기'}</button>
      <div class="flex-1 min-w-[150px]"><div class="text-xl font-bold break-words">${name}</div><div class="text-base text-muted nums">${s.durationSec ? mmss(s.durationSec) : ''}</div></div>
      ${on ? `<div class="h-14 short:h-11 px-3 flex items-center gap-2 text-lg font-bold text-accent">${icon('check')}${list.length > 1 ? '시작 곡' : '운동 음악'}</div>` : `<button data-action="upick" data-id="${id}" class="${BTN} bg-surface2">이 곡부터</button>`}
      <button data-action="uedit" data-id="${id}" aria-label="${name} 이름 바꾸기" class="${BTN} bg-surface2">${icon('edit')}</button>
      <button data-action="udel" data-id="${id}" aria-label="${name} 지우기" class="${BTN} bg-surface2">${icon('x')}</button></div>`;
  };
  const how = ['작곡 앱에서 곡을 열고 공유(내보내기)를 눌러요', '"파일에 저장"을 골라요', '여기로 돌아와 "곡 가져오기"를 누르고 그 곡을 골라요'];

  function render() {
    if (!open) return;
    const y = el.querySelector('[data-ref="scroll"]')?.scrollTop;
    el.innerHTML = `<div data-ref="scroll" class="fixed inset-0 z-[60] flex items-start justify-center p-3 pt-6 short:pt-2 overflow-y-auto" style="background:color-mix(in srgb, var(--text) 30%, transparent)">
      <div class="w-[1000px] max-w-full rounded-[28px] bg-surface shadow-2xl p-7 portrait:p-5 short:p-4 flex flex-col gap-4 short:gap-2">
        <div class="flex items-center gap-3">${backBtn('uclose')}<div><div class="text-base short:text-sm font-semibold text-muted">운동할 때 나오는 노래</div><div class="text-[28px] portrait:text-2xl short:text-xl font-bold tracking-tight">내 음악</div></div></div>
        ${msg ? `<div role="status" class="text-lg font-semibold ${msg.startsWith('!') ? 'text-[color:var(--prep)]' : 'text-accent'}">${esc(msg.replace(/^!/, ''))}</div>` : ''}
        ${list.length ? `<div>${list.map(row).join('')}</div>` : `<ol class="flex flex-col gap-2 text-xl font-semibold">${how.map((t, i) => `<li>${i + 1}. ${t}</li>`).join('')}</ol>`}
        <div class="flex items-center gap-3 flex-wrap">
          ${busy ? `<div class="${BTN} bg-surface2 flex items-center">곡을 넣는 중이에요</div>` : `<label class="${BTN} bg-accent text-white flex items-center gap-2 cursor-pointer">${icon('plus')}곡 가져오기<input type="file" accept="${ACCEPT}" data-action="ufile" multiple class="hidden"></label>`}
          ${!list.length ? '' : chosen ? `<button data-action="upick" data-id="" class="${BTN} bg-surface2">음악 없이 운동하기</button>` : '<div class="text-lg font-semibold text-muted">지금은 음악 없이 운동해요</div>'}
        </div>
        ${list.length > 1 && chosen ? '<div class="text-base text-muted">시작 곡부터 차례로 이어서 나와요. 순서와 랜덤은 운동할 때 위쪽 곡 이름을 눌러 바꿔요.</div>' : ''}
        <div class="text-base text-muted">곡은 이 기기에만 있어요. 원래 곡은 작곡 앱에 남겨 두세요.</div>
      </div></div>`;
    const box = el.querySelector('[data-ref="scroll"]');
    if (box && y) box.scrollTop = y;
  }

  // 못 넣었으면 그 까닭을 돌려준다
  async function addOne(f) {
    if (f.size > MAX_MB * MB) return `음악 파일이 너무 커요(${fmtMB(f.size)})`;
    try {
      const durationSec = await duration(f);
      if (!durationSec) return '이 파일은 틀 수 없어요. 다른 음악을 골라 주세요';
      await music.add({ blob: f, name: songName(f.name), durationSec });
    } catch (e) {
      return e?.name === 'QuotaExceededError' ? '저장 공간이 부족해요. 안 듣는 곡을 지우고 다시 해 주세요'
        : '잘 안 됐어요. 다시 해 보고, 또 안 되면 앱을 껐다 켜 주세요';
    }
  }
  async function bring(files) {
    if (busy) return;
    hush();
    busy = true; msg = ''; render();
    const done = [], bad = [];
    for (const f of files) {
      const why = await addOne(f), name = songName(f.name);
      if (why) bad.push(files.length > 1 ? `"${name}": ${why}` : why); else done.push(name);
    }
    const ok = !done.length ? '' : files.length > 1 ? `${done.length}곡을 넣었어요` : `"${done[0]}" 곡을 넣었어요`;
    msg = (bad.length ? '!' : '') + [ok, ...bad].filter(Boolean).join('. ');
    busy = false;
    await refresh().catch(render);
  }

  const close = () => { hush(); open = false; el.innerHTML = ''; };
  const settle = () => { asking = editing = null; msg = ''; };
  function back() {
    if (asking || editing) { settle(); render(); } else close();
  }

  el.addEventListener('input', e => { if (open && e.target.dataset.ref === 'uname') text = e.target.value; });
  el.addEventListener('change', e => {
    const files = open && e.target.dataset.action === 'ufile' ? [...e.target.files ?? []] : []; // 다시 그리기 전에 옮겨 담는다
    if (files.length) bring(files);
  });
  el.addEventListener('cancel', e => { if (e.target.dataset.action === 'ufile') render(); });
  el.addEventListener('click', async e => {
    const b = e.target.closest('[data-action]');
    if (!b || !open || b.disabled) return;
    const { action, id } = b.dataset, song = list.find(s => s.clipId === id);
    try {
      switch (action) {
        case 'uclose': back(); break;
        case 'ucancel': settle(); render(); break;
        case 'uplay': settle(); if (song) listen(song); render(); break; // 사파리: 누른 그 순간에 튼다
        case 'ufile': hush(); break; // 파일 창이 열린 동안 다시 그리면 입력 칸이 떨어져 나가 고른 파일이 사라진다
        case 'uedit': hush(); settle(); editing = id; text = song?.name || NO_NAME; render(); el.querySelector('[data-ref="uname"]')?.focus(); break;
        case 'udel': hush(); settle(); asking = id; render(); break;
        case 'usave': {
          const name = clean(text);
          if (!name) { msg = '!이름을 적어 주세요'; render(); break; }
          await music.rename(id, name);
          settle(); await refresh(); break;
        }
        case 'udelyes': settle(); await music.remove(id); await refresh(); break;
        case 'upick': settle(); await music.choose(id || null); await refresh(); break;
      }
    } catch { settle(); msg = '!잘 안 됐어요. 다시 해 주세요'; render(); }
  });

  return {
    open() {
      open = true; settle(); list = []; chosen = null;
      refresh().catch(() => { msg = '!음악을 불러오지 못했어요. 창을 닫고 다시 열어 주세요'; render(); });
    },
    isOpen: () => open,
    back,
  };
}
