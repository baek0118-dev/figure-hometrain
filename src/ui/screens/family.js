// 엄마 화면(관리자) — 이번 주 한눈에. docs/specs/2026-12-27-family-sync-design.md §1
// 날짜를 누르면 일지 창(글은 읽기만, 빙상 시간은 고침). 세로로 긴 핸드폰이 먼저.
import { weekView } from '../../domain/week.js';
import { addDays, weekday } from '../../domain/dates.js';
import { SYNC_KO } from '../sync-text.js';
import { esc, hm } from '../format.js';
import { tapGuard } from '../tap-guard.js';
import { wallet } from '../../domain/coupons.js';
import { icon } from '../icons.js';
import { stampMark } from '../stickers.js';

const UNDO_MS = 7 * 86400000;
const WD = ['일', '월', '화', '수', '목', '금', '토'];
const md = d => { const [, m, day] = d.split('-').map(Number); return `${m}월 ${day}일`; };

export function mountFamily(el, { store, repo, today, journal, opinions, sync, openMenu }) {
  let back = 0; // 몇 주 전
  let giftError = '';
  const once = tapGuard();
  let drawn = null; // 그린 날 — 다음 날 다시 열면 새로 그림

  function row(d) {
    const parts = [d.groundMin ? `지상 ${hm(d.groundMin)}` : '', d.iceMin ? `빙상 ${hm(d.iceMin)}` : ''].filter(Boolean).join(' · ');
    const isToday = d.date === today();
    const body = `<div class="w-12 shrink-0 text-center"><div class="text-sm font-semibold ${isToday ? 'text-accent' : 'text-muted'}">${WD[weekday(d.date)]}</div><div class="text-xl font-bold nums ${d.future ? 'text-muted' : ''}">${Number(d.date.slice(8))}</div></div>
      <div class="flex-1 min-w-0"><div class="text-lg font-semibold ${parts ? '' : 'text-muted'}">${parts || (d.future ? '' : '기록 없음')}</div>
        ${d.note ? `<div class="text-base text-muted leading-relaxed whitespace-pre-line line-clamp-3">${esc(d.note)}</div>` : ''}</div>
      ${d.stamp ? `<span class="text-accent text-xl">${stampMark(repo.sessions(), d.date)}</span>` : ''}`;
    const cls = 'w-full min-h-[64px] py-3 border-t border-line flex items-center gap-3 text-left';
    return d.future ? `<div class="${cls}">${body}</div>` : `<button data-action="journal" data-date="${d.date}" class="${cls}">${body}</button>`;
  }

  // 아이가 바꾸고 싶다고 한 선물 — 없으면 칸을 숨긴다
  function giftCard() {
    const { pendingList: list, doneList } = wallet({ requests: repo.requests(), answers: repo.answers() });
    const recent = doneList.filter(a => Date.now() - a.updatedAt < UNDO_MS); // 잘못 눌렀을 때 점수 돌려주기
    if (!list.length && !recent.length) return '';
    const btn = (id, ok, label) => `<button data-action="answer" data-id="${esc(id)}" data-ok="${ok}" class="h-12 px-4 rounded-xl text-base font-semibold whitespace-nowrap ${ok ? 'bg-accent text-white' : 'bg-surface2'}">${label}</button>`;
    return `<section class="card rounded-3xl px-5 py-4"><div class="text-xl font-bold mb-1">선물 신청</div>${list.map(r => `<div class="py-3 border-t border-line flex items-center gap-2 flex-wrap">
      <div class="flex-1 min-w-0 narrow:basis-full"><div class="text-lg font-semibold break-words">${esc(r.name)}</div><div class="text-base text-muted nums">${md(r.date)} · ${r.cost.toLocaleString('ko-KR')}점</div></div>
      ${btn(r.id, true, '바꿔 줬어요')}${btn(r.id, false, '다음에')}</div>`).join('')}${recent.map(a => `<div class="py-3 border-t border-line flex items-center gap-2 flex-wrap">
      <div class="flex-1 min-w-0"><div class="text-lg font-semibold break-words">${esc(a.name)}</div><div class="text-base text-muted nums">바꿔 줬어요 · ${a.cost.toLocaleString('ko-KR')}점</div></div>
      ${btn(a.id, false, '되돌리기')}</div>`).join('')}
      ${giftError ? `<div class="text-base font-semibold text-[color:var(--prep)]">${giftError}</div>` : ''}</section>`;
  }
  const unsent = () => sync?.status().coupons === 'pending'
    && [repo.gifts(), repo.requests(), repo.answers()].some(m => Object.keys(m).length);

  function render() {
    const t = drawn = today();
    const w = weekView({ date: addDays(t, -7 * back), today: t, sessions: repo.sessions(), days: repo.days(), settings: repo.settings() });
    const small = (action, name, label, off = false) => `<button data-action="${action}" ${off ? 'disabled' : ''} class="h-12 w-12 shrink-0 rounded-xl bg-surface2 text-xl flex items-center justify-center ${off ? 'opacity-30' : ''}" aria-label="${label}">${icon(name)}</button>`;
    const link = (action, name, label) => `<button data-action="${action}" class="flex-1 h-14 rounded-2xl bg-surface2 text-lg font-semibold flex items-center justify-center gap-2 whitespace-nowrap">${icon(name)}${label}</button>`;
    const stat = (min, label) => `<div class="flex-1 min-w-0"><div class="text-sm font-semibold text-muted">${label}</div><div class="text-xl font-bold nums whitespace-nowrap">${hm(min)}</div></div>`;
    el.innerHTML = `
      <div class="scroll-y flex-1 min-h-0"><div class="mx-auto w-[720px] max-w-full px-4 py-5 flex flex-col gap-4">
        <header class="flex items-center gap-2">
          <div class="flex-1 min-w-0"><div class="text-base font-semibold text-muted nums">${md(w.start)} ~ ${md(w.end)}</div>
            <div class="text-[26px] font-bold tracking-tight">${['이번 주', '지난주'][back] ?? `${back}주 전`} 훈련</div></div>
          ${small('prev', 'chevronLeft', '한 주 앞')}${small('next', 'chevronRight', '한 주 뒤', back === 0)}${opinions ? small('opinions', 'edit', '의견 상자') : ''}${small('settings', 'gear', '설정')}
        </header>
        <section class="card rounded-3xl px-5 py-5 flex flex-col gap-3">
          <div><div class="text-base font-semibold text-muted">모두 합쳐서</div><div class="text-[40px] leading-tight font-bold tracking-tight nums">${hm(w.totalMin)}</div></div>
          <div class="flex gap-4 pt-3 border-t border-line">${stat(w.iceMin, '빙상')}${stat(w.groundMin, '지상 운동')}</div>
        </section>
        ${giftCard()}
        <div data-ref="unsent" class="text-base font-semibold text-[color:var(--prep)]" ${unsent() ? '' : 'hidden'}>아직 서버에 못 올렸어요</div>
        <section class="card rounded-3xl px-5 py-3 [&>*:first-child]:border-t-0">${w.days.map(row).join('')}</section>
        <div class="flex gap-3">${link('stats', 'chart', '달력')}${link('menu', 'play', '훈련 메뉴')}</div>
        <div class="flex items-center gap-3"><div data-ref="sync" class="flex-1 min-w-0 text-base text-muted">${esc(SYNC_KO(sync?.status()))}</div>
          ${sync ? '<button data-action="sync" class="h-12 px-4 rounded-xl bg-surface2 text-base font-semibold whitespace-nowrap">지금 맞추기</button>' : ''}</div>
      </div></div>`;
  }

  el.addEventListener('click', e => {
    const b = e.target.closest('[data-action]');
    if (!b || b.disabled) return;
    switch (b.dataset.action) {
      case 'prev': back++; render(); break;
      case 'next': back = Math.max(0, back - 1); render(); break;
      case 'journal': journal.open(b.dataset.date, render); break;
      case 'opinions': opinions.open(); break;
      case 'stats': case 'settings': store.set({ screen: b.dataset.action }); break;
      case 'menu': openMenu(); break;
      case 'sync': sync.run(); break;
      case 'answer': {
        if (!once()) break;
        const r = repo.answerRequest(b.dataset.id, b.dataset.ok === 'true');
        giftError = r.ok || r.error === 'invalid' ? '' : '저장 공간이 부족해서 저장하지 못했어요';
        render();
        break;
      }
      default: break;
    }
  });

  store.subscribe((st, prev) => {
    if (st.screen !== 'family') return;
    if (prev.screen !== 'family' || st.recordsTick !== prev.recordsTick || drawn !== today()) { render(); return; }
    const line = el.querySelector('[data-ref="sync"]'); // 상태 한 줄만 바꿔 스크롤을 지킨다
    if (line) line.textContent = SYNC_KO(sync?.status());
    const note = el.querySelector('[data-ref="unsent"]');
    if (note) note.hidden = !unsent();
  });
  return { render };
}
