// 메뉴 — 첫 화면 · 운동하기 · 바꾸기 · 운동 후 회복하기 (docs/specs/2027-01-01-menu-line-design.md)
import { byId } from '../../data/exercises.js';
import { trimToFit, swapItem, swapChoices } from '../../domain/cart.js';
import { loadSwaps, saveSwap } from '../../domain/swaps.js';
import { resumeLeft, startPlan } from '../../domain/resume.js';
import { summarize } from '../../domain/planner.js';
import { weekStamps } from '../../domain/sticker.js';
import { CAT_KO, PLACE_KO, esc, minutes } from '../format.js';
import { weekday, addDays } from '../../domain/dates.js';
import { icon, backBtn } from '../icons.js';
import { weeklyLoad, loadMessage } from '../../domain/load.js';
import { BACKUP_MSG, BACKUP_HINT } from '../../app/backup.js';
import { toEvaluate } from '../../domain/single.js';
import { createRecipeSheets, saveAsRecipe } from '../recipeSheets.js';
import { stampMark } from '../stickers.js';
import { lineRow, changeButton, changeView, pickList, stampRow, playLabel, PURPLE, ACCENT } from '../menuLine.js';

const ERR_KO = { full: '오늘은 이 정도면 충분해!', duplicate: '이미 담겨 있어요', unknown: '담을 수 없는 동작이에요', noImpact: '오늘은 점프 쉬는 날이야', notYet: '아직 배우기 전 동작이에요', notInTable: '이번 주 점프 표에 없어요', late: '지금은 스트레칭만 할 수 있어. 푹 쉬자' };
const JUMP_FULL = '오늘 점프는 다 했어';
const COUNT_KO = ['', '한', '두', '세', '네', '다섯', '여섯', '일곱', '여덟', '아홉', '열'];
const CAR_NOTE = { car: '안전벨트는 맨 채로, 아프면 바로 멈추기', carParked: '안전한 곳에 주차한 뒤에만(신호 대기 중에는 안 돼요), 아프면 바로 멈추기' };
// 어느 줄을 세울지는 요일이 아니라 오늘 실제로 짜인 계획으로 정한다
const kindOf = p => (p.tooLate || p.stretchOnly ? 'stretch' : p.iceDay ? 'ice' : p.restDay || p.fullRest ? 'rest' : 'ground');
const josa = word => ((word.charCodeAt(word.length - 1) - 0xac00) % 28 ? '을' : '를');

