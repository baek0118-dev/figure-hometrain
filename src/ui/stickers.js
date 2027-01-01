// 아이가 고르는 그림 — 스티커 판과 도장 자리(달력·한 주·축하 줄)가 같이 쓴다. 번호가 저장되니 순서를 바꾸지 않는다.
import { stampPick } from '../domain/sticker.js';
import { icon } from './icons.js';

const sticker = body => `<svg viewBox="0 0 48 48" class="w-full h-full" aria-hidden="true"><circle cx="24" cy="24" r="22" fill="#fff" stroke="#8fa9b8" stroke-width="2"/>${body}</svg>`;
export const STICKERS = [
  ['별', sticker('<path d="M24 9l4.4 9.4 10.1 1.3-7.4 7 1.9 10.1-9-5-9 5 1.9-10.1-7.4-7 10.1-1.3z" fill="#f5b301"/>')],
  ['스케이트', sticker('<path d="M15 11h10v11l11 4v7H15z" fill="#7a4fd0"/><path d="M19 33v5M31 33v5M12 38h25q3 0 3-4" fill="none" stroke="#34495a" stroke-width="3" stroke-linecap="round"/>')],
  ['눈송이', sticker('<path d="M24 9v30M11 16.5l26 15M11 31.5l26-15M20 11l4 4 4-4M20 37l4-4 4 4" fill="none" stroke="#1688c9" stroke-width="3" stroke-linecap="round"/>')],
  ['하트', sticker('<path d="M24 37C13 29 10 24 10 19a7 7 0 0 1 14-2 7 7 0 0 1 14 2c0 5-3 10-14 18z" fill="#e8508a"/>')],
  ['왕관', sticker('<path d="M11 18l7 6 6-12 6 12 7-6-3 17H14z" fill="#f5b301"/><path d="M14 39h20" fill="none" stroke="#34495a" stroke-width="3" stroke-linecap="round" stroke-linejoin="round"/>')],
  ['달', sticker('<path d="M28 10a14 14 0 1 0 10 22 12 12 0 0 1-10-22z" fill="#34495a"/>')],
  ['산', sticker('<path d="M8 36l12-22 6 10 4-5 10 17z" fill="#1688c9"/><path d="M20 14l-5 9 4-2 3 3 3-3z" fill="#a9d8f0"/>')],
  ['음표', sticker('<path d="M19 33V14l17-4v19" fill="none" stroke="#7a4fd0" stroke-width="3" stroke-linecap="round" stroke-linejoin="round"/><ellipse cx="15" cy="34" rx="5" ry="4" fill="#7a4fd0"/><ellipse cx="32" cy="30" rx="5" ry="4" fill="#7a4fd0"/>')],
  ['꽃', sticker('<g fill="#e8508a"><circle cx="24" cy="14" r="6"/><circle cx="33.5" cy="21" r="6"/><circle cx="30" cy="32" r="6"/><circle cx="18" cy="32" r="6"/><circle cx="14.5" cy="21" r="6"/></g><circle cx="24" cy="24" r="5" fill="#f5b301"/>')],
  ['회전', sticker('<path d="M24 24a3 3 0 0 1 5 3c-1 5-11 5-11-3 0-10 17-11 18 1 1 14-23 19-26 2C8 15 20 7 33 12" fill="none" stroke="#1688c9" stroke-width="3" stroke-linecap="round" stroke-linejoin="round"/>')],
  ['나무', sticker('<path d="M24 8l9 12h-4l8 11H11l8-11h-4z" fill="#2e8b66"/><path d="M24 31v8" fill="none" stroke="#34495a" stroke-width="3" stroke-linecap="round" stroke-linejoin="round"/>')],
  ['장갑', sticker('<path d="M17 33V18a8 8 0 0 1 16 0v5c2-4 7-3 6 1l-6 9z" fill="#d9483b"/><path d="M17 38h16" fill="none" stroke="#34495a" stroke-width="5" stroke-linecap="round"/>')],
  ['리본', sticker('<path d="M22 21C15 13 9 13 9 17v9c0 4 6 4 13-3zM26 21c7-8 13-8 13-4v9c0 4-6 4-13-3z" fill="#e8508a"/><path d="M22 25l-6 12M26 25l6 12" fill="none" stroke="#e8508a" stroke-width="4" stroke-linecap="round"/><circle cx="24" cy="22" r="4" fill="#7a4fd0"/>')],
  ['무지개', sticker('<g fill="none" stroke-width="4"><path d="M9 33a15 15 0 0 1 30 0" stroke="#d9483b"/><path d="M13 33a11 11 0 0 1 22 0" stroke="#f5b301"/><path d="M17 33a7 7 0 0 1 14 0" stroke="#1688c9"/></g><g fill="#a9d8f0"><circle cx="11" cy="33" r="4"/><circle cx="17" cy="33" r="4"/><circle cx="31" cy="33" r="4"/><circle cx="37" cy="33" r="4"/></g>')],
  ['고양이', sticker('<path d="M12 11l8 5h8l8-5v15a12 11 0 0 1-24 0z" fill="#f5b301"/><g fill="#34495a"><circle cx="19" cy="24" r="2"/><circle cx="29" cy="24" r="2"/></g><path d="M20 30q2 2 4-1 2 3 4 1M7 26l5 1M7 32l5-2M41 26l-5 1M41 32l-5-2" fill="none" stroke="#34495a" stroke-width="2" stroke-linecap="round"/>')],
  ['토끼', sticker('<g fill="#e8508a"><ellipse cx="18" cy="15" rx="4" ry="9"/><ellipse cx="30" cy="15" rx="4" ry="9"/><circle cx="24" cy="29" r="11"/></g><g fill="#fff"><ellipse cx="18" cy="15" rx="1.5" ry="6"/><ellipse cx="30" cy="15" rx="1.5" ry="6"/></g><g fill="#34495a"><circle cx="20" cy="27" r="2"/><circle cx="28" cy="27" r="2"/></g><path d="M21 32q3 3 6 0" fill="none" stroke="#34495a" stroke-width="2" stroke-linecap="round"/>')],
  ['나비', sticker('<g fill="#7a4fd0"><ellipse cx="16" cy="19" rx="8" ry="7"/><ellipse cx="32" cy="19" rx="8" ry="7"/></g><g fill="#e8508a"><ellipse cx="18" cy="31" rx="6" ry="5"/><ellipse cx="30" cy="31" rx="6" ry="5"/></g><path d="M24 17v19M24 17l-4-7M24 17l4-7" fill="none" stroke="#34495a" stroke-width="3" stroke-linecap="round"/>')],
  ['딸기', sticker('<path d="M24 39C15 34 11 26 12 20c1-4 8-5 12-3 4-2 11-1 12 3 1 6-3 14-12 19z" fill="#d9483b"/><path d="M24 18l-8-4 6-1 2-4 2 4 6 1z" fill="#2e8b66" stroke="#2e8b66" stroke-width="2" stroke-linejoin="round"/><g fill="#fff"><circle cx="18" cy="24" r="1.3"/><circle cx="24" cy="26" r="1.3"/><circle cx="30" cy="24" r="1.3"/><circle cx="21" cy="31" r="1.3"/><circle cx="27" cy="31" r="1.3"/></g>')],
  ['눈사람', sticker('<g fill="#a9d8f0"><circle cx="24" cy="31" r="10"/><circle cx="24" cy="18" r="7"/></g><path d="M18 24h12M29 24v6" fill="none" stroke="#d9483b" stroke-width="3" stroke-linecap="round"/><path d="M19 7h10v5h3v2H16v-2h3z" fill="#34495a"/><g fill="#34495a"><circle cx="21.5" cy="18" r="1.3"/><circle cx="26.5" cy="18" r="1.3"/><circle cx="24" cy="31" r="1.5"/><circle cx="24" cy="36" r="1.5"/></g>')],
  ['컵케이크', sticker('<path d="M14 27h20l-3 12H17z" fill="#1688c9"/><path d="M12 27a5 5 0 0 1 3-9 9 9 0 0 1 18 0 5 5 0 0 1 3 9z" fill="#e8508a"/><circle cx="24" cy="10" r="3" fill="#d9483b"/><path d="M21 30l1 6M27 30l-1 6" stroke="#fff" stroke-width="2" stroke-linecap="round"/>')],
  ['펭귄', sticker('<ellipse cx="24" cy="24" rx="12" ry="15" fill="#34495a"/><path d="M24 17c-3-4-8-1-8 4 0 3 1 4 1 7 0 6 3 9 7 9s7-3 7-9c0-3 1-4 1-7 0-5-5-8-8-4z" fill="#fff"/><g fill="#34495a"><circle cx="20.5" cy="21" r="1.7"/><circle cx="27.5" cy="21" r="1.7"/></g><path d="M21 24h6l-3 4zM16 39h6M26 39h6" fill="#f5b301" stroke="#f5b301" stroke-width="2.5" stroke-linecap="round" stroke-linejoin="round"/>')],
];

// 그날 도장 그림: 고른 것이 없으면 메달
export function stampMark(sessions, date) {
  const v = stampPick(sessions, date);
  return v == null ? icon('medal') : `<span class="inline-block w-[1.2em] h-[1.2em] shrink-0" role="img" aria-label="${STICKERS[v][0]} 도장">${STICKERS[v][1]}</span>`;
}
