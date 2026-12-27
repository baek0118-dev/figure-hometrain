// 마일리지 쿠폰 — 계획 docs/plans/2026-12-27-coupons-plan.md 3
// 누적 시간·점수(mileage.js)는 줄지 않고, '쓸 수 있는 점수'만 ok 답의 cost 만큼 줄어든다.
export function wallet({ points = 0, requests = {}, answers = {} }) {
  const byDate = (a, b) => (a.date ?? '').localeCompare(b.date ?? '') || a.id.localeCompare(b.id);
  const doneList = Object.values(answers).filter(a => a.ok).map(a => ({ ...a, date: requests[a.id]?.date })).sort(byDate);
  const pendingList = Object.values(requests).filter(r => !r.cancelled && !answers[r.id]).sort(byDate);
  const sum = list => list.reduce((t, x) => t + x.cost, 0);
  const used = sum(doneList);
  return { available: Math.max(0, points - used), waiting: sum(pendingList), used, balance: points - used, pendingList, doneList };
}

// 앞으로 더 모을 점수. 이미 쓴 점수보다 누적이 줄었으면(빙상 시간을 고침) 그만큼도 더한다
export const missing = (w, gift) => Math.max(0, gift.cost - (w.balance - w.waiting));
export const canRequest = (w, gift) => !gift.off && missing(w, gift) === 0;
