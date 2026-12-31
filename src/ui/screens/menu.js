// 메뉴 화면 — 설계 메모 2026-10-12-app-flow-ui-design §2.3. 아이 혼자 쓰는 한 화면:
// 위 장소·짧게, 가운데 이어진 길(본운동은 끌기·위아래로 순서, 연필로 그 블록 바꾸기 창), 아래 큰 시작, 오른쪽 끝 세로 색인.
// 모양은 디자인 A 클린 라이트(2026-10-26): 흰 카드·색 점·선 아이콘, 굵기 낮춤.
import { byId } from '../../data/exercises.js';
import { candidatesFor, makeItem } from '../../domain/planner.js';
import { removeItem, addItem, moveItem, trimToFit, blockItems } from '../../domain/cart.js';
import { CAT_KO, CAT_EN, PLACE_KO, MODE_BADGE, esc, amountText, minutes } from '../format.js';
import { weekday, addDays } from '../../domain/dates.js';
import { icon, catDot, backBtn } from '../icons.js';
import { stageFor } from '../../data/level2.js';
import { weeklyLoad, loadMessage } from '../../domain/load.js';
import { BACKUP_MSG, BACKUP_HINT } from '../../app/backup.js';
import { toEvaluate, doneCount } from '../../domain/single.js';
import { trailDeco } from './records.js';
import { createRecipeSheets, saveAsRecipe } from '../recipeSheets.js';

const SHORT_OPTIONS = [[null, '평소'], [25 * 60, '25분'], [15 * 60, '15분']];
const ERR_KO = { full: '오늘은 이 정도면 충분해!', duplicate: '이미 담겨 있어요', unknown: '담을 수 없는 동작이에요', noImpact: '오늘은 점프 쉬는 날이야', notYet: '아직 배우기 전 동작이에요', notInTable: '이번 주 점프 표에 없어요' };
const WD = ['일', '월', '화', '수', '목', '금', '토'];
const dateLine = date => { const [, m, d] = date.split('-').map(Number); return `${m}월 ${d}일 ${WD[weekday(date)]}요일`; };

