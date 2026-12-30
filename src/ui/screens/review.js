// 일요일 점검 · 다음 주 계획 — docs/plans/2026-12-27-week-plan-plan.md. 일요일 메뉴의 카드에서 연다.
// 적은 글은 settings.weeks(8주)와 가족 서버로도 가는 점검 칸(review-월요일, 계속)에 둔다. AI 요청에는 넣지 않는다.
import { esc, PLACE_KO } from '../format.js';
import { icon, backBtn } from '../icons.js';
import { addDays, weekday } from '../../domain/dates.js';
import { dayPlan } from '../../domain/schedule.js';
import { weekStartOf } from '../../domain/load.js';
import { verdictFor } from '../../domain/weather.js';
import { VOLUMES, VOLUME_KO, suggestVolume, reviewPrefill, trainDays, autoPlace, planWeek } from '../../domain/week.js';

const WD = ['일', '월', '화', '수', '목', '금', '토'];
const PLACES = ['home', 'gym', 'park', 'playground'];
const KEEP_WEEKS = 8;
const md = d => { const [, m, dd] = d.split('-').map(Number); return `${m}월 ${dd}일 ${WD[weekday(d)]}`; };

export function mountReview(el, { repo, today, weather }) {
  let cur = null;

  function open(onClose) {
    const date = today();
    const next = addDays(weekStartOf(date), 7);
    const settings = repo.settings();
    const saved = settings.weeks?.[next];
    const pre = reviewPrefill({ date, sessions: repo.sessions(), settings, days: repo.days() });
    const { [next]: _, ...others } = settings.weeks ?? {};
    const wedDefault = dayPlan(addDays(next, 2), { ...settings, weeks: others })?.kind === 'ice';
    const r = settings[`review-${next}`] ?? saved?.review ?? {}; // 다른 기기에서 먼저 쓴 글도 채워, 저장할 때 덮지 않게
    cur = {
      date, next, onClose, pre, verdicts: {}, saved: saved?.days ?? {},
      iceHours: r.iceHours ?? pre.iceHours, groundHours: r.groundHours ?? pre.groundHours,
      pain: r.pain ?? '', tired: r.tired ?? 3, good: r.good ?? '', bad: r.bad ?? '', events: r.events ?? '',
      wedIce: saved?.wedIce ?? wedDefault, volume: saved?.volume ?? null,
      picks: Object.fromEntries(Object.entries(saved?.days ?? {}).filter(([, v]) => v.by === 'family').map(([d, v]) => [d, v.place])),
      error: '',
    };
    render();
    const mine = cur; // 닫고 다시 연 창에 앞 창의 늦은 예보가 들어가지 않게
    if (settings.area && weather) {
      weather.get(settings.area).then(data => {
        if (cur !== mine || !data) return;
        cur.verdicts = Object.fromEntries(Array.from({ length: 7 }, (_, i) => addDays(next, i)).map(d => [d, verdictFor(data, d)]).filter(([, v]) => v));
        if (typing()) el.addEventListener('focusout', () => later(mine), { once: true }); else render(); // 쓰는 중이면 칸을 나온 뒤에
      }).catch(() => {});
    }
  }

  function close(result) {
    const done = cur?.onClose;
    cur = null;
    el.innerHTML = '';
    done?.(result);
  }

  const nextSettings = () => { const s = repo.settings(); return { ...s, weeks: { ...s.weeks, [cur.next]: { wedIce: cur.wedIce } } }; };
  const suggestion = () => suggestVolume({ pain: cur.pain, tired: cur.tired, totalHours: Number(cur.iceHours) + Number(cur.groundHours), growthSpurt: !!repo.settings().growthSpurt, done: cur.pre.done, planned: cur.pre.planned });
  const hasPain = () => cur.pain.trim() !== '';
  const chosen = () => (hasPain() ? 'noJump' : cur.volume ?? suggestion().volume);

  const typing = () => el.contains(document.activeElement) && document.activeElement.tagName === 'INPUT';
  // shortcut: 칸에서 나오며 바로 단추를 누르면 그 누름이 먼저 가도록 조금 늦게 그림
  const later = mine => setTimeout(() => cur === mine && !typing() && render(), 300);

  function render() {
    const top = el.firstElementChild?.scrollTop ?? 0; // 다시 그려도 보던 자리 그대로
    const s = nextSettings();
    const days = trainDays(cur.next, s);
    const sug = suggestion();
    const label = t => `<div class="text-base short:text-sm font-semibold text-muted">${t}</div>`;
    const field = (ref, value, ph) => `<input data-ref="${ref}" maxlength="200" value="${esc(value)}" placeholder="${ph}" class="w-full h-14 short:h-11 px-4 rounded-2xl bg-surface2 text-lg" style="-webkit-user-select:text;user-select:text">`;
    const hours = (ref, value) => `<input data-ref="${ref}" type="number" inputmode="decimal" min="0" max="40" step="0.5" value="${esc(value)}" class="w-24 h-12 short:h-10 px-3 rounded-xl bg-surface2 text-xl font-bold nums text-center">`;
    const seg = (action, items, on, extra = '') => `<div class="seg flex-wrap">${items.map(([v, t, dis]) => `<button data-action="${action}" data-value="${v}" ${extra} ${dis ? 'disabled' : ''} class="h-11 short:h-9 px-4 short:px-3 text-lg short:text-base ${v === on ? 'on' : ''} ${dis ? 'opacity-40' : ''}">${t}</button>`).join('')}</div>`;
    const dayRow = d => {
      const auto = autoPlace(d, s, cur.verdicts[d] ?? null, cur.saved[d]);
      const place = cur.picks[d] ?? auto.place;
      const weatherWhy = auto.bad ? `날씨: ${auto.bad.join(', ')} → 실내 추천` : cur.verdicts[d] ? '날씨 괜찮음' : '';
      const why = [cur.picks[d] ? '직접 고름' : '', weatherWhy].filter(Boolean).join(' · ');
      return `<div class="flex flex-wrap items-center gap-x-3 gap-y-1">
        <div class="w-28 text-lg font-semibold nums">${md(d)}</div>
        ${seg('rplace', PLACES.map(p => [p, PLACE_KO[p] + (p === auto.place ? ' · 추천' : '')]), place, `data-date="${d}"`)}
        ${why ? `<div class="text-base text-muted">${esc(why)}</div>` : ''}</div>`;
    };
    el.innerHTML = `
      <div class="fixed inset-0 z-[60] flex items-start justify-center p-3 pt-6 short:pt-2 overflow-y-auto" style="background:color-mix(in srgb, var(--text) 30%, transparent)">
        <div class="w-[760px] max-w-full rounded-[28px] bg-surface shadow-2xl p-7 portrait:p-5 short:p-4 flex flex-col gap-4 short:gap-2">
          <div class="flex items-center gap-3">
            ${backBtn('rclose')}
            <div class="flex-1 min-w-0">${label(`${md(cur.next)}요일부터 한 주`)}
              <div class="text-[28px] portrait:text-2xl short:text-xl font-bold tracking-tight">이번 주 점검 · 다음 주 계획</div></div>
          </div>
          ${cur.warned ? '<div class="text-lg font-semibold text-[color:var(--prep)]">쓴 글이 사라져요. 나갈까? 나가려면 뒤로를 한 번 더 눌러 줘</div>' : ''}
          <div class="flex flex-col gap-2">${label('1. 이번 주 실제로 한 시간 (기록에서 미리 채움)')}
            <div class="flex flex-wrap items-center gap-x-6 gap-y-2 text-lg"><span class="flex items-center gap-3">빙상${hours('iceHours', cur.iceHours)}시간</span><span class="flex items-center gap-3">지상${hours('groundHours', cur.groundHours)}시간</span>
              <span class="text-base text-muted">앱 운동 ${cur.pre.done}/${cur.pre.planned}일</span></div></div>
          <div class="flex flex-col gap-2">${label('2. 아픈 곳 (없으면 비워 두세요)')}${field('pain', cur.pain, '예: 왼쪽 무릎, 이틀째')}</div>
          <div class="flex flex-col gap-2">${label('3. 피곤한 정도 (1 가뿐함 – 5 많이 피곤함)')}${seg('rtired', [1, 2, 3, 4, 5].map(n => [String(n), String(n)]), String(cur.tired))}</div>
          <div class="flex flex-col gap-2">${label('4. 잘된 것 하나 · 아쉬운 것 하나')}${field('good', cur.good, '잘된 것')}${field('bad', cur.bad, '아쉬운 것')}</div>
          <div class="flex flex-col gap-2">${label('5. 다음 주 일정')}
            <div class="flex flex-wrap items-center gap-3"><div class="text-lg font-semibold">수요일 빙상</div>${seg('rwed', [['1', '있음'], ['0', '없음']], cur.wedIce ? '1' : '0')}</div>
            ${field('events', cur.events, '행사·대회·가족 일정 (있으면)')}
            ${days.length ? days.map(dayRow).join('') : '<div class="text-lg text-muted">다음 주는 앱 운동 날이 없어요.</div>'}
            ${repo.settings().area ? '' : '<div class="text-base text-muted">설정에서 동네를 고르면 날씨를 보고 장소를 추천해요.</div>'}</div>
          <div class="flex flex-col gap-2">${label('다음 주 운동 양')}
            <div class="text-lg font-semibold">추천: ${VOLUME_KO[sug.volume]} <span class="text-muted font-medium">(${esc(sug.why)})</span></div>
            ${seg('rvol', VOLUMES.map(v => [v, VOLUME_KO[v], hasPain() && v !== 'noJump']), chosen())}
            ${hasPain() ? '<div class="text-base text-muted">아픈 곳을 적은 주는 점프를 빼요.</div>'
    : chosen() === 'up' ? '<div class="text-base text-muted">잘하고 있으면 앱이 동작 단계를 하나씩 올려요.</div>' : ''}</div>
          <div class="text-base short:text-sm text-muted">적은 글은 가족 서버와 백업 파일에 보관해요. AI에는 보내지 않아요.</div>
          ${cur.error ? `<div class="text-lg font-semibold text-[color:var(--prep)]">${esc(cur.error)}</div>` : ''}
          <button data-action="rsave" class="h-16 short:h-12 rounded-2xl text-xl short:text-lg font-bold bg-accent text-white flex items-center justify-center gap-2">${icon('check')}이대로 정하기</button>
        </div>
      </div>`;
    el.firstElementChild.scrollTop = top;
  }

  function save() {
    const s = repo.settings();
    const settings = nextSettings();
    const days = planWeek({ weekStart: cur.next, settings, verdicts: cur.verdicts, picks: cur.picks, saved: cur.saved });
    const num = v => Math.max(0, Math.min(40, Number(v) || 0));
    const entry = {
      review: { iceHours: num(cur.iceHours), groundHours: num(cur.groundHours), pain: cur.pain.trim(), tired: cur.tired, good: cur.good.trim(), bad: cur.bad.trim(), events: cur.events.trim() },
      volume: chosen(), wedIce: cur.wedIce, days, confirmedAt: today(),
    };
    const oldest = addDays(cur.next, -7 * KEEP_WEEKS);
    const weeks = Object.fromEntries(Object.entries({ ...s.weeks, [cur.next]: entry }).filter(([k]) => k >= oldest));
    if (!repo.saveSettings({ weeks, [`review-${cur.next}`]: entry.review })?.ok) { cur.error = '저장 공간이 부족해서 저장하지 못했어요.'; render(); return; }
    close({ saved: true });
  }

  function back() {
    if (!cur) return;
    if (cur.dirty && !cur.warned) { cur.warned = true; render(); el.firstElementChild.scrollTop = 0; return; }
    close({ saved: false });
  }

  el.addEventListener('input', e => {
    const ref = e.target.dataset?.ref;
    if (!cur || !ref) return;
    cur[ref] = e.target.value;
    cur.dirty = true; cur.warned = false;
  });
  // 추천 양은 칸을 다 쓰고 나왔을 때 다시 그림 (쓰는 중에 그리면 한글 입력·받아쓰기가 끊김)
  el.addEventListener('change', e => { if (cur && ['pain', 'iceHours', 'groundHours'].includes(e.target.dataset?.ref)) later(cur); });
  el.addEventListener('click', e => {
    const b = e.target.closest('[data-action]');
    if (!b || b.disabled || !cur) return;
    const v = b.dataset.value;
    switch (b.dataset.action) {
      case 'rclose': back(); return;
      case 'rsave': save(); return;
      case 'rtired': cur.tired = Number(v); break;
      case 'rwed': cur.wedIce = v === '1'; break;
      case 'rvol': cur.volume = v; break;
      // 추천과 같은 곳이어도 가족이 고른 것으로 남김 (늦게 온 예보가 바꾸지 않게)
      case 'rplace': cur.picks[b.dataset.date] = v; break;
      default: return;
    }
    render();
  });

  return { open, isOpen: () => !!cur, back };
}
