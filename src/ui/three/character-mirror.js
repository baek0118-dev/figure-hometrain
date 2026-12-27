// 캐릭터 움직임 숫자를 좌우로 뒤집음: '반대쪽'을 할 때 실제로 반대 발·반대 팔로 보이게.
// 몸만 바꾸고 신발 끈 색(오른발 주황·왼발 초록)은 그대로라 어느 발인지 헷갈리지 않는다.
// 숫자 한 줄 = 골반 자리 3 + 마디 회전(x y z w) × MAIN + 작은 값 EXTRA. character.js 와 순서가 같아야 한다(시험이 지킴).
export const MAIN = ['pel', 'chest', 'head', 'clavR', 'upR', 'foR', 'haR', 'clavL', 'upL', 'foL', 'haL', 'thR', 'snR', 'ftR', 'thL', 'snL', 'ftL'];
export const EXTRA = ['toeR', 'toeL', 'fingR', 'fingL', 'wRx', 'wRz', 'wLx', 'wLz', 'bux', 'buz'];
export const SKIRT = { nu: 48, nv: 9 };
const CH = 3 + MAIN.length * 4 + EXTRA.length;

const decode = s => { const b = atob(s), u = new Uint8Array(b.length); for (let i = 0; i < u.length; i++) u[i] = b.charCodeAt(i); return new Int16Array(u.buffer); };
const encode = v => { const u = new Uint8Array(v.buffer, v.byteOffset, v.byteLength); let s = ''; for (let i = 0; i < u.length; i += 8192) s += String.fromCharCode(...u.subarray(i, i + 8192)); return btoa(s); };
const other = name => name.replace(/[RL](?=[xz]?$)/, c => (c === 'R' ? 'L' : 'R'));
const FROM_MAIN = MAIN.map(m => MAIN.indexOf(/[RL]$/.test(m) ? other(m) : m));
const FROM_EXTRA = EXTRA.map(e => EXTRA.indexOf(/^(toe|fing|w)/.test(e) ? other(e) : e));

export function mirrorMotion(move) {
  const a = decode(move.a), o = new Int16Array(a.length);
  for (let f = 0; f < a.length; f += CH) {
    o[f] = -a[f]; o[f + 1] = a[f + 1]; o[f + 2] = a[f + 2];
    FROM_MAIN.forEach((from, i) => {
      const d = f + 3 + i * 4, s = f + 3 + from * 4;
      o[d] = a[s]; o[d + 1] = -a[s + 1]; o[d + 2] = -a[s + 2]; o[d + 3] = a[s + 3];
    });
    const base = f + 3 + MAIN.length * 4;
    FROM_EXTRA.forEach((from, i) => { o[base + i] = EXTRA[i].endsWith('z') ? -a[base + from] : a[base + from]; });
  }
  const out = { ...move, a: encode(o), gaze: [[0, 0]] };
  if (move.sk) {
    const { nu, nv } = SKIRT, k = decode(move.sk), m = new Int16Array(k.length);
    for (let r = 0; r < k.length; r += nu * 3) for (let i = 0; i < nu; i++) {
      const d = r + i * 3, s = r + ((nu - i) % nu) * 3;
      m[d] = -k[s]; m[d + 1] = k[s + 1]; m[d + 2] = k[s + 2];
    }
    if (k.length % (nu * nv * 3)) throw new Error('치마 숫자 길이가 안 맞음');
    out.sk = encode(m);
  }
  return out;
}
