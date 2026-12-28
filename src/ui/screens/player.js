// 플레이어 — 설계 메모 2026-10-12-app-flow-ui-design §2.2. 인형이 주인공(가운데 크게), 숫자는 옆, NEXT 는 아래 전체 폭.
// 가로(아이패드)·세로(휴대폰) 둘 다: 배치는 아래 CSS 의 @media (orientation: portrait) 로만 바꾼다. 크기 값은 uiconfig.UI.
import { byId } from '../../data/exercises.js';
import { referenceVideo } from '../../data/videos.js';
import { compileSession, sideNow } from '../../domain/timeline.js';
import { createTimer } from '../../engine/timer.js';
import { cueFor } from '../../engine/cues.js';
import { STICKMAN_CSS } from '../components/stickman.js';
import { createFigure } from '../components/figure.js';
import { openVideo } from '../components/videobox.js';
import { UI, motionFactor, repDisplay, checkpointAt, showVideoButton, phaseOf } from '../uiconfig.js';
import { storyFor } from '../../data/stories.js';
import { esc } from '../format.js';
import { icon } from '../icons.js';

const PHASE = {
  work: { label: '운동해요', color: 'var(--work)', on: 'var(--on-phase)', next: '다 했어요' },
  rest: { label: '쉬어요', color: 'var(--rest)', on: 'var(--on-phase)', next: '바로 시작' },
  soon: { label: '곧 시작해요', color: 'var(--prep)', on: 'var(--on-prep)', next: '바로 시작' },
};
const QUIT_HOLD_MS = 1000;
const REPS_NUDGE_SEC = 120;
const TICK_MS = 100; // rAF 대신 interval: 화면이 가려져도·사파리가 rAF 를 줄여도 시간·소리는 정확히

// 운동 화면(아이 디자인 1판): 조심할 점 한 줄이 가장 크게, 그림은 넓게, 남은 시간은 링크 한 바퀴. 가로·세로·휴대폰 가로.
const LAYOUT_CSS = `
  .pl-main { flex: 1; min-height: 0; display: grid; gap: 10px 16px; padding: 4px 24px 0;
    grid-template-columns: 1fr 300px; grid-template-rows: auto auto 1fr; grid-template-areas: "title title" "line line" "stage side"; }
  .pl-title { grid-area: title; } .pl-line { grid-area: line; } .pl-stage { grid-area: stage; } .pl-side { grid-area: side; }
  .pl-line { min-width: 0; text-align: center; font-size: clamp(72px, 6.5vw, ${UI.wide.lineFont}px); line-height: 1.15; word-break: keep-all; overflow-wrap: anywhere; }
  .pl-line.is-story { font-size: clamp(28px, 3.6vw, 44px); line-height: 1.3; }
  .pl-side { min-height: 0; display: flex; align-items: center; justify-content: center; padding: 12px; }
  .pl-num { position: relative; width: 100%; max-width: 300px; aspect-ratio: 200 / 110; }
  .pl-num svg { width: 100%; height: 100%; }
  .pl-big { font-size: ${UI.wide.bigFont}px; font-weight: 700; letter-spacing: -0.05em; } .pl-big.is-reps { font-size: ${UI.wide.repFont}px; }
  .pl-big em { font-style: normal; font-weight: 500; color: var(--muted); font-size: .55em; letter-spacing: -0.02em; margin-left: .08em; }
  .pl-next { height: ${UI.wide.nextH}px; }
  /* 쉬어요: 남은 시간이 크게, 다음 동작 그림은 작게 */
  [data-phase="rest"] .pl-main { grid-template-columns: 2fr 3fr; grid-template-areas: "title title" "line line" "side stage"; }
  [data-phase="rest"] .pl-num { max-width: 520px; }
  [data-phase="rest"] .pl-big { font-size: 120px; }
  @media (orientation: portrait) {
    .pl-main { grid-template-columns: 1fr; grid-template-rows: auto auto 1fr auto; grid-template-areas: "title" "line" "stage" "side"; padding: 4px 12px 0; }
    .pl-line { font-size: clamp(66px, 9.5vw, ${UI.tall.lineFont}px); }
    .pl-line.is-story { font-size: clamp(30px, 5vw, 40px); }
    .pl-side { padding: 6px; }
    .pl-num { max-width: 240px; }
    .pl-big { font-size: ${UI.tall.bigFont}px; } .pl-big.is-reps { font-size: ${UI.tall.repFont}px; }
    .pl-next { height: ${UI.tall.nextH}px; }
    [data-phase="rest"] .pl-main { grid-template-columns: 1fr; grid-template-rows: auto auto 1fr 1fr; grid-template-areas: "title" "line" "side" "stage"; }
    [data-phase="rest"] .pl-num { max-width: 360px; }
    [data-phase="rest"] .pl-big { font-size: 96px; }
  }
  /* 휴대폰 가로(낮은 가로 화면): 한 줄은 위에 전체 폭, 동작 이름은 숫자 위로 */
  @media (orientation: landscape) and (max-height: 520px) {
    .pl-main { grid-template-columns: 1fr 230px; gap: 4px 8px; padding: 0 10px; grid-template-areas: "line line" "stage title" "stage side"; }
    .pl-line { font-size: ${UI.short.lineFont}px; }
    .pl-line.is-story { font-size: 28px; }
    .pl-side { padding: 4px 8px; }
    .pl-num { height: 100%; width: auto; max-width: 100%; }
    .pl-big { font-size: ${UI.short.bigFont}px; } .pl-big.is-reps { font-size: ${UI.short.repFont}px; }
    .pl-next { height: ${UI.short.nextH}px; }
    [data-phase="rest"] .pl-main { grid-template-columns: 1fr 1fr; grid-template-areas: "line line" "side title" "side stage"; }
    [data-phase="rest"] .pl-big { font-size: 72px; }
  }`;

