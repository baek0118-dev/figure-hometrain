// 도구 모양 계산(그리기와 떼어 둠 — 시험은 tests/character.test.js)
// 줄 모양: 두 손 사이를 도는 U자. 각도 0 = 발밑, 앞에서 뒤로 지나감(앞으로 넘기기)
export function ropePoints(right, left, angle, n = 40) {
  const reach = (right[1] + left[1]) / 2 - 0.012, pts = [];
  for (let i = 0; i <= n; i++) {
    const s = i / n, u = Math.abs(2 * s - 1), bow = Math.pow(1 - Math.pow(u, 3), 1 / 1.7) * reach;
    const wide = 0.05 * Math.sin(Math.PI * Math.min(1, 2 * Math.min(s, 1 - s))) * Math.sign(s - 0.5);
    pts.push([right[0] + (left[0] - right[0]) * s + wide, right[1] + (left[1] - right[1]) * s - Math.cos(angle) * bow, right[2] + (left[2] - right[2]) * s - Math.sin(angle) * bow]);
  }
  return pts;
}
export const ropeAngle = (rope, sec) => 2 * Math.PI * ((sec - rope.under) / rope.every);
// 트램펄린이 눌린 깊이: 발에서 멀어질수록 얕음
export const bedDip = (depth, r, radius) => (r < 0.15 ? depth : r > radius ? 0 : depth * Math.pow((radius - r) / (radius - 0.15), 1.7));
