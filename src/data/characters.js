// 발레형 캐릭터가 보여 줄 동작 목록(계획 docs/plans/2026-12-27-character-in-app-plan.md). 관절 검사를 통과한 동작만 넣는다.
// from·to = 한 바퀴로 보여 줄 구간(초), hold = 버티기·시간 동작에서 되풀이할 구간(초, 처음과 끝 자세가 같음), rest = 바퀴 사이 멈춤(초), rep = 끊김 없이 이어지는 동작에서 한 번에 걸리는 시간(초, 횟수 세기용)
// view = 처음 보는 방향(도, 0 앞·+ 캐릭터 왼쪽), elev = 내려다보는 각도, tall·mid = 화면에 담을 높이, ahead = 골반보다 앞을 가운데로(m)
// side = 자료가 보여 주는 쪽(버티는 발·아래쪽 팔·흔드는 다리). 반대쪽을 할 때는 좌우를 뒤집어 보여 줌. bar = 잡고 서는 바, bench = 발을 올리는 벤치(윗면 높이 y)
// pad = 스핀 패드, tramp = 트램펄린(바닥 높이 0 이 매트, 밟으면 눌림), rope = 줄넘기(every 한 바퀴 초, under 발밑을 지나는 때), walk = 바닥이 흘러가는 빠르기(m/초), rear = 긴 뒷좌석(윗면 높이 0. along 문에 등을 대고 옆으로, front 앞을 보고), chair = 집 의자(윗면 높이 0), squeeze = 무릎 사이 쿠션
const MOVES = {
  march: { from: 0, to: 1.6, hold: [0, 1.6], rest: 0, view: -50, tall: 1.08, mid: 0.8 },
  armCircle: { from: 0, to: 10, hold: [0, 10], rest: 0, view: -40, tall: 1.22, mid: 0.9 },
  singleLeg: { from: 0, to: 6.9, hold: [3, 6.9], rest: 0, view: 30, tall: 1.05, mid: 0.8, side: 'L' },
  squatJump: { from: 0, to: 2.35, rest: 0.15, view: -60, tall: 1.2, mid: 0.93 },
  waltzJump: { from: 0, to: 4.3, rest: 0.4, view: -35, tall: 1.02, mid: 0.8 },
  landing: { from: 0, to: 292 / 60, hold: [112 / 60, 292 / 60], rest: 0, view: 62, tall: 1.08, mid: 0.84 },
  hipCircle: { from: 0, to: 11, hold: [0, 11], rest: 0, view: 20, tall: 1.02, mid: 0.78 },
  legSwing: { from: 0, to: 1.7, hold: [0, 1.7], rest: 0, view: -60, tall: 1.05, mid: 0.78, side: 'R', bar: { x: 0.289, y: 0.746 } },
  spinAxis: { from: 0, to: 5, hold: [0, 5], rest: 0, view: 25, tall: 1.05, mid: 0.8, side: 'L' },
  backspin: { from: 0, to: 5, hold: [0, 5], rest: 0, view: -25, tall: 1.05, mid: 0.8 },
  threeTurn: { from: 0, to: 4.2, rest: 0.3, view: -40, tall: 1.05, mid: 0.8, side: 'R' },
  plank: { from: 0, to: 3.6, hold: [0, 3.6], rest: 0, view: 68, elev: 8, tall: 0.86, mid: 0.24 },
  sidePlank: { from: 0, to: 3.6, hold: [0, 3.6], rest: 0, view: 12, elev: 7, tall: 0.97, mid: 0.36, side: 'R' },
  butterfly: { from: 0, to: 5, hold: [0, 5], rest: 0, view: 25, elev: 10, tall: 0.66, mid: 0.32 },
  seatedFold: { from: 0, to: 6, hold: [0, 6], rest: 0, view: 65, elev: 9, tall: 0.72, mid: 0.24, ahead: 0.3 },
  childPose: { from: 0, to: 6, hold: [0, 6], rest: 0, view: 62, elev: 12, tall: 0.76, mid: 0.18, ahead: 0.24 },
  breathe: { from: 0, to: 10, hold: [0, 10], rest: 0, view: 65, elev: 16, tall: 0.92, mid: 0.14 },
  ankleCircle: { from: 0, to: 9, hold: [0, 9], rest: 0, view: -30, elev: 8, tall: 1.02, mid: 0.78, side: 'R' },
  catCow: { from: 0, to: 6, hold: [0, 6], rest: 0, view: 68, elev: 8, tall: 0.86, mid: 0.27 },
  sideQuad: { from: 0, to: 5, hold: [0, 5], rest: 0, view: 118, elev: 14, tall: 1.0, mid: 0.16, side: 'R' },
  kneeHug: { from: 0, to: 6, hold: [0, 6], rest: 0, view: 72, elev: 12, tall: 0.72, mid: 0.2, ahead: -0.12 },
  calfStretch: { from: 0, to: 5, hold: [0, 5], rest: 0, view: 72, elev: 6, tall: 1.02, mid: 0.74, side: 'R' },
  standQuad: { from: 0, to: 5, hold: [0, 5], rest: 0, view: -132, elev: 7, tall: 1.05, mid: 0.8, side: 'R', bar: { x: 0.289, y: 0.746 } },
  wideFold: { from: 0, to: 6, hold: [0, 6], rest: 0, view: 48, elev: 8, tall: 0.95, mid: 0.45 },
  benchHam: { from: 0, to: 6, hold: [0, 6], rest: 0, view: 62, elev: 8, tall: 1.05, mid: 0.75, side: 'R', ahead: 0.2, bench: { x: -0.05, y: 0.35, z: 0.56 } },
  // 차 안(뒷좌석, 안전벨트를 맨 채): 움직임 자료는 tools/make-motion.mjs 가 만듦
  carAnkle: { from: 0, to: 4, hold: [0, 4], rest: 0, view: 52, elev: 8, tall: 0.86, mid: 0.42, seat: true },
  carThigh: { from: 0, to: 4, hold: [0, 4], rest: 0, view: 40, elev: 16, tall: 0.86, mid: 0.46, seat: true },
  carShrug: { from: 0, to: 4, hold: [0, 4], rest: 0, view: 18, elev: 8, tall: 0.86, mid: 0.5, seat: true },
  carReach: { from: 0, to: 5, hold: [0, 5], rest: 0, view: 45, elev: 12, tall: 0.86, mid: 0.48, seat: true },
  carNeck: { from: 0, to: 5, hold: [0, 5], rest: 0, view: 12, elev: 6, tall: 0.86, mid: 0.5, side: 'R', seat: true },
  carBreathe: { from: 0, to: 10, hold: [0, 10], rest: 0, view: 28, elev: 8, tall: 0.86, mid: 0.48, seat: true },
  // 주차한 뒤(안전벨트를 풀고): 같은 도구로 만듦
  parkHam: { from: 0, to: 5, hold: [0, 5], rest: 0, view: -62, elev: 10, tall: 0.9, mid: 0.42, side: 'R', seat: true, unbelted: true },
  parkFigure4: { from: 0, to: 5, hold: [0, 5], rest: 0, view: -30, elev: 14, tall: 0.9, mid: 0.46, side: 'R', seat: true, unbelted: true },
  parkKneeHug: { from: 0, to: 5, hold: [0, 5], rest: 0, view: -40, elev: 8, tall: 0.9, mid: 0.46, side: 'R', seat: true, unbelted: true },
  parkTwist: { from: 0, to: 5, hold: [0, 5], rest: 0, view: -18, elev: 10, tall: 0.9, mid: 0.48, side: 'R', seat: true, unbelted: true },
  parkFold: { from: 0, to: 5, hold: [0, 5], rest: 0, view: 62, elev: 8, tall: 0.9, mid: 0.42, seat: true, unbelted: true },
  parkCalf: { from: 0, to: 4, hold: [0, 4], rest: 0, view: -30, elev: 14, tall: 0.9, mid: 0.46, side: 'R', seat: true, unbelted: true },
  parkSide: { from: 0, to: 5, hold: [0, 5], rest: 0, view: -14, elev: 8, tall: 0.9, mid: 0.52, side: 'R', seat: true, unbelted: true },
  parkOpen: { from: 0, to: 5, hold: [0, 5], rest: 0, view: 28, elev: 8, tall: 0.9, mid: 0.5, seat: true, unbelted: true },
  parkCross: { from: 0, to: 5, hold: [0, 5], rest: 0, view: -20, elev: 8, tall: 0.9, mid: 0.5, side: 'R', seat: true, unbelted: true },
  parkFoot: { from: 0, to: 4, hold: [0, 4], rest: 0, view: -30, elev: 14, tall: 0.9, mid: 0.46, side: 'R', seat: true, unbelted: true },
  parkToes: { from: 0, to: 4, hold: [0, 4], rest: 0, view: -32, elev: 16, tall: 0.5, mid: 0.17, seat: true, unbelted: true },
  parkToePull: { from: 0, to: 5, hold: [0, 5], rest: 0, view: -30, elev: 14, tall: 0.9, mid: 0.46, side: 'R', seat: true, unbelted: true },
  parkAnkleTurn: { from: 0, to: 4, hold: [0, 4], rest: 0, view: -30, elev: 14, tall: 0.9, mid: 0.46, side: 'R', seat: true, unbelted: true },
  parkCatCow: { from: 0, to: 6, hold: [0, 6], rest: 0, view: -72, elev: 8, tall: 0.9, mid: 0.48, seat: true, unbelted: true },
  parkClasp: { from: 0, to: 5, hold: [0, 5], rest: 0, view: -60, elev: 10, tall: 0.9, mid: 0.48, seat: true, unbelted: true },
  chairLegOut: { from: 0, to: 8, hold: [0, 8], rest: 0, view: -58, elev: 10, tall: 0.95, mid: 0.46, side: 'R', chair: true },
  chairMarch: { from: 0, to: 4, hold: [0, 4], rest: 0, view: -40, elev: 10, tall: 0.95, mid: 0.46, chair: true },
  chairSqueeze: { from: 0, to: 8, hold: [0, 8], rest: 0, view: -28, elev: 14, tall: 0.95, mid: 0.46, chair: true, squeeze: true },
  rearFold: { from: 0, to: 6, hold: [0, 6], rest: 0, file: 'seatedFold.json', view: 62, elev: 12, tall: 0.98, mid: 0.24, ahead: 0.3, rear: 'along', unbelted: true },
  rearTree: { from: 0, to: 5, hold: [0, 5], rest: 0, view: 50, elev: 16, tall: 0.98, mid: 0.24, ahead: 0.3, side: 'R', rear: 'along', unbelted: true },
  rearTwist: { from: 0, to: 5, hold: [0, 5], rest: 0, view: 42, elev: 14, tall: 0.98, mid: 0.24, ahead: 0.3, side: 'L', rear: 'along', unbelted: true },
  rearAnkle: { from: 0, to: 4, hold: [0, 4], rest: 0, view: 58, elev: 12, tall: 0.98, mid: 0.24, ahead: 0.3, rear: 'along', unbelted: true },
  rearThigh: { from: 0, to: 4, hold: [0, 4], rest: 0, view: 58, elev: 12, tall: 0.98, mid: 0.24, ahead: 0.3, rear: 'along', unbelted: true },
  rearButterfly: { from: 0, to: 5, hold: [0, 5], rest: 0, file: 'butterfly.json', view: 25, elev: 12, tall: 0.95, mid: 0.2, rear: 'front', unbelted: true },
  shoulderStretch: { from: 0, to: 5, hold: [0, 5], rest: 0, view: 18, elev: 6, tall: 1.02, mid: 0.8, side: 'R' },
  sideBend: { from: 0, to: 8, hold: [2, 8], rest: 0, view: 8, elev: 6, tall: 1.16, mid: 0.88, side: 'R' },
  hollow: { from: 0, to: 4, hold: [0, 4], rest: 0, view: 68, elev: 8, tall: 0.96, mid: 0.24 },
  superman: { from: 0, to: 4, hold: [0, 4], rest: 0, view: 68, elev: 9, tall: 0.98, mid: 0.22 },
  releveAxis: { from: 0, to: 5, hold: [0, 5], rest: 0, view: 25, elev: 6, tall: 1.08, mid: 0.82 },
  seatSpin: { from: 0, to: 4, hold: [0, 4], rest: 0, view: -62, elev: 8, tall: 0.92, mid: 0.52, side: 'L', ahead: 0.12, bar: { x: 0.289, y: 0.526 } },
  camel: { from: 0, to: 4, hold: [0, 4], rest: 0, view: -72, elev: 7, tall: 1.02, mid: 0.62, side: 'L', bar: { x: 0.289, y: 0.526 } },
  spiral: { from: 0, to: 5, hold: [0, 5], rest: 0, view: -68, elev: 7, tall: 1.08, mid: 0.7, side: 'L', bar: { x: 0.289, y: 0.746 } },
  frontSplit: { from: 0, to: 6, hold: [0, 6], rest: 0, view: 55, elev: 9, tall: 0.96, mid: 0.34, side: 'R' },
  straddle: { from: 0, to: 6, hold: [0, 6], rest: 0, view: 22, elev: 10, tall: 1.06, mid: 0.32 },
  gluteBridge: { from: 0, to: 6, hold: [2, 6], rest: 0, view: 70, elev: 8, tall: 0.84, mid: 0.22, ahead: -0.1 },
  lungeStretch: { from: 0, to: 5, hold: [0, 5], rest: 0, view: 72, elev: 7, tall: 0.92, mid: 0.5, side: 'R' },
  deadBug: { from: 0, to: 6, hold: [0, 6], rep: 3, rest: 0, view: 66, elev: 9, tall: 0.98, mid: 0.28 },
  squatRise: { from: 0, to: 3, hold: [0, 3], rep: 3, rest: 0, view: -55, elev: 6, tall: 1.06, mid: 0.78 },
  calfRaise: { from: 0, to: 2, hold: [0, 2], rep: 2, rest: 0, view: -58, elev: 6, tall: 1.06, mid: 0.8, side: 'L', bar: { x: 0.289, y: 0.746 } },
  singleLegRdl: { from: 0, to: 4, hold: [0, 4], rep: 4, rest: 0, view: 70, elev: 6, tall: 1.08, mid: 0.72, side: 'L' },
  tuckJump: { from: 0, to: 3, rest: 0.2, view: -35, elev: 6, tall: 1.2, mid: 0.88 },
  singleTurnJump: { from: 0, to: 5, rest: 0.2, view: 30, elev: 6, tall: 1.2, mid: 0.88 },
  halfTurn: { from: 0, to: 8, hold: [0, 8], rest: 0, view: 28, elev: 6, tall: 1.05, mid: 0.8, rep: 4 },
  salchowEntry: { from: 0, to: 5.4, rest: 0.2, view: 55, elev: 6, tall: 1.12, mid: 0.82 },
  toeloopEntry: { from: 0, to: 5.6, rest: 0.2, view: 60, elev: 6, tall: 1.12, mid: 0.82 },
  pogo: { from: 0, to: 2, hold: [0, 2], rest: 0, view: -40, elev: 6, tall: 1.1, mid: 0.82 },
  ropeBoth: { from: 0, to: 2, hold: [0, 2], rest: 0, view: -38, elev: 6, tall: 1.36, mid: 0.84, rope: { every: 0.5, under: 0.375 } },
  ropeAlt: { from: 0, to: 2, hold: [0, 2], rest: 0, view: -38, elev: 6, tall: 1.36, mid: 0.84, rope: { every: 0.5, under: 0.4 } },
  trampHalf: { from: 0, to: 5, rest: 0.2, view: 30, elev: 12, tall: 1.46, mid: 0.6, tramp: true },
  trampFull: { from: 0, to: 6, rest: 0.2, view: 30, elev: 12, tall: 1.46, mid: 0.6, tramp: true },
  trampSpin: { from: 0, to: 6, rest: 0.2, view: 30, elev: 12, tall: 1.46, mid: 0.6, tramp: true },
  spinpadSpin: { from: 0, to: 6, rest: 0.2, view: 35, elev: 10, tall: 1.06, mid: 0.8, pad: true },
  spinpadStop: { from: 0, to: 8, rest: 0.2, view: 35, elev: 10, tall: 1.06, mid: 0.8, pad: true },
  legSwingSide: { from: 0, to: 2, hold: [0, 2], rest: 0, view: 14, elev: 6, tall: 1.12, mid: 0.8, side: 'R', bar: { x: 0.289, y: 0.746 } },
  lungeReach: { from: 0, to: 4, hold: [0, 4], rest: 0, view: 62, elev: 6, tall: 1.22, mid: 0.84, ahead: 0.2, side: 'R' },
  trunkTwist: { from: 0, to: 3, hold: [0, 3], rest: 0, view: 10, elev: 7, tall: 1.12, mid: 0.8 },
  sideStep: { from: 0, to: 4, hold: [0, 4], rest: 0, view: 12, elev: 6, tall: 1.12, mid: 0.8 },
  walkBreathe: { from: 0, to: 4.8, hold: [0, 4.8], rest: 0, view: -52, elev: 6, tall: 1.05, mid: 0.8, walk: 0.412 },
};

export function characterFor(poseId) {
  return Object.hasOwn(MOVES, poseId) ? { poseId, file: `${poseId}.json`, ...MOVES[poseId] } : null;
}
export const CHARACTER_POSES = Object.keys(MOVES);

// 지난 시간(초, 실제 박자) → 보여 줄 시각과 바퀴 수. veil = 처음으로 돌아갈 때 살짝 가리는 정도(0~1)
export function characterHead(move, elapsed) {
  const len = move.to - move.from;
  if (move.hold) {
    const [a, b] = move.hold, t = move.from + elapsed;
    return { sec: t < b ? t : a + ((t - a) % (b - a)), cycle: move.rep ? Math.floor(elapsed / move.rep) : 0, veil: 0 };
  }
  const span = len + move.rest, cycle = Math.floor(elapsed / span), x = elapsed - cycle * span;
  const fade = Math.min(0.12, len / 4);
  const veil = Math.max(0, cycle > 0 ? 1 - x / fade : 0, 1 - (span - x) / fade);
  return { sec: move.from + Math.min(x, len), cycle, veil: Math.min(1, veil) };
}