export function mountMenu(el, { store, repo, today, local, planArgs, rebuildPlan, backup, keep, journal, review, opinions, songs, onPick, onStart, onSingle, onResume, onEvaluate, home = () => 'menu' }) {
  let view = 'first', sheet = null, carTab = 'car', slot = null, snap = null, savedMenu = null;
  let toast = '', toastTimer = null;

  function flash(msg) {
    toast = msg;
    clearTimeout(toastTimer);
    toastTimer = setTimeout(() => { toast = ''; render(); }, 2200);
    toastTimer.unref?.();
    render();
  }

  // ── 오늘 기록 ──
  const sessionsToday = () => repo.sessions().filter(s => s.date === today());
  function doneToday() {
    const any = new Set(), all = new Set();
    for (const s of sessionsToday()) for (const r of s.results ?? []) {
      if (!r.setsDone) continue;
      any.add(r.exerciseId);
      if (r.setsDone >= r.setsPlanned) all.add(r.exerciseId);
    }
    return { any, all };
  }
  const doneLabel = (d, id) => (d.all.has(id) ? '다 했어요' : d.any.has(id) ? '했어요' : '');
  const groupItem = (st, id) => (st.singles?.groups ?? []).flatMap(g => g.items).find(i => i.id === id);
  const mainsOf = plan => plan.items.map((item, i) => ({ item, i })).filter(x => x.item.block === 'main');
  const mainIds = plan => mainsOf(plan).map(x => x.item.exerciseId);
  const itemMinutes = item => Math.max(1, minutes(summarize({ items: [item] }).totalSec));

  // 얼음 날·쉬는 날의 추천 카드: 오늘 바꾼 것이 있으면 바꾼 운동으로
  function cardsOf(st) {
    const swaps = loadSwaps(local, today());
    const cards = st.singles?.cards ?? [];
    const next = cards.map(c => groupItem(st, swaps.find(s => s.from === c.id)?.to) ?? c);
    // 겹침은 바꾼 뒤의 줄로 본다 — cardChoices 와 같은 기준이어야 보여 준 후보가 실제로 바뀐다
    return next.map((n, i) => (next.some((x, j) => j !== i && x.id === n.id) ? cards[i] : n));
  }
  function cardChoices(st, card) {
    const inLine = new Set(cardsOf(st).map(c => c.id));
    const group = st.singles.groups.find(g => g.id === card.group);
    const done = doneToday().any;
    return group.items.filter(i => !i.full && !done.has(i.id) && !inLine.has(i.id));
  }
  const slotChoices = (st, i) => {
    const done = doneToday().any;
    return swapChoices(st.plan, i, planArgs()).map(e => e.id).filter(id => !done.has(id));
  };

  // ── 알림: 안전 안내와 마무리 한 줄만 첫 화면, 나머지는 '알림 N개' ──
  const notice = (text, right = '') => `<div class="card w-full min-h-[64px] rounded-2xl bg-surface border border-line flex flex-wrap items-center gap-2 px-4 py-2"><div class="flex-1 min-w-[160px] text-lg short:text-base font-semibold">${text}</div>${right}</div>`;
  const small = (action, label, primary) => `<button data-action="${action}" class="h-12 px-4 rounded-2xl text-lg short:text-base font-bold ${primary ? 'bg-accent text-onphase' : 'bg-surface2'}">${label}</button>`;
  const wide = (action, ic, label) => `<button data-action="${action}" data-date="${today()}" class="card w-full min-h-[64px] rounded-2xl bg-surface text-lg font-bold flex items-center justify-center gap-2 px-4 border-2 border-accent">${icon(ic)}${label}</button>`;

  function alerts(st) {
    const plan = st.plan, out = [];
    const add = (html, front = false) => out.push({ html, front });
    const quiet = plan.fullRest || plan.stretchOnly;
    if (plan.restSuggested && !st.restDismissed) add(notice('오늘은 쉬어도 괜찮아. 몸도 쉬어야 커!', small('restLight', '스트레칭만', true) + small('restDismiss', '그래도 운동')), true);
    const load = weeklyLoad({ date: today(), sessions: repo.sessions(), settings: repo.settings(), days: repo.days() });
    if (!quiet && load.over && !st.loadDismissed && !st.restDismissed) add(notice(esc(loadMessage(load)), small('restLight', '스트레칭만', true) + small('loadDismiss', '알겠어')), true);
    const w = st.weather;
    if (w?.change && !st.weatherDismissed && !quiet) {
      const to = PLACE_KO[w.change.to];
      add(notice(w.change.kind === 'worse' ? `오늘 날씨가 바뀌었어요(${esc(w.change.reasons.join(', '))}). ${to}에서 할까요?` : `오늘 날씨가 괜찮아졌어요. ${to}에서 할까요?`,
        small('weatherGo', `${to}${w.change.to === 'playground' ? '로' : '으로'} 바꾸기`, true) + small('weatherDismiss', '그대로')));
    }
    if (w?.cold && !quiet && st.places.some(p => p === 'park' || p === 'playground')) add(notice('밖이 추워요. 웜업을 5분쯤 더 하고 시작해요.'));

    const mine = sessionsToday(), stamped = mine.some(s => s.stamp);
    if (home() !== 'family') {
      if (toEvaluate(mine, today())) add(wide('evaluate', 'check', stamped ? '오늘 마무리하기' : '오늘 마무리하고 도장 받기'), true);
      else if (mine.length && !stamped) add(wide('journal', 'book', '오늘 훈련일지 쓰고 도장 받기'), true);
      else if (!plan.restDay && !plan.stretchOnly && !repo.day(today()) && !st.iceDismissed) add(notice('오늘 빙상 연습도 했어?', `<button data-action="journal" data-date="${today()}" class="h-12 px-4 rounded-2xl bg-accent text-onphase text-lg font-bold">적기</button>` + small('iceLater', '다음에')));
    }
    if (weekday(today()) === 0 && review) {
      const done = repo.settings().weeks?.[addDays(today(), 1)]?.confirmedAt;
      add(notice(done ? '다음 주 계획을 정했어요.' : '이번 주 점검하고 다음 주 계획 세우기', small('review', done ? '다시 보기' : '점검하기', !done)));
    }
    if (keep().button && backupDue() && !st.backupDismissed) add(notice(`이번 주 기록을 클라우드에 보관해 둘까? <span class="text-sm text-muted">${BACKUP_HINT}</span>`, small('backup', '보관하기', true) + small('backupLater', '다음에')));
    if (st.updateReady) add(`<button data-action="update" class="card w-full min-h-[64px] rounded-2xl bg-surface border border-line text-lg font-bold px-4">새 버전이 있어요 — 눌러서 새로고침</button>`);
    if (plan.aiMeta?.cheer) add(notice(esc(plan.aiMeta.cheer)));
    const front = out.find(a => a.front);
    return { front, rest: out.filter(a => a !== front) };
  }

  function backupDue() {
    if (repo.sessions().length + Object.keys(repo.days()).length < 3) return false;
    const last = repo.settings().lastBackupAt;
    return !last || Date.parse(today()) - Date.parse(last) >= 7 * 86400000;
  }

  // ── 창 ──
  const sheetFrame = (close, kicker, title, body, done = false) => `<div class="fixed inset-0 z-40 flex items-center justify-center p-3" role="dialog" aria-modal="true" aria-label="${title}" style="background:color-mix(in srgb, var(--text) 28%, transparent)">
      <div class="w-[860px] max-w-full max-h-full flex flex-col rounded-[28px] bg-surface shadow-2xl p-6 portrait:p-4 gap-3">
        <div class="shrink-0 flex items-center gap-3">
          ${backBtn(close)}
          <div class="flex-1 min-w-0"><div class="kicker flex items-center gap-2">${kicker}</div>
            <div class="text-2xl font-bold tracking-tight">${title}</div></div>
          ${done === true ? `<button data-action="${close}" class="h-14 px-6 rounded-2xl bg-ink text-bg text-lg font-bold flex items-center gap-2">${icon('check')}다 했어</button>` : done || ''}
        </div>
        <div data-ref="cards" data-view="${close}" class="scroll-y min-h-0 flex flex-col gap-2 pr-1">${body}</div>
      </div></div>`;

  const moreHint = row => {
    const more = row.previousElementSibling; // 바꾸기 화면의 줄은 앞 형제가 바닥 띠·위쪽 줄이다
    if (more?.dataset.ref === 'more') more.classList.toggle('invisible', row.scrollLeft + row.clientWidth >= row.scrollWidth - 2);
  };
  // 처음 그린 뒤·그림이 실린 뒤·화면 크기가 바뀐 뒤를 한꺼번에 본다
  const sizes = globalThis.ResizeObserver && new ResizeObserver(() => el.querySelectorAll('[data-ref="row"]').forEach(moreHint));

  const recipes = createRecipeSheets({
    repo, store, today, sheetFrame, flash, rebuildPlan,
    todayButton: () => {
      const plan = store.get().plan;
      const ids = mainIds(plan);
      return kindOf(plan) === 'ground' && ids.length ? `<button data-action="saveRecipe" class="h-14 w-full shrink-0 rounded-2xl bg-surface2 text-lg font-bold">${savedMenu === ids.join() ? '레시피에 담았어' : '오늘 메뉴를 레시피에 담기'}</button>` : '';
    },
  });

  function picksSheet(st) {
    const cards = st.picks.map(p => `<button data-action="pick" data-pick="${p.id}" aria-pressed="${p.id === st.pick?.id}" class="min-h-[64px] rounded-2xl p-4 text-left border-2 ${p.id === st.pick?.id ? 'border-accent' : 'border-line'}">
      <span class="block text-xl font-bold">${esc(p.title)}</span><span class="block text-base text-muted">${p.id === 'light' ? '강한 착지 없이 · ' : ''}약 ${minutes(p.plan.totalSec)}분</span></button>`).join('');
    return sheetFrame('closeSheet', 'Pick', '다른 추천', cards);
  }

  // ── 화면 ──
  function sideIndex() {
    const tab = (action, name, text, label) => `<button data-action="${action}" class="card w-14 h-16 short:h-12 rounded-l-2xl border border-r-0 border-line flex flex-col items-center justify-center gap-0.5 text-xl" aria-label="${label}">${icon(name)}<span class="text-xs font-bold">${text}</span></button>`;
    const family = home() === 'family';
    return `<nav class="relative shrink-0 flex flex-col justify-center gap-1.5" aria-label="메뉴">
      ${family ? tab('family', 'back', '이번 주', '이번 주 보기') : ''}${tab('records', 'medal', '기록', '해낸 기록')}${tab('stats', 'chart', '스탯', '내 스탯')}${tab('study', 'book', '공부', '피겨 공부')}${songs ? tab('music', 'music', '음악', '내 음악') : ''}${opinions ? tab('opinions', 'edit', '의견', '의견 상자') : ''}${family ? '' : tab('settings', 'gear', '설정', '설정')}
    </nav>`;
  }
  const shell = (main, after = '') => `<div class="flex-1 min-h-0 flex"><div class="flex-1 min-w-0 flex flex-col relative">${main}</div>${sideIndex()}</div>${after}`;
  const head = (title, right = '') => `<header class="shrink-0 flex flex-wrap items-center gap-x-4 gap-y-2 px-5 pt-4 pb-2 short:pt-2">${backBtn('up')}<h1 class="flex-1 min-w-0 text-[28px] short:text-xl font-bold tracking-tight narrow:text-xl break-keep">${title}</h1>${right}</header>`;
  const quietBtn = (action, label, extra = '') => `<button data-action="${action}" class="min-h-[48px] px-4 rounded-2xl bg-surface text-base font-bold ${extra}">${label}</button>`;
  const doneText = text => `<div class="h-[88px] short:h-14 flex items-center justify-center text-3xl short:text-xl font-bold">${text}</div>`;
  const emptyLine = '<div class="flex-1 flex items-center justify-center text-2xl font-bold">지금 할 운동이 없어요</div>';

  function resumeInfo(st) {
    const plan = st.plan, kind = kindOf(plan);
    if (kind === 'stretch') return null;
    if (kind === 'ground') {
      const run = local.get('run');
      if (run?.date !== today()) return null;
      const left = resumeLeft(run, plan, { settings: repo.settings(), sessions: sessionsToday() });
      const first = left && (left.items.find(i => i.block === 'main') ?? left.items[0]);
      return first ? { action: 'resume', id: first.exerciseId } : null;
    }
    const done = doneToday().any, cards = cardsOf(st);
    const next = cards.find(c => !done.has(c.id) && !c.full);
    return next && cards.some(c => done.has(c.id)) ? { action: 'single', id: next.id } : null;
  }

  function firstView(st, alert) {
    const resume = resumeInfo(st);
    const bottom = (action, label, sub, ic, extra = '') => `<button data-action="${action}" ${extra} class="flex-1 min-w-0 min-h-[96px] short:min-h-[56px] portrait:min-h-[64px] rounded-2xl bg-surface2 px-2 flex items-center justify-center gap-2 text-center">
      ${ic}<span class="min-w-0"><span class="block text-xl short:text-base font-bold break-keep">${label}</span>${sub ? `<span class="block text-base short:text-xs text-muted break-keep line-clamp-2">${sub}</span>` : ''}</span></button>`;
    return `<div class="absolute inset-0 -right-14 bg-surface"></div><div class="absolute left-0 -right-14 bg-surface2 border-t-2" style="border-color:var(--line);top:53%;height:18%"></div>
      <img src="characters/F02.webp" alt="${esc(byId('F02').name)}" class="absolute right-[6%] bottom-[36%] w-[60%] max-h-[51%] object-contain object-bottom pointer-events-none portrait:w-[70%] portrait:bottom-[40%] portrait:max-h-[28%]">
      <div class="relative flex-1 min-h-0 flex flex-col px-14 short:px-5 narrow:px-4 pt-5 short:pt-2 pb-5 short:pb-2">
        <div class="flex items-start gap-4 flex-wrap">
          ${home() === 'family' ? backBtn('family') : ''}
          ${stampRow(weekStamps(repo.sessions(), today()), date => stampMark(repo.sessions(), date))}
          <div class="flex-1 min-w-[260px] flex flex-col items-end gap-2">
            ${alert.front?.html ?? ''}
            ${alert.rest.length ? quietBtn('more', `알림 ${alert.rest.length}개`, 'border border-line') : ''}
          </div>
        </div>
        <div class="flex-1 min-h-0 flex flex-col justify-start items-start gap-8 short:gap-2 pt-12 short:pt-1 portrait:pt-4">
          <h1 class="text-[112px] short:text-5xl narrow:text-6xl leading-none font-extrabold tracking-tight whitespace-nowrap">운동하기</h1>
          <button data-action="line" class="w-[220px] h-[84px] short:w-44 short:h-14 rounded-2xl bg-go text-ongo text-3xl short:text-xl font-bold flex items-center justify-center gap-3">${playLabel('들어가기')}</button>
        </div>
        <div class="shrink-0 flex gap-3 portrait:flex-col portrait:gap-2">
          ${bottom('car', '운동 후 회복하기', '차 안에서', '')}
          ${bottom('records', '기록 보기', '', icon('medal', 'text-2xl'))}
          ${bottom('recipes', '나만의 레시피', '', icon('book', 'text-2xl'))}
          ${resume ? bottom(resume.action, '하던 운동 이어하기', `${esc(byId(resume.id).name)}부터`, '', resume.action === 'single' ? `data-id="${resume.id}"` : '') : ''}
        </div>
      </div>`;
  }

  function entriesOf(st, kind, d) {
    if (kind === 'ground' || kind === 'stretch') {
      const list = kind === 'ground' ? mainsOf(st.plan) : st.plan.items.map((item, i) => ({ item, i }));
      return list.map(({ item, i }) => {
        const id = item.exerciseId;
        return { id, name: byId(id).name, minutes: itemMinutes(item), done: doneLabel(d, id),
          change: kind === 'ground' && !d.any.has(id) && slotChoices(st, i).length ? changeButton(`data-slot="${i}"`, byId(id).name) : '' };
      });
    }
    return cardsOf(st).map(c => ({ id: c.id, name: c.name, minutes: c.min, note: byId(c.id).parked ? '주차 후에만' : '', full: c.full, done: doneLabel(d, c.id),
      change: !d.any.has(c.id) && cardChoices(st, c).length ? changeButton(`data-card="${c.id}"`, c.name) : '' }));
  }

  function lineView(st) {
    const plan = st.plan, kind = kindOf(plan), d = doneToday();
    const entries = entriesOf(st, kind, d);
    const n = entries.length;
    const title = !n ? '오늘의 운동' : kind === 'rest' ? '오늘은 쉬는 날' : kind === 'stretch' ? '가볍게 스트레칭만' : `오늘은 이렇게 ${COUNT_KO[n] ?? n} 가지`;
    const right = kind === 'ground' && st.picks.length ? quietBtn('others', '다른 추천', 'border border-line') : '';
    const notes = [];
    if (kind === 'ground') {
      const extra = [['warmup', '준비운동'], ['cooldown', '마무리 스트레칭']].filter(([b]) => plan.items.some(i => i.block === b)).map(x => x[1]);
      if (extra.length) notes.push(`${extra.join('과 ')}도 함께 해요`);
      if (st.recipeName) notes.push(`레시피: ${esc(st.recipeName)}`);
      if (st.recipeNote) notes.push(esc(st.recipeNote));
    }
    if (kind === 'ice') notes.push('얼음 타는 날이라 가볍게 골랐어요');
    if (plan.tooLate) notes.push('오늘은 푹 자는 것도 훈련이야. 스트레칭만 하고 자자!');
    else if (kind === 'stretch') notes.push(`${plan.restDay ? '쉬는 날이라' : plan.iceDay ? '얼음 탄 뒤에' : '오늘은'} 스트레칭만 가볍게 해요.`);

    const allDone = n > 0 && entries.every(e => (kind === 'ground' || kind === 'stretch' ? d.all : d.any).has(e.id));
    const next = entries.find(e => !d.any.has(e.id) && !e.full);
    let main = '';
    if (allDone) main = home() !== 'family' && toEvaluate(sessionsToday(), today())
      ? `<button data-action="evaluate" class="${PURPLE.replace('bg-go text-ongo', 'bg-accent text-onphase')}">${icon('check')}마무리하고 도장 받기</button>` : doneText('오늘 다 했어요');
    else if (kind === 'ground' && n) main = `<button data-action="start" class="${PURPLE}">${playLabel(`운동 시작 · 총 ${minutes(startPlan(plan, sessionsToday(), local.get('run')).totalSec)}분`)}</button>`;
    else if (kind === 'stretch' && n) main = `<button data-action="start" class="${PURPLE}">${playLabel('스트레칭 시작')}</button>`;
    else if (kind === 'ice' && next) main = `<button data-action="single" data-id="${next.id}" class="${PURPLE}">${playLabel(entries.some(e => d.any.has(e.id)) ? '다음 운동' : '운동 시작')}</button>`;
    else if (kind === 'rest') main = quietBtn('restStretch', '가볍게 스트레칭', 'w-full h-16 text-xl border-2 border-line');

    const more = [];
    if (kind === 'ice') more.push(quietBtn('restStretch', '스트레칭 이어서 하기'));
    if (kind !== 'stretch') more.push(quietBtn('pickList', '다른 운동 고르기'));
    if (kind === 'ground' && plan.overTime) more.push(quietBtn('trim', '50분 넘어요 · 세트 줄일까?'));
    if (kind === 'stretch' && st.restStretch) more.push(quietBtn('restBack', plan.restDay ? '그냥 쉴래요' : plan.iceDay ? '나중에 할래요' : '운동 메뉴 보기'));

    return `${head(title, right)}
      ${notes.length ? `<p class="shrink-0 px-6 text-lg short:px-3 short:text-xs text-muted">${notes.join(' · ')}</p>` : ''}
      ${entries.some(e => byId(e.id).parked) ? `<p class="shrink-0 px-6 short:px-3 text-lg short:text-xs font-semibold">${CAR_NOTE.carParked}</p>` : ''}
      ${n ? lineRow(entries, 'line') : emptyLine}
      <div class="shrink-0 bg-surface2 -mr-14 pl-7 pr-[84px] short:pl-3 short:pr-[68px] pb-5 short:pb-2 pt-2 flex flex-col short:flex-row-reverse short:items-center gap-2">
        ${more.length ? `<div class="flex flex-wrap justify-end gap-2">${more.join('')}</div>` : ''}
        <div class="short:flex-1 short:min-w-0">${main}</div>
      </div>`;
  }

  function carView(st) {
    const d = doneToday();
    const items = st.singles?.groups.find(g => g.id === carTab)?.items ?? [];
    const next = items.find(i => !d.any.has(i.id));
    const tabs = [['car', '벨트 맨 채'], ['carParked', '차 세우고']].map(([id, label]) => `<button data-action="carTab" data-tab="${id}" aria-pressed="${carTab === id}" class="h-14 short:h-12 px-6 rounded-2xl text-lg font-bold ${carTab === id ? 'bg-accent text-onphase' : 'bg-surface border border-line'}">${label}</button>`).join('');
    return `${head('운동 후 회복하기', `<div class="flex gap-2">${tabs}</div>`)}
      <p class="shrink-0 px-6 text-lg short:text-sm font-semibold">${CAR_NOTE[carTab]}</p>
      ${items.length ? lineRow(items.map(i => ({ id: i.id, name: i.name, minutes: i.min, done: doneLabel(d, i.id) })), `car-${carTab}`) : emptyLine}
      <div class="shrink-0 bg-surface2 -mr-14 pl-7 pr-[84px] short:pl-3 short:pr-[68px] pb-5 short:pb-2 pt-2">
        ${next ? `<button data-action="single" data-id="${next.id}" class="${PURPLE}">${playLabel('시작')}</button>` : items.length ? doneText('다 했어요') : ''}
      </div>`;
  }

  // 바꾸는 자리의 후보. 못 바꾸게 되었으면(날이 바뀜·이미 함) null
  function changing(st) {
    const kind = kindOf(st.plan), d = doneToday();
    if (kind === 'stretch') return null;
    if (kind === 'ground') {
      const item = st.plan.items[slot?.i];
      if (item?.block !== 'main' || d.any.has(item.exerciseId)) return null;
      const top = mainsOf(st.plan).map(x => ({ id: x.item.exerciseId, data: `data-slot="${x.i}"`, selected: x.i === slot.i, locked: d.any.has(x.item.exerciseId) }));
      return { current: item.exerciseId, ids: [item.exerciseId, ...slotChoices(st, slot.i)].sort(), top };
    }
    const cards = cardsOf(st);
    const card = cards.find(c => c.id === slot?.card);
    if (!card || d.any.has(card.id)) return null;
    const top = cards.map(c => ({ id: c.id, data: `data-card="${c.id}"`, selected: c.id === card.id, locked: d.any.has(c.id) }));
    return { current: card.id, ids: [card.id, ...cardChoices(st, card).map(i => i.id)].sort(), top };
  }

  function render() {
    const st = store.get();
    if (!st.plan) return;
    const scrolled = [...el.querySelectorAll('[data-ref="cards"]')].map(c => [c.dataset.view, c.scrollTop]);
    const slid = [...el.querySelectorAll('[data-ref="row"]')].map(c => [c.dataset.view, c.scrollLeft]);
    const typing = document.activeElement?.dataset?.ref === 'recipeName' ? document.activeElement : null;
    const caret = typing ? [typing.selectionStart, typing.selectionEnd] : null;

    const change = view === 'change' ? changing(st) : null;
    if (view === 'change' && !change) view = 'line';
    if (view === 'pickList' && kindOf(st.plan) === 'stretch') view = 'line';
    const alert = alerts(st);
    if (sheet === 'others' && !(st.picks.length && kindOf(st.plan) === 'ground')) sheet = null;
    if (sheet === 'alerts' && !alert.rest.length) sheet = null;

    let main;
    if (view === 'line') main = lineView(st);
    else if (view === 'car') main = carView(st);
    else if (view === 'change') {
      const cat = CAT_KO[byId(change.current).category];
      main = `${head(`${cat}${josa(cat)} 골라 봐`, quietBtn('revert', '되돌리기', 'h-14 px-7 border border-line'))}
        ${changeView(change.top, change.ids, change.current)}
        <div class="shrink-0 px-7 short:px-3 py-4 short:py-2"><button data-action="up" class="${ACCENT}">다 골랐어요</button></div>`;
    } else if (view === 'pickList') main = head('다른 운동 고르기') + pickList(st.singles?.groups.filter(g => !g.id.startsWith('car')) ?? []);
    else main = firstView(st, alert);

    const layer = sheet === 'alerts' ? sheetFrame('closeSheet', '', '알림', alert.rest.map(a => a.html).join(''))
      : sheet === 'others' ? picksSheet(st)
      : recipes.html(sheet === 'recipes');
    el.innerHTML = shell(main, `${layer}${toast ? `<div role="status" class="fixed left-1/2 -translate-x-1/2 bottom-6 z-50 rounded-2xl bg-ink text-bg px-6 py-4 text-xl font-bold max-w-[90%] text-center">${esc(toast)}</div>` : ''}`);

    for (const [v, top] of scrolled) { const c = el.querySelector(`[data-ref="cards"][data-view="${v}"]`); if (c) c.scrollTop = top; }
    for (const [v, left] of slid) { const c = el.querySelector(`[data-ref="row"][data-view="${v}"]`); if (c) c.scrollLeft = left; }
    sizes?.disconnect();
    for (const row of el.querySelectorAll('[data-ref="row"]')) { sizes?.observe(row); if (row.firstElementChild) sizes?.observe(row.firstElementChild); }
    if (typing) { const input = el.querySelector('[data-ref="recipeName"]'); input?.focus(); input?.setSelectionRange(...caret); }
  }

  const err = code => code && flash(code === 'contacts' ? `${JUMP_FULL}. 다른 걸 해 볼까?` : ERR_KO[code] ?? '지금은 할 수 없어. 다른 걸 골라 줘');

  function back() {
    if (recipes.isEditing()) recipes.back();
    else if (sheet) sheet = null;
    else if (view === 'change' || view === 'pickList') view = 'line';
    else view = 'first';
    render();
  }

  function choose(id) {
    const st = store.get();
    if (kindOf(st.plan) === 'ground') {
      const from = st.plan.items[slot.i].exerciseId;
      if (id === from) return;
      const r = swapItem(st.plan, slot.i, id, { progress: planArgs().progress });
      if (r.error) return err(r.error);
      saveSwap(local, today(), from, id);
      store.set({ plan: r.plan });
    } else if (id !== slot.card) {
      // 카드 줄: 바꾼 카드는 원래 추천 카드를 기준으로 남긴다(saveSwap 이 이어 붙임)
      saveSwap(local, today(), slot.card, id);
      slot = { card: id };
    }
    render();
  }

  el.addEventListener('click', e => {
    const b = e.target.closest('[data-action]');
    if (!b || b.disabled) return;
    const { dataset } = b, action = dataset.action;
    if (recipes.click(action, dataset)) { render(); return; }
    const st = store.get();
    const plan = st.plan;
    switch (action) {
      case 'records': case 'stats': case 'study': case 'family': case 'settings': store.set({ screen: action }); return;
      case 'opinions': opinions.open(); return;
      case 'music': songs.open(); return;
      case 'line': view = 'line'; break;
      case 'car': view = 'car'; carTab = 'car'; break;
      case 'carTab': carTab = dataset.tab; break;
      case 'pickList': view = 'pickList'; break;
      case 'up': case 'closeSheet': back(); return;
      case 'more': sheet = 'alerts'; break;
      case 'others': sheet = 'others'; break;
      case 'recipes': sheet = 'recipes'; savedMenu = null; break;
      case 'saveRecipe': {
        const ids = mainIds(plan);
        if (savedMenu === ids.join()) return;
        const name = saveAsRecipe(repo, ids);
        if (name) savedMenu = ids.join();
        flash(name ? `'${name}'에 담았어` : '저장하지 못했어. 다시 눌러 줘');
        return;
      }
      case 'change': {
        const next = dataset.card ? { card: dataset.card } : { i: Number(dataset.slot) };
        if (view !== 'change') snap = { date: today(), plan, swaps: loadSwaps(local, today()), slot: next };
        slot = next;
        view = 'change';
        break;
      }
      case 'choose': choose(dataset.id); return;
      case 'revert':
        // 바꾸기를 연 채 날이 바뀌었으면 어제 것은 버리고 오늘 줄로
        if (snap.date !== today()) { view = 'line'; rebuildPlan(); break; }
        local.set('swaps', { date: today(), list: snap.swaps });
        slot = snap.slot;
        if (kindOf(plan) === 'ground') store.set({ plan: snap.plan });
        break;
      case 'single': err(onSingle(dataset.id)); return;
      case 'start': {
        // 누른 순간에 다시 짠다 — 그새 늦은 밤·쉬는 날이 되었으면 시작하지 않고 새 줄을 보여 준다
        const before = kindOf(plan);
        rebuildPlan();
        if (kindOf(store.get().plan) !== before) return flash('시간이 바뀌어서 오늘 운동을 다시 짰어');
        onStart(startPlan(store.get().plan, sessionsToday(), local.get('run')));
        return;
      }
      case 'resume': Promise.resolve(onResume()).then(ok => { if (ok === false) flash('이어 할 수 없어. 다시 골라 줘'); }); return;
      case 'evaluate': onEvaluate(); return;
      case 'trim': store.set({ plan: trimToFit(plan) }); break;
      case 'pick': {
        sheet = null;
        // 새로 고른 추천·레시피에는 어제 줄에서 바꾼 짝을 안 씌운다. 못 고르면(main.js 가 되돌림) 바꾼 것도 되돌림
        const swaps = local.get('swaps'), changed = store.get().pick?.id !== dataset.pick;
        if (changed) local.remove('swaps');
        onPick(dataset.pick);
        if (changed && swaps && store.get().pick?.id !== dataset.pick) { local.set('swaps', swaps); rebuildPlan(); }
        if (kindOf(store.get().plan) !== 'ground') return flash('오늘은 레시피 대신 정해진 운동을 해요');
        view = 'line';
        break;
      }
      case 'restLight': sheet = null; store.set({ restStretch: true, restDismissed: true, loadDismissed: true }); rebuildPlan(); break;
      case 'restDismiss': store.set({ restDismissed: true }); break;
      case 'loadDismiss': store.set({ loadDismissed: true }); break;
      case 'iceLater': store.set({ iceDismissed: true }); break;
      case 'restStretch': case 'restBack': store.set({ restStretch: action === 'restStretch' }); rebuildPlan(); break;
      case 'backup': backup.run().then(r => { if (BACKUP_MSG[r]) flash(BACKUP_MSG[r]); }); return;
      case 'backupLater': store.set({ backupDismissed: true }); break;
      case 'update': st.updateReady?.postMessage('skipWaiting'); return;
      case 'journal': journal.open(dataset.date ?? today(), r => { if (r.stamped) flash('도장 쾅! 일지까지 최고야'); else if (r.saved) flash('저장했어'); }); return;
      case 'weatherGo': { const places = [st.weather.change.to]; sheet = null; store.set({ places, weatherDismissed: true }); rebuildPlan(); break; }
      case 'weatherDismiss': store.set({ weatherDismissed: true }); break;
      case 'review': review.open(r => { if (r.saved) { flash('다음 주 계획을 정했어요'); rebuildPlan(); } else render(); }); return;
      default: return;
    }
    render();
  });
  el.addEventListener('input', e => recipes.input(e.target));
  el.addEventListener('scroll', e => { if (e.target.dataset?.ref === 'row') moreHint(e.target); }, true);

  store.subscribe(st => {
    if (st.screen !== 'menu') {
      // 운동하기·회복하기에서 시작한 운동은 끝나면 그 줄로. 다른 화면에 다녀오면 첫 화면.
      if (st.screen !== 'player') view = 'first';
      sheet = null;
      recipes.drop();
      return;
    }
    render();
  });
  render();

  return {
    render,
    praise: flash,
    isOpen: () => sheet !== null || view !== 'first',
    back,
  };
}
