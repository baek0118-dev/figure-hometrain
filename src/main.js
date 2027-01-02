// 앱 시작 — 저장소·소리·화면을 묶는다.
import { createStore } from './app/store.js';
import { createBackup } from './app/backup.js';
import { createLocalStore } from './storage/local.js';
import { createRepo, replayProgress } from './storage/repo.js';
import { createAudio } from './engine/audio.js';
import { createWakeLock } from './engine/wakelock.js';
import { createMusic } from './engine/music.js';
import { createVoice } from './engine/voice.js';
import { autoTheme, themeFor, clockOf, isQuietTime } from './domain/modes.js';
import { localDate } from './domain/dates.js';
import { buildRulePlan, planKeyOf } from './domain/planner.js';
import { buildSingles, singlePlan, lateBlocked, toEvaluate, didTarget } from './domain/single.js';
import { settleRun, cutContacts } from './domain/resume.js';
import { loadSwaps, applySwaps } from './domain/swaps.js';
import { todayMenu } from './domain/picks.js';
import { liveRecipes } from './domain/recipes.js';
import { createBack, parentOf, cameFrom } from './ui/back.js';
import { mountStart } from './ui/screens/start.js';
import { keepText } from './ui/sync-text.js';
import { mountRecords } from './ui/screens/records.js';
import { mountStudy } from './ui/screens/study.js';
import { mountFamily } from './ui/screens/family.js';
import { mountMenu } from './ui/screens/menu.js';
import { mountPlayer } from './ui/screens/player.js';
import { mountEvaluate } from './ui/screens/evaluate.js';
import { mountJournal } from './ui/screens/journal.js';
import { mountRequests } from './ui/screens/requests.js';
import { mountSongs } from './ui/screens/songs.js';
import { mountStats } from './ui/screens/stats.js';
import { mountCoupons } from './ui/screens/coupons.js';
import { mountSettings } from './ui/screens/settings.js';
import { mountReview } from './ui/screens/review.js';
import { createWeather, onceOk, refreshDayWeather } from './app/weather.js';
import { verdictFor } from './domain/weather.js';
import { weekStartOf } from './domain/load.js';
import { dayChange } from './domain/week.js';
import { createMediaStore } from './storage/media.js';
import { FIREBASE, RELAY } from './sync/config.js';
import { createCloud } from './sync/cloud.js';
import { createSync } from './sync/sync.js';
import { createOpinionPost } from './sync/opinions.js';
import { createAiClient } from './ai/client.js';
import { createCoachFlow } from './ai/flow.js';

const params = new URLSearchParams(location.search);
// 디버그: ?now=2026-10-12T20:30 (시각 고정), ?speed=10 (타이머 배속), ?sandbox=1 (시험 모드: 기록을 따로 — review/ui.html)
const fixedNow = params.get('now') ? new Date(params.get('now')) : null;
const speed = Number(params.get('speed')) || 1;
const nowDate = () => fixedNow ?? new Date();
const today = () => localDate(nowDate());

const sandbox = params.get('sandbox') === '1';
const local = createLocalStore(globalThis.localStorage, sandbox ? { prefix: 'yuha-test.' } : {});
if (sandbox) document.body.insertAdjacentHTML('beforeend', '<div style="position:fixed;right:6px;bottom:6px;z-index:99;padding:2px 8px;border-radius:8px;background:#7e22ce;color:#fff;font:700 13px sans-serif;pointer-events:none">🧪 시험 모드</div>');
let savedAt = 0; // 이 기기에서 마지막으로 저장한 때
let syncSoon = null; // 저장이 이어지면 마지막 것 2초 뒤에 한 번만 맞춤
const repo = createRepo(local, { onWrite: () => { savedAt = Date.now(); clearTimeout(syncSoon); syncSoon = setTimeout(() => sync?.auto(), 2000); } });
const backup = createBackup({ repo, today });
const audio = createAudio();
const wake = createWakeLock();
// AI (설계 §10): SDK 는 필요할 때만 불러온다. 중계(RELAY)가 있으면 가족 로그인으로, 없으면 이 기기의 키(local 'ai.key')로.
let sdkP = null;
const loadSdk = () => (sdkP ??= import('../vendor/anthropic-sdk-0.133.0.js'));
const ai = createAiClient({
  createSdk: key => ({ beta: { messages: { create: async params => {
    const { Anthropic } = await loadSdk();
    const auth = RELAY ? { apiKey: null, authToken: await cloud.idToken(), baseURL: RELAY } : { apiKey: key };
    return new Anthropic({ ...auth, dangerouslyAllowBrowser: true }).beta.messages.create(params);
  } } } }),
  getKey: () => (RELAY ? !sandbox && cloud.signedIn() : local.get('ai.key')),
  isOnline: () => navigator.onLine !== false,
  store: local,
});
const coach = createCoachFlow({ ai, repo, local });
const weather = createWeather({ local, fetch: (...a) => fetch(...a) });