export function mountMenu(el, { store, repo, today, rebuildPlan, backup, keep, journal, review, opinions, songs, onPick, onStart, onSingle, onEvaluate, home = () => 'menu' }) {
  let toast = '';
  let toastTimer = null;
  let editSlot = null; // 바꾸기 창이 열린 블록
  let long = false; // 추천 카드 대신 '이어서 하기'(긴 메뉴) 화면을 보는 중
  let groupId = null; // 'group' 창이 보여 주는 묶음
  let sheet = null; // 첫 화면에서 연 창: 'group' | 'alerts' | 'picks' | 'change' | 'recipes' (바꾸기 창 editSlot 은 이 위에 뜬다)
  let savedMenu = null; // 바꾸기 창에서 방금 레시피로 담은 본운동 — 두 번 눌러도 하나만
  let drag = null; // 끌어 옮기는 중인 줄 — 이 동안은 다시 그리지 않는다
  const flash = msg => {
    toast = msg;
    render();
    clearTimeout(toastTimer);
    toastTimer = setTimeout(() => { toast = ''; render(); }, 2200);
  };

  // 쉬는 날·스트레칭만·늦은 때는 고를 것이 적어 한 화면에 그대로 다 보인다
  const classic = plan => !!(plan.fullRest || plan.stretchOnly || plan.tooLate);

  // 추천 카드 화면: 보통 날(긴 메뉴를 열지 않았을 때)과 얼음 타는 날
  const showCards = plan => (plan.fullRest ? !!plan.iceDay : !classic(plan) && !long);
  const JUMP_FULL = '오늘 점프는 다 했어';

  // 장소와 길이
  function conditions(st, size, places = false) {
    const light = st.pick?.id === 'light';
    const placeBtn = p => `<button data-action="place" data-place="${p}" class="${size} ${st.places.includes(p) ? 'on' : ''}">${PLACE_KO[p]}</button>`;
    const shortBtn = ([v, label]) => `<button data-action="short" data-short="${v ?? ''}" ${light ? 'disabled' : ''} class="${size} nums ${(st.short ?? null) === v ? 'on' : ''}">${label}</button>`;
    return `<div class="seg">${['home', 'gym', 'park', 'playground'].map(placeBtn).join('')}</div>${places ? '' : `
        <div class="seg ${light ? 'opacity-40' : ''}">${SHORT_OPTIONS.map(shortBtn).join('')}</div>`}`;
  }

  function header(st) {
    const stage = stageFor(today());
    return `
      <header class="shrink-0 px-7 portrait:px-4 short:px-3 pt-4 pb-2 short:py-1 flex flex-wrap items-center gap-x-3 gap-y-2">
        ${long ? backBtn('closeLong') : home() === 'family' ? backBtn('family') : ''}
        <div class="mr-auto min-w-0">
          <div class="text-base short:text-sm font-semibold text-muted">${dateLine(today())}</div>
          <div class="text-[26px] portrait:text-2xl short:text-xl font-bold tracking-tight truncate">${st.plan?.restDay ? '오늘은 푹 쉬자' : st.plan?.iceDay ? '얼음에서 신나게 타자' : '오늘도 해 볼까?'}</div>
          ${stage ? `<div class="text-base short:text-sm text-muted truncate">${stage.n}단계 ${stage.name} · 이번 달 목표: ${stage.goal}</div>` : ''}
        </div>
        ${classic(st.plan) || !long ? conditions(st, 'h-11 px-4 short:h-9 short:px-3 text-lg short:text-base', showCards(st.plan)) : ''}
      </header>`;
  }

  // 책 색인처럼 오른쪽 가장자리에 붙는 메뉴 단추(아이가 정한 디자인 menu D)
  function sideIndex() {
    const tab = (action, name, text, label) => `<button data-action="${action}" class="card w-14 h-16 short:h-12 rounded-l-2xl border border-r-0 border-line flex flex-col items-center justify-center gap-0.5 text-xl" aria-label="${label}">${icon(name)}<span class="text-xs font-bold">${text}</span></button>`;
    const family = home() === 'family';
    return `<nav class="shrink-0 flex flex-col justify-center gap-1.5" aria-label="메뉴">
      ${family ? tab('family', 'back', '이번 주', '이번 주 보기') : ''}${tab('records', 'medal', '기록', '해낸 기록')}${tab('stats', 'chart', '스탯', '내 스탯')}${tab('study', 'book', '공부', '피겨 공부')}${songs ? tab('music', 'music', '음악', '내 음악') : ''}${opinions ? tab('opinions', 'edit', '의견', '의견 상자') : ''}${family ? '' : tab('settings', 'gear', '설정', '설정')}
    </nav>`;
  }

  const shell = (main, after = '') => `${trailDeco}<div class="flex-1 min-h-0 flex"><div class="flex-1 min-w-0 flex flex-col">${main}</div>${sideIndex()}</div>${after}`;

  // 오늘의 추천: 기분에 따라 하나 고름. 순서는 아래에서 끌어 옮김
  function pickCards(st, layout = 'grid grid-flow-col auto-cols-fr') {
    if (!st.picks.length || st.plan.stretchOnly) return '';
    const sub = p => (p.id === 'light' ? '강한 착지 없이' : [...new Set(p.plan.items.filter(i => i.block === 'main').map(i => CAT_KO[byId(i.exerciseId).category]))].slice(0, 2).join(' · '));
    return `<div class="shrink-0 ${layout} gap-2.5 portrait:gap-2" role="group" aria-label="오늘의 추천">${st.picks.map(p => {
      const on = p.id === st.pick?.id;
      return `<button data-action="pick" data-pick="${p.id}" aria-pressed="${on}" class="min-w-0 min-h-[64px] short:min-h-[48px] rounded-2xl px-4 portrait:px-3 py-2.5 short:py-1.5 text-left ${on ? 'bg-accent text-onphase' : 'bg-surface ring-1 ring-inset ring-[color:var(--line)]'}">
        <span class="block text-lg portrait:text-base short:text-base font-bold leading-tight break-keep">${p.title}</span>
        <span class="block text-sm font-semibold nums ${on ? '' : 'text-muted'}">${minutes(p.plan.totalSec)}분<span class="narrow:hidden"> · ${sub(p)}</span></span></button>`;
    }).join('')}</div>`;
  }

  function badges(plan, title = '') {
    const b = [];
    if (MODE_BADGE[plan.mode]) b.push([MODE_BADGE[plan.mode], true]);
    if (plan.quiet) b.push(['저소음']);
    if (plan.notes.includes('jumpRest')) b.push(['오늘은 점프 쉬는 날']);
    if (plan.source === 'ai' && title !== 'AI 코치 추천') b.push(['AI 코치 추천', true]);
    return b.map(([t, hl]) => `<span class="h-8 px-3 rounded-full inline-flex items-center text-[15px] font-semibold ${hl ? 'text-accent' : 'text-muted bg-surface2'}" ${hl ? 'style="background:color-mix(in srgb, var(--accent) 14%, transparent)"' : ''}>${esc(t)}</span>`).join('');
  }

  const notice = (text, actions = '') => `<div class="card rounded-2xl px-5 py-3 short:px-3 short:py-1.5 flex flex-wrap items-center gap-3 short:gap-2"><div class="text-lg short:text-base font-semibold min-w-0" style="flex:1 1 12rem">${text}</div>${actions}</div>`;
  const small = (action, label, primary = false) => `<button data-action="${action}" class="h-16 px-4 short:h-11 short:px-3 rounded-xl text-base short:text-sm font-bold ${primary ? 'bg-accent text-onphase' : 'bg-surface2'}">${label}</button>`;

  // 급한 것부터(설계 5.1). 첫 화면에는 맨 앞 하나만, 나머지는 '더' 창에
  function alerts(st) {
    const cards = [];
    const plan = st.plan;
    if (plan.restSuggested && !st.restDismissed) {
      cards.push(notice('오늘은 쉬어도 괜찮아. 몸도 쉬어야 커!', small('restLight', '스트레칭만', true) + small('restDismiss', '그래도 운동')));
    }
    // 이번 주 빙상 + 앱 운동이 주 10시간을 넘으면 (화면 2차 3단계). 쉬는 날·스트레칭만인 날은 안 띄움.
    const load = weeklyLoad({ date: today(), sessions: repo.sessions(), settings: repo.settings(), days: repo.days() });
    if (!plan.fullRest && !plan.stretchOnly && load.over && !st.loadDismissed && !st.restDismissed) {
      cards.push(notice(esc(loadMessage(load)), small('restLight', '스트레칭만', true) + small('loadDismiss', '그래도 운동')));
    }
    // 날씨가 계획 때와 달라졌으면(당일 다시 확인) 장소 바꾸기를 권함
    const w = st.weather;
    if (w?.change && !st.weatherDismissed && !plan.fullRest && !plan.stretchOnly) {
      const to = PLACE_KO[w.change.to];
      cards.push(notice(w.change.kind === 'worse' ? `오늘 날씨가 바뀌었어요(${esc(w.change.reasons.join(', '))}). ${to}에서 할까요?` : `오늘 날씨가 괜찮아졌어요. ${to}에서 할까요?`,
        small('weatherGo', `${to}${w.change.to === 'playground' ? '로' : '으로'} 바꾸기`, true) + small('weatherDismiss', '그대로')));
    }
    if (w?.cold && !plan.fullRest && !plan.stretchOnly && st.places.some(p => p === 'park' || p === 'playground')) {
      cards.push(notice('밖이 추워요. 웜업을 5분쯤 더 하고 시작해요.'));
    }
    // 오늘 운동했으면 하루 한 번 마무리(기분·스티커·일지), 평가만 하고 도장이 없으면 일지, 아직 운동 전이면 빙상 연습을 물어봄
    const mine = repo.sessions().filter(s => s.date === today());
    const gotStamp = mine.some(s => s.stamp);
    const wide = (action, ico, text) => `<button data-action="${action}" data-date="${today()}" class="card w-full min-h-[64px] rounded-2xl px-5 py-3 text-left text-lg font-semibold flex items-center gap-3 border-2 border-accent">
        <span class="text-accent text-2xl">${icon(ico)}</span><span class="flex-1">${text}</span><span class="text-accent text-2xl">${icon('medal')}</span></button>`;
    if (home() === 'family') { /* 일지는 아이가 쓴다 */ } else if (toEvaluate(mine, today())) {
      cards.push(wide('evaluate', 'check', gotStamp ? '오늘 마무리하기' : '오늘 마무리하고 도장 받기'));
    } else if (mine.length && !gotStamp) {
      cards.push(wide('journal', 'book', '오늘 훈련일지 쓰고 도장 받기'));
    } else if (!plan.restDay && !plan.stretchOnly && !repo.day(today()) && !st.iceDismissed) {
      cards.push(notice('오늘 빙상 연습도 했어?', small('journal', '적기', true) + small('iceLater', '다음에')));
    }
    // 일요일: 이번 주 점검 · 다음 주 계획 (확정하면 카드가 '다시 보기'로)
    if (weekday(today()) === 0 && review) {
      const done = repo.settings().weeks?.[nextMonday()]?.confirmedAt;
      cards.push(notice(done ? '다음 주 계획을 정했어요.' : '이번 주 점검하고 다음 주 계획 세우기', small('review', done ? '다시 보기' : '점검하기', !done)));
    }
    if (keep().button && backupDue() && !st.backupDismissed) {
      cards.push(notice('이번 주 기록을 클라우드에 보관해 둘까?' + ` <span class="text-muted font-medium">${esc(BACKUP_HINT)}</span>`, small('backup', '보관하기', true) + small('backupLater', '다음에')));
    }
    if (st.updateReady) {
      cards.push(`<button data-action="update" class="w-full min-h-[64px] short:min-h-[44px] rounded-2xl px-5 py-3 bg-accent text-onphase text-left text-lg font-bold flex items-center gap-3">${icon('sparkle')}새 버전이 있어요 — 눌러서 새로고침</button>`);
    }
    if (plan.aiMeta?.cheer) cards.push(`<div class="text-lg font-semibold">${esc(plan.aiMeta.cheer)}</div>`);
    return cards;
  }

  const alertRow = list => (list.length < 2 ? list.join('') : `<div class="flex items-stretch gap-2"><div class="flex-1 min-w-0">${list[0]}</div>
    <button data-action="more" class="card shrink-0 min-h-[64px] short:min-h-[44px] px-4 short:px-3 rounded-2xl text-base short:text-sm font-bold nums break-keep">알림 ${list.length - 1}개 더</button></div>`);

  const nextMonday = () => addDays(today(), 1);

  // 기록 3개 이상인데 백업한 지 7일 넘었으면 (설계 §3.1)
  function backupDue() {
    const n = repo.sessions().length + Object.keys(repo.days()).length;
    const last = repo.settings().lastBackupAt;
    return n >= 3 && (!last || Date.parse(today()) - Date.parse(last) >= 7 * 86400000);
  }

  // 이어진 길: 첫 운동부터 마지막까지 번호 점을 선으로 잇는다. 본운동만 순서를 바꿀 수 있다(끌기·위아래). edit=false 면 보기만.
  function pathView(plan, edit = true) {
    const mains = plan.items.flatMap((i, idx) => (i.block === 'main' ? [idx] : []));
    const btn = 'w-11 h-11 shrink-0 rounded-xl bg-surface2 flex items-center justify-center text-lg';
    const rows = plan.items.map((item, idx) => {
      const ex = byId(item.exerciseId);
      const main = item.block === 'main';
      const m = mains.indexOf(idx);
      const s = main ? plan.slots[item.slot] : null;
      const step = (action, to, label, glyph) => `<button data-action="${action}" data-idx="${idx}" data-to="${to ?? ''}" ${to == null ? 'disabled' : ''} class="${btn} disabled:opacity-30" aria-label="${esc(ex.name)} ${label}">${glyph}</button>`;
      const controls = main && edit ? `<div class="ml-auto flex gap-1.5">
          <div data-ref="grip" data-idx="${idx}" class="${btn} touch-none cursor-grab" aria-hidden="true" title="끌어서 옮기기">≡</div>
          ${step('up', mains[m - 1], '위로', '▲')}${step('down', mains[m + 1], '아래로', '▼')}
          <button data-action="edit" data-slot="${item.slot}" class="${btn}" aria-label="${CAT_KO[s.category]} 바꾸기">${icon('edit')}</button></div>` : '';
      return `<li ${edit ? `data-row="${idx}" ${main ? 'data-main' : ''}` : ''} class="relative flex gap-3 pb-2">
        ${idx < plan.items.length - 1 ? '<span class="absolute left-4 top-9 -bottom-3 w-1 rounded bg-trail" aria-hidden="true"></span>' : ''}
        <span class="relative shrink-0 mt-2 w-9 h-9 rounded-full bg-surface border-4 border-[color:var(--trail)] flex items-center justify-center text-sm font-bold nums">${idx + 1}</span>
        <div class="card flex-1 min-w-0 rounded-2xl px-4 py-2 flex flex-wrap items-center gap-x-3 gap-y-1.5">
          <div class="flex-1 min-w-[9rem]">
            <div class="text-[22px] short:text-lg font-bold leading-snug">${esc(ex.name)}${item.level > 1 ? ` <span class="text-xs px-1.5 py-0.5 rounded-full bg-accent text-onphase align-middle">Lv${item.level}</span>` : ''}</div>
            <div class="text-sm font-semibold text-muted flex items-center gap-1.5 flex-wrap">${catDot(s?.category ?? item.block, 8)}${CAT_KO[s?.category ?? item.block] ?? ''} · <span class="nums">${amountText(item)}</span>${s?.focus ? '<span class="text-accent">· 오늘 집중</span>' : ''}</div>
          </div>${controls}
        </div></li>`;
    }).join('');
    // 동작을 다 뺀 블록은 줄이 없으니 담기 단추를 남긴다
    const empty = plan.slots.map((s, k) => (!edit || blockItems(plan, k).length ? '' : `<button data-action="edit" data-slot="${k}" class="h-11 px-4 rounded-xl bg-surface2 text-base font-semibold flex items-center gap-2">${icon('plus')}${CAT_KO[s.category]} 담기</button>`)).join('');
    return `<ol class="shrink-0 flex flex-col">${rows}</ol>${empty ? `<div class="shrink-0 flex flex-wrap gap-2">${empty}</div>` : ''}`;
  }

  // 화면 위에 뜨는 창의 틀
  const sheetFrame = (close, kicker, title, body, done = false) => `<div class="fixed inset-0 z-40 flex items-center justify-center p-3" role="dialog" aria-modal="true" aria-label="${title}" style="background:color-mix(in srgb, var(--text) 28%, transparent)">
      <div class="w-[860px] max-w-full max-h-full flex flex-col rounded-[28px] bg-surface shadow-2xl p-6 portrait:p-4 gap-3">
        <div class="shrink-0 flex items-center gap-3">
          ${backBtn(close)}
          <div class="flex-1 min-w-0"><div class="kicker flex items-center gap-2">${kicker}</div>
            <div class="text-2xl font-bold tracking-tight">${title}</div></div>
          ${done === true ? `<button data-action="${close}" class="h-14 px-6 rounded-2xl bg-ink text-bg text-lg font-bold flex items-center gap-2">${icon('check')}다 했어</button>` : done || ''}
        </div>
        <div data-ref="cards" class="scroll-y min-h-0 flex flex-col gap-2 pr-1">${body}</div>
      </div></div>`;

  const recipes = createRecipeSheets({ repo, store, today, sheetFrame, flash, rebuildPlan });
  const mainIds = plan => plan.items.filter(i => i.block === 'main').map(i => i.exerciseId);
  const saveBtn = plan => {
    const ids = mainIds(plan);
    if (!ids.length) return '';
    const done = savedMenu === ids.join();
    return `<button data-action="saveRecipe" ${done ? 'disabled' : ''} class="shrink-0 h-16 short:h-14 px-5 rounded-xl bg-surface2 text-lg font-semibold flex items-center justify-center gap-2">${icon(done ? 'check' : 'book')}${done ? '레시피에 담았어' : '레시피로 저장'}</button>`;
  };

  // 바꾸기 창: 이 블록 동작 빼기 + 같은 종류 보관함에서 담기
  function editSheet(st) {
    const plan = st.plan;
    const s = plan.slots[editSlot];
    if (!s) return '';
    const settings = repo.settings();
    const progress = repo.progress();
    const inPlan = new Set(plan.items.map(i => i.exerciseId));
    const row = (name, sub, button) => `<div class="min-h-[72px] rounded-2xl bg-surface2 px-4 py-2 flex items-center gap-3">
      <div class="flex-1 min-w-0"><div class="text-xl font-semibold truncate">${esc(name)}</div><div class="text-base text-muted nums">${sub}</div></div>${button}</div>`;
    const rows = blockItems(plan, editSlot).map(({ item, idx }) => {
      const ex = byId(item.exerciseId);
      return row(ex.name, amountText(item), `<button data-action="remove" data-idx="${idx}" class="h-14 px-5 shrink-0 rounded-xl bg-surface text-lg font-semibold flex items-center gap-1.5" aria-label="${esc(ex.name)} 빼기">${icon('minus')}빼기</button>`);
    }).join('') || '<div class="text-lg text-muted p-2">아래에서 담아 보자!</div>';
    const lib = candidatesFor(s.category, { places: st.places, quiet: plan.quiet, hidden: settings.hidden, gymJump: !!settings.gymJump, date: plan.date })
      .filter(ex => !inPlan.has(ex.id) && (!plan.noImpact || !ex.impact) && (!plan.noJump || ex.category !== 'jump') &&
        (!plan.jumpTable || ex.category !== 'jump' || !ex.impact || plan.jumpTable.includes(ex.id)))
      .map(ex => {
        const it = makeItem(ex, { block: 'main', level: progress.levels?.[ex.id] ?? 1 });
        return row(ex.name, `${amountText(it)}${it.level > 1 ? ` · Lv${it.level}` : ''}${ex.impact ? ' · 강한 착지' : ''}`,
          `<button data-action="add" data-id="${ex.id}" class="h-14 px-5 shrink-0 rounded-xl bg-accent text-onphase text-lg font-semibold flex items-center gap-1.5">${icon('plus')}담기</button>`);
      }).join('') || '<div class="text-base text-muted p-2">이 장소에서 더 담을 동작이 없어요</div>';
    return sheetFrame('closeEdit', `${catDot(s.category, 8)}${CAT_EN[s.category] ?? ''}`, CAT_KO[s.category], `
          <div class="kicker mt-1">오늘 할 것</div>${rows}
          <div class="kicker mt-4">더 담을 수 있는 것</div>${lib}`, true);
  }

  const picksSheet = st => sheetFrame('closeSheet', 'Pick', '다른 추천', pickCards(st, 'flex flex-col'));

  const stat = (v, label, warn = false) => `<div class="flex flex-col"><div class="text-[22px] short:text-lg font-bold nums leading-tight ${warn ? 'text-[color:var(--prep)]' : ''}">${v}</div><div class="text-[13px] font-semibold text-muted">${label}</div></div>`;
  const stats = plan => `${stat(`${minutes(plan.totalSec)}분`, '예상 시간', plan.overTime)}
          ${stat(`${plan.jumpContacts}<span class="text-muted font-semibold">/${plan.contactLimit ?? 60}</span>`, '착지')}`;
  const trimBtn = plan => (plan.overTime ? '<button data-action="trim" class="h-16 short:h-11 px-4 rounded-xl bg-prep text-onprep text-base font-bold">50분 넘어요 · 세트 줄일까?</button>' : '');

  // 바꾸기: 장소·길이·동작 목록을 한 창에서, 누르면 바로 적용
  const changeSheet = st => sheetFrame('closeSheet', 'Change', '바꾸기', `
          <div class="shrink-0 flex flex-wrap gap-3">${conditions(st, 'h-16 px-4 short:h-11 short:px-3 text-lg short:text-base')}</div>
          <div class="shrink-0 flex items-center gap-6 flex-wrap py-1">${stats(st.plan)}${trimBtn(st.plan)}</div>
          ${pathView(st.plan)}${saveBtn(st.plan)}`, true);

  // 오늘의 운동 카드: 무엇을, 얼마나, 어디서
  function todayCard(st) {
    const { plan } = st;
    const title = st.recipeName ?? st.picks.find(p => p.id === st.pick?.id)?.title;
    return `<div class="card shrink-0 rounded-[28px] px-8 py-5 portrait:px-6 short:px-4 short:py-3 flex flex-col gap-3 short:gap-1.5">
          ${title ? '<div class="text-lg short:text-base font-semibold text-muted">오늘의 운동</div>' : ''}
          <div class="text-[40px] portrait:text-[34px] short:text-2xl font-bold tracking-tight leading-tight break-keep">${esc(title ?? '오늘의 운동')}</div>
          <div class="text-2xl short:text-lg font-semibold nums"><span class="${plan.overTime ? 'text-[color:var(--prep)]' : ''}">${minutes(plan.totalSec)}분</span> · 동작 ${plan.items.length}개 · ${st.places.map(p => PLACE_KO[p]).join('·')}</div>
          ${st.recipeNote ? `<div class="text-lg short:text-base font-semibold text-[color:var(--prep)] break-keep">${esc(st.recipeNote)}</div>` : ''}
          <div class="flex items-center gap-2 flex-wrap empty:hidden">${badges(plan, title)}</div>
          ${plan.aiMeta?.focus ? `<div class="text-lg short:text-base font-semibold text-muted">이번 주 초점 · ${esc(plan.aiMeta.focus)}</div>` : ''}
        </div>`;
  }

  // 운동 하나를 시작하는 단추 두 모양: 추천 카드, 묶음 창의 줄
  const singleSub = i => (i.full ? JUMP_FULL : `${i.min}분${i.impact ? ' · 강한 착지' : ''}`);
  const singleGo = i => (i.full ? 'disabled' : `data-action="single" data-id="${i.id}"`);
  const doneMark = i => (i.done ? `<span class="flex items-center gap-1 text-base font-bold text-accent">${icon('check')}했어</span>` : '');
  const singleCard = (i, group) => `<button ${singleGo(i)} class="card rounded-[22px] p-5 short:p-3 min-h-[168px] short:min-h-[104px] text-left flex flex-col gap-2 short:gap-1">
      <span class="flex items-center gap-2 text-base short:text-sm font-semibold text-muted">${catDot(i.group)}${group}</span>
      <span class="text-[22px] short:text-lg font-bold leading-snug break-keep">${esc(i.name)}</span>
      <span class="mt-auto w-full flex items-center justify-between gap-2"><span class="text-base text-muted nums">${singleSub(i)}</span>${doneMark(i) || (i.full ? '' : `<span class="text-accent text-xl">${icon('play')}</span>`)}</span></button>`;
  const singleRow = i => `<button ${singleGo(i)} class="w-full min-h-[72px] rounded-2xl bg-surface2 px-4 py-2 text-left flex items-center gap-3">
      <span class="flex-1 min-w-0"><span class="block text-xl font-semibold break-keep">${esc(i.name)}</span><span class="block text-base text-muted nums">${singleSub(i)}</span></span>
      ${doneMark(i)}${i.full ? '' : `<span class="text-accent text-2xl">${icon('play')}</span>`}</button>`;
  const findGroup = st => st.singles?.groups.find(g => g.id === groupId);
  const groupSheet = st => { const g = findGroup(st); return sheetFrame('closeSheet', '하나 고르기', g.name, g.items.map(singleRow).join('')); };
  const groupBtn = (g, label = g.name) => `<button data-action="group" data-group="${g.id}" class="min-h-[64px] short:min-h-[48px] px-4 rounded-2xl bg-surface ring-1 ring-[color:var(--line)] text-lg short:text-base font-semibold flex items-center gap-2.5 text-left break-keep">${catDot(g.id)}<span class="flex-1">${label}</span></button>`;

  function cardsView(st, list) {
    const { cards, groups } = st.singles;
    const done = doneCount(repo.sessions(), today());
    const lead = done ? `오늘 ${done}개 했어. 이것만 해도 오늘은 성공!` : st.plan.iceDay ? '얼음에 힘을 쓰는 날이라 가벼운 것만 모았어.' : '하나만 골라서 해 봐. 하나만 해도 성공!';
    return shell(`${header(st)}
      <div data-ref="cards" class="scroll-y flex-1 min-h-0 flex flex-col gap-4 short:gap-2 px-7 portrait:px-4 short:px-3 pt-2 pb-2 short:pt-1">
        ${list.length ? `<div class="shrink-0">${alertRow(list)}</div>` : ''}
        <div class="shrink-0"><div class="text-2xl short:text-xl font-bold tracking-tight">오늘의 추천</div><div class="text-lg short:text-base text-muted nums">${lead}</div></div>
        <div class="shrink-0 grid gap-3 short:gap-2 grid-cols-[repeat(auto-fit,minmax(180px,1fr))]">${cards.map(c => singleCard(c, groups.find(g => g.id === c.group)?.name ?? '')).join('')}</div>
        <div class="shrink-0 text-lg short:text-base font-bold">직접 고르기</div>
        <div class="shrink-0 grid gap-3 short:gap-2 grid-cols-[repeat(auto-fit,minmax(180px,1fr))]">${groups.map(g => groupBtn(g)).join('')}</div>
      </div>
      <div class="shrink-0 flex gap-3 short:gap-2 px-7 portrait:px-4 short:px-3 pt-3 pb-6 portrait:pb-4 short:pt-1 short:pb-2">
        ${st.plan.iceDay ? more('restStretch', 'sparkle', '스트레칭 이어서 하기') : more('long', 'play', '이어서 하기') + more('recipes', 'book', '나만의 레시피')}
      </div>`, overlays(st, list));
  }

  function overlays(st, list) {
    return `${sheet === 'group' ? groupSheet(st) : ''}${sheet === 'alerts' ? sheetFrame('closeSheet', 'Notice', '알림', list.slice(1).join('')) : ''}
      ${sheet === 'picks' ? picksSheet(st) : ''}${sheet === 'change' ? changeSheet(st) : ''}
      ${recipes.html(sheet === 'recipes')}
      ${editSlot != null ? editSheet(st) : ''}
      ${toast ? `<div class="fixed z-50 left-1/2 -translate-x-1/2 bottom-32 px-6 py-4 rounded-2xl bg-ink text-bg text-xl font-semibold">${esc(toast)}</div>` : ''}`;
  }

  // 완전 휴식(2027-01-01 부터 목요일, 그 전엔 일요일): 메뉴 대신 쉬는 날 카드 + 가벼운 묶음 + 작은 '스트레칭만' 버튼
  function restView(st, list) {
    const [ico, kicker, title, text] = ['bed', 'Rest Day', '오늘은 쉬는 날', `${WD[weekday(st.plan.date)]}요일은 빙상도 지상도 모두 쉬어요.<br>푹 쉬어야 몸이 크고 점프도 튼튼해져요.`];
    const groups = st.singles?.groups ?? [];
    return shell(`${header(st)}
      <div class="flex-1 min-h-0 scroll-y flex flex-col items-center justify-center gap-3 px-7 portrait:px-4 short:px-3 py-4 short:py-2">
        ${list.length ? `<div class="w-[640px] max-w-full">${alertRow(list)}</div>` : ''}
        <div class="card rounded-[28px] w-[640px] max-w-full px-10 py-10 portrait:px-6 portrait:py-8 short:py-5 flex flex-col items-center text-center gap-3 short:gap-2">
          <div class="w-16 h-16 short:w-12 short:h-12 rounded-full flex items-center justify-center text-3xl short:text-2xl text-accent" style="background:color-mix(in srgb, var(--accent) 14%, transparent)">${icon(ico)}</div>
          <div class="kicker">${kicker}</div>
          <div class="text-[32px] portrait:text-[28px] short:text-2xl font-bold tracking-tight leading-tight">${title}</div>
          <div class="text-lg short:text-base font-medium text-muted leading-relaxed">${text}</div>
          <button data-action="restStretch" class="mt-3 short:mt-1 h-12 px-5 rounded-xl bg-surface2 text-base font-semibold flex items-center gap-2">${icon('sparkle')}가볍게 스트레칭만 할래요</button>
          ${groups.map(g => groupBtn(g, `${g.name} 하나만`)).join('')}
        </div>
      </div>`, overlays(st, list));
  }

  const startBtn = plan => `<button data-action="start" class="w-full short:flex-1 h-[84px] short:h-14 rounded-[22px] bg-go text-ongo text-[26px] short:text-xl font-bold tracking-tight flex items-center justify-center gap-3">${icon('play')}시작하기 <span class="text-lg font-semibold opacity-80 nums">${minutes(plan.totalSec)}분</span></button>`;

  const more = (action, ico, label) => `<button data-action="${action}" class="flex-1 min-w-0 h-16 short:h-14 px-4 short:px-2 narrow:px-1 rounded-2xl bg-surface ring-1 ring-[color:var(--line)] text-xl short:text-base narrow:text-sm font-bold flex items-center justify-center gap-2 short:gap-1 narrow:gap-1 narrow:flex-col whitespace-nowrap">${icon(ico)}${label}</button>`;

  function render() {
    if (drag) return; // 끄는 동안 다시 그리면 손잡이가 사라진다 — 놓을 때 그린다
    const st = store.get();
    if (!st.plan) return;
    const scrolled = [...el.querySelectorAll('[data-ref="cards"]')].map(c => [c.dataset.view, c.scrollTop]);
    const typing = document.activeElement?.dataset?.ref === 'recipeName' ? document.activeElement : null;
    const caret = typing && [typing.selectionStart, typing.selectionEnd];
    const keepScroll = () => {
      el.querySelectorAll('[data-ref="cards"]').forEach((c, i) => { const was = scrolled[i]; c.scrollTop = was && was[0] === c.dataset.view ? was[1] : 0; });
      const name = caret && el.querySelector('[data-ref="recipeName"]');
      if (name) { name.focus({ preventScroll: true }); name.setSelectionRange(...caret); }
    };
    const plan = st.plan;
    const list = alerts(st);
    if (sheet === 'alerts' && list.length < 2) sheet = null;
    if (classic(plan)) long = false;
    if (sheet === 'group' && (!findGroup(st) || (classic(plan) && !plan.fullRest))) sheet = null;
    if (sheet === 'picks' && !st.picks.length) sheet = null;
    if (classic(plan) && (sheet === 'picks' || sheet === 'change' || (sheet === 'recipes' && !recipes.isEditing()))) sheet = null;
    if (!plan.slots?.[editSlot]) editSlot = null;
    if (showCards(plan) && st.singles) { el.innerHTML = cardsView(st, list); keepScroll(); return; }
    if (plan.fullRest) { el.innerHTML = restView(st, list); return; }
    if (!classic(plan)) {
      el.innerHTML = shell(`
      ${header(st)}
      <div data-ref="cards" data-view="long" class="scroll-y flex-1 min-h-0 flex flex-col gap-3 short:gap-2 px-7 portrait:px-4 short:px-3 pt-2 short:pt-1">
        ${list.length ? `<div class="shrink-0">${alertRow(list)}</div>` : ''}
        ${todayCard(st)}
        ${pathView(plan, false)}
      </div>
      <div class="shrink-0 flex flex-col short:flex-row gap-3 short:gap-2 px-7 portrait:px-4 short:px-3 pt-3 pb-6 portrait:pb-4 short:pt-1 short:pb-2">
        ${startBtn(plan)}
        <div class="flex gap-3 short:gap-2 short:flex-1">${st.picks.length ? more('others', 'sparkle', '다른 추천') : ''}${more('recipes', 'book', '나만의 레시피')}${more('change', 'edit', '바꾸기')}</div>
      </div>`, overlays(st, list));
      keepScroll();
      return;
    }
    const warm = plan.items.filter(i => i.block === 'warmup').length;
    const cool = plan.items.filter(i => i.block === 'cooldown').length;
    const main = plan.items.filter(i => i.block === 'main').length;
    const line = '<i class="inline-block w-6 h-px bg-[color:var(--muted)] opacity-40"></i>';
    el.innerHTML = shell(`
      ${header(st)}
      <div data-ref="cards" class="scroll-y flex-1 min-h-0 flex flex-col gap-3 short:gap-2 px-7 portrait:px-4 short:px-3 pt-2 short:pt-1">
        <div class="shrink-0 flex items-end gap-6 short:gap-4 flex-wrap">
          <div class="text-[32px] portrait:text-[28px] short:text-2xl font-bold tracking-tight leading-none">오늘의 운동</div>
          ${stats(plan)}
          <div class="flex-1"></div>
          <div class="flex items-center gap-2 flex-wrap">${badges(plan)}
            ${trimBtn(plan)}</div>
        </div>
        ${pickCards(st)}
        ${plan.aiMeta?.focus ? `<div class="text-lg font-semibold text-muted shrink-0">이번 주 초점 · ${esc(plan.aiMeta.focus)}</div>` : ''}
        ${list.length ? `<div class="shrink-0">${alertRow(list)}</div>` : ''}
        ${plan.tooLate ? '<div class="shrink-0 text-xl font-semibold">오늘은 푹 자는 것도 훈련이야. 스트레칭만 하고 자자!</div>' : ''}
        ${plan.stretchOnly ? `<div class="shrink-0 flex items-center gap-3 flex-wrap"><div class="text-xl font-semibold">${plan.restDay ? '쉬는 날이라' : plan.iceDay ? '얼음 탄 뒤에' : '오늘은'} 스트레칭만 가볍게 해요.</div><button data-action="restBack" class="h-11 px-4 rounded-xl bg-surface ring-1 ring-[color:var(--line)] text-base font-semibold">${plan.restDay ? '그냥 쉴래요' : plan.iceDay ? '나중에 할래요' : '운동 메뉴 보기'}</button></div>` : ''}
        ${pathView(plan)}
        <div class="shrink-0 flex items-center gap-2.5 text-[15px] font-semibold text-muted nums short:hidden">${warm ? `<span>웜업 ${warm}</span>${line}` : ''}<span class="text-ink">본운동 ${main}</span>${cool ? `${line}<span>쿨다운 ${cool}</span>` : ''}</div>
      </div>
      <div class="shrink-0 px-7 portrait:px-4 short:px-3 pt-3 pb-6 portrait:pb-4 short:pt-1 short:pb-2">
        ${startBtn(plan)}
      </div>`, overlays(st, list));
    keepScroll();
  }

  // 순서 옮기기: 다른 블록 자리로 가도 동작의 블록(바꾸기 창)은 그대로 둔다
  function move(from, to) {
    const st = store.get();
    const r = moveItem(st.plan, from, to);
    if (r.error) return;
    r.plan.items[to].slot = st.plan.items[from].slot;
    store.set({ plan: r.plan });
  }

  // 끌기: 손가락을 따라 줄을 움직이고, 놓은 높이의 본운동 자리로 옮긴다. 취소되면 제자리.
  el.addEventListener('pointerdown', e => {
    const grip = e.target.closest('[data-ref="grip"]');
    if (!grip || drag || e.button > 0) return;
    e.preventDefault();
    grip.setPointerCapture(e.pointerId);
    const box = grip.closest('[data-ref="cards"]');
    const row = grip.closest('[data-row]');
    const from = Number(grip.dataset.idx);
    drag = { id: e.pointerId, from, to: from, row, box, plan: store.get().plan, y: e.clientY, top: box.scrollTop };
    row.classList.add('z-10', 'opacity-80');
  });
  el.addEventListener('pointermove', e => {
    if (e.pointerId !== drag?.id) return;
    const { box, row } = drag;
    // shortcut: 가장자리에서 손가락이 움직일 때만 따라 스크롤 — 목록이 훨씬 길어지면 타이머로
    const view = box.getBoundingClientRect();
    if (e.clientY < view.top + 48) box.scrollTop -= 12;
    else if (e.clientY > view.bottom - 48) box.scrollTop += 12;
    row.style.transform = `translateY(${e.clientY - drag.y + box.scrollTop - drag.top}px)`;
    drag.to = drag.from;
    for (const li of el.querySelectorAll('[data-main]')) {
      const r = li.getBoundingClientRect();
      const over = li !== row && e.clientY >= r.top && e.clientY < r.bottom;
      li.classList.toggle('brightness-90', over);
      if (over) drag.to = Number(li.dataset.row);
    }
  });
  const drop = (e, cancelled) => {
    if (e.pointerId !== drag?.id) return;
    const { from, to, plan } = drag;
    drag = null;
    if (!cancelled && to !== from && store.get().plan === plan) move(from, to);
    render();
  };
  el.addEventListener('pointerup', e => drop(e, false));
  el.addEventListener('pointercancel', e => drop(e, true));
  el.addEventListener('lostpointercapture', e => drop(e, true));

  el.addEventListener('click', e => {
    const b = e.target.closest('[data-action]');
    if (!b || b.disabled) return;
    if (recipes.click(b.dataset.action, b.dataset)) { render(); return; }
    const st = store.get();
    switch (b.dataset.action) {
      case 'place': {
        const p = b.dataset.place;
        let places;
        if (p === 'home' || p === 'gym') places = [p]; // 실내는 하나만
        else {
          const out = st.places.filter(x => x !== 'home' && x !== 'gym');
          places = out.includes(p) ? out.filter(x => x !== p) : [...out, p];
          if (!places.length) places = ['home'];
        }
        editSlot = null;
        repo.saveSettings({ places });
        store.set({ places });
        rebuildPlan();
        break;
      }
      case 'short':
        editSlot = null;
        store.set({ short: b.dataset.short ? Number(b.dataset.short) : null });
        rebuildPlan();
        break;
      case 'remove': {
        const r = removeItem(st.plan, Number(b.dataset.idx));
        if (r.error === 'last') flash('하나는 남겨 두자!');
        else if (!r.error) store.set({ plan: r.plan, removed: [...st.removed, r.removedId] });
        break;
      }
      case 'add': {
        const r = addItem(st.plan, b.dataset.id, { progress: repo.progress() });
        if (r.error) flash(r.error === 'contacts' ? `점프는 오늘 ${st.plan.contactLimit ?? 60}번까지만!` : ERR_KO[r.error] ?? r.error);
        else store.set({ plan: r.plan });
        break;
      }
      case 'up':
      case 'down': {
        const { action, to } = b.dataset;
        move(Number(b.dataset.idx), Number(to));
        el.querySelector(`[data-action="${action}"][data-idx="${to}"]:enabled`)?.focus();
        break;
      }
      case 'records': store.set({ screen: 'records' }); break;
      case 'edit': editSlot = Number(b.dataset.slot); render(); break;
      case 'closeEdit': editSlot = null; render(); break; // 머리의 뒤로와 '다 했어'
      case 'more': sheet = 'alerts'; render(); break;
      case 'others': sheet = 'picks'; render(); break;
      case 'change': sheet = 'change'; savedMenu = null; render(); break;
      case 'recipes': sheet = 'recipes'; render(); break;
      case 'saveRecipe': {
        const ids = mainIds(st.plan);
        if (savedMenu === ids.join()) break;
        const name = saveAsRecipe(repo, ids);
        if (name) savedMenu = ids.join();
        flash(name ? `'${name}'에 담았어` : '저장하지 못했어. 다시 눌러 줘');
        break;
      }
      case 'long': long = true; render(); break;
      case 'closeLong': long = false; editSlot = null; sheet = null; render(); break;
      case 'group': groupId = b.dataset.group; sheet = 'group'; render(); break;
      case 'single': {
        const err = onSingle(b.dataset.id);
        if (err) flash(err === 'contacts' ? `${JUMP_FULL}. 다른 걸 해 볼까?` : ERR_KO[err] ?? '지금은 할 수 없어. 다른 걸 골라 줘');
        break;
      }
      case 'evaluate': onEvaluate(); break;
      case 'closeSheet': sheet = null; render(); break;
      case 'trim': store.set({ plan: trimToFit(st.plan) }); break;
      case 'restLight': sheet = null; store.set({ restStretch: true, restDismissed: true, loadDismissed: true }); rebuildPlan(); break;
      case 'restDismiss': store.set({ restDismissed: true }); break;
      case 'loadDismiss': store.set({ loadDismissed: true }); render(); break;
      case 'iceLater': store.set({ iceDismissed: true }); render(); break;
      case 'restStretch': store.set({ restStretch: true }); rebuildPlan(); break;
      case 'restBack': store.set({ restStretch: false }); rebuildPlan(); break;
      case 'backup': backup.run().then(r => { if (BACKUP_MSG[r]) flash(BACKUP_MSG[r]); }); break;
      case 'backupLater': store.set({ backupDismissed: true }); break;
      case 'pick': editSlot = null; sheet = null; long = true; onPick(b.dataset.pick); render(); break;
      case 'update': st.updateReady?.postMessage('skipWaiting'); break;
      case 'opinions': opinions.open(); break;
      case 'music': songs.open(); break;
      case 'journal': journal.open(b.dataset.date ?? today(), r => { if (r.stamped) flash('도장 쾅! 일지까지 최고야'); else if (r.saved) flash('저장했어'); }); break;
      case 'weatherGo': { const places = [st.weather.change.to]; editSlot = null; sheet = null; store.set({ places, weatherDismissed: true }); rebuildPlan(); break; }
      case 'weatherDismiss': store.set({ weatherDismissed: true }); break;
      case 'review': review.open(r => { if (r.saved) { flash('다음 주 계획을 정했어요'); rebuildPlan(); } else render(); }); break;
      case 'stats': store.set({ screen: 'stats' }); break;
      case 'study': store.set({ screen: 'study' }); break;
      case 'family': store.set({ screen: 'family' }); break;
      case 'settings': store.set({ screen: 'settings' }); break;
      case 'start': editSlot = null; sheet = null; onStart(); break;
      default: break;
    }
  });

  el.addEventListener('input', e => recipes.input(e.target));

  store.subscribe((st, prev) => {
    if (st.screen !== 'menu') { sheet = null; editSlot = null; long = false; recipes.drop(); }
    if (st.screen === 'menu' && (st.plan !== prev.plan || st.singles !== prev.singles || st.picks !== prev.picks || st.pick !== prev.pick || st.recipeName !== prev.recipeName || st.recipeNote !== prev.recipeNote || st.places !== prev.places ||
      st.short !== prev.short || st.restDismissed !== prev.restDismissed || st.screen !== prev.screen ||
      st.updateReady !== prev.updateReady || st.backupDismissed !== prev.backupDismissed || st.recordsTick !== prev.recordsTick ||
      st.weather !== prev.weather || st.weatherDismissed !== prev.weatherDismissed)) render();
  });
  return { render, praise: flash, isOpen: () => editSlot != null || sheet != null || long, back: () => { if (recipes.isEditing()) recipes.back(); else if (editSlot != null) editSlot = null; else if (sheet != null) sheet = null; else long = false; render(); } };
}
