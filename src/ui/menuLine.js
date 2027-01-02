// 메뉴 '줄' 화면의 그리기만 — 상태와 누르기는 screens/menu.js
import { byId } from '../data/exercises.js';
import { characterFor } from '../data/characters.js';
import { esc } from './format.js';
import { icon } from './icons.js';

// 그림은 동작마다 화면에 담는 높이(tall)만큼 멀리서 찍었다 → tall 을 곱해야 키가 서로 맞는다.
// --s 는 화면 크기별 배율(부모가 정함). shortcut: 그림 파일 크기를 몰라도 되게 zoom 을 쓴다.
// 움직이는 그림은 정지 그림의 0.4배로 찍어 0.4x 로 알린다. 움직임 줄이기 설정이거나 못 읽으면 정지 그림(0.4x 배율이 남지 않게 img 를 새로 바꿈).
export const pic = (id, cls = '') => {
  const ex = byId(id);
  return `<picture class="contents"><source media="(prefers-reduced-motion: no-preference)" srcset="characters/move/${id}.webp 0.4x"><img loading="lazy" src="characters/${id}.webp" alt="${esc(ex.name)}" draggable="false" onerror="this.removeAttribute('onerror');this.parentElement.replaceWith(this.cloneNode())" class="max-w-none max-h-full pointer-events-none ${cls}" style="zoom:calc(var(--s) * ${characterFor(ex.poseId).tall})"></picture>`;
};

export const PURPLE = 'w-full h-[88px] short:h-14 rounded-2xl bg-go text-ongo text-3xl short:text-xl font-bold flex items-center justify-center gap-3 active:scale-[.99]';
export const ACCENT = 'w-full h-16 short:h-12 rounded-2xl bg-accent text-onphase text-2xl short:text-lg font-bold flex items-center justify-center gap-2';

const SCALE = '[--s:.38] short:[--s:.18] portrait:[--s:.3] narrow:[--s:.24]';

// 한 줄: 같은 바닥에 선 캐릭터 → 이름 · 시간 · 바꾸기. 왼쪽부터가 하는 순서.
export const lineRow = (entries, view) => `<div class="relative flex-1 min-h-0 flex flex-col short:[--floor:112px]">
  <div class="absolute left-0 -right-14 bottom-0 bg-surface2 border-t-2" style="border-color:var(--line);top:calc(100% - var(--floor,180px))"></div>
  <span data-ref="more" aria-hidden="true" class="invisible pointer-events-none absolute right-1 z-10 w-11 h-11 rounded-full bg-surface border border-line text-3xl leading-none flex items-center justify-center" style="top:35%">›</span>
  <div data-ref="row" data-view="${view}" class="relative flex-1 min-h-0 overflow-x-auto overflow-y-hidden ${SCALE}">
    <div class="h-full flex w-max min-w-full px-3 gap-2 justify-around">
      ${entries.map(e => `<div class="min-w-[190px] short:min-w-[130px] flex flex-col items-center">
        <button data-action="single" data-id="${e.id}" class="flex-1 min-h-0 w-full flex flex-col items-center">
          <span class="flex-1 min-h-0 flex items-end justify-center">${pic(e.id, e.done ? 'opacity-60' : '')}</span>
          <span class="h-[92px] short:h-16 w-[180px] short:w-[130px] pt-1 flex flex-col items-center">
            <span class="text-xl short:text-sm font-bold leading-tight text-center break-keep line-clamp-2">${esc(e.name)}</span>
            <span class="text-base short:text-xs text-muted nums">${[e.minutes ? `${e.minutes}분` : '', e.note ?? ''].filter(Boolean).join(' · ')}${e.done ? ` <b class="text-accent">${e.done}</b>` : ''}</span>
          </span>
        </button>
        <div class="h-[74px] short:h-12 shrink-0">${e.change ?? ''}</div>
      </div>`).join('')}
    </div>
  </div>
</div>`;

export const changeButton = (data, name) => `<button data-action="change" ${data} aria-label="${esc(name)} 바꾸기" class="w-[132px] h-[58px] short:w-24 short:h-12 rounded-2xl bg-surface text-lg short:text-base font-bold">바꾸기</button>`;