// 가족 연결 — docs/plans/2026-12-27-family-sync-plan.md. 시험 모드(sandbox)는 진짜 서버에 연결하지 않는다
const cloud = createCloud({ config: FIREBASE, local });
const isAdmin = () => !sandbox && cloud.account()?.role === 'admin';
const home = () => (isAdmin() ? 'family' : store.get().plan ? 'menu' : 'start'); // 메뉴를 아직 안 짰으면(관리자가 로그아웃) 첫 화면
// 메뉴를 짤 때 쓰는 것 전부(도장·일지 확인은 메뉴와 상관없음). 달라지면 새로 짠다
const planKey = () => {
  const id = store.get().pick?.id;
  const r = liveRecipes(repo.recipes()).find(x => `recipe-${x.id}` === id); // 고른 레시피를 고치거나 치웠을 때도
  return planKeyOf(repo.settings(), repo.sessions()) + JSON.stringify(r ? [r.name, r.items] : null);
};
let plannedFor = null; // 지금 메뉴를 짤 때의 값 (rebuildPlan)
const postOpinions = createOpinionPost({ repo, cloud, relay: RELAY });
const sync = sandbox ? null : createSync({ repo, local, cloud, onChange: ({ changed, state }) => {
  if (state === 'ok' && RELAY) postOpinions().then(() => opinions.refresh());
  const st = store.get();
  store.set({ syncTick: (st.syncTick ?? 0) + 1, ...(changed ? { recordsTick: (st.recordsTick ?? 0) + 1 } : {}) });
  if (isAdmin() && st.screen === 'start') store.set({ screen: 'family' });
  if (!isAdmin() && st.screen === 'family') store.set({ screen: 'start' });
  // 착지 상한·요일표 설정이나 훈련 기록이 달라지면 메뉴를 새로 짠다(다른 기기에서 어제 점프했으면 오늘은 점프를 뺀다).
  // 일지 같은 다른 변화에는 고쳐 둔 메뉴를 그대로 둔다
  if (planKey() !== plannedFor && st.plan && st.screen !== 'player') rebuildPlan();
  else if (st.plan) syncWeather(); // 동네만 바뀌면 메뉴는 그대로, 날씨 알림만 새로
} });
const keep = () => keepText({ signedIn: !!sync && cloud.signedIn(), savedAt, ...sync?.status() });
const syncIfVisible = () => { if (document.visibilityState === 'visible') sync?.auto(); };

const store = createStore({
  screen: isAdmin() ? 'family' : 'start', places: repo.settings().places, short: null,
  plan: null, removed: [], libTab: 'jump', restDismissed: false, picks: [], pick: null, recipeName: null, recipeNote: null, restStretch: false,
});

const screens = Object.fromEntries([...document.querySelectorAll('[data-screen]')].map(el => [el.dataset.screen, el]));

let playPhase; // 운동 화면의 모습(work·rest·soon). 운동 중이 아니면 undefined
function applyTheme() {
  const settings = repo.settings();
  const { places, screen } = store.get();
  const theme = themeFor(autoTheme(clockOf(nowDate()), places, settings), screen, settings.theme, playPhase);
  document.body.dataset.theme = theme;
  if (playPhase) document.body.dataset.phase = playPhase; else delete document.body.dataset.phase;
  document.querySelector('meta[name="theme-color"]')?.setAttribute('content', getComputedStyle(document.body).backgroundColor);
}

function showScreen(name) {
  for (const [k, el] of Object.entries(screens)) el.hidden = k !== name;
}

store.subscribe((st, prev) => {
  if (st.screen !== prev.screen) showScreen(st.screen);
  // 운동 중에 다른 기기에서 바뀐 설정·기록은 운동이 끝나고 메뉴로 돌아올 때 반영
  if (prev.screen === 'player' && st.screen !== 'player' && st.plan && planKey() !== plannedFor) rebuildPlan();
  if (st.screen !== prev.screen || st.places !== prev.places || st.themeTick !== prev.themeTick) applyTheme();
});

