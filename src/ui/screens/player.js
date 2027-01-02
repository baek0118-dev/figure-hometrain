// 플레이어 — 설계 메모 2026-10-12-app-flow-ui-design §2.2. 인형이 주인공(가운데 크게), 숫자는 옆, NEXT 는 아래 전체 폭.
// 가로(아이패드)·세로(휴대폰) 둘 다: 배치는 아래 CSS 의 @media (orientation: portrait) 로만 바꾼다. 크기 값은 uiconfig.UI.
import { byId } from '../../data/exercises.js';
import { POSES, framesOf, propsOf } from '../../data/poses.js';
import { VIEW } from '../../domain/kinematics.js';
import { compileSession, sideNow } from '../../domain/timeline.js';
import { remaining, resumeLeft, cutContacts, spentRun, mergeRun, keepMarks, settleRun } from '../../domain/resume.js';
import { createTimer } from '../../engine/timer.js';
import { cueFor } from '../../engine/cues.js';
import { STICKMAN_CSS, poseSvg } from '../components/stickman.js';
import { createFigure } from '../components/figure.js';
import { mountPlaylist } from '../components/playlist.js';
import { UI, motionFactor, repDisplay, phaseOf, READY_SEC } from '../uiconfig.js';
import { esc } from '../format.js';
import { icon, backBtn } from '../icons.js';

const PHASE = {
  work: { label: '운동해요', color: 'var(--work)', on: 'var(--on-phase)', next: '다 했어요' },
  rest: { label: '쉬어요', color: 'var(--rest)', on: 'var(--on-phase)', next: '바로 시작' },
  soon: { label: '곧 시작해요', color: 'var(--prep)', on: 'var(--on-prep)', next: '바로 시작' },
};

const REPS_NUDGE_SEC = 120;
const TICK_MS = 100; // rAF 대신 interval: 화면이 가려져도·사파리가 rAF 를 줄여도 시간·소리는 정확히

const CUT_MS = 250; // 다음 동작·쉬는 화면으로 바뀔 때 어두워지는 시간(밝아지는 데 같은 만큼 더)

