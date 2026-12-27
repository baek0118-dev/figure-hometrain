// 서비스 워커 — 설계 §1.1, §3.1. 앱 파일 전부를 미리 저장(오프라인: 공원·놀이터), 같은 주소 요청은 캐시 먼저.
// FILES·VERSION 은 tools/update-sw.mjs 가 채운다. 새 버전은 기다렸다가 앱이 "새로고침"을 보내면 바뀐다.
const VERSION = 'v-4665c8d2a0b9';
const FILES = [
  "./",
  "index.html",
  "manifest.webmanifest",
  "review/motion3d.html",
  "icons/icon-180.png",
  "icons/icon-192.png",
  "icons/icon-512.png",
  "icons/maskable-512.png",
  "vendor/anthropic-sdk-0.133.0.js",
  "vendor/fonts/PretendardVariable-ksx-1.3.9.woff2",
  "vendor/tailwind-3.4.17.js",
  "vendor/three/addons/effects/OutlineEffect.js",
  "vendor/three/three.core.min.js",
  "vendor/three/three.module.min.js",
  "src/ai/autotrim.js",
  "src/ai/client.js",
  "src/ai/coach.js",
  "src/ai/flow.js",
  "src/ai/frames.js",
  "src/ai/trim.js",
  "src/app/backup.js",
  "src/app/store.js",
  "src/app/weather.js",
  "src/data/character/ankleCircle.json",
  "src/data/character/armCircle.json",
  "src/data/character/backspin.json",
  "src/data/character/benchHam.json",
  "src/data/character/breathe.json",
  "src/data/character/butterfly.json",
  "src/data/character/calfRaise.json",
  "src/data/character/calfStretch.json",
  "src/data/character/camel.json",
  "src/data/character/catCow.json",
  "src/data/character/childPose.json",
  "src/data/character/deadBug.json",
  "src/data/character/frontSplit.json",
  "src/data/character/gluteBridge.json",
  "src/data/character/halfTurn.json",
  "src/data/character/hipCircle.json",
  "src/data/character/hollow.json",
  "src/data/character/kneeHug.json",
  "src/data/character/landing.json",
  "src/data/character/legSwing.json",
  "src/data/character/lungeStretch.json",
  "src/data/character/march.json",
  "src/data/character/plank.json",
  "src/data/character/pogo.json",
  "src/data/character/releveAxis.json",
  "src/data/character/ropeAlt.json",
  "src/data/character/ropeBoth.json",
  "src/data/character/salchowEntry.json",
  "src/data/character/seatSpin.json",
  "src/data/character/seatedFold.json",
  "src/data/character/shoulderStretch.json",
  "src/data/character/sideBend.json",
  "src/data/character/sidePlank.json",
  "src/data/character/sideQuad.json",
  "src/data/character/sideStep.json",
  "src/data/character/singleLeg.json",
  "src/data/character/singleLegRdl.json",
  "src/data/character/singleTurnJump.json",
  "src/data/character/spinAxis.json",
  "src/data/character/spinpadSpin.json",
  "src/data/character/spinpadStop.json",
  "src/data/character/spiral.json",
  "src/data/character/squatJump.json",
  "src/data/character/squatRise.json",
  "src/data/character/standQuad.json",
  "src/data/character/straddle.json",
  "src/data/character/superman.json",
  "src/data/character/threeTurn.json",
  "src/data/character/toeloopEntry.json",
  "src/data/character/trampFull.json",
  "src/data/character/trampHalf.json",
  "src/data/character/trampSpin.json",
  "src/data/character/tuckJump.json",
  "src/data/character/walkBreathe.json",
  "src/data/character/waltzJump.json",
  "src/data/character/wideFold.json",
  "src/data/characters.js",
  "src/data/exercises.js",
  "src/data/level2.js",
  "src/data/motions-video.js",
  "src/data/motions3d.js",
  "src/data/poses.js",
  "src/data/templates.js",
  "src/data/videos.js",
  "src/domain/adapt.js",
  "src/domain/cart.js",
  "src/domain/cheer.js",
  "src/domain/coupons.js",
  "src/domain/dates.js",
  "src/domain/guard.js",
  "src/domain/kinematics.js",
  "src/domain/landmarks.js",
  "src/domain/load.js",
  "src/domain/merge.js",
  "src/domain/mileage.js",
  "src/domain/modes.js",
  "src/domain/planner.js",
  "src/domain/pose3d.js",
  "src/domain/requests.js",
  "src/domain/schedule.js",
  "src/domain/timeline.js",
  "src/domain/validate.js",
  "src/domain/weather.js",
  "src/domain/week.js",
  "src/domain/xp.js",
  "src/engine/audio.js",
  "src/engine/cues.js",
  "src/engine/timer.js",
  "src/engine/wakelock.js",
  "src/main.js",
  "src/storage/local.js",
  "src/storage/media.js",
  "src/storage/repo.js",
  "src/sync/cloud.js",
  "src/sync/config.js",
  "src/sync/sync.js",
  "src/ui/components/figure.js",
  "src/ui/components/stickman.js",
  "src/ui/components/videobox.js",
  "src/ui/format.js",
  "src/ui/icons.js",
  "src/ui/screens/coupons.js",
  "src/ui/screens/evaluate.js",
  "src/ui/screens/family.js",
  "src/ui/screens/journal.js",
  "src/ui/screens/menu.js",
  "src/ui/screens/player.js",
  "src/ui/screens/requests.js",
  "src/ui/screens/review.js",
  "src/ui/screens/settings.js",
  "src/ui/screens/start.js",
  "src/ui/screens/stats.js",
  "src/ui/sync-text.js",
  "src/ui/tap-guard.js",
  "src/ui/three/body.js",
  "src/ui/three/character-mirror.js",
  "src/ui/three/character-props.js",
  "src/ui/three/character-viewer.js",
  "src/ui/three/character.js",
  "src/ui/three/mannequin.js",
  "src/ui/three/prop-shapes.js",
  "src/ui/three/rig.js",
  "src/ui/three/viewer.js",
  "src/ui/uiconfig.js"
];
const CACHE = `yuha-${VERSION}`;

self.addEventListener('install', e => {
  // cache:'reload' — 브라우저 HTTP 캐시(GitHub Pages 10분)에 남은 옛 파일을 새 버전에 담지 않게
  e.waitUntil(caches.open(CACHE).then(c => c.addAll(FILES.map(f => new Request(f, { cache: 'reload' })))));
});

self.addEventListener('activate', e => {
  e.waitUntil((async () => {
    for (const k of await caches.keys()) if (k !== CACHE && k.startsWith('yuha-')) await caches.delete(k);
    await self.clients.claim();
  })());
});

self.addEventListener('message', e => {
  if (e.data === 'skipWaiting') self.skipWaiting();
});

self.addEventListener('fetch', e => {
  const req = e.request;
  const url = new URL(req.url);
  if (req.method !== 'GET' || url.origin !== self.location.origin) return; // AI API 등 외부 요청은 그대로
  e.respondWith((async () => {
    const cache = await caches.open(CACHE);
    // 앱 화면(./, index.html)만 캐시에서. 다른 페이지(확인용 tests/browser/*.html 등)는 그대로 네트워크.
    const hit = await cache.match(req, { ignoreSearch: true });
    if (hit) return hit;
    if (req.mode === 'navigate' && url.pathname.endsWith('/')) return (await cache.match('index.html')) ?? fetch(req);
    return fetch(req);
  })());
});