// 소리가 끊겼으면(화면 잠금 뒤 등) 다음 터치에서 다시 켬
document.addEventListener('pointerdown', () => { if (store.get().screen !== 'start' && audio.needsUnlock()) audio.unlock(); }, { capture: true });
document.addEventListener('visibilitychange', () => {
  if (document.visibilityState !== 'visible') return;
  if (!player.isRunning()) {
    settleRun(local, repo, today());
    // 앱을 켜 둔 채 날짜가 바뀌었으면 어제 줄을 두지 않는다
    const { plan } = store.get();
    if (plan && plan.date !== today()) rebuildPlan();
  }
  applyTheme(); syncIfVisible();
});

const planArgs = () => {
  const { places, short, restStretch } = store.get();
  const settings = repo.settings();
  return {
    date: today(), places,
    quiet: isQuietTime(clockOf(nowDate()), places, settings),
    history: repo.sessions(), progress: repo.progress(), settings,
    maxTotalSec: short ?? null, restStretch, now: nowDate().getTime(),
    cutContacts: cutContacts(local.get('run'), today()), // 하나만 하기의 착지 한도용
    lineProgress: replayProgress(repo.sessions().filter(s => s.date !== today())), // 줄은 오늘 평가 전 진도로
  };
};

// 오늘의 메뉴 (규칙 추천). 시간은 메뉴 길이를 자동으로 바꾸지 않고, 엄마가 고른 '짧게'만 반영.
function rebuildPlan() {
  // '스트레칭만'·오늘 길이·안내 닫기는 그날만 (앱을 켜 둔 채 날짜가 바뀌면 지움)
  if (store.get().flagsDate !== today()) {
    // 일요일 점검에서 정한 오늘 장소를 미리 고름 (메뉴에서 바꿀 수 있음)
    const planned = repo.settings().weeks?.[weekStartOf(today())]?.days?.[today()];
    const saved = local.get('pick'); // 고른 추천 카드도 그날만
    store.set({ pick: saved?.date === today() ? { id: saved.id } : null, flagsDate: today(), restStretch: false, short: null, restDismissed: false, loadDismissed: false, iceDismissed: false,
      weather: null, weatherDismissed: false, ...(planned ? { places: [planned.place] } : {}) });
  }
  syncWeather();
  const args = planArgs();
  const { places, settings } = args;
  const plan = buildRulePlan(args);
  // AI 추천이 있으면 첫 카드로. 지금 조건으로 안전 검사 후 사용
  const aiPlan = coach.planFor({ date: plan.date, places, quiet: plan.quiet, history: repo.sessions(), progress: repo.progress(), settings, rulePlan: plan });
  const now = store.get();
  // 다른 기기 기록이 들어와 다시 짜도 내용이 같으면 옮긴 순서를 그대로 둠
  const menuNow = todayMenu(args, plan, aiPlan, repo.recipes(), now);
  menuNow.plan = applySwaps(menuNow.plan, loadSwaps(local, args.date), args); // 오늘 바꾼 운동은 다시 짜도 그대로(못 하게 된 것만 추천으로)
  // 레시피를 못 하게 되어 추천으로 돌아갔으면 새로고침 뒤에도 추천
  if (now.pick?.id?.startsWith('recipe-') && menuNow.pick.id !== now.pick.id) local.set('pick', { date: today(), id: menuNow.pick.id });
  store.set({ ...menuNow, singles: buildSingles(args) });
  plannedFor = planKey();
}

// 날짜가 바뀌거나 동네를 새로 고르면(다른 기기에서도) 그날 예보를 다시 받음
function syncWeather() { refreshDayWeather(store, `${today()}|${repo.settings().area ?? ''}`, checkWeather); }

// 그날 날씨를 다시 확인: 계획 때와 달라졌으면 메뉴에 알림, 추우면 웜업 안내. 동네를 안 골랐으면 아무것도 안 띄움.
// 예보를 못 받았으면(인터넷 없음) 인터넷이 돌아올 때·다음 메뉴 다시 짜기에서 다시 받음
const checkWeather = onceOk(async key => {
  const [date, area] = key.split('|');
  if (!area) return true;
  const data = await weather.get(area);
  if (!data) return false;
  const v = verdictFor(data, date);
  const planned = repo.settings().weeks?.[weekStartOf(date)]?.days?.[date];
  if (v && store.get().weatherFor === key) store.set({ weather: { change: dayChange(planned, v), cold: v.cold } });
  return true;
});
window.addEventListener('online', () => { const { plan, weatherFor } = store.get(); if (plan && weatherFor) checkWeather(weatherFor); });