// 운동 화면(아이 디자인 1판): 조심할 점 한 줄이 가장 크게, 그림은 넓게, 남은 시간은 링크 한 바퀴. 가로·세로·휴대폰 가로.
const LAYOUT_CSS = `
  .pl-main { flex: 1; min-height: 0; display: grid; gap: 10px 16px; padding: 4px 24px 0;
    grid-template-columns: 1fr 300px; grid-template-rows: auto auto 1fr; grid-template-areas: "title title" "line line" "stage side"; }
  .pl-title { grid-area: title; } .pl-line { grid-area: line; } .pl-stage { grid-area: stage; } .pl-side { grid-area: side; }
  .pl-line { min-width: 0; text-align: center; font-size: clamp(72px, 6.5vw, ${UI.wide.lineFont}px); line-height: 1.15; word-break: keep-all; overflow-wrap: anywhere; }
  .pl-line.is-list { font-size: clamp(30px, 3.4vw, 44px); line-height: 1.3; }
  .pl-top { min-height: 72px; }
  .pl-strip { position: relative; z-index: 40; flex: 1; min-width: 0; display: flex; gap: 8px; overflow-x: auto; padding: 4px; scrollbar-width: none; }
  .pl-strip::-webkit-scrollbar { display: none; }
  .pl-song { max-width: 180px; } .pl-song .ico { flex: none; }
  .pl-list { position: absolute; z-index: 45; top: 76px; right: 24px; width: 360px; max-width: calc(100% - 24px); max-height: min(60%, 460px); overflow-y: auto; }
  .pl-chip { flex: none; height: 56px; padding: 0 14px 0 6px; border-radius: 16px; display: flex; align-items: center; gap: 6px; font-size: 17px; font-weight: 600; white-space: nowrap; color: var(--muted); }
  .pl-chip svg { width: 44px; height: 44px; flex: none; }
  .pl-chip .ico { display: none; color: var(--accent); }
  .pl-chip .ico svg { width: 22px; height: 22px; }
  .pl-chip.is-done .ico { display: flex; }
  .pl-chip.is-now { background: var(--surface); color: var(--text); font-weight: 700; box-shadow: inset 0 0 0 2px var(--accent); }
  .pl-chip:enabled { background: var(--surface); color: var(--text); box-shadow: inset 0 0 0 1px var(--line); }
  .pl-clip { background: var(--stage, var(--surface)); opacity: 0; pointer-events: none; transition: opacity .2s; } .pl-clip.is-on { opacity: 1; }
  .pl-clip video { width: 100%; height: 100%; object-fit: contain; transition: opacity .2s; }
  .pl-veil { position: absolute; inset: 0; z-index: 20; background: #000; opacity: 0; pointer-events: none; transition: opacity ${CUT_MS}ms; }
  .pl-side { min-height: 0; display: flex; align-items: center; justify-content: center; padding: 12px; }
  .pl-num { position: relative; width: 100%; max-width: 300px; aspect-ratio: 200 / 110; }
  .pl-num svg { width: 100%; height: 100%; }
  .pl-big { font-size: ${UI.wide.bigFont}px; font-weight: 700; letter-spacing: -0.05em; } .pl-big.is-reps { font-size: ${UI.wide.repFont}px; }
  .pl-big em { font-style: normal; font-weight: 500; color: var(--muted); font-size: .55em; letter-spacing: -0.02em; margin-left: .08em; }
  .pl-next { height: ${UI.wide.nextH}px; }
  .pl-more { display: none; }
  /* 쉬어요: 남은 시간이 크게, 다음 동작 그림은 작게 */
  [data-phase="rest"] .pl-main { grid-template-columns: 2fr 3fr; grid-template-areas: "title title" "line line" "side stage"; }
  [data-phase="rest"] .pl-num { max-width: 520px; }
  [data-phase="rest"] .pl-big { font-size: 120px; }
  [data-phase="rest"] .pl-side { flex-direction: column; gap: 12px; }
  [data-phase="rest"] .pl-num { flex: 0 1 auto; min-height: 0; }
  [data-phase="rest"] .pl-more { display: flex; }
  @media (orientation: portrait) {
    .pl-main { grid-template-columns: 1fr; grid-template-rows: auto auto 1fr auto; grid-template-areas: "title" "line" "stage" "side"; padding: 4px 12px 0; }
    .pl-line { font-size: clamp(66px, 9.5vw, ${UI.tall.lineFont}px); }
    .pl-line.is-list { font-size: clamp(24px, 4.4vw, 38px); }
    .pl-top { flex-wrap: wrap; padding-top: 8px; }
    .pl-strip { order: 9; flex: 1 0 100%; }
    .pl-song { max-width: 40%; } .pl-list { top: 76px; right: 12px; }
    .pl-where { flex: 1; }
    .pl-side { padding: 6px; }
    .pl-num { max-width: 240px; }
    .pl-big { font-size: ${UI.tall.bigFont}px; } .pl-big.is-reps { font-size: ${UI.tall.repFont}px; }
    .pl-next { height: ${UI.tall.nextH}px; }
    [data-phase="rest"] .pl-main { grid-template-columns: 1fr; grid-template-rows: auto auto 1fr 1fr; grid-template-areas: "title" "line" "side" "stage"; }
    [data-phase="rest"] .pl-num { height: 100%; max-height: 198px; width: auto; max-width: 100%; }
    [data-phase="rest"] .pl-big { font-size: 96px; }
  }
  /* 휴대폰 세로: 칸이 낮아서 고리와 '좀 더 쉬기'를 나란히 */
  @media (orientation: portrait) and (max-width: 600px) {
    [data-phase="rest"] .pl-side { flex-direction: row; gap: 8px; }
    [data-phase="rest"] .pl-num { flex: 1 1 0; min-width: 0; height: auto; }
    [data-phase="rest"] .pl-big { font-size: 52px; }
    [data-phase="rest"] .pl-more { flex: none; padding: 0 14px; font-size: 18px; }
  }
  /* 휴대폰 가로(낮은 가로 화면): 한 줄은 위에 전체 폭, 동작 이름은 숫자 위로 */
  @media (orientation: landscape) and (max-height: 520px) {
    .pl-main { grid-template-columns: 1fr 230px; gap: 4px 8px; padding: 0 10px; grid-template-areas: "line line" "stage title" "stage side"; }
    .pl-line { font-size: ${UI.short.lineFont}px; }
    .pl-line.is-list { font-size: 20px; display: flex; flex-wrap: wrap; justify-content: center; gap: 0 20px; }
    .pl-top { min-height: 48px; }
    .pl-song { max-width: 110px; } .pl-list { top: 50px; right: 12px; max-height: calc(100% - 58px); }
    .pl-chip { height: 40px; padding: 0 6px; gap: 2px; } .pl-chip svg { width: 32px; height: 32px; } .pl-chip .ico svg { width: 16px; height: 16px; } .pl-chip b { display: none; }
    .pl-side { padding: 4px 8px; }
    .pl-num { height: 100%; width: auto; max-width: 100%; }
    .pl-big { font-size: ${UI.short.bigFont}px; } .pl-big.is-reps { font-size: ${UI.short.repFont}px; }
    .pl-next { height: ${UI.short.nextH}px; }
    [data-phase="rest"] .pl-main { grid-template-columns: 1fr 1fr; grid-template-areas: "line line" "side title" "side stage"; }
    [data-phase="rest"] .pl-big { font-size: 72px; }
  }`;

// 두 기기가 같은 날 만든 기록이 같은 번호가 되지 않게
const randomTail = () => Math.random().toString(36).slice(2, 8);

