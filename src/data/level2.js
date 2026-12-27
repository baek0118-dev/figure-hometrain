// 2급 단계와 금요일 점프 표 — docs/specs/2026-12-27-level2-curriculum-v2.md. 2단계는 STAGES 에 더한다.
export const LEVEL2_FROM = '2027-01-01';

const r = (id, sets, reps) => ({ id, sets, reps });

export const STAGES = [
  {
    n: 1, name: '바탕', from: '2027-01-01', to: '2027-01-31', goal: '뜨자마자 빨리 모으기',
    fridays: {
      '2027-01-01': [r('J01', 2, 6), r('J03', 2, 5)],
      '2027-01-08': [r('J01', 2, 6), r('J12', 2, 5), r('J03', 2, 5)],
      '2027-01-15': [r('J01', 2, 6), r('J12', 3, 5), r('J03', 2, 6)],
      '2027-01-22': [r('J12', 3, 5), r('J03', 2, 6), r('J05', 2, 5)],
      '2027-01-29': [r('J12', 3, 5), r('J03', 2, 6), r('J04', 2, 5)],
    },
  },
];

// 지금 있는 단계. 날짜만으로는 올라가지 않는다(to 가 지나도 다음 단계를 넣기 전까지 머묾).
export const stageFor = date => (date < LEVEL2_FROM ? null : STAGES[0]);

// 그 금요일의 표. 마지막 표 뒤 금요일은 마지막 것을 반복
export function fridayJumps(date) {
  const table = stageFor(date)?.fridays ?? {};
  const key = Object.keys(table).filter(d => d <= date).at(-1);
  return table[key] ?? [];
}
