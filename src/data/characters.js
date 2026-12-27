// 발레형 캐릭터가 보여 줄 동작 목록(계획 docs/plans/2026-12-27-character-in-app-plan.md). 관절 검사를 통과한 동작만 넣는다.
// from·to = 한 바퀴로 보여 줄 구간(초), hold = 버티기·시간 동작에서 되풀이할 구간(초, 처음과 끝 자세가 같음), rest = 바퀴 사이 멈춤(초)
// view = 처음 보는 방향(도, 0 앞·+ 캐릭터 왼쪽), tall·mid = 화면에 담을 높이
const MOVES = {
  march: { from: 0, to: 2, hold: [0, 2], rest: 0, view: -50, tall: 1.05, mid: 0.8 },
  armCircle: { from: 0, to: 134 / 60, hold: [0, 134 / 60], rest: 0, view: -40, tall: 1.12, mid: 0.86 },
  singleLeg: { from: 0, to: 6.9, hold: [3, 6.9], rest: 0, view: 30, tall: 1.05, mid: 0.8 },
  squatJump: { from: 0, to: 2.35, rest: 0.15, view: -60, tall: 1.2, mid: 0.93 },
  waltzJump: { from: 0, to: 4.3, rest: 0.4, view: -35, tall: 1.02, mid: 0.8 },
  landing: { from: 0, to: 292 / 60, hold: [112 / 60, 292 / 60], rest: 0, view: 62, tall: 1.08, mid: 0.84 },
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
    return { sec: t < b ? t : a + ((t - a) % (b - a)), cycle: 0, veil: 0 };
  }
  const span = len + move.rest, cycle = Math.floor(elapsed / span), x = elapsed - cycle * span;
  const fade = Math.min(0.12, len / 4);
  const veil = Math.max(0, cycle > 0 ? 1 - x / fade : 0, 1 - (span - x) / fade);
  return { sec: move.from + Math.min(x, len), cycle, veil: Math.min(1, veil) };
}
