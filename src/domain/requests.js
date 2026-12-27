// 의견 상자 — 적은 글을 Claude 에게 붙여 넣을 한 덩어리 글로. docs/specs/2026-12-27-requests-inbox-design.md
// 아이 이름은 넣지 않는다(아이/어른만).
import { DESIGN_VIEWS } from '../data/designs.js';

export const REQUEST_MAX = 1000;
export const REQUEST_KINDS = { idea: '만들고 싶은 기능', bug: '불편한 점', design: '디자인 회의' };

const md = at => { const d = new Date(at); return `${d.getMonth() + 1}/${d.getDate()}`; };

const PIN = { like: '좋아요', change: '바꾸고 싶어요' };
// 핀 자리(0~1) → '위 왼쪽' 같은 말. 한쪽이 가운데면 생략.
export function pinPlace(x, y) {
  const third = (v, names) => names[v < 1 / 3 ? 0 : v < 2 / 3 ? 1 : 2];
  return [third(y, ['위', '', '아래']), third(x, ['왼쪽', '', '오른쪽'])].filter(Boolean).join(' ') || '가운데';
}

// 디자인 회의에서 고른 시안·핀·한마디를 한 덩어리 글로. 핀에 k·view 가 없으면 지금 고른 시안·화면.
export function designText({ round, pick, view, pins = [], say = '' }) {
  const lines = [`시안 고르기: ${round.title} → ${pick.k} ${pick.name}`,
    ...pins.map(p => `${PIN[p.v]}: ${p.k ?? pick.k} ${DESIGN_VIEWS[p.view ?? view]} ${pinPlace(p.x, p.y)} — ${p.note?.trim() || '(이유 없음)'}`)];
  if (say.trim()) lines.push(`한마디: ${say.trim()}`);
  return lines.join('\n').slice(0, REQUEST_MAX);
}

export function requestsText(list, { today, version }) {
  const parts = [`[피겨 홈트 앱 의견] ${today} · 앱 판 ${version}`];
  for (const [kind, title] of Object.entries(REQUEST_KINDS)) {
    const items = list.filter(q => q.kind === kind);
    if (!items.length) continue;
    parts.push('', `■ ${title} (${items.length})`,
      ...items.map((q, i) => `${i + 1}. (${md(q.at)} · ${q.by === 'kid' ? '아이' : '어른'}) ${q.text.replaceAll('\n', '\n   ')}`));
  }
  return parts.join('\n');
}
