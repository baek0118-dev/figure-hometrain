// 캐릭터 옆에 놓는 도구: 잡고 서는 봉, 발 올리는 벤치, 스핀 패드, 트램펄린, 줄넘기 줄, 차 뒷좌석과 안전벨트, 다리 뻗는 긴 뒷좌석, 집 의자와 무릎 사이 쿠션, 걸을 때 흘러가는 바닥.
// 동작 목록(src/data/characters.js)의 bar·bench·pad·tramp·rope·seat·unbelted·rear·chair·squeeze·walk 를 보고 놓는다. 길이는 m.
import * as THREE from 'three';
import { ropePoints, ropeAngle, bedDip } from './prop-shapes.js';

const FLOOR_SIZE = 32; // 마루 원판 지름
const LEAN = 9 * Math.PI / 180; // 등받이 기울기

// 모서리가 둥근 상자
function cushion(w, h, d, r = 0.035) {
  const s = new THREE.Shape(), x = w / 2 - 2 * r, y = h / 2 - 2 * r;
  s.absarc(x, y, r, 0, Math.PI / 2); s.absarc(-x, y, r, Math.PI / 2, Math.PI); s.absarc(-x, -y, r, Math.PI, 1.5 * Math.PI); s.absarc(x, -y, r, 1.5 * Math.PI, 2 * Math.PI);
  return new THREE.ExtrudeGeometry(s, { depth: d - 2 * r, bevelSize: r, bevelThickness: r, bevelSegments: 6, curveSegments: 8 }).translate(0, 0, r - d / 2);
}

// 안전벨트가 지나는 자리 [x, y, z, 바깥 방향] (뼈 기준): 왼쪽 어깨 뒤 → 가슴 → 오른쪽 골반, 그리고 골반 앞 가로띠
const SASH = [[0.075, 0.15, -0.17, 0, 1, 0.3], [0.068, 0.122, -0.01, 0.1, 1, 0.2], [0.055, 0.074, 0.062, 0, 0.6, 1], [0.015, -0.02, 0.074, 0, 0, 1]];
const SASH_LOW = [[-0.05, 0.11, 0.075, -0.3, 0.1, 1], [-0.105, 0.035, 0.03, -1, 0.3, 0.6], [-0.125, -0.03, -0.03, -1, 0.2, 0.2]];
const LAP = [[0.13, -0.03, -0.03, 1, 0.2, 0.2], [0.112, 0.03, 0.045, 1, 0.6, 0.6], [0.05, 0.055, 0.1, 0.2, 0.8, 1], [-0.05, 0.055, 0.1, -0.2, 0.8, 1], [-0.112, 0.03, 0.045, -1, 0.6, 0.6], [-0.13, -0.03, -0.03, -1, 0.2, 0.2]];

// 몸을 감는 납작한 띠: pts = [자리, 바깥 방향] 목록
function ribbon(pts, width) {
  const N = 40, pos = [], idx = [], line = new THREE.CatmullRomCurve3(pts.map(p => p[0])), out = new THREE.CatmullRomCurve3(pts.map(p => p[1]));
  for (let i = 0; i <= N; i++) {
    const t = i / N, p = line.getPoint(t), w = line.getTangent(t).cross(out.getPoint(t)).setLength(width / 2);
    pos.push(...p.clone().add(w).toArray(), ...p.sub(w).toArray());
    if (i) idx.push(2 * i - 2, 2 * i - 1, 2 * i, 2 * i, 2 * i - 1, 2 * i + 1);
  }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setIndex(idx); g.computeVertexNormals();
  return g;
}

// 주먹에 쥔 손잡이: 손가락 뿌리 안쪽(손바닥 쪽)에 놓고 엄지 쪽으로 세움. 돌려주는 값 = 줄이 나오는 끝
// 손의 처음 방향(character.js 의 몸 뼈대에서 잰 값, 오른손은 x 만 반대)
const BACK = [0.7251, 0.6886, -0.0007], THUMB = [0.1391, -0.1476, -0.9792].map(v => -v), UP = new THREE.Vector3(0, 1, 0);
function hold(root, n, grip) {
  const s = n === 'L' ? 1 : -1, hand = root.getObjectByName('hand' + n), q = hand.getWorldQuaternion(new THREE.Quaternion());
  const dir = v => new THREE.Vector3(v[0] * s, v[1], v[2]).applyQuaternion(q), p = hand.getWorldPosition(new THREE.Vector3());
  const knuckle = root.getObjectByName('fing' + n).getWorldPosition(new THREE.Vector3()), axis = dir(THUMB);
  p.lerp(knuckle, 1.05).addScaledVector(dir(BACK), -0.017);
  grip.position.copy(p).addScaledVector(axis, 0.012); grip.quaternion.setFromUnitVectors(UP, axis);
  return p.addScaledVector(axis, 0.06).toArray();
}