// 두 기기가 같은 날 만든 기록이 같은 번호가 되지 않게
const randomTail = () => Math.random().toString(36).slice(2, 8);

export function mountPlayer(el, { store, repo, audio, wake, media, today, speed = 1, onFinish, onPhase, music, voice }) {
  let timer = null, steps = [], ticker = null, session = null, figure = null;
  let lastShownSec = null, lastIndex = -1, phase = null, videoUrl = null, quitTimer = null, bannerUntil = 0;
  let clipToken = 0;
  let slow = false, reps = 0, figKey = '', stepShownAt = 0, shownCheck = -1, videoOpen = false;
  const brokenVideos = new Set();
  let restSteps = []; // 쉬는 단계 번호 → 이야기 순서
  const now = () => performance.now() * speed;

  el.innerHTML = `
    <style>${STICKMAN_CSS}${LAYOUT_CSS}</style>
    <div class="h-16 short:h-12 shrink-0 px-6 portrait:px-3 short:px-3 flex items-center gap-4 portrait:gap-3">
      <button data-action="pause" class="h-12 short:h-10 w-12 shrink-0 rounded-xl bg-surface2 text-xl flex items-center justify-center" aria-label="일시정지">${icon('pause')}</button>
      <div class="flex-1 min-w-[40px] h-1.5 rounded-full bg-[color:var(--line)] overflow-hidden"><div data-ref="bar" class="h-full rounded-full bg-accent" style="width:0%"></div></div>
      <div data-ref="where" class="text-[15px] font-semibold text-muted nums whitespace-nowrap truncate"></div>
      <button data-action="quit" class="h-11 short:h-10 px-3.5 shrink-0 rounded-xl bg-surface2 text-[15px] font-semibold text-muted select-none whitespace-nowrap flex items-center gap-1.5" aria-label="그만하기 (길게 누르기)">${icon('x')}<span data-ref="quitT">길게 눌러 끝내요</span></button>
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
        <div data-ref="clip" class="absolute inset-0 hidden"></div>
        <button data-action="video" class="hidden absolute left-4 bottom-4 portrait:left-3 portrait:bottom-3 short:left-2 short:bottom-2 z-10 h-14 px-4 portrait:h-12 portrait:px-3 portrait:text-base short:h-10 short:px-3 short:text-sm rounded-2xl text-lg font-semibold flex items-center gap-2 shadow-sm bg-surface ring-1 ring-[color:var(--line)]">${icon('video')}영상으로 보기</button>
        <button data-action="slow" class="absolute right-4 bottom-4 portrait:right-3 portrait:bottom-3 short:right-2 short:bottom-2 z-10 h-14 px-4 portrait:h-12 portrait:px-3 portrait:text-base short:h-10 short:px-3 short:text-sm rounded-2xl text-lg font-semibold flex items-center gap-2 shadow-sm bg-surface ring-1 ring-[color:var(--line)]">${icon('slow')}천천히</button>
        <div data-ref="videohost"></div>
      </section>
      <section class="pl-side card rounded-3xl">
        <div class="pl-num">
          <svg viewBox="0 0 200 110" fill="none" stroke-width="10">
            <rect x="8" y="8" width="184" height="94" rx="44" stroke="var(--line)"/>
            <rect data-ref="ring" x="8" y="8" width="184" height="94" rx="44" pathLength="100" stroke="var(--trail, var(--accent))" stroke-linecap="round" stroke-dasharray="100 100" stroke-dashoffset="100" style="transition:stroke-dashoffset .1s linear"/>
          </svg>
          <div data-ref="big" class="pl-big absolute inset-0 flex items-center justify-center nums leading-none"></div>
        </div>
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
    <div data-ref="paused" class="hidden absolute inset-0 z-30 flex flex-col items-center justify-center gap-8" style="background:color-mix(in srgb, var(--bg) 94%, transparent)">
      <div class="kicker">Paused</div>
      <div class="text-5xl portrait:text-4xl font-bold tracking-tight text-center px-4">잠깐 멈췄어요</div>
      <button data-action="resume" class="h-24 px-14 rounded-[28px] bg-ink text-bg text-4xl font-bold flex items-center gap-4">${icon('play')}계속하기</button>
    </div>`;
  const $ = r => el.querySelector(`[data-ref="${r}"]`);
  const btn = a => el.querySelector(`[data-action="${a}"]`);

  function banner(text, ms = 5000) {
    const b = $('banner');
    b.textContent = text;
    b.classList.remove('hidden');
    bannerUntil = performance.now() + ms;
  }

  const online = () => globalThis.navigator?.onLine !== false;
  const isReps3d = s => s.kind === 'work' && s.reps != null && figure?.will3d(byId(s.exerciseId)) && !clipOn;
  let clipOn = false;

  // 엄마가 올린 내 영상이 있으면 그것, 없으면 인형
  async function showClip(exId) {
    const my = ++clipToken;
    if (videoUrl) { URL.revokeObjectURL(videoUrl); videoUrl = null; }
    const box = $('clip');
    clipOn = false;
    box.classList.add('hidden'); box.innerHTML = '';
    const clipId = repo.settings().videoMap?.[exId];
    const clip = clipId && media ? await media().then(m => m.getClip(clipId)).catch(() => null) : null;
    if (my !== clipToken) return null; // 그사이 다음 동작으로 넘어감
    if (!clip?.blob) return false;
    clipOn = true;
    figure?.stop();
    videoUrl = URL.createObjectURL(clip.blob);
    box.innerHTML = `<video playsinline muted loop autoplay class="w-full h-full object-contain" src="${videoUrl}"></video>`;
    box.classList.remove('hidden');
    const v = box.firstElementChild;
    setRate(v);
    const { startSec = 0, endSec = null } = clip.trim ?? {};
    v.addEventListener('loadedmetadata', () => { v.currentTime = startSec; });
    v.addEventListener('timeupdate', () => { if (endSec != null && v.currentTime >= endSec) v.currentTime = startSec; });
    v.addEventListener('error', () => { banner('영상 재생이 안 돼서 그림으로 보여 줄게요'); clipOn = false; box.classList.add('hidden'); figKey = ''; playFigure(); }, { once: true });
    v.play?.().catch(() => {});
    return true;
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
    if (!st || st.done || st.paused || videoOpen || !figure || clipOn) return;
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

  // 쉬는 동안은 이야기 한 줄, 그 밖에는 조심할 점 한 줄
  function renderCheck(ex, st) {
    const rest = phase === 'rest';
    const k = rest ? `s${st.index}` : checkpointAt(performance.now() - stepShownAt, ex.checkpoints.length);
    if (k === shownCheck) return;
    shownCheck = k;
    $('check').classList.toggle('is-story', rest);
    $('check').innerHTML = esc(rest ? storyFor(session.id, restSteps.indexOf(st.index)) : ex.checkpoints[k] ?? '');
  }

  function renderVideoBtn(s) {
    const v = referenceVideo(s.exerciseId);
    btn('video').classList.toggle('hidden', videoOpen || clipOn || !showVideoButton({ kind: s.kind, video: v, online: online(), broken: brokenVideos.has(s.exerciseId) }));
  }

  // 모습 바꾸기: 바탕색(테마)·배치·큰 단추 글
  function setPhase(p) {
    phase = p;
    el.dataset.phase = p;
    onPhase?.(p);
    figure?.setTheme(document.body.dataset.theme);
    window.dispatchEvent(new Event('resize')); // 그림 칸 크기가 바뀌어 3D 그림도 다시 맞춤
    stepShownAt = performance.now(); shownCheck = -1;
    $('nextT').textContent = PHASE[p].next;
  }

  function renderStep(st) {
    const s = st.step;
    const ex = byId(s.exerciseId);
    const p = phaseOf(s, st.remainingSec);
    const phaseChanged = p !== phase;
    if (phaseChanged) setPhase(p);
    const stepChanged = st.index !== lastIndex;
    if (stepChanged) {
      const exChanged = lastIndex < 0 || steps[lastIndex]?.itemIndex !== s.itemIndex;
      lastIndex = st.index;
      if (exChanged) {
        slow = false; // 동작이 바뀌면 기본 속도로
        showClip(s.exerciseId).then(on => { if (on === null) return; setSlowBtn(); if (!on) playFigure(); });
      }
      $('side').textContent = s.side === 'L' ? '왼쪽' : s.side === 'R' ? '오른쪽' : s.kind === 'switch' ? '반대쪽도 해요' : '';
      const set = s.kind === 'rest' && !s.between ? s.set + 1 : s.set; // 세트 사이 쉬기에는 곧 할 세트
      $('setinfo').textContent = s.sets > 1 ? `세트 ${set} / ${s.sets}` : '';
      $('nudge').style.opacity = '0';
      lastShownSec = null;
      setSlowBtn();
      if (!exChanged) playFigure();
    }
    if (stepChanged || phaseChanged) {
      const ph = PHASE[p];
      const phaseEl = $('phase');
      // 색 글자는 흰 바탕에서 안 보여서(준비 주황 2:1) 색 칩 + 대비 글자로
      phaseEl.style.background = ph.color; phaseEl.style.color = ph.on;
      phaseEl.textContent = ph.label;
      $('name').textContent = p === 'rest' ? `다음은 ${ex.name}` : ex.name;
      const nn = nextName(st.index);
      $('next').textContent = p !== 'work' ? '' : nn ? `다음 · ${nn}` : '마지막 동작이에요';
    }
    renderCheck(ex, st);
    renderVideoBtn(s);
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
    $('bar').style.width = `${(st.progress * 100).toFixed(1)}%`;
    // 지금 위치: 웜업 2/6 · 약 40분 남음 / 본운동 3/12 / 쿨다운 1/7
    const count = blk => new Set(steps.filter(x => x.block === blk).map(x => x.itemIndex)).size;
    const nth = blk => new Set(steps.filter(x => x.block === blk && x.itemIndex <= s.itemIndex).map(x => x.itemIndex)).size;
    const tall = globalThis.matchMedia?.('(orientation: portrait)').matches;
    const itemNo = s.block === 'warmup' ? `웜업 ${nth('warmup')}/${count('warmup')}`
      : s.block === 'main' ? `본운동 ${nth('main')}/${count('main')}` : `쿨다운 ${nth('cooldown')}/${count('cooldown')}`;
    const leftMin = Math.max(0, Math.round((1 - st.progress) * total() / 60));
    $('where').textContent = tall ? itemNo : `${itemNo} · ${leftMin}분 남음`;
    if (bannerUntil && performance.now() > bannerUntil) { $('banner').classList.add('hidden'); bannerUntil = 0; }
  }

  let totalSec = 0;
  const total = () => totalSec;

  function handle(events) {
    const settings = repo.settings();
    for (const ev of events) {
      const cue = cueFor(ev, settings);
      if (cue) audio.play(cue);
      if (ev.type === 'done') finish('completed');
    }
  }

  function loop() {
    if (!timer) return;
    handle(timer.tick());
    if (!timer) return;
    const st = timer.state();
    if (!st.done) renderStep(st);
  }

  function buildSession(plan) {
    const date = today();
    const n = repo.sessions().filter(s => s.date === date).length + 1;
    return {
      id: `S-${date}-${n}-${randomTail()}`, date, startedAt: Date.now(), endedAt: null,
      places: plan.places, mode: plan.mode, source: plan.source ?? 'rule', quiet: !!plan.quiet,
      slots: plan.slots,
      planned: plan.items.map(i => ({ exerciseId: i.exerciseId, block: i.block, slot: i.slot, level: i.level, sets: i.sets, workSec: i.workSec, reps: i.reps, restSec: i.restSec, source: i.source })),
      removed: store.get().removed ?? [],
      results: [], activeSec: 0, status: 'partial', evaluation: null, journalChecked: false, stamp: false,
    };
  }

  function collectResults() {
    const res = timer.results();
    session.results = res.map(r => ({ exerciseId: r.exerciseId, setsDone: r.setsDone, setsPlanned: r.setsPlanned, activeSec: Math.round(r.activeSec) }));
    session.activeSec = Math.round(res.reduce((s, r) => s + r.activeSec, 0) / speed);
  }

  function finish(status) {
    if (!timer) return;
    collectResults();
    session.status = status;
    session.endedAt = Date.now();
    clearInterval(ticker);
    timer = null;
    figure?.stop();
    phase = null; onPhase?.();
    music?.stop(); voice?.stop();
    $('videohost').innerHTML = ''; videoOpen = false;
    wake.release();
    repo.saveSession(session);
    onFinish(session);
  }

  async function begin(plan) {
    steps = compileSession(plan.items);
    restSteps = steps.flatMap((x, i) => (x.kind === 'rest' ? [i] : []));
    totalSec = steps.reduce((s, x) => s + (x.durationSec ?? (x.reps ?? 0) * (byId(x.exerciseId)?.secPerRep ?? 3)), 0);
    session = buildSession(plan);
    lastIndex = -1; figKey = ''; slow = false; shownCheck = -1;
    figure ??= createFigure($('visual'), { onFallback: () => {
      banner('이 기기에서는 3D 대신 막대 그림으로 보여 줄게요');
      figKey = ''; lastShownSec = null; showBig(); // '0 / N' 대신 'N회'
    } });
    audio.setQuiet(!!plan.quiet); // 아파트 야간: 소리 0.6배
    timer = createTimer(steps, { now, secPerRep: id => byId(id)?.secPerRep ?? 3 });
    $('paused').classList.add('hidden');
    handle(timer.start());
    renderStep(timer.state());
    ticker = setInterval(loop, TICK_MS);
    music?.start();
    voice?.start(goNext); // 말로 "다음" = 다음 단추
    const w = await wake.acquire();
    if (w !== 'active') banner('화면이 꺼지지 않게: 설정 › 디스플레이 › 자동 잠금 › 안 함', 7000);
    if (audio.needsUnlock()) banner('화면을 한 번 탭하면 소리가 나요', 6000);
  }

  function openRefVideo() {
    const st = timer?.state();
    if (!st || st.done) return;
    const exId = st.step.exerciseId;
    const v = referenceVideo(exId);
    if (!v) return;
    timer.pause(); music?.pause();
    videoOpen = true;
    btn('video').classList.add('hidden');
    const back = () => { videoOpen = false; if (timer) { timer.resume(); music?.resume(); playFigure(true); } };
    figure?.stop();
    openVideo($('videohost'), v, {
      onDone: back,
      onFail: () => { brokenVideos.add(exId); banner('지금은 영상을 못 틀어서 그림으로 보여 줄게요'); back(); },
    });
  }

  // 다음 단추와 말("다음")이 같이 쓴다. 멈춤 중(타이머가 무시)·영상 창에서는 아무 일 없음
  function goNext() {
    if (!timer || videoOpen) return;
    const evs = timer.next();
    if (!evs.length) return;
    audio.play('tap');
    btn('next').animate?.([{ filter: 'brightness(1.6)' }, { filter: 'brightness(1)' }], { duration: 250 });
    handle(evs);
  }

  // NEXT: 누르는 순간 반응 (pointerdown), 디바운스는 타이머가
  el.addEventListener('pointerdown', e => {
    const b = e.target.closest('[data-action]');
    if (!b || !timer || videoOpen) return;
    const act = b.dataset.action;
    if (act === 'next') goNext();
    else if (act === 'quit') {
      $('quitT').textContent = '계속 누르면 끝나요…';
      quitTimer = setTimeout(() => finish('partial'), QUIT_HOLD_MS);
    }
  });
  const cancelQuit = () => {
    if (quitTimer) { clearTimeout(quitTimer); quitTimer = null; }
    const q = $('quitT');
    if (q) q.textContent = '길게 눌러 끝내요';
  };
  el.addEventListener('pointerup', cancelQuit);
  el.addEventListener('pointercancel', cancelQuit);
  el.addEventListener('pointerleave', cancelQuit);
  el.addEventListener('click', e => {
    const b = e.target.closest('[data-action]');
    if (!b || !timer) return;
    const act = b.dataset.action;
    if (act === 'pause' && !videoOpen) { timer.pause(); music?.pause(); figure?.stop(); $('paused').classList.remove('hidden'); }
    if (act === 'resume') { timer.resume(); music?.resume(); $('paused').classList.add('hidden'); playFigure(true); }
    if (act === 'slow') { slow = !slow; setSlowBtn(); setRate($('clip').querySelector('video')); playFigure(); }
    if (act === 'video') openRefVideo();
  });

  // 앱 전환 뒤 돌아오면 소리 다시 켜기 시도
  document.addEventListener('visibilitychange', () => { if (document.visibilityState === 'visible' && timer && audio.needsUnlock()) banner('화면을 한 번 탭하면 소리가 나요', 6000); });

  return { begin, isRunning: () => !!timer, debug: () => ({ state: timer?.state(), session, reps, slow, figure: figure?.mode() }) };
}
