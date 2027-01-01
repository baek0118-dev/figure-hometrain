// Web Audio 소리 재생 — 설계 §3.3. iOS: 첫 터치 안에서 AudioContext 생성·resume·무음 버퍼(언락),
// 화면 잠금·앱 전환 뒤엔 'suspended'/'interrupted' → 다음 터치·visibilitychange 에서 다시 resume.

import { CUES } from './cues.js';

const QUIET_FACTOR = 0.6;   // 야간 저소음 (아파트)
const MASTER = 0.9;
const MUSIC = 0.5;           // 음악은 신호음보다 작게
const MUSIC_REST = 0.25;     // 쉬는 동안은 절반
const MUSIC_DUCK = 0.12;     // 신호음이 울리는 동안

export function createAudio({ win = globalThis } = {}) {
  let ctx = null;
  let master = null;
  let music = null;
  let volume = 0.8;
  let quiet = false;
  let resting = false;
  let duckEnd = 0;           // 마지막 신호음이 끝나 음악이 돌아오는 시각
  const log = [];            // 디버그·검증용: 재생한 소리 이름

  const Ctx = win.AudioContext ?? win.webkitAudioContext;

  function applyGain() {
    if (master) master.gain.value = volume * MASTER * (quiet ? QUIET_FACTOR : 1);
  }

  // 반드시 사용자 터치 핸들러 안에서 부른다
  async function unlock() {
    if (!Ctx) return 'unsupported';
    if (!ctx) {
      ctx = new Ctx();
      master = ctx.createGain();
      master.connect(ctx.destination);
      applyGain();
      // 무음 모드에서도 소리 (Safari Audio Session API, 지원할 때만)
      try { if (win.navigator?.audioSession) win.navigator.audioSession.type = 'playback'; } catch { /* 무시 */ }
    }
    try { await ctx.resume(); } catch { /* 무시 */ }
    // iOS 언락: 무음 버퍼 한 번
    const buf = ctx.createBuffer(1, 1, 22050);
    const src = ctx.createBufferSource();
    src.buffer = buf;
    src.connect(ctx.destination);
    src.start(0);
    return ctx.state;
  }

  const musicLevel = () => (resting ? MUSIC_REST : MUSIC);

  const state = () => (ctx ? ctx.state : 'none');
  const needsUnlock = () => !ctx || ctx.state !== 'running';

  function play(name) {
    const notes = CUES[name];
    if (!notes || !ctx || ctx.state !== 'running') return 0;
    const t0 = ctx.currentTime + 0.01;
    for (const nt of notes) {
      const osc = ctx.createOscillator();
      const g = ctx.createGain();
      osc.type = nt.type;
      osc.frequency.value = nt.freq;
      // 부드럽게 켜지고 여운을 남기며 꺼진다 (아주 짧은 소리는 길이에 맞춰 줄인다)
      const attack = Math.min(0.02, nt.dur / 4), release = Math.min(0.15, nt.dur / 2);
      g.gain.setValueAtTime(0, t0 + nt.at);
      g.gain.linearRampToValueAtTime(nt.gain, t0 + nt.at + attack);
      g.gain.setValueAtTime(nt.gain, t0 + nt.at + nt.dur - release);
      g.gain.linearRampToValueAtTime(0, t0 + nt.at + nt.dur);
      osc.connect(g).connect(master);
      osc.start(t0 + nt.at);
      osc.stop(t0 + nt.at + nt.dur + 0.02);
    }
    if (music) {
      duckEnd = t0 + Math.max(...notes.map(nt => nt.at + nt.dur)) + 0.1;
      music.gain.cancelScheduledValues(t0);
      music.gain.setTargetAtTime(MUSIC_DUCK, t0, 0.03);
      music.gain.setTargetAtTime(musicLevel(), duckEnd, 0.2);
    }
    log.push(name);
    if (log.length > 200) log.shift();
    return notes.length;
  }

  // 음악 <audio> 를 신호음과 같은 볼륨·저소음 길로. 한 요소는 한 번만 이을 수 있다
  function attach(el) {
    if (!ctx || music) return;
    music = ctx.createGain();
    music.gain.value = musicLevel();
    ctx.createMediaElementSource(el).connect(music).connect(master);
  }

  // 쉬는 동안 음악을 부드럽게 줄인다. 신호음이 울리는 중이면 끝난 뒤에
  function setRest(on) {
    if (resting === on) return;
    resting = on;
    if (!music) return;
    const at = Math.max(ctx.currentTime, duckEnd);
    music.gain.cancelScheduledValues(at);
    music.gain.setTargetAtTime(musicLevel(), at, 0.4);
  }

  function setVolume(v) { volume = Math.max(0, Math.min(1, v)); applyGain(); }
  function setQuiet(q) { quiet = !!q; applyGain(); }
  const gain = () => (master ? master.gain.value : null);

  return { unlock, state, needsUnlock, play, attach, setRest, setVolume, setQuiet, gain, log };
}