const BLADE = 0.034; // 스케이트 날 높이(m)
function scratches() {
  const c = document.createElement('canvas'); c.width = c.height = 1024;
  const x = c.getContext('2d'); let seed = 11; const rnd = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
  x.fillStyle = '#e6f1f8'; x.fillRect(0, 0, 1024, 1024);
  for (let i = 0; i < 130; i++) {
    const a = rnd() * 7, r = 60 + rnd() * 380, px = rnd() * 1024, py = rnd() * 1024, end = a + 0.3 + rnd() * 0.9;
    x.strokeStyle = i % 3 ? 'rgba(255,255,255,.9)' : 'rgba(150,182,205,.5)'; x.lineWidth = 1 + rnd() * 1.6;
    for (const ox of [-1024, 0, 1024]) for (const oy of [-1024, 0, 1024]) { x.beginPath(); x.arc(px + ox, py + oy, r, a, end); x.stroke(); } // 이음매 없이
  }
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.wrapS = t.wrapT = THREE.RepeatWrapping; t.repeat.set(20, 20); t.anisotropy = 8;
  return t;
}
/** 두 발에 날을 달고, 얼음에 닿은 자리를 미리 따라가 자국 띠를 만듦. upTo[k] = k번째 장면(1/30초)까지 그릴 점 수 */
function skateMarks({ root, update, duration }) {
  root.updateMatrixWorld(true);
  const marks = [['L', 0x1d9e75], ['R', 0xd85a30]].map(([n, color]) => { // 신발 끈과 같은 색: 왼발 초록, 오른발 주황
    const foot = root.getObjectByName('foot' + n), toe = root.getObjectByName('toe' + n);
    const ahead = foot.worldToLocal(toe.getWorldPosition(new THREE.Vector3())).setY(0).normalize();
    const blade = new THREE.Mesh(new THREE.BoxGeometry(0.007, BLADE, 0.2), new THREE.MeshStandardMaterial({ color: 0x8fa3b5, roughness: 0.35, metalness: 0.3 }));
    blade.name = 'blade' + n; blade.castShadow = true; blade.position.set(0, -0.076 - BLADE / 2, 0).addScaledVector(ahead, 0.03); blade.rotation.y = Math.atan2(ahead.x, ahead.z);
    foot.add(blade);
    return { blade, color, pts: [], index: [], upTo: [], last: null };
  });
  const end = [-0.1, 0, 0.1].map(z => new THREE.Vector3(0, -BLADE / 2, z)), p = new THREE.Vector3();
  for (let k = 0; k <= duration * 30 + 0.5; k++) {
    update(k / 30); root.updateMatrixWorld(true);
    for (const m of marks) {
      const low = Math.min(...end.map(e => m.blade.localToWorld(p.copy(e)).y)); m.blade.localToWorld(p.copy(end[1]));
      if (low > -BLADE + 0.016) m.last = null;
      else if (!m.last) m.last = { x: p.x, z: p.z, join: false };
      else {
        const dx = p.x - m.last.x, dz = p.z - m.last.z, d = Math.hypot(dx, dz);
        if (d > 0.012) {
          const nx = -dz / d * 0.007, nz = dx / d * 0.007, y = -BLADE + 0.004;
          if (!m.last.join) m.pts.push(m.last.x + nx, y, m.last.z + nz, m.last.x - nx, y, m.last.z - nz);
          const i = m.pts.length / 3; m.pts.push(p.x + nx, y, p.z + nz, p.x - nx, y, p.z - nz); m.index.push(i - 2, i - 1, i, i, i - 1, i + 1);
          m.last = { x: p.x, z: p.z, join: true };
        }
      }
      m.upTo.push(m.index.length);
    }
  }
  return marks.map(({ pts, index, upTo, color }) => {
    const geo = new THREE.BufferGeometry(); geo.setAttribute('position', new THREE.Float32BufferAttribute(pts, 3)); geo.setIndex(index);
    const line = new THREE.Mesh(geo, new THREE.MeshBasicMaterial({ color, side: THREE.DoubleSide })); line.frustumCulled = false;
    return { line, upTo };
  });
}