mountStart(screens.start, {
  store, repo, today,
  onStart: async () => {
    await audio.unlock();
    rebuildPlan();
    store.set({ screen: 'menu' });
  },
});
mountRecords(screens.records, { store, repo, leave: () => leaveScreen() });
const study = mountStudy(screens.study, { store, local, media: () => media(), leave: () => leaveScreen() });

let mediaP = null;
const media = () => (mediaP ??= createMediaStore(sandbox ? { dbName: 'yuha-test-media' } : {}));
const music = createMusic({ audio, media, local });
Promise.resolve(music.load()).catch(() => {}); // 음악이 없어도 운동은 된다
const voice = createVoice();

const journal = mountJournal(document.getElementById('journal'), { repo, local, today, isAdmin });
const review = mountReview(document.getElementById('journal'), { repo, today, weather });
// 의견은 2초 뒤 맞추기를 기다리지 않고 바로: 가족 서버에 올린 뒤 중계에 알린다
const deliver = async () => {
  if (!sync || !cloud.signedIn()) return 'login';
  await sync.run();
  if (sync.status().state === 'ok' && RELAY) await postOpinions();
};
const opinions = mountRequests(document.getElementById('journal'), { repo, isAdmin, deliver });
const songs = mountSongs(document.getElementById('journal'), { music });

const evaluate = mountEvaluate(document.getElementById('modal'), {
  repo, backup, keep, journal,
  onEvaluated: session => { coach.afterSession(session).then(r => store.set({ aiStatus: r.status })).catch(() => {}); },
  onDone: s => { rebuildPlan(); store.set({ screen: s?.source === 'single' ? 'menu' : 'stats' }); from = null; },
});

const player = mountPlayer(screens.player, {
  onPhase: p => { playPhase = p; applyTheme(); },
  store, repo, local, audio, wake, media, today, speed, music,
  voice: { start: onNext => { if (local.get('voiceNext')) voice.start(onNext); }, stop: () => voice.stop() },
  onFinish: session => {
    store.set({ lastSession: session, screen: 'menu' });
    if (session.source !== 'single' && toEvaluate(repo.sessions(), session.date)) { evaluate.open(session); return; }
    // 하나짜리와, 오늘 이미 평가한 날의 긴 메뉴: 묻지 않고 바로 첫 화면
    rebuildPlan();
    menu.praise(session.source !== 'single' || didTarget(session) ? '잘했어!' : '괜찮아, 나중에 또 하자');
  },
});

const menu = mountMenu(screens.menu, {
  store, repo, today, local, planArgs, rebuildPlan, backup, keep, journal, review, opinions, songs, home,
  onSingle: id => {
    rebuildPlan();
    if (lateBlocked(store.get().plan, id)) return 'late';
    const { plan, error } = singlePlan(planArgs(), id); // 누른 순간의 장소·시간·남은 점프로 다시 짬
    if (error) return error;
    store.set({ screen: 'player' });
    player.begin(plan);
  },
  onEvaluate: () => { const s = toEvaluate(repo.sessions(), today()); if (s) evaluate.open(s); },
  onPick: id => {
    local.set('pick', { date: today(), id });
    const prev = store.get();
    store.set({ pick: { id } }); // source 가 없으니 추천 순서로 새로 짬
    rebuildPlan();
    if (store.get().recipeNote && !store.get().recipeName) { // 레시피에서 하나도 못 하면 알리기만 하고 하던 메뉴 그대로
      const { pick, plan, removed, recipeName } = prev;
      local.set('pick', { date: today(), id: pick.id });
      store.set({ pick, plan, removed, recipeName });
      plannedFor = planKey();
    }
  },
  onStart: plan => {
    store.set({ screen: 'player' });
    player.begin(plan);
  },
  onResume: async () => {
    rebuildPlan(); // 누른 순간의 안전 규칙으로 다시 확인
    const { plan } = store.get();
    if (plan.tooLate || plan.stretchOnly || plan.restDay || plan.iceDay || plan.fullRest) return false;
    store.set({ screen: 'player' });
    if (await player.begin(plan, { resume: true }) === false) { store.set({ screen: 'menu' }); return false; }
    return true;
  },
});

