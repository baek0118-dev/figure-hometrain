// 해낸 기록 — 시작 다음에 먼저 보는 화면(아이가 정한 디자인 home E). 오늘 운동은 한 번 더 눌러 연다.
import { hm, dateKo } from '../format.js';
import { icon, backBtn } from '../icons.js';

// 긴 스케이트 자국 두 줄(첫 얼음). 글 뒤에 깔리는 장식 — 첫 화면·기록·메뉴가 같이 쓴다
export const trailDeco = '<svg class="fixed top-0 left-0 w-full h-full pointer-events-none -z-10 opacity-40" viewBox="0 0 200 140" preserveAspectRatio="none" aria-hidden="true" fill="none" stroke="var(--trail)" stroke-width="2.4"><path vector-effect="non-scaling-stroke" d="M-10 150C60 130 90 60 210 -10"/><path vector-effect="non-scaling-stroke" d="M-10 128C50 120 110 70 210 26"/></svg>';

export function recordStats(sessions) {
  const byDate = {};
  for (const s of sessions) byDate[s.date] = (byDate[s.date] ?? 0) + (s.activeSec ?? 0);
  const days = Object.entries(byDate);
  const [date, sec] = days.reduce((a, b) => (b[1] > a[1] ? b : a), ['', -1]);
  return {
    totalMin: Math.round(days.reduce((t, [, x]) => t + x, 0) / 60),
    days: days.length,
    best: days.length ? { date, min: Math.round(sec / 60) } : null,
  };
}

export function mountRecords(el, { store, repo, leave = () => store.set({ screen: 'menu' }) }) {
  function render() {
    const r = recordStats(repo.sessions());
    const small = (label, value, sub = '') => `<div class="card rounded-3xl px-6 py-4 short:py-2 min-w-[11rem] text-center">
      <div class="text-base font-semibold text-muted">${label}</div><div class="text-3xl short:text-2xl font-bold nums">${value}</div><div class="text-sm text-muted">${sub}</div></div>`;
    el.innerHTML = `
      ${trailDeco}
      <div class="shrink-0 px-6 portrait:px-3 pt-4 short:pt-2 flex">${backBtn()}</div>
      <div class="flex-1 min-h-0 scroll-y flex flex-col px-6 py-4 short:py-2">
        <div class="m-auto flex flex-col items-center gap-5 short:gap-2 text-center">
          <h1 class="kicker">해낸 기록</h1>
          ${r.days ? `<div><div class="text-xl font-semibold text-muted">지금까지 모은 운동 시간</div>
            <div class="text-[104px] narrow:text-6xl short:text-6xl font-bold tracking-tight nums leading-tight">${hm(r.totalMin)}</div></div>
          <div class="flex flex-wrap justify-center gap-3">${small('운동한 날', `${r.days}일`)}${small('가장 오래 운동한 날', hm(r.best.min), dateKo(r.best.date))}</div>`
    : '<div class="text-4xl short:text-2xl font-bold leading-snug">아직 기록이 없어요.<br>오늘 첫 기록을 만들어 볼까?</div>'}
        </div>
      </div>
      <div class="shrink-0 px-7 narrow:px-4 pt-2 pb-6 short:pb-2">
        <button data-action="today" class="w-full h-[84px] short:h-14 rounded-[22px] bg-go text-ongo text-[26px] short:text-xl font-bold flex items-center justify-center gap-3">오늘 운동 보기 ${icon('arrowRight')}</button>
      </div>`;
  }
  el.addEventListener('click', e => {
    if (e.target.closest('[data-action="today"]')) store.set({ screen: 'menu' });
    if (e.target.closest('[data-action="back"]')) leave();
  });
  store.subscribe((st, prev) => {
    if (st.screen === 'records' && (prev.screen !== 'records' || st.recordsTick !== prev.recordsTick)) render();
  });
  return { render };
}