export function createProps(scene, floor) {
  const mat = (color, roughness = 0.6, extra = {}) => new THREE.MeshStandardMaterial({ color, roughness, ...extra });
  const mesh = (geo, m) => { const o = new THREE.Mesh(geo, m); o.castShadow = o.receiveShadow = true; return o; };
  const wood = mat(0xc89a6b), v = new THREE.Vector3(), q = new THREE.Quaternion();
  const make = {
    bar() {
      const g = new THREE.Group(), rod = (r, len) => mesh(new THREE.CylinderGeometry(r, r, len, 20), wood), top = rod(0.014, 1.5);
      top.rotation.x = Math.PI / 2; g.add(top, rod(0.012, 1), rod(0.012, 1));
      return g;
    },
    bench() {
      const g = new THREE.Group(), box = (w, h, d) => mesh(new THREE.BoxGeometry(w, h, d), wood);
      g.add(box(0.72, 0.03, 0.24));
      for (const sx of [-1, 1]) for (const sz of [-1, 1]) { const l = box(0.03, 1, 0.03); l.position.set(sx * 0.31, 0, sz * 0.085); g.add(l); }
      return g;
    },
    pad() {
      const g = new THREE.Group(), disc = mesh(new THREE.CylinderGeometry(0.17, 0.175, 0.024, 48), mat(0x6c7bd9, 0.5)), mark = mat(0xffffff, 0.6);
      disc.position.y = 0.013; g.add(disc);
      for (let i = 0; i < 4; i++) { const m = new THREE.Mesh(new THREE.CircleGeometry(0.012, 20), mark), a = i * Math.PI / 2 + Math.PI / 4; m.rotation.x = -Math.PI / 2; m.position.set(Math.sin(a) * 0.148, 0.0256, Math.cos(a) * 0.148); g.add(m); }
      return g;
    },
    tramp() {
      const g = new THREE.Group(), R = 0.92, bed = mesh(new THREE.RingGeometry(0.0001, R, 72, 22), mat(0x3c4664, 0.85, { side: THREE.DoubleSide }));
      bed.geometry.rotateX(-Math.PI / 2); bed.name = 'bed'; bed.castShadow = false; g.add(bed);
      const rim = mesh(new THREE.TorusGeometry(R + 0.05, 0.055, 16, 80), mat(0x7fa8e0, 0.55)); rim.rotation.x = Math.PI / 2; rim.scale.z = 0.6; g.add(rim);
      for (let i = 0; i < 6; i++) { const l = mesh(new THREE.CylinderGeometry(0.018, 0.018, 0.3, 14), mat(0xb9c1cf, 0.4)), a = (i + 0.5) * Math.PI / 3; l.position.set(Math.sin(a) * (R + 0.05), -0.17, Math.cos(a) * (R + 0.05)); g.add(l); }
      return g;
    },
    rope() {
      const g = new THREE.Group(), line = mesh(new THREE.BufferGeometry(), mat(0xe0566f, 0.5)), grip = () => { const m = mesh(new THREE.CapsuleGeometry(0.011, 0.075, 6, 14), mat(0x39406b, 0.5)); return m; };
      line.name = 'line'; line.frustumCulled = false; g.add(line, grip(), grip());
      return g;
    },
    seat() { // 자리는 tools/make-motion.mjs 의 골반 높이·등받이 각도에 맞춤
      const g = new THREE.Group(), cloth = mat(0x8d95a8, 0.85), pad = (w, h, d, y, z, tilt = 0) => { const m = mesh(cushion(w, h, d), cloth); m.position.set(0, y, z); m.rotation.x = tilt; g.add(m); };
      pad(0.62, 0.15, 0.4, 0.256, 0.065); pad(0.62, 0.66, 0.12, 0.62, -0.165, -LEAN); pad(0.27, 0.19, 0.09, 1.04, -0.225, -LEAN); pad(0.58, 0.18, 0.3, 0.09, 0);
      const strap = mat(0x2f3548, 0.7, { side: THREE.DoubleSide }), belt = () => { const m = mesh(new THREE.BufferGeometry(), strap); m.frustumCulled = false; return m; };
      g.userData.belts = [belt(), belt()]; g.add(...g.userData.belts);
      return g;
    },
    chair() { // 집 의자: 앉는 면 높이는 차 좌석과 같음
      const g = new THREE.Group(), put = (o, x, y, z, tilt = 0) => { o.position.set(x, y, z); o.rotation.x = tilt; g.add(o); }, box = (w, h, d) => mesh(new THREE.BoxGeometry(w, h, d), wood);
      put(mesh(cushion(0.44, 0.05, 0.38, 0.012), mat(0x7fa8e0, 0.85)), 0, 0.306, 0.06); put(box(0.44, 0.03, 0.38), 0, 0.267, 0.06);
      for (const x of [-0.195, 0.195]) { put(box(0.035, 0.26, 0.035), x, 0.13, 0.22); put(box(0.035, 0.26, 0.035), x, 0.13, -0.1); put(box(0.035, 0.56, 0.03), x, 0.54, -0.155, -0.1); }
      put(box(0.42, 0.13, 0.025), 0, 0.72, -0.173, -0.1); put(box(0.42, 0.06, 0.025), 0, 0.53, -0.154, -0.1);
      return g;
    },
    squeeze() { const g = new THREE.Group(); g.add(mesh(cushion(1, 0.17, 0.17, 0.05), mat(0xf2b5c4, 0.9))); return g; },
    rear() { // 세 사람이 앉는 긴 뒷좌석: 앉는 면이 높이 0. 안쪽 묶음은 앞을 보는 모양(등받이 -z), 등 뒤 문은 +x 끝
      const g = new THREE.Group(), inner = new THREE.Group(), cloth = mat(0x8d95a8, 0.85), put = (w, h, d, m, x, y, z, tilt = 0) => { const o = mesh(cushion(w, h, d), m); o.position.set(x, y, z); o.rotation.x = tilt; inner.add(o); return o; };
      for (const x of [-0.44, 0, 0.44]) { put(0.43, 0.15, 0.56, cloth, x, -0.071, 0.1); put(0.43, 0.6, 0.12, cloth, x, 0.25, -0.2, -LEAN); }
      put(1.28, 0.2, 0.46, cloth, 0, -0.23, 0.05);
      const door = new THREE.Group(), shell = mat(0x6f7890, 0.7), add = (w, h, y) => { const o = mesh(cushion(0.07, h, w, 0.025), shell); o.position.set(0.7, y, 0.12); door.add(o); };
      add(0.72, 0.62, 0.02); const glass = new THREE.Mesh(new THREE.BoxGeometry(0.015, 0.3, 0.6), mat(0xbfdcf2, 0.15, { transparent: true, opacity: 0.45 })); glass.position.set(0.7, 0.47, 0.12); door.add(glass);
      inner.add(door); g.add(inner); g.userData = { inner, door };
      return g;
    },
    ice() { // 스케이트장 얼음과 두 발의 날 자국
      const g = new THREE.Group(), sheet = new THREE.Mesh(new THREE.CircleGeometry(40, 96).rotateX(-Math.PI / 2), mat(0xffffff, 0.45, { map: scratches(), fog: false }));
      sheet.receiveShadow = true; sheet.position.y = -BLADE; g.userData.sheet = sheet; g.add(sheet);
      return g;
    },
  };
  const made = {};
  let cur = {};

  function place(move, flip, actor) {
    cur = move; const sx = flip ? -1 : 1;
    for (const k of Object.keys(make)) {
      if (move[k] && !made[k]) { made[k] = make[k](); scene.add(made[k]); }
      if (made[k]) made[k].visible = !!move[k];
    }
    if (move.bar) {
      const { x, y } = move.bar; made.bar.position.set(sx * x, y, 0);
      [-0.66, 0.66].forEach((z, i) => { const p = made.bar.children[i + 1]; p.scale.y = y; p.position.set(0, -y / 2, z); });
    }
    if (move.bench) {
      const { x, y, z } = move.bench, leg = y - 0.03; made.bench.position.set(sx * x, y - 0.015, z);
      made.bench.children.slice(1).forEach(l => { l.scale.y = leg; l.position.y = -0.015 - leg / 2; });
    }
    if (move.rear) { // along = 문에 등을 대고 옆으로 앉음, front = 앞을 보고 앉음
      const { inner, door } = made.rear.userData, along = move.rear === 'along';
      made.rear.scale.x = sx; inner.rotation.y = along ? Math.PI / 2 : 0; inner.position.set(along ? -0.06 : 0, 0, along ? 0.49 : 0); door.visible = along;
    }
    floor.position.y = move.tramp ? -0.32 : move.rear ? -0.33 : 0;
    floor.material.map.offset.y = 0;
    floor.visible = !move.ice;
    if (move.ice) {
      const d = actor.root.userData; d.marks ??= skateMarks(actor);
      for (const o of made.ice.children.slice(1)) { made.ice.remove(o); o.geometry.dispose(); o.material.dispose(); } // 다시 보이면 three 가 다시 올림
      made.ice.add(...d.marks.map(m => m.line));
    }
  }

  // 몸이 움직인 뒤에 부름. sec = 동작 시각, elapsed = 처음부터 지난 시간(바닥 흐름용)
  function update(root, sec, elapsed) {
    const at = name => root.getObjectByName(name).getWorldPosition(v).toArray();
    if (cur.ice) {
      made.ice.userData.sheet.material.color.copy(floor.material.color); // 밤 테마
      for (const { line, upTo } of root.userData.marks) line.geometry.setDrawRange(0, upTo[Math.min(upTo.length - 1, Math.floor(sec * 30))]);
    }
    if (cur.walk) floor.material.map.offset.y = (-cur.walk * elapsed * floor.material.map.repeat.y / FLOOR_SIZE) % 1;
    if (cur.pad) { root.getObjectByName('footR').getWorldQuaternion(q); v.set(0, 0, 1).applyQuaternion(q); made.pad.rotation.y = Math.atan2(v.x, v.z); }
    if (cur.tramp) {
      const r = at('toeR'), l = at('toeL'), depth = Math.max(0, 0.021 - Math.min(r[1], l[1])), cx = (r[0] + l[0]) / 2, cz = (r[2] + l[2]) / 2;
      const p = made.tramp.getObjectByName('bed').geometry.attributes.position;
      for (let i = 0; i < p.count; i++) { const x = p.getX(i), z = p.getZ(i), edge = Math.min(1, (0.92 - Math.hypot(x, z)) / 0.12); p.setY(i, -bedDip(depth, Math.hypot(x - cx, z - cz), 0.92) * Math.max(0, edge) - 0.004); }
      p.needsUpdate = true; made.tramp.getObjectByName('bed').geometry.computeVertexNormals();
    }
    if (cur.seat) made.seat.userData.belts.forEach(m => { m.visible = !cur.unbelted; });
    if (cur.seat && !cur.unbelted) { // 어깨띠는 가슴을, 허리띠는 골반을 따라감
      const on = (bone, list) => list.map(([x, y, z, nx, ny, nz]) => { const b = root.getObjectByName(bone); return [b.localToWorld(new THREE.Vector3(x, y, z)), new THREE.Vector3(nx, ny, nz).transformDirection(b.matrixWorld)]; });
      const belts = [[...on('chest', SASH), ...on('pel', SASH_LOW)], on('pel', LAP)];
      made.seat.userData.belts.forEach((m, i) => { m.geometry.dispose(); m.geometry = ribbon(belts[i], 0.034); });
    }
    if (cur.squeeze) { // 두 무릎 사이 너비에 맞춰 눌림
      const r = at('sh0R'), l = at('sh0L'); made.squeeze.position.set((r[0] + l[0]) / 2, (r[1] + l[1]) / 2 + 0.01, (r[2] + l[2]) / 2 - 0.05); made.squeeze.scale.x = Math.max(0.03, Math.abs(l[0] - r[0]) - 0.085);
    }
    if (cur.rope) {
      const [line, a, b] = made.rope.children, r = hold(root, 'R', a), l = hold(root, 'L', b);
      const pts = ropePoints(r, l, ropeAngle(cur.rope, sec)).map(p => new THREE.Vector3(...p));
      line.geometry.dispose(); line.geometry = new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts), 64, 0.006, 8);
    }
  }
  return { place, update };
}
