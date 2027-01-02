// '영상' 탭의 동작마다 얼음 위에서 따라 하는 캐릭터. 키는 study/videos.js 와 같고, 움직임은 tools/make-skating.mjs 가 만든다.
const SEC = {
  a1: 4.2, a2: 4.3, bauer: 5.8, bcross: 5.9, bieight: 8.8, boeight: 8.8, bracket: 6.47, broll: 5.4, bspin: 7.7, bunny: 4.73, camel: 8.3, ccamel: 10.47,
  change: 8.8, choctow: 11.8, choreo: 10.1, cin: 12.4, combo: 10.47, combo1: 7.7, combo3: 7.5, counter: 7.1, cout: 9.3, csit: 10.57, dd: 6.23, dthree: 8.3,
  duck: 6, eagle: 5.7, edge: 5.6, f1: 4.4, f2: 4.5, fcamel: 8.07, fccombo: 12.57, fcross: 5.9, froll: 5.4, fsit: 8.27, fspin: 7.7, half: 8.4,
  halfloop: 3.3, jumps: 20.7, landing: 3.37, layback: 10.4, lo1: 3, lo2: 3.07, loopchg: 6.77, loopfig: 6.8, lunge: 5.8, lz1: 3.87, lz2: 3.93, mohawk: 7.8,
  rocker: 7.1, s1: 4.27, s2: 4.33, sit: 8.5, spiral: 6, step: 11.9, stop: 7, t1: 5.2, t2: 5.3, three: 6.5, twizzle: 7.93, twofoot: 6,
  waltz: 4.17,
};
const JUMPS = new Set('a1 a2 bunny combo1 combo3 dd f1 f2 fcamel fccombo fsit halfloop jumps lo1 lo2 lz1 lz2 s1 s2 t1 t2 waltz'.split(' ')); // 머리가 잘리지 않게 넓게 담을 동작

export const SKATING_KEYS = Object.keys(SEC);
export function skatingFor(key) {
  if (!Object.hasOwn(SEC, key)) return null;
  const up = JUMPS.has(key);
  return { poseId: `skating-${key}`, file: `../skating/${key}.json`, from: 0, to: SEC[key], rest: 0.6, view: 35, elev: 12, tall: up ? 1.3 : 1.1, mid: up ? 0.92 : 0.72, ice: true };
}
