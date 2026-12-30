// 완료 평가 모달 — 설계 §4.4 + 메모 2026-10-12-app-flow-ui-design §2.4: ① 몸 ② 동작 두 단계 → 요약 3줄.
// 일지·도장은 여기서 묻지 않고 메뉴·스탯의 카드로(그날 자정까지). 버튼은 원거리 원터치(≥300×260), 세로에서는 쌓기.
import { byId } from '../../data/exercises.js';
import { rebuildStats } from '../../domain/xp.js';
import { milestones, partialMessage } from '../../domain/cheer.js';
import { CAT_KO, esc, minutes, plain } from '../format.js';
import { icon, catDot, backBtn } from '../icons.js';
import { BACKUP_MSG, BACKUP_HINT } from '../../app/backup.js';
import { stickerBoard, hasSticker } from '../../domain/sticker.js';
import { recipeItems } from '../../domain/recipes.js';
import { saveAsRecipe } from '../recipeSheets.js';

const RPE = [['light', '🪶', '깃털처럼 가벼움'], ['right', '🎯', '딱 적당했어!'], ['hard', '🌋', '땀 뻘뻘 완전 지침']];
const DIF = [['easy', '👍', '혼자서도 척척!'], ['confusing', '🤔', '조금 헷갈렸음'], ['hard', '😵', '아직 너무 어려워']];
const NEXT_MODE = { progress: '다음엔 레벨업 데이!', recovery: '다음엔 회복 데이 — 몸을 풀어 주자', normal: '다음에도 지금처럼 즐겁게' };

// 스티커 판 — 설계 2026-12-28 finish D. 줄로 칸을 나눈 빙판(링크 모양)에 스티커 하나를 끌거나 눌러 붙인다.
const sticker = body => `<svg viewBox="0 0 48 48" class="w-full h-full" aria-hidden="true"><circle cx="24" cy="24" r="22" fill="#fff" stroke="#8fa9b8" stroke-width="2"/>${body}</svg>`;
const STICKERS = [
  ['별', sticker('<path d="M24 9l4.4 9.4 10.1 1.3-7.4 7 1.9 10.1-9-5-9 5 1.9-10.1-7.4-7 10.1-1.3z" fill="#f5b301"/>')],
  ['스케이트', sticker('<path d="M15 11h10v11l11 4v7H15z" fill="#7a4fd0"/><path d="M19 33v5M31 33v5M12 38h25q3 0 3-4" fill="none" stroke="#34495a" stroke-width="3" stroke-linecap="round"/>')],
  ['눈송이', sticker('<path d="M24 9v30M11 16.5l26 15M11 31.5l26-15M20 11l4 4 4-4M20 37l4-4 4 4" fill="none" stroke="#1688c9" stroke-width="3" stroke-linecap="round"/>')],
  ['하트', sticker('<path d="M24 37C13 29 10 24 10 19a7 7 0 0 1 14-2 7 7 0 0 1 14 2c0 5-3 10-14 18z" fill="#e8508a"/>')],
];
const BOARD_CSS = `
.st-rink { display:grid; grid-template-columns:repeat(7,minmax(0,1fr)); width:min(100%,460px); border:4px solid var(--trail, var(--accent)); border-radius:34px; overflow:hidden; }
.st-cell { aspect-ratio:1; padding:4px; box-shadow:0 0 0 1px var(--trail, var(--accent)); }
.st-next { background:color-mix(in srgb, var(--trail, var(--accent)) 35%, transparent); }
.st-pick { width:64px; height:64px; touch-action:none; -webkit-user-select:none; user-select:none; cursor:grab; position:relative; }
.st-pick:disabled { opacity:.35; cursor:default; }
@media (max-height:500px) { .st-pick { width:52px; height:52px; } .st-rink { width:min(100%,400px); } }
@media (prefers-reduced-motion: no-preference) {
  .st-pick { transition:transform .2s; }
  .st-drag { transition:none; }
  .st-new { animation:st-pop .35s ease-out; }
  @keyframes st-pop { from { transform:scale(1.8); } to { transform:scale(1); } }
}`;

