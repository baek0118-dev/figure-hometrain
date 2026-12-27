// 발레형 캐릭터 화면(계획 2026-12-27-character-in-app-plan). 연습실 바닥·햇빛·그림자, 끌어서 돌려 보기, 테마 3가지.
// viewer.js(인형)와 같은 모양의 함수: show · stop · setTheme. rAF 대신 타이머, 탭이 숨으면 멈췄다 이어서.
import * as THREE from 'three';
import { build } from './character.js';
import { mirrorMotion } from './character-mirror.js';
import { characterHead } from '../../data/characters.js';

const FRAME_MS = 16, FOV = 26, MAX_MODELS = 2;
const THEMES = {
  day: { sky: ['#dfe9f2', '#efeeea', '#f3ece4', '#efe3d6'], fog: 0xf3ece4, floor: 0xffffff, light: 1 },
  night: { sky: ['#12131c', '#191a24', '#20202a', '#24232c'], fog: 0x20202a, floor: 0x4a4650, light: 0.8 },
  sun: { sky: ['#ffffff', '#ffffff', '#fffdf9', '#fbf5ec'], fog: 0xfffdf9, floor: 0xffffff, light: 1.08 },
};
const rad = THREE.MathUtils.degToRad;

const paint = (w, h, fn) => {
  const c = document.createElement('canvas'); c.width = w; c.height = h; fn(c.getContext('2d'), w, h);
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; return t;
};
const skyOf = colors => paint(16, 512, (c, w, h) => {
  const g = c.createLinearGradient(0, 0, 0, h);
  [0, 0.42, 0.62, 1].forEach((t, i) => g.addColorStop(t, colors[i]));
  c.fillStyle = g; c.fillRect(0, 0, w, h);
});
function woodFloor() {
  let seed = 7; const rnd = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
  const t = paint(1024, 1024, (c, w) => {
    const n = 8, b = w / n;
    for (let i = 0; i < n; i++) {
      const off = rnd() * w;
      for (let k = 0; k < 3; k++) {
        const y = (off + k * w / 3) % w;
        c.fillStyle = `hsl(${30 + rnd() * 4}, ${38 + rnd() * 6}%, ${82 + rnd() * 4}%)`;
        c.fillRect(i * b, y, b, w / 3); c.fillRect(i * b, y - w, b, w / 3);
        c.fillStyle = 'rgba(150,110,80,.28)'; c.fillRect(i * b, y, b, 2);
      }
      c.fillStyle = 'rgba(150,110,80,.30)'; c.fillRect(i * b, 0, 2, w);
    }
  });
  t.wrapS = t.wrapT = THREE.RepeatWrapping; t.repeat.set(26, 26); t.anisotropy = 8;
  return t;
}

// 카메라가 따라갈 길: 골반의 앞뒤·좌우를 부드럽게
function pathOf(made) {
  const hip = made.root.getObjectByName('pel'), v = new THREE.Vector3(), raw = [];
  for (let t = 0; t <= made.duration + 0.03; t += 1 / 30) { made.update(t); hip.getWorldPosition(v); raw.push([v.x, v.z]); }
  return raw.map((_, k) => {
    let x = 0, z = 0, w = 0;
    for (let i = -15; i <= 15; i++) { const q = raw[Math.max(0, Math.min(raw.length - 1, k + i))], g = Math.exp(-i * i / 98); x += q[0] * g; z += q[1] * g; w += g; }
    return [x / w, z / w];
  });
}
function disposeTree(root) {
  root.traverse(o => { o.geometry?.dispose(); for (const m of [o.material].flat()) if (m) { for (const v of Object.values(m)) if (v?.isTexture) v.dispose(); m.dispose(); } });
}

