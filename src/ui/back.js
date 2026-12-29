// 한 칸씩 나가기: 화면의 뒤로 단추와 기기 뒤로가기가 같은 규칙을 쓴다 (설계서 4절)
export function createBack({ layers, atRoot, leave, history }) {
  // 새로고침해도 쌓은 칸은 남는다
  let pushed = !!history.state?.yuhaBack;
  let ignoring = false;
  const top = () => layers.find((l) => l.isOpen());

  const goBack = () => {
    const layer = top();
    if (layer) layer.back();
    else if (!atRoot()) leave();
  };

  // 바깥이 아닌 동안 기록을 딱 한 칸 둔다. 바깥에서는 걷어서 다음 뒤로가기가 앱을 나가게
  const sync = () => {
    if (ignoring) return;
    const outside = !top() && atRoot();
    if (!outside && !pushed) {
      history.pushState({ yuhaBack: true }, '');
      pushed = true;
    } else if (outside && pushed) {
      pushed = false;
      ignoring = true;
      history.back();
    }
  };

  const onPop = (e) => {
    if (ignoring) ignoring = false;
    else if (e.state?.yuhaBack) pushed = true; // 앞으로 가기
    else {
      pushed = false;
      goBack();
    }
    sync();
  };

  return { goBack, sync, onPop };
}

// 메뉴·가족에서 들어온 화면만 온 곳을 기억한다
export const cameFrom = (prev) => (prev === 'menu' || prev === 'family' ? prev : null);

export function parentOf(screen, { from, home, admin } = {}) {
  if (screen === 'start' || screen === 'family') return null;
  if (screen === 'menu') return admin ? 'family' : null;
  if (screen === 'player') return home;
  return from === 'menu' || (from === 'family' && admin) ? from : home;
}
