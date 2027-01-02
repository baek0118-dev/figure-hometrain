// 공부 화면의 규칙: 글 묶음, 카드 순서, 외운 카드·틀린 문제 표시
import { CLIPS, GUIDES } from '../data/study/guides.js';
import { COMICS } from '../data/study/comics.js';
import { VIDEO_LEVELS } from '../data/study/videos.js';

export const GROUPS = {
  basics: '기초', level2: '2급까지 배우는 기술', ahead: '앞으로 배울 기술', office: '훈련과 몸',
  tests: '급수와 대회', path: '선수 이야기', parents: '부모 이야기',
};
// 자세·훈련 설명이라 코치에게 확인받아야 하는 묶음
export const UNCHECKED = { basics: 1, level2: 1, ahead: 1, office: 1 };

export const clipsOf = key => CLIPS.filter(c => c[9] === key);
export const groupOf = key => GUIDES[key]?.sec ?? clipsOf(key)[0]?.[0];

// 글에 딸린 만화: 이름이 같은 만화 먼저, 없으면 그 글로 이어지는 첫 만화
export const comicOf = key => (Object.hasOwn(COMICS, key) ? key : Object.keys(COMICS).find(k => COMICS[k].g.includes(key)));
export const needsCoach = comic => COMICS[comic].g.some(g => UNCHECKED[groupOf(g)]);

// 급수별 영상마다 붙는 이름. 직접 만든 파일을 이 이름(waltz-1.mp4)으로 올리면 그 영상 대신 나온다
export const clipIdOf = (key, i) => `${key}-${i + 1}`;
export const STUDY_CLIPS = VIDEO_LEVELS.flatMap(l => l.groups.flatMap(g => g.items.flatMap(x => x.v.map(([, from, to, name], i) =>
  ({ id: clipIdOf(x.key, i), level: l.key, name: `${x.t}: ${name}`, from, to })))));

export function nextCards([first, ...rest], known) {
  if (!known) rest.splice(4, 0, first);
  return rest;
}

export function mark(map, id, on) {
  const { [id]: _, ...rest } = map;
  return on ? { ...rest, [id]: 1 } : rest;
}