export function mountPlayer(el, { store, repo, local, audio, wake, media, today, speed = 1, onFinish, onPhase, music, voice }) {
  let timer = null, steps = [], ticker = null, session = null, figure = null;
  let run = null, map = [], jumps = {}; // run = 이번에 시작할 때의 기기 기록(null 이면 이어하기를 안 적음)
  let lastShownSec = null, lastStep = null, phase = null, videoUrl = null, bannerUntil = 0;
  let clipToken = 0, clipOn = false, clipTrim = {}; // clipOn = 캐릭터 대신 편집 영상을 보는 중
  let held = false; // '좀 더 쉬기'로 쉬는 시간을 멈춰 둠 (멈춤 화면은 안 띄운다)
  let slow = false, reps = 0, figKey = '', stripKey = '', veilAt = 0;
  const now = () => performance.now() * speed;

  el.innerHTML = `
    <style>${STICKMAN_CSS}${LAYOUT_CSS}</style>
    <div class="pl-top shrink-0 px-6 portrait:px-3 short:px-3 flex items-center gap-4 portrait:gap-3">
      ${backBtn('quit', 'relative z-40')}
      <button data-action="pause" class="h-12 short:h-10 w-12 shrink-0 rounded-xl bg-surface2 text-xl flex items-center justify-center" aria-label="일시정지">${icon('pause')}</button>
      <div data-ref="strip" class="pl-strip" aria-label="오늘 운동"></div>
      <button data-action="mlist" data-ref="song" class="pl-song hidden h-12 short:h-10 px-3 rounded-xl bg-surface2 text-[15px] font-semibold flex items-center gap-2 min-w-0 shrink-0"></button>
      <div data-ref="where" class="pl-where text-[15px] font-semibold text-muted nums whitespace-nowrap truncate"></div>
    </div>
    <div data-ref="banner" class="hidden mx-6 portrait:mx-3 mb-2 px-4 py-2 short:py-1 rounded-xl text-base short:text-sm font-semibold bg-prep text-onprep text-center"></div>
    <div class="pl-main">
      <div class="pl-title min-w-0 flex flex-wrap items-center content-start gap-x-3 gap-y-1 short:gap-x-2">
        <div data-ref="phase" class="h-9 short:h-6 px-3.5 short:px-2 rounded-full text-lg short:text-sm font-bold inline-flex items-center whitespace-nowrap"></div>
        <div data-ref="name" class="min-w-0 max-w-full text-[32px] portrait:text-[26px] short:text-[20px] leading-tight font-bold tracking-tight truncate"></div>
        <div data-ref="side" class="text-2xl portrait:text-xl short:text-base font-bold text-accent whitespace-nowrap"></div>
        <div data-ref="setinfo" class="text-base short:text-sm font-semibold text-muted nums whitespace-nowrap"></div>
        <div data-ref="next" class="ml-auto short:ml-0 min-w-0 max-w-full text-base short:text-sm font-semibold text-muted truncate"></div>
      </div>
      <div data-ref="check" class="pl-line font-bold tracking-tight"></div>
      <section class="pl-stage card relative min-h-0 rounded-3xl overflow-hidden" style="background:var(--stage, var(--surface))">
        <div data-ref="visual" class="absolute inset-0"></div>
        <div data-ref="clip" class="pl-clip absolute inset-0"></div>
        <button data-action="video" class="hidden absolute left-4 bottom-4 portrait:left-3 portrait:bottom-3 short:left-2 short:bottom-2 z-10 h-14 px-4 portrait:h-12 portrait:px-3 portrait:text-base short:h-10 short:px-3 short:text-sm rounded-2xl text-lg font-semibold flex items-center gap-2 shadow-sm bg-surface ring-1 ring-[color:var(--line)]"></button>
        <button data-action="slow" class="absolute right-4 bottom-4 portrait:right-3 portrait:bottom-3 short:right-2 short:bottom-2 z-10 h-14 px-4 portrait:h-12 portrait:px-3 portrait:text-base short:h-10 short:px-3 short:text-sm rounded-2xl text-lg font-semibold flex items-center gap-2 shadow-sm bg-surface ring-1 ring-[color:var(--line)]">${icon('slow')}천천히</button>
      </section>
      <section class="pl-side card rounded-3xl">
        <div class="pl-num">
          <svg viewBox="0 0 200 110" fill="none" stroke-width="10">
            <rect x="8" y="8" width="184" height="94" rx="44" stroke="var(--line)"/>
            <rect data-ref="ring" x="8" y="8" width="184" height="94" rx="44" pathLength="100" stroke="var(--trail, var(--accent))" stroke-linecap="round" stroke-dasharray="100 100" stroke-dashoffset="100" style="transition:stroke-dashoffset .1s linear"/>
          </svg>
          <div data-ref="big" class="pl-big absolute inset-0 flex items-center justify-center nums leading-none"></div>
        </div>
        <button data-action="more" class="pl-more shrink-0 h-16 portrait:h-14 short:h-11 px-7 short:px-4 rounded-2xl bg-surface2 text-2xl portrait:text-xl short:text-base font-bold items-center gap-2 whitespace-nowrap"></button>
      </section>
    </div>
    <div class="shrink-0 px-6 pt-4 pb-6 portrait:px-3 portrait:pt-3 portrait:pb-3 short:px-2 short:pt-2 short:pb-2">
      <button data-action="next" class="pl-next relative w-full rounded-[28px] bg-ink text-bg flex items-center justify-center gap-5 portrait:flex-col portrait:gap-1 active:scale-[.99] transition-transform">
        <div class="flex items-center gap-4 portrait:gap-3">
          <div class="text-[44px] portrait:text-[38px] short:text-[30px] font-bold tracking-tight leading-none" data-ref="nextT">다 했어요</div>
          <div class="text-xl short:text-base font-bold tracking-[.14em] opacity-60">NEXT</div>
          <div class="text-[36px] short:text-[26px] leading-none flex">${icon('arrowRight')}</div>
        </div>
        <div data-ref="nudge" class="absolute bottom-3 inset-x-0 portrait:static short:inset-x-auto short:bottom-auto short:right-5 short:top-1/2 short:-translate-y-1/2 text-center text-xl short:text-base font-semibold opacity-0 pointer-events-none">다 했으면 눌러요</div>
      </button>
    </div>
    <div data-ref="veil" class="pl-veil"></div>
    <div data-ref="songs" role="group" aria-label="재생 목록" class="pl-list hidden rounded-3xl bg-surface shadow-2xl p-3"></div>
    <div data-ref="paused" class="hidden absolute inset-0 z-30 flex flex-col items-center justify-center gap-8" style="background:color-mix(in srgb, var(--bg) 94%, transparent)">
      <div class="kicker">Paused</div>
      <div class="text-5xl portrait:text-4xl font-bold tracking-tight text-center px-4">그만할까?</div>
      <button data-action="resume" class="h-24 px-14 rounded-[28px] bg-ink text-bg text-4xl font-bold flex items-center gap-4">${icon('play')}계속하기</button>
      <button data-action="stop" class="h-16 shrink-0 px-8 rounded-2xl bg-surface2 text-xl font-bold">여기까지 하고 끝내기</button>
      <div data-ref="againHint" class="text-xl portrait:text-lg short:text-base font-semibold text-muted text-center px-4">위에서 한 운동을 누르면 1세트 더 해요</div>
    </div>`;
  const $ = r => el.querySelector(`[data-ref="${r}"]`);
  const btn = a => el.querySelector(`[data-action="${a}"]`);
  const songList = music && mountPlaylist({ button: $('song'), panel: $('songs'), music });

  function banner(text, ms = 5000) {
    const b = $('banner');
    b.textContent = text;
    b.classList.remove('hidden');
    bannerUntil = performance.now() + ms;
  }

  const isReps3d = s => s.kind === 'work' && s.reps != null && figure?.will3d(byId(s.exerciseId)) && !clipOn;

  // 편집해 넣은 영상: 먼저 불러 시작점에 멈춰 두고, '영상' 단추를 누르면 바로 바꿔 보여 준다
  function dropClip() {
    clipToken++;
    clipOn = false;
    $('clip').classList.remove('is-on'); $('clip').innerHTML = '';
    btn('video').classList.add('hidden');
    if (videoUrl) { URL.revokeObjectURL(videoUrl); videoUrl = null; }
  }

  async function loadClip(exId) {
    dropClip();
    const my = clipToken;
    const clipId = repo.settings().videoMap?.[exId];
    const clip = clipId && media ? await media().then(m => m.getClip(clipId)).catch(() => null) : null;
    if (my !== clipToken || !clip?.blob) return; // 그사이 다음 동작으로 넘어감 · 영상 없음
    clipTrim = clip.trim ?? {};
    videoUrl = URL.createObjectURL(clip.blob);
    $('clip').innerHTML = `<video playsinline preload="auto" src="${videoUrl}"></video>`;
    const v = $('clip').firstElementChild;
    setRate(v);
    v.addEventListener('loadedmetadata', () => { v.currentTime = clipTrim.startSec ?? 0; });
    v.addEventListener('error', () => {
      if (my !== clipToken) return;
      const seen = clipOn;
      dropClip();
      if (seen) { banner('영상 재생이 안 돼서 캐릭터로 보여 줄게요'); showBig(); playFigure(true); }
    }, { once: true });
    setVideoBtn();
    btn('video').classList.remove('hidden');
  }

  function setVideoBtn() {
    btn('video').innerHTML = clipOn ? `${icon('back')}캐릭터` : `${icon('video')}영상`;
  }

  function toggleClip() {
    const v = $('clip').firstElementChild;
    if (!v) return;
    clipOn = !clipOn;
    $('clip').classList.toggle('is-on', clipOn);
    setVideoBtn();
    $('nudge').style.opacity = '0';
    if (clipOn) { figure?.stop(); v.muted = false; runClip(false); } else { v.pause(); playFigure(true); }
    showBig(); // 영상 중에는 '3 / 10' 대신 '10회'
  }

  // 편집한 구간만 되풀이. 끝에서 살짝 흐려졌다 처음부터 — 뚝 끊겨 보이지 않게
  function runClip(paused) {
    const v = $('clip').firstElementChild;
    if (!clipOn || !v) return;
    if (paused) { v.pause(); return; }
    if (v.readyState) {
      const start = clipTrim.startSec ?? 0;
      const end = Math.min(clipTrim.endSec ?? Infinity, v.duration || Infinity);
      if (!v.seeking && (v.ended || v.currentTime >= end || v.currentTime < start - 0.3)) v.currentTime = start;
      v.style.opacity = v.seeking || v.currentTime > end - 0.2 * v.playbackRate ? '0' : '1';
    }
    v.volume = Math.min(1, audio.gain() ?? 1); // 앱 소리 크기·밤 저소음에 맞춤 (아이패드는 기기 소리 크기를 따른다)
    if (v.paused) v.play().catch(e => { if (e.name === 'NotAllowedError') v.muted = true; }); // 소리째 못 틀면 다음 박자에 소리 없이라도
  }

  // 천천히는 내 영상에도 (새 영상을 읽어도 유지되게 기본 속도까지)
  const setRate = v => { if (v) v.defaultPlaybackRate = v.playbackRate = slow ? 0.5 : 1; };

  function setSlowBtn() {
    const b = btn('slow');
    b.innerHTML = `${icon('slow')}${slow ? '천천히 켬' : '천천히'}`;
    b.className = `absolute right-4 bottom-4 portrait:right-3 portrait:bottom-3 short:right-2 short:bottom-2 z-10 h-14 px-4 portrait:h-12 portrait:px-3 portrait:text-base short:h-10 short:px-3 short:text-sm rounded-2xl text-lg font-semibold flex items-center gap-2 shadow-sm ${slow ? 'bg-accent text-white' : 'bg-surface ring-1 ring-[color:var(--line)]'}`;
  }

  function showBig() {
    const st = timer?.state();
    if (!st || st.done) return;
    const s = st.step;
    const big = $('big');
    if (st.remainingSec == null) {
      big.classList.add('is-reps');
      if (isReps3d(s)) {
        const [n, t] = repDisplay({ count: reps, target: s.reps }).text.split(' / ');
        big.innerHTML = `${n}<em>/ ${t}</em>`;
      } else big.innerHTML = `${s.reps}<em>회</em>`;
      lastShownSec = 'reps';
    }
  }

  // 인형을 지금 단계에 맞는 속도로. 같은 동작·같은 속도면 다시 시작하지 않는다.
  function playFigure(force = false) {
    const st = timer?.state();
    if (!st || st.done || (st.paused && !held) || !figure || clipOn) return;
    const s = st.step;
    const ex = byId(s.exerciseId);
    const factor = motionFactor({ kind: s.kind, slow });
    const counting = isReps3d(s);
    // 같은 동작·같은 속도면 이어 보여 준다. 세는 중이면 세트(단계)마다 새로.
    const side = sideNow(steps, st.index); // 한쪽씩 하는 동작은 지금 하는(곧 할) 쪽으로 그림도 뒤집음
    const key = `${s.exerciseId}|${factor}|${side ?? ''}|${counting ? st.index : '-'}`;
    if (key === figKey && !force) return;
    const sameSet = counting && figKey.endsWith(`|${st.index}`) && figKey.startsWith(`${s.exerciseId}|`);
    figKey = key;
    // 일시정지·🐢 로 다시 그려도 센 숫자는 이어서. 이미 다 셌으면 멈춘 채로 둔다.
    const base = sameSet ? reps : 0;
    reps = base;
    showBig();
    if (counting && repDisplay({ count: reps, target: s.reps }).done) { figure.stop(); $('nudge').style.opacity = '1'; return; }
    figure.show(ex, {
      factor, side,
      onCycle: counting ? n => {
        reps = base + n;
        audio.play('rep');
        const d = repDisplay({ count: reps, target: s.reps });
        showBig();
        if (d.done) { figure.stop(); $('nudge').style.opacity = '1'; }
      } : undefined,
    });
  }

  function nextName(i) {
    const cur = steps[i];
    const n = steps.slice(i + 1).find(s => s.itemIndex !== cur.itemIndex);
    return n ? byId(n.exerciseId)?.name : null;
  }

  // 준비·쉬는 시간에는 조심할 점을 모두, 운동 중에는 가장 중요한 한 줄만(바뀌지 않게)
  function renderCheck(ex, s) {
    const all = s.kind === 'prep' || s.kind === 'rest';
    $('check').classList.toggle('is-list', all);
    $('check').innerHTML = ex.checkpoints.slice(0, all ? undefined : 1).map(c => `<div>${esc(c)}</div>`).join('');
  }

  // 오늘 운동 한 줄: 그림·이름, 한 것에는 체크. 쉬거나 멈췄을 때 한 운동을 누르면 1세트 더
  function renderStrip(s) {
    const list = timer.results().map(r => ({ ...r, now: r.itemIndex === s.itemIndex, done: r.setsDone > 0 && r.setsDone >= r.setsPlanned, can: timer.canAgain(r.itemIndex) }));
    const key = list.map(r => `${+r.now}${+r.done}${+r.can}`).join();
    if (key === stripKey) return;
    stripKey = key;
    const box = $('strip');
    box.innerHTML = list.map(r => {
      const ex = byId(r.exerciseId), pose = POSES[ex.poseId];
      const say = r.can ? `${ex.name} 1세트 더 하기` : r.now ? `${ex.name}, 지금 하는 운동` : r.done ? `${ex.name}, 했어요` : ex.name;
      return `<button data-action="again" data-item="${r.itemIndex}" ${r.can ? '' : 'disabled'} class="pl-chip ${r.now ? 'is-now' : ''} ${r.done ? 'is-done' : ''}" aria-label="${esc(say)}">
        ${pose ? `<svg viewBox="0 0 ${VIEW} ${VIEW}" aria-hidden="true">${poseSvg(framesOf(pose)[0], propsOf(pose))}</svg>` : ''}<b>${esc(ex.name)}</b><span class="ico">${icon('check')}</span></button>`;
    }).join('');
    const cur = box.querySelector('.is-now');
    if (cur) box.scrollLeft = cur.offsetLeft - (box.clientWidth - cur.clientWidth) / 2;
    $('againHint').classList.toggle('hidden', !list.some(r => r.can));
  }

  // 모습 바꾸기: 바탕색(테마)·배치·큰 단추 글
  function setPhase(p) {
    phase = p;
    el.dataset.phase = p;
    onPhase?.(p);
    audio.setRest(p === 'rest');
    figure?.setTheme(document.body.dataset.theme);
    $('nextT').textContent = PHASE[p].next;
  }

  function setHeld(on) {
    held = on;
    btn('more').innerHTML = on ? `${icon('play')}다 쉬었어요` : `${icon('pause')}좀 더 쉬기`;
    if (phase === 'rest') $('phase').textContent = on ? '더 쉬는 중' : PHASE.rest.label;
  }

  function toggleRest() {
    if (held) { timer.resume({ atLeastSec: READY_SEC }); setHeld(false); return; }
    if (timer.state().step?.kind !== 'rest') return;
    timer.pause();
    setHeld(true);
  }

  function renderStep(st) {
    const s = st.step;
    const ex = byId(s.exerciseId);
    const p = phaseOf(s);
    // 화면이 크게 바뀔 때는 어두워진 사이에 바꾼다. 시간과 소리는 그대로 간다
    if (lastStep && (lastStep.itemIndex !== s.itemIndex || (p === 'rest') !== (phase === 'rest'))) {
      if (!veilAt) { veilAt = performance.now(); $('veil').style.opacity = '1'; }
      if (performance.now() - veilAt < CUT_MS) return;
    }
    const phaseChanged = p !== phase;
    if (phaseChanged) setPhase(p);
    const stepChanged = s !== lastStep;
    if (stepChanged) {
      const exChanged = lastStep?.itemIndex !== s.itemIndex;
      lastStep = s;
      if (exChanged) {
        slow = false; // 동작이 바뀌면 기본 속도로
        loadClip(s.exerciseId); // 새 동작은 언제나 캐릭터부터
      }
      $('side').textContent = s.side === 'L' ? '왼쪽' : s.side === 'R' ? '오른쪽' : s.kind === 'switch' ? '반대쪽도 해요' : '';
      const set = s.kind === 'rest' && !s.between ? s.set + 1 : s.set; // 세트 사이 쉬기에는 곧 할 세트
      $('setinfo').textContent = s.sets > 1 ? `세트 ${set} / ${s.sets}` : '';
      $('nudge').style.opacity = '0';
      lastShownSec = null;
      setSlowBtn();
      playFigure(exChanged);
      renderCheck(ex, s);
    }
    if (stepChanged || phaseChanged) {
      const ph = PHASE[p];
      const phaseEl = $('phase');
      // 색 글자는 흰 바탕에서 안 보여서(준비 주황 2:1) 색 칩 + 대비 글자로
      phaseEl.style.background = ph.color; phaseEl.style.color = ph.on;
      phaseEl.textContent = ph.label;
      $('name').textContent = p === 'rest' ? `다음은 ${ex.name}` : ex.name;
      const nn = nextName(st.index);
      $('next').textContent = p === 'rest' ? (timer.results().some(r => timer.canAgain(r.itemIndex)) ? '위에서 한 운동을 누르면 1세트 더' : '')
        : p !== 'work' ? '' : nn ? `다음 · ${nn}` : '마지막 동작이에요';
      window.dispatchEvent(new Event('resize')); // 그림 칸 크기가 바뀌어 3D 그림도 다시 맞춤
    }
    renderStrip(s);
    if (veilAt) { veilAt = 0; $('veil').style.opacity = '0'; }
    // 큰 숫자: 초가 바뀔 때만
    const big = $('big');
    if (st.remainingSec == null) {
      if (lastShownSec !== 'reps') showBig();
      $('ring').setAttribute('stroke-dashoffset', '100');
      if (!isReps3d(s) || !repDisplay({ count: reps, target: s.reps }).done) {
        $('nudge').style.opacity = st.elapsedSec > REPS_NUDGE_SEC ? (Math.floor(st.elapsedSec) % 2 ? '1' : '0.3') : '0';
      }
    } else {
      const sec = Math.max(0, Math.ceil(st.remainingSec));
      if (sec !== lastShownSec) { big.classList.remove('is-reps'); big.textContent = String(sec); lastShownSec = sec; }
      const frac = Math.max(0, st.remainingSec / s.durationSec);
      $('ring').setAttribute('stroke-dashoffset', String(100 * frac));
      $('nudge').style.opacity = '0';
    }
    $('where').textContent = `${Math.round(st.leftSec / 60)}분 남음`;
    if (bannerUntil && performance.now() > bannerUntil) { $('banner').classList.add('hidden'); bannerUntil = 0; }
  }

  function handle(events) {
    const settings = repo.settings();
    for (const ev of events) {
      const cue = cueFor(ev, settings);
      if (cue) audio.play(cue);
      // 점프는 끝내기 전에 꺼져도 다시 뛰지 않게 시작한 것부터 적는다
      const s = ev.type === 'stepStart' ? ev.step : null;
      if (run && s?.kind === 'work' && s.side !== 'R' && byId(s.exerciseId)?.category === 'jump') {
        jumps[map[s.itemIndex]] = (jumps[map[s.itemIndex]] ?? 0) + 1;
        saveRun();
      }
      if (ev.type === 'setComplete') saveRun();
      if (ev.type === 'done') finish('completed');
    }
  }

  function saveRun() {
    if (!run) return;
    local.set('run', { ...run, session: { ...mergeRun(run, timer.results(), map, speed), endedAt: Date.now() }, jumpStarted: jumps });
  }

  function loop() {
    if (!timer) return;
    handle(timer.tick());
    if (!timer) return;
    const st = timer.state();
    if (!st.done) { renderStep(st); runClip(st.paused && !held); }
  }

  function buildSession(plan) {
    const date = today();
    const n = repo.sessions().filter(s => s.date === date).length + 1;
    return {
      id: `S-${date}-${n}-${randomTail()}`, date, startedAt: Date.now(), endedAt: null,
      places: plan.places, mode: plan.mode, source: plan.source ?? 'rule', quiet: !!plan.quiet,
      slots: plan.slots,
      planned: plan.items.map(i => ({ exerciseId: i.exerciseId, block: i.block, slot: i.slot, level: i.level, sets: i.sets, workSec: i.workSec, reps: i.reps, restSec: i.restSec, source: i.source })),
      removed: plan.source === 'single' ? [] : store.get().removed ?? [],
      results: [], activeSec: 0, status: 'partial', evaluation: null, journalChecked: false, stamp: false,
    };
  }

  function collectResults() {
    const res = timer.results();
    if (run) { session = mergeRun(run, res, map, speed); return; }
    session.results = res.map(r => ({ exerciseId: r.exerciseId, setsDone: r.setsDone, setsPlanned: r.setsPlanned, activeSec: Math.round(r.activeSec) }));
    session.activeSec = Math.round(res.reduce((s, r) => s + r.activeSec, 0) / speed);
  }

  function finish(status) {
    if (!timer) return;
    collectResults();
    session.status = status;
    session.endedAt = Date.now();
    if (run) {
      session = keepMarks(repo.sessions().find(s => s.id === session.id), session);
      local.set('run', { ...run, session, jumpStarted: jumps });
    }
    clearInterval(ticker);
    timer = null;
    figure?.stop();
    phase = null; onPhase?.();
    songList?.close();
    music?.stop(); voice?.stop();
    dropClip();
    wake.release();
    // 하나짜리를 눌러만 보고 나온 것은 기록이 아니다
    const saved = session.source !== 'single' || session.results.some(r => r.setsDone > 0) ? repo.saveSession(session) : null;
    // 저장이 실패하면 run 을 남겨 다음에 다시 저장
    const ended = { ...run, session, jumpStarted: jumps };
    if (run && saved?.ok && (status === 'completed' || !remaining(ended))) {
      const spent = spentRun(ended);
      if (spent) local.set('run', spent); else local.remove('run');
    }
    run = null;
    onFinish(session);
  }

  // resume: plan 은 지금 조건으로 다시 짠 것 — 안전 한도만 거기서 읽고, 운동은 기기의 run 에서
  async function begin(plan, { resume } = {}) {
    const ground = !(plan.restDay || plan.iceDay || plan.tooLate || plan.stretchOnly || plan.fullRest);
    let items = plan.items;
    run = null;
    if (resume) {
      const old = local.get('run');
      if (old && old.date !== today()) settleRun(local, repo, today());
      const left = ground && old?.date === today() && resumeLeft(old, plan, { settings: repo.settings(), sessions: repo.sessions() });
      if (!left) return false;
      ({ items, map } = left);
      run = old;
      session = old.session;
      jumps = { ...old.jumpStarted };
    } else {
      // 전 run 을 저장하지 못하면 덮어쓰지 않는다
      const track = !!local && ground && plan.source !== 'single' && settleRun(local, repo, today()).ok;
      session = buildSession(plan);
      if (track) {
        const cut = cutContacts(local.get('run'), session.date); // 덮어쓰는 run 의 끊긴 점프는 이어서 센다
        const { items: planned, places, mode, source, quiet, slots } = plan;
        run = { date: session.date, plan: { items: planned, places, mode, source, quiet, slots }, session, jumpStarted: {}, ...(cut && { cut }) };
        map = planned.map((_, i) => i);
        jumps = {};
        local.set('run', run);
      }
    }
    steps = compileSession(items);
    lastStep = null; figKey = ''; stripKey = ''; slow = false;
    figure ??= createFigure($('visual'), { onFallback: () => {
      banner('이 기기에서는 3D 대신 막대 그림으로 보여 줄게요');
      figKey = ''; lastShownSec = null; showBig(); // '0 / N' 대신 'N회'
    } });
    audio.setQuiet(!!plan.quiet); // 아파트 야간: 소리 0.6배
    timer = createTimer(steps, { now, secPerRep: id => byId(id)?.secPerRep ?? 3 });
    $('paused').classList.add('hidden');
    setHeld(false);
    handle(timer.start());
    renderStep(timer.state());
    ticker = setInterval(loop, TICK_MS);
    music?.start();
    voice?.start(goNext); // 말로 "다음" = 다음 단추
    const w = await wake.acquire();
    if (w !== 'active') banner('화면이 꺼지지 않게: 설정 › 디스플레이 › 자동 잠금 › 안 함', 7000);
    if (audio.needsUnlock()) banner('화면을 한 번 탭하면 소리가 나요', 6000);
  }

  // 한 운동 1세트 더 하고 하던 자리로
  function oneMore(itemIndex) {
    const wasPaused = timer.state().paused;
    const evs = timer.again(itemIndex);
    if (!evs.length) return;
    steps = timer.steps();
    figKey = ''; // 같은 번호 자리에 끼워서, 세던 숫자를 이어받지 않게
    setHeld(false);
    if (wasPaused) { music?.resume(); $('paused').classList.add('hidden'); }
    audio.play('tap');
    banner(`${byId(timer.state().step.exerciseId).name} 1세트 더 하고 돌아와요`);
    handle(evs);
  }

  // 다음 단추와 말("다음")이 같이 쓴다. 멈춤 화면에서는 타이머가 무시, '좀 더 쉬기' 중이면 바로 시작
  function goNext() {
    if (!timer) return;
    if (held) { timer.resume(); setHeld(false); }
    const evs = timer.next();
    if (!evs.length) return;
    audio.play('tap');
    btn('next').animate?.([{ filter: 'brightness(1.6)' }, { filter: 'brightness(1)' }], { duration: 250 });
    handle(evs);
  }

  // NEXT: 누르는 순간 반응 (pointerdown), 디바운스는 타이머가
  el.addEventListener('pointerdown', e => {
    const b = e.target.closest('[data-action]');
    if (!b || !timer) return;
    const act = b.dataset.action;
    if (act === 'next') goNext();
  });
  const pause = () => { songList?.close(); setHeld(false); timer.pause(); music?.pause(); figure?.stop(); $('paused').classList.remove('hidden'); };
  const resume = () => { timer.resume(); music?.resume(); $('paused').classList.add('hidden'); playFigure(true); };
  // 뒤로: 재생 목록이 열려 있으면 그것부터 닫고, 아니면 멈추고 묻는다. 묻는 화면에서 또 누르면 계속
  const back = () => { if (!timer || songList?.close()) return; if ($('paused').classList.contains('hidden')) pause(); else resume(); };
  el.addEventListener('click', e => {
    const b = e.target.closest('[data-action]');
    if (b && timer && songList?.act(b.dataset)) return;
    if (songList && !e.target.closest('[data-ref="songs"], [data-action="quit"]')) songList.close(); // 목록 밖을 누르면 닫힌다
    if (!b || !timer) return;
    const act = b.dataset.action;
    if (act === 'pause') pause();
    if (act === 'resume') resume();
    if (act === 'quit') back();
    if (act === 'stop') finish('partial');
    if (act === 'slow') { slow = !slow; setSlowBtn(); setRate($('clip').querySelector('video')); playFigure(); }
    if (act === 'more') toggleRest();
    if (act === 'video') toggleClip();
    if (act === 'again') oneMore(+b.dataset.item);
  });

  // 앱 전환 뒤 돌아오면 소리 다시 켜기 시도
  document.addEventListener('visibilitychange', () => { if (document.visibilityState === 'visible' && timer && audio.needsUnlock()) banner('화면을 한 번 탭하면 소리가 나요', 6000); });

  return { begin, back, isRunning: () => !!timer, debug: () => ({ state: timer?.state(), session, reps, slow, figure: figure?.mode() }) };
}
