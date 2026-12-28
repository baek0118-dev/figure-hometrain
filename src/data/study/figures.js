// 설명 글에 쓰는 그림. 사람은 우리 앱 캐릭터 그림, 얼음 자국은 곡선으로 그린다.
// 색 약속: 왼발 = 파랑 끈, 오른발 = 빨강 끈. 아이처럼 반시계로 도는 선수 기준.
export const FIG = (() => {
  const L = 'var(--lf)', R = 'var(--rf)';
  const rad = d => d * Math.PI / 180;
  /* 자세 사진: 우리 앱의 발레형 캐릭터를 3D 로 찍은 그림(assets/study/). [폭, 높이, 딛는 발 x, 얼음 y] 단위는 미터 */
  const P = {backGlideR:[0.979,1.367,0.405,1.363],stand:[0.876,1.4,0.386,1.387],backGlideL:[0.852,1.367,0.502,1.363],stepL:[1.148,1.34,0.61,1.335],kickR:[0.724,1.431,0.195,1.539],pickR:[1.102,1.319,0.498,1.313],swingR:[0.674,1.369,0.117,1.361],pickL:[0.807,1.319,0.424,1.313],loopSit:[0.974,1.255,0.364,1.242],land:[1.16,1.338,0.571,1.335],air:[0.324,1.457,0.114,1.751],upright:[0.326,1.388,0.117,1.387],camel:[1.267,1.1,0.798,1.099],camelR:[1.16,1.11,0.69,1.099],sit:[0.86,0.955,0.152,0.944],sitR:[0.936,0.957,0.152,0.947],spiral:[1.445,1.224,0.686,1.223],bauer:[0.843,1.25,0.517,1.242],layback:[0.743,1.421,0.631,1.42],flyKick:[1.564,1.19,0.805,1.466],flySit:[0.869,0.943,0.157,1.178],fall:[0.988,0.75,0.39,0.749],bootL:[0.076,0.281,0.088,0.28],squat:[0.633,1.136,0.348,1.122],jumpUp:[0.717,1.476,0.115,1.724],softLand:[0.419,1.271,0.162,1.256],floorAir:[0.393,1.455,0.188,1.614],floorLand:[0.8,1.367,0.464,1.359]};
  const U = 76; // 1미터를 그림에서 몇 칸으로 그릴지
  /* cx 는 딛는 발 자리, ground 는 얼음 높이 */
  function person(name, cx, ground, k = 1) {
    const [w, h, ox, oy] = P[name], s = U * k;
    return `<image href="assets/study/${name}.webp" x="${(cx - ox * s).toFixed(1)}" y="${(ground - oy * s).toFixed(1)}" width="${(w * s).toFixed(1)}" height="${(h * s).toFixed(1)}"/>`;
  }

  const spinMark = (x, y, w = 24) => `<path d="M${x - w} ${y} A${w} 6 0 0 0 ${x + w} ${y}" fill="none" stroke="var(--mark)" stroke-width="2.2" stroke-linecap="round"/><path d="M${x + w - 7} ${y + 1} L${x + w} ${y - 1} L${x + w + 1} ${y + 7}" fill="none" stroke="var(--mark)" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"/>`;
  const wrap = (w, h, body, label) => `<svg viewBox="0 0 ${w} ${h}" role="img" aria-label="${label}">${body}</svg>`;

  // 자세를 나란히: [[자세, 이름, 회전표시]]
  function strip(list, label) {
    const cell = 112, cols = list.length === 4 ? 2 : Math.min(3, list.length), rows = Math.ceil(list.length / cols), H = 188, W = cols * cell + 12;
    let s = '';
    list.forEach(([pose, name, spin], i) => {
      const x = 6 + (i % cols) * cell + cell / 2, y = Math.floor(i / cols) * H + 136;
      // 넓은 자세는 칸에 맞게 줄이고, 그림의 가운데를 칸 가운데에 둔다
      const [w, h, ox, oy] = P[pose], k = Math.min(1, 100 / (w * U), 128 / (oy * U)), up = oy - h, fx = x + (ox - w / 2) * U * k;
      s += `<rect x="${x - 53}" y="${y - 132}" width="106" height="150" rx="12" fill="#e9f1fb"/><path d="M${x - 44} ${y + 1} H${x + 44}" stroke="#b9cfeb" stroke-width="3" stroke-linecap="round"/>`;
      s += person(pose, fx, y, k);
      if (spin) s += `<g style="--mark:#0f766e">${spinMark(fx, up > .05 ? y - up * U * k + 7 : y + 7, 20)}</g>`;
      const words = name.split(' '), long = i => Math.max(words.slice(0, i).join(' ').length, words.slice(i).join(' ').length);
      const cut = name.length > 7 && words.length > 1 ? words.slice(1).map((_, i) => i + 1).reduce((a, b) => long(b) < long(a) ? b : a) : words.length;
      s += `<text x="${x}" y="${y + 32}" class="l"><tspan style="fill:var(--mark)">${list.length > 1 ? i + 1 + '. ' : ''}</tspan>${words.slice(0, cut).join(' ')}${cut < words.length ? `<tspan x="${x}" dy="15">${words.slice(cut).join(' ')}</tspan>` : ''}</text>`;
    });
    return `<div class="strip" style="max-width:${W * 1.35}px">${wrap(W, rows * H, s, label)}</div>`;
  }

  // 얼음 자국 -------------------------------------------------
  const line = (d, c, extra = '') => `<path d="${d}" fill="none" stroke="${c}" stroke-width="4" stroke-linecap="round" stroke-linejoin="round" ${extra}/>`;
  const arrow = (x, y, deg, c) => `<path transform="translate(${x} ${y}) rotate(${deg})" d="M-7 -6 L5 0 L-7 6" fill="none" stroke="${c}" stroke-width="3.4" stroke-linecap="round" stroke-linejoin="round"/>`;
  const txt = (x, y, t, cls = 'l', c = '') => `<text x="${x}" y="${y}" class="${cls}"${c ? ` style="fill:${c}"` : ''}>${t}</text>`;
  const toD = pts => 'M' + pts.map(p => p.map(n => n.toFixed(1)).join(' ')).join(' L');

  // 원 위의 턴: 뾰족점이 안쪽(+)인지 바깥(-)인지. sgn 1 = 화면에서 시계 방향
  function turnArc(cx, cy, r, a0, a1, cusps, depth) {
    const pts = [], n = 160, wid = 13;
    for (let i = 0; i <= n; i++) {
      const a = a0 + (a1 - a0) * i / n; let rr = r;
      for (const c of cusps) { const d = Math.abs(a - c); if (d < wid) rr -= depth * Math.pow(1 - d / wid, 2.2); }
      pts.push([cx + rr * Math.cos(rad(a)), cy + rr * Math.sin(rad(a))]);
    }
    return pts;
  }

  function jumpTrace(kind) {
    const o = {
      axel: ['왼발 · 앞으로 · 바깥 날', L, '앞을 보고 뜀'], salchow: ['왼발 · 뒤로 · 안쪽 날', L, '토 안 찍음'], toeloop: ['오른발 · 뒤로 · 바깥 날', R, '왼발 토 콕'],
      loop: ['오른발 · 뒤로 · 바깥 날', R, '토 안 찍음'], flip: ['왼발 · 뒤로 · 안쪽 날', L, '오른발 토 콕'], lutz: ['왼발 · 뒤로 · 바깥 날', L, '오른발 토 콕']
    }[kind];
    const lutz = kind === 'lutz', entry = lutz ? 'M18 92 A190 190 0 0 1 142 78' : 'M22 34 A96 96 0 0 0 142 84';
    const pick = { toeloop: L, flip: R, lutz: R }[kind], ty = lutz ? 78 : 84;
    return wrap(340, 168,
      line(entry, o[1]) + (lutz ? arrow(80, 74, 2, o[1]) : arrow(66, 78, 32, o[1])) +
      `<path d="M150 ${ty} Q176 ${ty - 26} 202 84" fill="none" stroke="var(--mark)" stroke-width="3" stroke-dasharray="2 8" stroke-linecap="round"/>` +
      `<circle cx="146" cy="${ty}" r="6" fill="var(--mark)"/>` + (pick ? `<circle cx="154" cy="${ty + 13}" r="4.5" fill="${pick}"/>` : '') +
      line('M208 86 A100 100 0 0 0 318 26', R) + arrow(272, 72, -34, R) +
      txt(170, 24, o[2], 'l', 'var(--mark)') + txt(10, 132, '뛰기 전', 's a') + txt(10, 151, o[0], 'l a', o[1]) +
      txt(330, 132, '착지', 's e') + txt(330, 151, '오른발 · 뒤로 · 바깥 날', 'l e', R), '위에서 본 얼음 자국: 뛰기 전과 착지');
  }

  function circle8() {
    return wrap(340, 214, `<circle cx="96" cy="96" r="72" fill="none" stroke="${R}" stroke-width="4"/><circle cx="244" cy="96" r="72" fill="none" stroke="${L}" stroke-width="4"/>` +
      `<path d="M170 60 V132" stroke="var(--mark)" stroke-width="3" stroke-dasharray="3 7" stroke-linecap="round"/><circle cx="170" cy="96" r="7" fill="var(--mark)"/>` +
      arrow(96, 24, 0, R) + arrow(244, 24, 180, L) + txt(96, 92, '오른발', 'l', R) + txt(96, 112, '뒤로 · 안쪽 날', 's') + txt(244, 92, '왼발', 'l', L) + txt(244, 112, '뒤로 · 안쪽 날', 's') +
      txt(170, 200, '가운데 점에서 발을 바꿔요', 'l'), '두 원이 맞닿은 8자 모양');
  }

  function threeStep(kind) {
    const out = kind === 'out', a = out ? R : L, b = out ? L : R, w = kind === 'double' ? 2 : 1;
    const cu = w === 2 ? [[-120, -60], [120, 60]] : [[-90], [90]];
    const top = turnArc(98, 100, 66, -180, 0, cu[0], 24), bot = turnArc(236, 100, 66, 180, 0, cu[1], 24);
    const c1 = kind === 'double' ? R : a, c2 = kind === 'double' ? L : b;
    const nm = c => c === R ? '오른발' : '왼발';
    return wrap(340, 206, `<path d="M14 100 H326" stroke="var(--ice)" stroke-width="3" stroke-dasharray="6 7"/>` + line(toD(top), c1) + line(toD(bot), c2) +
      arrow(46, 58, -52, c1) + arrow(152, 62, 55, c1) + arrow(184, 142, 52, c2) + arrow(290, 138, -55, c2) +
      txt(98, 92, nm(c1), 'l', c1) + txt(236, 122, nm(c2), 'l', c2) + txt(98, 128, w === 2 ? '턴 두 번' : '여기서 휙 턴', 's') + txt(98, 24, '', 's') +
      txt(170, 196, '반원 하나에 턴 ' + (w === 2 ? '두 번' : '한 번') + ', 발을 바꿔 가며 이어요', 'l'), '반원을 이어 가는 쓰리턴 자국');
  }

  function limacon(cx, cy, s, flip, c) {
    const pts = []; for (let i = 0; i <= 200; i++) { const a = -180 + 360 * i / 200 + 180, r = s * (0.62 + Math.cos(rad(a))); pts.push([cx + flip * r * Math.cos(rad(a)), cy + r * Math.sin(rad(a))]); }
    const half = [...pts.slice(100), ...pts.slice(1, 101)];
    return line(toD(half), c);
  }
  // kind: 'out' 바깥 날, 'in' 안쪽 날, 'chg' 뒤로 이어 그리는 룹
  function loopFig(kind) {
    const [c1, c2] = kind === 'in' ? [L, R] : [R, L], nm = c => c === R ? '오른발' : '왼발';
    return wrap(340, 218, limacon(28, 94, 84, 1, c1) + limacon(312, 94, 84, -1, c2) + `<circle cx="168" cy="94" r="6" fill="var(--mark)"/>` +
      (kind === 'chg' ? '' : arrow(92, 13, 0, c1) + arrow(248, 13, 180, c2)) + txt(104, 98, nm(c1), 'l', c1) + txt(236, 98, nm(c2), 'l', c2) +
      txt(170, 206, kind === 'chg' ? '두 룹을 뒤로 가며 이어요 (단순하게 그린 모양)' : '큰 원 끝에서 작은 고리를 한 번 돌고 돌아와요', 'l'), '큰 원 안에 작은 고리가 있는 룹 도형');
  }

  function turns4() {
    const cell = (x, y, name, sub, d2, cusp) => `<g transform="translate(${x} ${y})">${d2}${cusp}${txt(74, 92, name, 'l')}${txt(74, 110, sub, 's')}</g>`;
    const same = depth => line(toD(turnArc(74, 84, 62, -165, -15, [-90], depth)), L);
    // 원이 바뀌는 턴: 왼쪽은 위로 볼록, 오른쪽은 아래로 볼록
    const chg = up => line(`M14 62 Q44 18 74 ${up ? 28 : 40} ${''}`, L) + line(`M74 ${up ? 28 : 40} Q104 78 134 34`, L);
    const rock = line('M12 66 C24 34 50 26 70 34 Q74 38 74 52 Q76 40 82 42 C104 58 124 48 136 22', L);
    const coun = line('M12 66 C24 40 48 34 66 40 Q73 38 74 20 Q76 40 84 46 C104 60 124 50 136 26', L);
    return wrap(320, 246, cell(6, 0, '쓰리턴', '같은 원, 뾰족점 안쪽', same(24), '') + cell(166, 0, '브라켓', '같은 원, 뾰족점 바깥', same(-18), '') +
      cell(6, 126, '로커', '다른 원으로, 뾰족점 안쪽', rock, '') + cell(166, 126, '카운터', '다른 원으로, 뾰족점 바깥', coun, ''), '한 발 턴 네 가지 자국 비교');
  }

  function choctow() {
    const p1 = turnArc(92, 48, 62, 165, 62, [], 0), p2 = turnArc(208, 142, 78, 215, 338, [286], -20);
    return wrap(340, 196, line(toD(p1), L) + line(toD(p2), R) + arrow(66, 104, 26, L) + arrow(158, 82, -48, R) + arrow(270, 94, 48, R) + `<circle cx="132" cy="104" r="7" fill="var(--mark)"/>` +
      txt(12, 138, '왼발 앞으로', 's a', L) + txt(132, 136, '촉토', 'l', 'var(--mark)') + txt(232, 32, '브라켓', 'l', 'var(--mark)') + txt(208, 124, '오른발', 'l', R) + txt(170, 184, '발을 바꿔 돌고(촉토), 이어서 한 발로 돌아요(브라켓)', 'l'), '촉토와 브라켓을 잇는 자국');
  }

  function edges() {
    const [w, h, ox, oy] = P.bootL, s = 270; // 뒤에서 본 진짜 스케이트화, 날이 닿는 점을 축으로 기울인다
    const b = (x, lean, name) => `<g transform="translate(${x} 0)"><image transform="rotate(${lean} 0 112)" href="assets/study/bootL.webp" x="${(-ox * s).toFixed(1)}" y="${(112 - oy * s).toFixed(1)}" width="${(w * s).toFixed(1)}" height="${(h * s).toFixed(1)}"/>${txt(0, 142, name, 'l')}</g>`;
    return wrap(340, 178, `<rect x="6" y="2" width="328" height="120" rx="12" fill="#e9f1fb"/><path d="M20 113 H320" stroke="var(--ice)" stroke-width="4" stroke-linecap="round"/>` + b(64, 20, '안쪽 날') + b(170, 0, '똑바로') + b(276, -20, '바깥쪽 날') +
      txt(170, 168, '왼발을 뒤에서 본 그림', 's'), '왼발 스케이트가 안쪽과 바깥쪽으로 기울어진 모습');
  }

  const bars = (rows, label) => `<div class="bars" role="img" aria-label="${label}">${rows.map(([n, v, t]) => `<div><span>${n}</span><i style="width:${v}%"></i><b>${t}</b></div>`).join('')}</div>`;

  return { figure: person, spinMark, strip, jumpTrace, circle8, threeStep, loopFig, turns4, choctow, edges, bars, poses: Object.keys(P) };
})();
