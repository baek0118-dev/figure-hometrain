// 누르면 목록이 바로 당겨져 두 번째 누름이 다음 줄에 닿는다 — 이어진 누름은 버린다
export function tapGuard(now = () => Date.now(), ms = 600) {
  let last = -Infinity;
  return () => {
    const ok = now() - last >= ms;
    if (ok) last = now();
    return ok;
  };
}