// 바꾸기 화면: 위에는 오늘 줄(작게), 아래에는 같은 종류의 그림 목록
export const changeView = (top, choices, current) => `
  <div class="shrink-0 relative [--s:.28] short:[--s:.12] narrow:[--s:.18]">
    <div class="absolute left-0 -right-14 bottom-0 h-[76px] short:h-8 bg-surface2 border-t-2" style="border-color:var(--line)"></div>
    <div data-ref="row" data-view="change-top" class="relative overflow-x-auto"><div class="flex w-max min-w-full justify-around items-end px-3 pb-6 short:pb-1 h-[300px] short:h-[112px]">
      ${top.map(e => `<button ${e.locked ? 'disabled' : `data-action="change" ${e.data}`} aria-label="${esc(byId(e.id).name)}" aria-current="${e.selected}" class="min-w-[64px] h-full flex items-end justify-center ${e.selected ? '' : 'opacity-35'}">${pic(e.id)}</button>`).join('')}
    </div></div>
  </div>
  <div data-ref="row" data-view="change" class="flex-1 min-h-0 overflow-x-auto overflow-y-hidden bg-surface [--s:.22] short:[--s:.13]">
    <div class="h-full flex w-max min-w-full px-3 gap-2">
      ${choices.map(id => `<button data-action="choose" data-id="${id}" aria-pressed="${id === current}" class="min-w-[170px] short:min-w-[120px] h-full flex flex-col items-center justify-end gap-1 pb-1 border-b-[6px] ${id === current ? 'border-accent' : 'border-transparent'}">
        <span class="flex-1 min-h-0 flex items-end justify-center">${pic(id)}</span>
        <span class="text-lg short:text-sm font-bold break-keep text-center leading-tight min-h-[2.5em] w-[160px] short:w-[115px]">${esc(byId(id).name)}</span>
      </button>`).join('')}
    </div>
  </div>`;

// '다른 운동 고르기': 종류별 그림 목록
export const pickList = groups => `<div data-ref="cards" data-view="pickList" class="scroll-y flex-1 min-h-0 flex flex-col gap-4 px-6 pb-6 [--s:.22] short:[--s:.16]">
  ${groups.map(g => `<section class="shrink-0">
    <h2 class="text-xl font-bold mb-1">${esc(g.name)}</h2>
    <div class="overflow-x-auto"><div class="flex gap-2 w-max">
      ${g.items.map(i => `<button ${i.full ? 'disabled' : `data-action="single" data-id="${i.id}"`} class="min-w-[170px] flex flex-col items-center justify-end gap-1 rounded-2xl bg-surface p-2 ${i.full ? 'opacity-50' : ''}">
        <span class="h-[190px] short:h-[130px] flex items-end justify-center">${pic(i.id)}</span>
        <span class="text-lg font-bold break-keep text-center leading-tight w-[160px]">${esc(i.name)}</span>
        <span class="text-base text-muted">${i.full ? '오늘 점프는 다 했어' : `${i.min}분${i.done ? ' · 했어요' : ''}`}</span>
      </button>`).join('')}
    </div></div>
  </section>`).join('')}
</div>`;

// 이번 주 도장 일곱 칸(보기만)
export const stampRow = (cells, stickerFor) => `<div aria-label="이번 주 도장">
  <div class="text-base font-bold mb-2 short:mb-1">이번 주 도장</div>
  <div class="flex gap-2 narrow:gap-1">
    ${cells.map((c, i) => {
      const day = '월화수목금토일'[i];
      const ring = c.state === 'done' ? 'bg-accent text-onphase border-accent' : c.state === 'today' ? 'border-accent' : 'border-dashed text-muted';
      return `<span class="w-[42px] h-[42px] short:w-8 short:h-8 rounded-full border-2 flex items-center justify-center text-base font-bold ${ring}" ${c.state === 'done' || c.state === 'today' ? '' : 'style="border-color:var(--line)"'} title="${day}">${c.state === 'done' ? stickerFor(c.date) : c.state === 'rest' ? '쉼' : day}</span>`;
    }).join('')}
  </div>
</div>`;

export const playLabel = text => `${icon('play')}${text}`;