const coupons = mountCoupons(document.getElementById('journal'), { store, repo, today, sync });
mountStats(screens.stats, { store, repo, today, journal, coupons, home, leave: () => leaveScreen() });
const family = mountFamily(screens.family, { store, repo, today, journal, opinions, sync, openMenu: () => { rebuildPlan(); store.set({ screen: 'menu' }); } });
const settings = mountSettings(screens.settings, { store, repo, local, audio, media, ai, coach, today, rebuildPlan, backup, sync, cloud, home, leave: () => leaveScreen(), voice });

store.subscribe((st, prev) => { if (st.syncTick !== prev.syncTick) evaluate.refreshKeep(); });

// 공원에서 끝낸 운동의 AI 추천: 앱을 열 때·인터넷이 돌아올 때 처리
const drainAi = () => coach.drain().then(() => { if (store.get().plan) rebuildPlan(); }).catch(() => {});
window.addEventListener('online', drainAi);
setTimeout(drainAi, 1500);
settleRun(local, repo, today()); // 앱이 꺼져 저장 못 한 운동
window.addEventListener('online', syncIfVisible);
setInterval(syncIfVisible, 60000);
if (store.get().screen === 'family') family.render();
syncIfVisible();
audio.setVolume(repo.settings().volume / 100);

applyTheme();
showScreen(store.get().screen);

// 오프라인(PWA): 서비스 워커 등록, 새 버전은 메뉴에서 '새로고침'으로 (운동 중엔 안 바뀜)
if ('serviceWorker' in navigator) {
  navigator.serviceWorker.register('sw.js').then(reg => {
    const offer = w => store.set({ updateReady: w });
    if (reg.waiting && navigator.serviceWorker.controller) offer(reg.waiting);
    reg.addEventListener('updatefound', () => {
      const w = reg.installing;
      w?.addEventListener('statechange', () => { if (w.state === 'installed' && navigator.serviceWorker.controller) offer(w); });
    });
  }).catch(() => {});
  // 처음 설치(clients.claim)도 controllerchange 를 일으킨다 → 원래 관리받던 페이지일 때(=업데이트)만 새로고침
  const hadController = !!navigator.serviceWorker.controller;
  let reloading = false;
  navigator.serviceWorker.addEventListener('controllerchange', () => {
    if (hadController && !reloading) { reloading = true; location.reload(); }
  });
}
// 기록이 지워지지 않게 저장소 유지 요청 (홈 화면 앱이면 대개 허용)
navigator.storage?.persist?.().then(ok => store.set({ persisted: ok })).catch(() => {});

// 뒤로: 화면의 단추와 기기 뒤로가기가 같은 규칙 (설계서 4절)
let from = null; // 메뉴·가족에서 들어온 화면은 온 곳으로 돌아간다
const parent = () => parentOf(store.get().screen, { from, home: home(), admin: isAdmin() });
const leaveScreen = () => store.set({ screen: parent() });
const on = name => store.get().screen === name;
const back = createBack({
  layers: [ // 위에 겹친 것부터
    coupons, opinions, songs, review, journal, evaluate,
    { isOpen: () => on('player') && player.isRunning(), back: () => player.back() },
    { isOpen: () => on('menu') && menu.isOpen(), back: () => menu.back() },
    { isOpen: () => on('settings') && settings.isOpen(), back: () => settings.back() },
    { isOpen: () => on('study') && study.isOpen(), back: () => study.back() },
  ],
  atRoot: () => parent() === null,
  leave: () => (on('settings') ? settings.leave() : leaveScreen()),
  history,
});
store.subscribe((st, prev) => {
  if (st.screen !== prev.screen) from = cameFrom(prev.screen);
  back.sync();
});
const watch = new MutationObserver(back.sync); // 창은 store 를 안 거치고 열고 닫힌다
for (const node of [document.getElementById('journal'), document.getElementById('modal'), screens.menu, screens.settings, screens.study]) watch.observe(node, { childList: true, subtree: true });
window.addEventListener('popstate', back.onPop);
back.sync();

// 디버그·검증용 손잡이
window.__app = { store, repo, local, audio, wake, today, player, evaluate, ai, coach, sync };
