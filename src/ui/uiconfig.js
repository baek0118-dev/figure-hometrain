// 화면 값·작은 판단 — 설계 메모 2026-10-12-app-flow-ui-design.md.
// 써 보면서 자주 바꿀 값(크기·시간)은 모두 여기 UI 에 모은다(사용자 2026-10-12: "테스트 페이지로 여러 번 써 본 뒤 계속 바뀔 듯").
import { BASE_FACTOR, SLOW_FACTOR } from '../domain/pose3d.js';

export const UI = {
  // lineFont = 조심할 점 한 줄(화면에서 가장 큰 글자). 숫자는 그보다 작되 2m 에서 읽히게 64px 이상
  wide: { nextH: 120, lineFont: 84, bigFont: 68, repFont: 64 },  // 가로(아이패드) px
  tall: { nextH: 120, lineFont: 76, bigFont: 64, repFont: 64 },  // 세로(휴대폰) px
  short: { nextH: 64, lineFont: 66, bigFont: 64, repFont: 64 },  // 휴대폰 가로(낮은 가로 화면) px
};

// 인형 재생 시간 배수(1 = 실제 박자). 준비·휴식에는 천천히 보여 주고, 운동 중에는 실제 박자로 같이 센다. 🐢 는 언제나 1/4.
export function motionFactor({ kind, slow }) {
  if (slow) return SLOW_FACTOR;
  return kind === 'work' ? 1 : BASE_FACTOR;
}

// 횟수 동작: 인형 한 바퀴 = 1회. 목표에서 멈춘다.
export function repDisplay({ count, target }) {
  const n = Math.min(count, target);
  return { text: `${n} / ${target}`, done: n >= target };
}

// 운동 화면의 세 모습: 운동 / 쉬어요 / 곧 시작해요(쉬기 마지막 5초, 첫 준비, 반대쪽 바꾸기)
export const READY_SEC = 5;
export function phaseOf({ kind }, remainingSec) {
  if (kind === 'work') return 'work';
  return kind === 'rest' && remainingSec > READY_SEC ? 'rest' : 'soon';
}
