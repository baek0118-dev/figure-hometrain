// 스탯 화면 — 설계 §4.5. 4대 능력치 + 달력(빈 날은 그냥 빈칸) + 누적 칭찬.
// 메모 2026-10-12-app-flow-ui-design §2.4: 오늘 일지 도장 카드(평가에서 빼고 여기·메뉴로), 세로에서는 위아래로 쌓기.
import { statLevel, monthGrid, praiseLines } from '../../domain/xp.js';
import { CATEGORIES } from '../../domain/validate.js';
import { CAT_KO, CAT_EN, esc, plain, hm } from '../format.js';
import { mileage } from '../../domain/mileage.js';
import { monthChange } from '../../domain/month.js';
import { icon, catDot, backBtn } from '../icons.js';
import { stampMark } from '../stickers.js';

const ELEMENTS_KO = { jump: '왈츠 · 살코 · 토룹', spin: '업라이트 스핀', balance: '쓰리턴 · 에지', flex: '스파이럴 · 스플릿' };
const WD = ['일', '월', '화', '수', '목', '금', '토'];

export function mountStats(el, { store, repo, today, journal, coupons, home = () => 'menu', leave = () => store.set({ screen: home() }) }) {
  let ym = null; // [year, month]
  let stamped = false; // 방금 도장 받음(축하 한 줄)

  function render() {
    const t = today();
    if (!ym) ym = [Number(t.slice(0, 4)), Number(t.slice(5, 7))];
    const [y, m] = ym;
    const stats = repo.stats();
    const bars = CATEGORIES.map(c => {
      const { level, into, need } = statLevel(stats.xp[c]);
      const pct = Math.round((into / need) * 100);
      return `<div class="py-4 border-t border-line">
        <div class="flex items-center gap-3">${catDot(c, 10)}<div class="text-xl portrait:text-lg font-semibold whitespace-nowrap">${CAT_KO[c]}</div>
          <div class="h-7 px-2.5 rounded-full text-sm font-bold text-accent inline-flex items-center nums" style="background:color-mix(in srgb, var(--accent) 14%, transparent)">Lv ${level}</div><div class="flex-1"></div>
          <div class="text-base font-semibold text-muted nums">${into} / ${need}</div></div>
        <div class="mt-2.5 h-2 rounded-full bg-surface2 overflow-hidden"><div class="h-full rounded-full" style="width:${pct}%;background:var(--cat-${c}, var(--accent))"></div></div>
        <div class="mt-1.5 text-sm font-medium text-muted">${ELEMENTS_KO[c]}</div></div>`;
    }).join('');
    const grid = monthGrid(y, m, repo.sessions(), repo.days());
    const cell = c => {
      if (!c) return '<div></div>';
      const isToday = c.date === t;
      const mark = c.state === 'stamp' ? `<span class="text-accent">${stampMark(repo.sessions(), c.date)}</span>` : c.state === 'done' ? `<span class="text-accent">${icon('check')}</span>` : '';
      const { note, memo } = repo.day(c.date) ?? {};
      const wrote = !!note;
      const canOpen = c.date <= t;
      return `<${canOpen ? `button data-action="journal" data-date="${c.date}" aria-label="${c.day}일 일지${memo ? `, ${esc(memo)}` : ''}"` : 'div'} class="relative min-w-0 h-[58px] rounded-xl flex flex-col items-center justify-center gap-0.5 ${isToday ? 'ring-2 ring-[color:var(--accent)]' : ''} ${c.state !== 'none' ? 'bg-surface2' : ''}">
        <div class="text-[15px] font-semibold ${c.state !== 'none' ? '' : 'text-muted'} leading-none nums">${c.day}</div><div class="text-lg leading-none h-[18px] flex">${mark}</div>${memo ? `<div class="w-full px-0.5 text-[11px] leading-[13px] truncate">${esc(memo)}</div>` : ''}${wrote ? '<span class="absolute top-1.5 right-1.5 w-1.5 h-1.5 rounded-full bg-accent"></span>' : ''}</${canOpen ? 'button' : 'div'}>`;
    };
    const praise = praiseLines(stats, { year: y, month: m });
    // 쌓인 훈련 시간 — 계획 2026-12-27-time-mileage-plan 2. 줄지 않는 숫자만 보여 준다
    const mi = mileage({ today: t, sessions: repo.sessions(), days: repo.days(), settings: repo.settings() });
    const top = Math.max(60, ...mi.recent.map(w => w.totalMin));
    const weekBars = mi.recent.map((w, i) => `<div class="flex-1 h-full flex items-end" title="${Number(w.start.slice(5, 7))}월 ${Number(w.start.slice(8))}일 주 ${hm(w.totalMin)}"><div class="w-full rounded-t-md" style="height:${Math.max(4, Math.round((w.totalMin / top) * 100))}%;background:${i === mi.recent.length - 1 ? 'var(--accent)' : 'color-mix(in srgb, var(--accent) 35%, transparent)'}"></div></div>`).join('');
    const timeCard = `<div class="card shrink-0 rounded-3xl px-6 py-5">
          <div class="kicker">Time</div><div class="text-xl font-bold tracking-tight mb-2">쌓인 훈련 시간</div>
          <div class="flex items-end gap-5 flex-wrap">
            <div><div class="text-sm font-semibold text-muted">이번 주</div><div data-ref="weekTime" class="text-[32px] short:text-2xl font-bold tracking-tight nums whitespace-nowrap">${hm(mi.week.totalMin)}</div>
              <div class="text-sm font-medium text-muted nums whitespace-nowrap">빙상 ${hm(mi.week.iceMin)} · 지상 ${hm(mi.week.groundMin)}</div></div>
            <div><div class="text-sm font-semibold text-muted">지금까지</div><div data-ref="totalTime" class="text-2xl short:text-xl font-bold nums whitespace-nowrap">${hm(mi.totalMin)}</div>
              <div class="text-sm font-medium text-muted nums whitespace-nowrap">마일리지 <b data-ref="points" class="text-accent">${mi.points.toLocaleString('ko-KR')}</b>점</div></div>
          </div>
          <div class="mt-3 h-14 flex items-end gap-1" aria-label="최근 12주 훈련 시간">${weekBars}</div>
          <div class="mt-1 flex text-xs font-medium text-muted"><span class="flex-1">11주 전</span><span>이번 주</span></div>
          ${home() !== 'family' ? '<button data-action="coupons" class="mt-3 w-full h-12 rounded-xl bg-surface2 text-lg font-semibold">마일리지 선물</button>' : ''}
        </div>`;
    // 한 달 동안 달라진 점 — 늘었을 때만 지난 것과 견준다(줄었거나 앞 기록이 없으면 지금 숫자만)
    const mc = monthChange(repo.sessions(), t);
    const change = (key, title, fmt, praiseUp) => {
      const now = mc.now[key], before = mc.before[key], up = before > 0 && now > before;
      const max = Math.max(now, before, 1);
      const bar = (label, v, color) => `<div class="flex items-center gap-2 text-sm font-semibold"><span class="w-16 shrink-0 text-muted">${label}</span>
          <div class="flex-1 h-3 rounded-full bg-surface2 overflow-hidden"><div class="h-full rounded-full" style="width:${Math.round((v / max) * 100)}%;background:${color}"></div></div>
          <span class="w-24 shrink-0 text-right nums">${fmt(v)}</span></div>`;
      return `<div class="mt-2"><div class="text-base font-semibold">${title}</div>
        ${before > 0 && now >= before ? bar('지난 4주', before, 'color-mix(in srgb, var(--accent) 35%, transparent)') : ''}
        ${bar('요즘 4주', now, 'var(--accent)')}
        ${up ? `<div class="text-base font-bold text-accent">${praiseUp(now - before)}</div>` : ''}</div>`;
    };
    const monthCard = `<div data-ref="month" class="card shrink-0 rounded-3xl px-6 py-4">
          <div class="kicker">4 weeks</div><div class="text-xl font-bold tracking-tight">한 달 동안 달라진 점</div>
          ${change('days', '운동한 날', v => `${v}일`, d => `${d}일 더 했어! 멋지다`)}
          ${change('minutes', '운동 시간', hm, d => `${hm(d)} 더 늘었어! 대단해`)}
        </div>`;
    const mine = repo.sessions().filter(x => x.date === t); // 도장 받은 뒤 하나 더 해도 다시 묻지 않는다
    const pending = !mine.some(x => x.stamp) && (mine.length > 0 || !repo.day(t));
    const stampCard = stamped ? `<div class="shrink-0 mx-6 portrait:mx-3 mt-1 text-2xl font-bold text-accent flex items-center gap-2">${stampMark(repo.sessions(), t)}도장 쾅! 일지까지 최고야</div>`
      : pending && home() !== 'family' ? `<button data-action="journal" data-date="${t}" class="card shrink-0 mx-6 portrait:mx-3 mt-1 min-h-[64px] rounded-2xl px-5 text-left text-lg font-semibold flex items-center gap-3 border-2 border-accent">
          <span class="text-accent text-2xl">${icon('book')}</span><span class="flex-1">오늘 훈련일지 쓰기</span><span class="text-accent text-2xl">${icon('medal')}</span></button>` : '';
    el.innerHTML = `
      <header class="h-[76px] shrink-0 px-6 portrait:px-3 flex items-center gap-4">
        ${backBtn()}
        <div class="text-[28px] font-bold tracking-tight">내 스탯</div>
      </header>
      ${stampCard}
      <div class="flex-1 min-h-0 grid grid-cols-2 portrait:grid-cols-1 portrait:auto-rows-max portrait:overflow-y-auto short:auto-rows-max short:overflow-y-auto gap-4 p-6 pt-4 portrait:p-3 portrait:gap-3">
        <section class="min-h-0 flex flex-col gap-4 portrait:gap-3">
          ${timeCard}
          <div class="card min-h-0 flex-1 overflow-y-auto portrait:flex-none portrait:overflow-visible short:flex-none short:overflow-visible rounded-3xl px-6 py-5">
            <div class="kicker">Skills</div><div class="text-xl font-bold tracking-tight mb-1">4대 능력치</div><div class="[&>div:first-child]:border-t-0">${bars}</div>
          </div>
        </section>
        <section class="min-h-0 flex flex-col gap-4 portrait:gap-3 overflow-y-auto portrait:overflow-visible short:overflow-visible">
          <div class="card shrink-0 rounded-3xl px-5 py-4">
            <div class="flex items-center gap-3 mb-2">
              <button data-action="prev" class="h-11 w-11 rounded-xl bg-surface2 text-xl flex items-center justify-center" aria-label="이전 달">${icon('chevronLeft')}</button>
              <div class="text-xl font-bold flex-1 text-center nums">${y}년 ${m}월</div>
              <button data-action="next" class="h-11 w-11 rounded-xl bg-surface2 text-xl flex items-center justify-center" aria-label="다음 달">${icon('chevronRight')}</button>
            </div>
            <div class="grid grid-cols-7 gap-1 text-center text-sm font-semibold text-muted mb-1">${WD.map(d => `<div>${d}</div>`).join('')}</div>
            <div data-ref="cal" class="grid grid-cols-7 gap-1">${grid.flat().map(cell).join('')}</div>
            <div class="mt-2 text-sm text-muted">날짜를 누르면 그날 일지를 볼 수 있어</div>
          </div>
          ${monthCard}
          <div class="card shrink-0 rounded-3xl px-6 py-5">
            <div class="kicker">So far</div><div class="text-xl font-bold tracking-tight mb-2">지금까지 쌓은 노력</div>
            ${praise.map(l => `<div class="text-lg font-semibold leading-relaxed">${esc(plain(l))}</div>`).join('')}
          </div>
        </section>
      </div>`;
  }

  el.addEventListener('click', e => {
    const b = e.target.closest('[data-action]');
    if (!b) return;
    const [y, m] = ym;
    if (b.dataset.action === 'back') leave();
    if (b.dataset.action === 'coupons') coupons.open();
    if (b.dataset.action === 'journal') { const { date } = b.dataset; journal.open(date, r => { stamped = r.stamped && date === today(); render(); }); }
    if (b.dataset.action === 'prev') { ym = m === 1 ? [y - 1, 12] : [y, m - 1]; render(); }
    if (b.dataset.action === 'next') { ym = m === 12 ? [y + 1, 1] : [y, m + 1]; render(); }
  });
  store.subscribe((st, prev) => { if (st.screen !== 'stats') return;
    if (prev.screen !== 'stats') { ym = null; stamped = false; render(); } else if (st.recordsTick !== prev.recordsTick) render();
  });
  return { render };
}