export function createCharacterViewer(container) {
  const renderer = new THREE.WebGLRenderer({ antialias: true });
  renderer.setPixelRatio(Math.min(globalThis.devicePixelRatio ?? 1, 2));
  renderer.shadowMap.enabled = true; renderer.shadowMap.type = THREE.PCFSoftShadowMap;
  const el = renderer.domElement;
  Object.assign(el.style, { position: 'absolute', inset: '0', width: '100%', height: '100%', touchAction: 'pan-y' });
  const cover = document.createElement('div');
  Object.assign(cover.style, { position: 'absolute', inset: '0', opacity: '0', pointerEvents: 'none' });
  container.append(el, cover);

  const scene = new THREE.Scene(), camera = new THREE.PerspectiveCamera(FOV, 1, 0.05, 40);
  const hemi = new THREE.HemisphereLight(0xfffaf2, 0xd9c2b0, 1.75);
  const sun = new THREE.DirectionalLight(0xfff0dc, 2.15); sun.castShadow = true; sun.shadow.mapSize.set(1024, 1024);
  Object.assign(sun.shadow.camera, { left: -1.7, right: 1.7, top: 1.9, bottom: -1.5, near: 0.5, far: 9 });
  sun.shadow.normalBias = 0.012; sun.shadow.radius = 5;
  const rim = new THREE.DirectionalLight(0xe6edff, 0.9); rim.position.set(-2.2, 2.4, -2.6);
  const floor = new THREE.Mesh(new THREE.CircleGeometry(16, 96), new THREE.MeshStandardMaterial({ map: woodFloor(), roughness: 0.9 }));
  floor.rotation.x = -Math.PI / 2; floor.receiveShadow = true;
  scene.add(hemi, sun, sun.target, rim, floor);
  // 잡고 서는 연습 바(레그 스윙 등). 동작 목록의 bar = { x, y } 자리에 앞뒤로 놓음
  const bar = new THREE.Group(), wood = new THREE.MeshStandardMaterial({ color: 0xc89a6b, roughness: 0.6 }), rod = (r, len) => { const m = new THREE.Mesh(new THREE.CylinderGeometry(r, r, len, 20), wood); m.castShadow = true; return m; };
  function placeBar(b, flip) {
    bar.visible = !!b;
    if (!b) return;
    if (!bar.children.length) { const top = rod(0.014, 1.5); top.rotation.x = Math.PI / 2; bar.add(top, rod(0.012, 1), rod(0.012, 1)); }
    bar.position.set(flip ? -b.x : b.x, b.y, 0);
    [-0.66, 0.66].forEach((z, i) => { const p = bar.children[i + 1]; p.scale.y = b.y; p.position.set(0, -b.y / 2, z); });
  }
  // 발을 올리는 낮은 벤치. bench = { x, y, z } (y = 윗면 높이)
  const bench = new THREE.Group();
  function placeBench(b, flip) {
    bench.visible = !!b;
    if (!b) return;
    if (!bench.children.length) {
      const box = (w, h, d) => { const m = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), wood); m.castShadow = m.receiveShadow = true; return m; };
      bench.add(box(0.72, 0.03, 0.24), ...[-1, 1].flatMap(sx => [-1, 1].map(sz => { const l = box(0.03, 1, 0.03); l.position.set(sx * 0.31, 0, sz * 0.085); return l; })));
    }
    const leg = b.y - 0.03;
    bench.position.set(flip ? -b.x : b.x, b.y - 0.015, b.z);
    bench.children.slice(1).forEach(l => { l.scale.y = leg; l.position.y = -0.015 - leg / 2; });
  }
  scene.add(bar, bench);

  const models = new Map(); // poseId(뒤집으면 +'~') → { made, path } (최근 것 몇 개만)
  let cur = null, timer = null, az = 0, elv = 6, lastSec = 0;

  async function modelFor(move, flip) {
    const key = move.poseId + (flip ? '~' : '');
    let m = models.get(key);
    if (!m) {
      const r = await fetch(new URL(`../../data/character/${move.file}`, import.meta.url));
      if (!r.ok) throw new Error(`움직임 파일을 못 읽음: ${move.file}`);
      const data = await r.json(), made = build(flip ? mirrorMotion(data) : data);
      m = { made, path: pathOf(made) };
    }
    models.delete(key); models.set(key, m);
    for (const [id, old] of models) if (models.size > MAX_MODELS && old !== m && old !== cur?.model) { disposeTree(old.made.root); models.delete(id); }
    return m;
  }

  function draw(sec) {
    if (!cur) return;
    lastSec = sec;
    const { model: { made, path }, move } = cur;
    const w = container.clientWidth || 300, h = container.clientHeight || 300, pr = renderer.getPixelRatio();
    if (el.width !== Math.floor(w * pr) || el.height !== Math.floor(h * pr)) renderer.setSize(w, h, false);
    camera.aspect = w / h; camera.updateProjectionMatrix();
    const f = Math.min(path.length - 1.001, sec * 30), k = Math.floor(f), t = f - k;
    const cx = path[k][0] * (1 - t) + path[k + 1][0] * t, cz = path[k][1] * (1 - t) + path[k + 1][1] * t + (move.ahead ?? 0);
    made.update(Math.min(sec, made.duration));
    const a = rad(az), e = rad(elv), d = 0.86 * move.tall / Math.tan(rad(FOV / 2)) / Math.min(1, camera.aspect), y = move.mid;
    sun.position.set(cx + 1.5, 4.2, cz + 2); sun.target.position.set(cx, 0, cz);
    camera.position.set(cx + Math.sin(a) * Math.cos(e) * d, Math.max(0.06, y + Math.sin(e) * d), cz + Math.cos(a) * Math.cos(e) * d);
    camera.lookAt(cx, y, cz);
    renderer.render(scene, camera);
  }

  // slow = 시간 배수(1 = 실제 박자), onCycle(n) = n 바퀴째, side = 'L'|'R' 지금 하는 쪽(자료와 반대면 좌우를 뒤집음)
  async function show(move, { slow = 1, onCycle, side, alive = () => true } = {}) {
    stop();
    const flip = !!(side && move.side && side !== move.side);
    const model = await modelFor(move, flip);
    if (!alive()) return;
    if (cur?.move.poseId !== move.poseId || cur.flip !== flip) { az = flip ? -move.view : move.view; elv = move.elev ?? 6; }
    if (cur) scene.remove(cur.model.made.root);
    cur = { model, move, flip }; scene.add(model.made.root); placeBar(move.bar, flip); placeBench(move.bench, flip);
    let past = 0, last = performance.now(), cycle = 0, slowFrames = 0;
    const run = timer = {}; // stop() 뒤나 새 동작이 시작된 뒤에는 이어 그리지 않게
    const tick = () => {
      const now = performance.now();
      if (!document.hidden) past += Math.min(0.1, Math.max(0, (now - last) / 1000)) / slow;
      // 기기가 버거워하면(30fps 못 미침이 이어지면) 해상도를 낮춤
      if (!document.hidden) slowFrames = now - last > 34 ? slowFrames + 1 : Math.max(0, slowFrames - 1);
      if (slowFrames > 40 && renderer.getPixelRatio() > 1) { renderer.setPixelRatio(Math.max(1, renderer.getPixelRatio() - 0.5)); slowFrames = 0; }
      last = now;
      if (document.hidden) { next(250); return; }
      const h = characterHead(move, past);
      cover.style.opacity = h.veil.toFixed(2);
      draw(h.sec);
      if (h.cycle !== cycle) { cycle = h.cycle; onCycle?.(cycle); }
      next(Math.max(4, FRAME_MS - (performance.now() - now))); // 다 그린 뒤 쉬는 틈을 둬 버튼이 밀리지 않게
    };
    const next = ms => { if (timer === run) run.id = setTimeout(tick, ms); };
    tick();
  }
  function stop() { clearTimeout(timer?.id); timer = null; cover.style.opacity = '0'; }

  function setTheme(name) {
    const t = THEMES[name] ?? THEMES.day;
    scene.background?.dispose?.(); scene.background = skyOf(t.sky); scene.fog = new THREE.Fog(t.fog, 7, 15);
    cover.style.background = `#${t.fog.toString(16).padStart(6, '0')}`;
    floor.material.color.setHex(t.floor);
    hemi.intensity = 1.75 * t.light; sun.intensity = 2.15 * t.light;
    if (!timer) draw(lastSec);
  }

  let drag = null;
  el.addEventListener('pointerdown', e => { drag = { id: e.pointerId, x: e.clientX }; el.setPointerCapture(e.pointerId); });
  el.addEventListener('pointermove', e => { if (drag?.id !== e.pointerId) return; az -= (e.clientX - drag.x) * 0.5; drag.x = e.clientX; if (!timer) draw(lastSec); });
  for (const n of ['pointerup', 'pointercancel']) el.addEventListener(n, () => { drag = null; });
  globalThis.addEventListener?.('resize', () => { if (!timer) draw(lastSec); });

  setTheme('day');
  return { show, stop, setTheme };
}
