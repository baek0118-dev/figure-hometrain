// 말로 넘기기: "다음"이라고 말하면 다음 단추를 누른 것과 같다. 기본은 꺼짐이고 부모님이 설정에서 켠다.
// 들은 글과 소리는 저장하지 않는다. 기기 안 인식이 되면 그것을 쓰고, 안 되면 브라우저가 애플·구글 서버로 소리를 보낼 수 있다.

const SETTLE_MS = 500;    // "다음 주에"처럼 이어지는 말이면 누르지 않게 잠깐 기다림
const RETRY_MS = 400;
const MAX_FAILS = 5;      // 인터넷이 끊긴 채 끝없이 다시 켜지 않게
const FATAL = ['not-allowed', 'service-not-allowed', 'audio-capture', 'language-not-supported'];

// 마지막 말이 "다음"일 때만
export const heardNext = text => /(^|\s)다음(으로|\s?동작|이요|요)?$/.test(String(text ?? '').replace(/[.,!?~]/g, '').trim());

export function createVoice({ win = globalThis } = {}) {
  const Rec = win.SpeechRecognition ?? win.webkitSpeechRecognition;
  let rec = null, onNext = null, settle = null, retry = null, fails = 0, session = null;
  let local = false;
  // 누르는 순간 바로 켤 수 있게(사파리) 미리 알아 둔다
  try { Rec?.available?.({ langs: ['ko-KR'], processLocally: true }).then(v => { local = v === 'available'; }, () => {}); } catch { /* 없는 기기 */ }

  function make() {
    const r = new Rec();
    r.lang = 'ko-KR'; r.continuous = true; r.interimResults = true;
    if (local) r.processLocally = true;
    return r;
  }
  // 아이폰·아이패드는 소리 재생 전용 상태에서 마이크를 못 쓴다
  function mic(on) {
    const s = win.navigator?.audioSession;
    if (!s) return;
    try {
      if (on) { session ??= s.type; s.type = 'play-and-record'; }
      else if (session) { s.type = session; session = null; }
    } catch { /* 무시 */ }
  }
  const drop = () => { clearTimeout(settle); clearTimeout(retry); const r = rec; rec = null; try { r?.abort(); } catch { /* 이미 끝남 */ } };

  function listen() {
    drop();
    if (!onNext || win.document?.hidden) return;
    const r = rec = make();
    r.onresult = e => {
      if (rec !== r) return;
      fails = 0;
      clearTimeout(settle);
      const last = e.results[e.results.length - 1];
      if (!heardNext(last?.[0]?.transcript)) return;
      settle = setTimeout(() => { const go = onNext; listen(); go?.(); }, last.isFinal ? 0 : SETTLE_MS); // 새로 들어 같은 말로 두 번 넘기지 않음
    };
    r.onerror = e => { if (rec !== r) return; if (FATAL.includes(e.error)) stop(); else if (e.error !== 'no-speech') fails++; };
    r.onend = () => { if (rec === r && onNext && fails < MAX_FAILS) retry = setTimeout(listen, RETRY_MS); };
    try { r.start(); } catch { rec = null; }
  }
  const onVisible = () => listen(); // 화면을 떠나면 마이크를 끄고, 돌아오면 다시 켬

  function start(fn) {
    if (!Rec) return;
    stop();
    onNext = fn; fails = 0;
    win.document?.addEventListener('visibilitychange', onVisible);
    mic(true);
    listen();
  }
  function stop() {
    onNext = null;
    win.document?.removeEventListener('visibilitychange', onVisible);
    drop();
    mic(false);
  }
  // 설정에서 켤 때 마이크 허락을 먼저 받는다 → 'ok' | 'denied' | 'failed'
  function ask() {
    return new Promise(resolve => {
      const r = make();
      let over = false;
      const end = v => { if (over) return; over = true; clearTimeout(t); mic(false); try { r.abort(); } catch { /* 이미 끝남 */ } resolve(v); };
      const t = setTimeout(() => end('failed'), 20000);
      r.onaudiostart = () => end('ok');
      r.onerror = e => end(/not-allowed/.test(e.error) ? 'denied' : 'failed');
      r.onend = () => end('failed');
      mic(true);
      try { r.start(); } catch { end('failed'); }
    });
  }
  return { supported: !!Rec, isLocal: () => local, start, stop, ask };
}