export function mountEvaluate(el, { repo, backup, keep, journal, onDone, onEvaluated }) {
  let session = null, step = 1, rpe = null, before = null, levelsBefore = {}, backupMsg = '', stamped = false, recipeSaved = false;
  let drag = null, dragged = false, stale = false, stuck = false, stickerMsg = ''; // 끄는 동안에는 다시 그리지 않는다(stale)

  // 고르기 버튼: 표정 그림은 둥근 바탕 안에 작게(디자인 A, 2026-10-26), 원거리 원터치 크기는 그대로
  const bigBtn = (action, value, face, label) => `
    <button data-action="${action}" data-value="${value}" class="w-[290px] h-[250px] portrait:w-full portrait:h-[120px] portrait:flex-row portrait:justify-start portrait:px-6 short:w-[210px] short:h-[140px] short:gap-2 rounded-[28px] bg-surface2 border-2 border-transparent flex flex-col items-center justify-center gap-4 active:border-accent">
      <div class="w-24 h-24 portrait:w-[72px] portrait:h-[72px] short:w-14 short:h-14 rounded-full bg-surface flex items-center justify-center text-[52px] portrait:text-[40px] short:text-[30px] leading-none">${face}</div>
      <div class="text-2xl short:text-xl font-semibold tracking-tight">${label}</div></button>`;

  function summary() {
    const day = repo.sessions().filter(x => x.date === session.date);
    const xp = rebuildStats(day).xp, activeSec = day.reduce((n, x) => n + (x.activeSec ?? 0), 0);
    const after = repo.stats();
    const ms = milestones(before, after);
    const p = repo.progress();
    const ups = Object.entries(p.levels).filter(([id, lv]) => lv > (levelsBefore[id] ?? 1)).map(([id, lv]) => `${byId(id).name} Lv${lv}`);
    const downs = Object.entries(p.levels).filter(([id, lv]) => lv < (levelsBefore[id] ?? 1)).map(([id]) => byId(id).name);
    const xpChips = Object.entries(xp).filter(([, v]) => v > 0).map(([c, v]) => `<span class="h-9 px-3 rounded-full bg-surface2 inline-flex items-center gap-2 text-base font-semibold">${catDot(c, 8)}${CAT_KO[c]} <span class="nums text-accent">+${v}</span></span>`).join('');
    const line2 = ms[0] != null ? plain(ms[0]) : (ups.length ? `다음엔 ${ups.join(', ')} 도전!` : '');
    const next = p.restSuggested ? '내일은 쉬어도 괜찮아. 몸도 쉬어야 커!' : NEXT_MODE[p.nextMode] ?? '';
    return `
      <div class="kicker">Today</div>
      <div class="text-[44px] portrait:text-3xl short:text-3xl font-bold tracking-tight leading-tight -mt-4 short:-mt-2">오늘 <span class="text-accent nums">${activeSec >= 60 ? `${minutes(activeSec)}분` : '잠깐'}</span> 운동했어요</div>
      ${line2 ? `<div class="text-2xl portrait:text-xl short:text-lg font-semibold">${esc(line2)}</div>` : ''}
      ${xpChips ? `<div class="flex flex-wrap justify-center gap-2">${xpChips}</div>` : ''}
      ${next ? `<div class="text-xl short:text-lg font-semibold text-muted">${esc(next)}</div>` : ''}
      ${downs.length ? `<div class="text-lg text-muted">${esc(downs.join(', '))} 은(는) 조금 쉽게 다시 해 보자</div>` : ''}`;
  }

  function board() {
    const { cells, next } = stickerBoard(repo.sessions(), session.date);
    const stored = repo.sessions().find(x => x.id === session.id);
    const locked = hasSticker(stored);
    const cell = (v, i) => `<div class="st-cell ${!locked && i === next ? 'st-next' : ''}">${v == null ? '' : `<div class="w-full h-full ${stuck && i === next - 1 ? 'st-new' : ''}" role="img" aria-label="${STICKERS[v][0]} 스티커">${STICKERS[v][1]}</div>`}</div>`;
    return `<style>${BOARD_CSS}</style>
      <div class="w-full flex flex-wrap items-center justify-center gap-3">
        <div data-ref="board" class="st-rink" aria-label="이번 주 스티커 판">${cells.map(cell).join('')}</div>
        <div class="flex gap-2">${STICKERS.map(([name, svg], i) => `<button data-action="sticker" data-value="${i}" class="st-pick" aria-label="${name} 스티커" ${locked ? 'disabled' : ''}>${svg}</button>`).join('')}</div>
      </div>
      <div class="text-base font-semibold text-muted -mt-5 short:-mt-2" aria-live="polite">${stickerMsg || (locked ? '이번 운동 스티커를 붙였어!' : '스티커 하나를 빙판으로 끌어 붙여 봐')}</div>`;
  }

  // 그사이 일지 도장이 찍혔을 수 있으니 저장된 세션에 더한다
  function place(value) {
    const stored = repo.sessions().find(x => x.id === session.id) ?? session;
    if (hasSticker(stored)) return;
    const next = { ...stored, sticker: value };
    if (repo.saveSession(next).ok) { session = next; stuck = true; stickerMsg = ''; }
    else stickerMsg = '저장 공간이 부족해서 못 붙였어';
  }

  function render() {
    if (drag) { stale = true; return; }
    stale = false;
    if (!session) { el.innerHTML = ''; return; }
    let body = '';
    const single = session.source === 'single';
    const head = session.status === 'partial' && !single
      ? `<div class="text-xl short:text-base font-semibold text-muted">${esc(plain(partialMessage({ date: session.date })))}</div>` : '';
    if (step === 1) {
      body = `${head}<div class="flex flex-col items-center gap-1"><div class="kicker">1 / 2</div><div class="text-[40px] portrait:text-3xl short:text-2xl font-bold tracking-tight">오늘 몸은 어땠어?</div></div>
        <div class="flex gap-5 short:gap-3 portrait:flex-col portrait:w-full portrait:gap-3">${RPE.map(([v, i, l]) => bigBtn('rpe', v, i, l)).join('')}</div>`;
    } else if (step === 2) {
      body = `<div class="flex flex-col items-center gap-1"><div class="kicker">2 / 2</div><div class="text-[40px] portrait:text-3xl short:text-2xl font-bold tracking-tight">동작은 어땠어?</div></div>
        <div class="flex gap-5 short:gap-3 portrait:flex-col portrait:w-full portrait:gap-3">${DIF.map(([v, i, l]) => bigBtn('dif', v, i, l)).join('')}</div>`;
    } else {
      body = `${summary()}
        ${board()}
        ${stamped ? `<div class="text-xl short:text-lg font-semibold text-accent flex items-center gap-2">${icon('medal')}도장 쾅! 일지까지 최고야</div>` : ''}
        <div class="mt-2 flex flex-wrap justify-center gap-3">
          ${stamped ? '' : `<button data-action="journal" class="h-20 short:h-14 px-8 portrait:px-6 whitespace-nowrap rounded-[22px] text-2xl short:text-xl font-bold bg-accent text-white flex items-center gap-3">${icon('book')}일지 쓰기</button>`}
          <button data-action="backup" style="${keep().button ? '' : 'display:none'}" class="h-20 short:h-14 px-8 portrait:px-6 whitespace-nowrap rounded-[22px] text-2xl short:text-xl font-bold bg-surface2 flex items-center gap-3">${icon('save')}클라우드에 보관</button>
          ${single || recipeSaved || !doneMain().length ? '' : `<button data-action="saveRecipe" class="h-20 short:h-14 px-8 portrait:px-6 whitespace-nowrap rounded-[22px] text-2xl short:text-xl font-bold bg-surface2 flex items-center gap-3">${icon('plus')}레시피로 저장</button>`}
          <button data-action="close" class="h-20 short:h-14 px-12 portrait:px-8 whitespace-nowrap rounded-[22px] text-2xl short:text-xl font-bold bg-ink text-bg flex items-center gap-3">${single ? '첫 화면으로' : `${icon('chart')}내 스탯 보기`}</button>
        </div>
        <div data-ref="backupMsg" class="text-lg short:text-base font-semibold ${backupMsg ? 'text-accent' : 'text-muted'} -mt-4 short:mt-0">${esc(backupMsg || keepLine())}</div>`;
    }
    el.innerHTML = `
      <div class="fixed inset-0 z-50 flex items-center justify-center p-3" style="background:color-mix(in srgb, var(--text) 30%, transparent)">
        <div class="relative w-[1060px] max-w-[96vw] min-h-[600px] portrait:min-h-0 short:min-h-0 max-h-[96%] overflow-y-auto rounded-[36px] bg-surface shadow-2xl p-10 portrait:p-5 portrait:pt-20 short:p-4 short:pt-4 flex flex-col items-center justify-center gap-8 short:gap-3 text-center">
          ${step > 1 ? backBtn('back', 'absolute left-6 top-6 short:left-3 short:top-3') : ''}
          ${body}
        </div>
      </div>`;
  }

  const doneMain = () => recipeItems((session.results ?? []).filter(r => r.setsDone > 0).map(r => r.exerciseId));

  function keepLine() {
    const k = keep();
    return k.button ? `${k.text} · 지금 보관: ${BACKUP_HINT}` : k.text;
  }
  // 맞추기가 끝나면 그 줄만 고침(스티커를 끄는 중에 화면을 새로 그리지 않게)
  function refreshKeep() {
    const msg = el.querySelector('[data-ref="backupMsg"]');
    if (!msg) return;
    if (!backupMsg) msg.textContent = keepLine();
    el.querySelector('[data-action="backup"]').style.display = keep().button ? '' : 'none';
  }

  function open(s) {
    session = { ...s };
    step = 1; rpe = null; backupMsg = ''; recipeSaved = false;
    stamped = repo.sessions().some(x => x.date === s.date && x.stamp); // 일지로 먼저 받은 도장
    drag = null; stuck = false; stickerMsg = '';
    const others = repo.sessions().filter(x => x.date !== s.date); // 요약은 하루치
    before = rebuildStats(others);
    levelsBefore = { ...repo.progress().levels };
    render();
  }

  // 1단계는 남아야 다음에 다시 안 묻는다 — 뒤로 없음. 3단계는 '내 스탯 보기'와 같은 닫기
  function back() {
    if (!session || drag || step === 1) return;
    if (step === 2) { step = 1; render(); return; }
    const s = session; session = null; render(); onDone(s);
  }

  el.addEventListener('click', e => {
    const b = e.target.closest('[data-action]');
    if (!b || b.disabled || !session || drag) return;
    stuck = false;
    switch (b.dataset.action) {
      // 누르기(키보드 포함). 끌고 난 뒤 따라오는 누름은 버린다
      case 'sticker': if (dragged && e.detail) return; place(Number(b.dataset.value)); break;
      case 'rpe': rpe = b.dataset.value; step = 2; break;
      case 'dif':
        session = { ...session, evaluation: { rpe, difficulty: b.dataset.value, at: Date.now() } };
        repo.saveSession(session);
        onEvaluated?.(session);
        step = 3; // 요약
        break;
      case 'back': back(); return;
      case 'journal': {
        const s = session;
        journal.open(s.date, r => { if (session === s) { stamped = stamped || r.stamped; render(); } });
        return;
      }
      case 'backup': {
        const s = session;
        backup.run().then(r => { if (session === s && BACKUP_MSG[r]) { backupMsg = BACKUP_MSG[r]; render(); } });
        return;
      }
      case 'saveRecipe': {
        if (recipeSaved) return;
        const name = saveAsRecipe(repo, doneMain());
        recipeSaved = !!name;
        backupMsg = name ? `'${name}'에 담았어` : '저장하지 못했어. 다시 눌러 줘';
        break;
      }
      case 'close': back(); return;
      default: break;
    }
    render();
  });

  el.addEventListener('pointerdown', e => {
    if (drag) return;
    dragged = false;
    const b = e.target.closest('[data-action="sticker"]');
    if (!b || b.disabled || !session || e.button > 0) return;
    drag = { b, id: e.pointerId, x: e.clientX, y: e.clientY };
    b.setPointerCapture(e.pointerId);
  });
  el.addEventListener('pointermove', e => {
    if (!drag || e.pointerId !== drag.id) return;
    const dx = e.clientX - drag.x, dy = e.clientY - drag.y;
    if (!dragged && Math.hypot(dx, dy) < 8) return;
    dragged = true;
    drag.b.classList.add('st-drag');
    drag.b.style.zIndex = 1;
    drag.b.style.transform = `translate(${dx}px, ${dy}px)`;
  });
  function drop(e, cancelled) {
    if (!drag || e.pointerId !== drag.id) return;
    const { b } = drag;
    drag = null;
    b.classList.remove('st-drag');
    b.style.transform = b.style.zIndex = '';
    const r = !cancelled && dragged && el.querySelector('[data-ref="board"]')?.getBoundingClientRect();
    const on = r && e.clientX >= r.left && e.clientX <= r.right && e.clientY >= r.top && e.clientY <= r.bottom;
    if (on) place(Number(b.dataset.value));
    if (on || stale) render();
  }
  el.addEventListener('pointerup', e => drop(e, false));
  el.addEventListener('pointercancel', e => drop(e, true));
  el.addEventListener('lostpointercapture', e => drop(e, true));

  return { open, refreshKeep, isOpen: () => !!session, back };
}
