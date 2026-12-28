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

// 결정 카드 한 장 → 의견 한 건. 첫 줄을 readDecisions 가 다시 읽으니 두 곳을 함께 고친다. docs/specs/2026-12-28-design-cards-design.md
export function decisionText({ card, choice, whys = [], say = '' }) {
  const lines = [`결정 카드 [${card.id}] ${card.q} → ${choice.k} ${choice.name}`];
  if (whys.length) lines.push(`이유: ${whys.join(', ')}`);
  if (say.trim()) lines.push(`한마디: ${say.trim()}`);
  return lines.join('\n').slice(0, REQUEST_MAX);
}
// 최신 먼저인 의견 목록에서 카드마다 마지막으로 정한 답 { 카드번호: 보기 글자 }. 아이와 어른은 따로 센다.
export function readDecisions(opinions, by) {
  const out = {};
  for (const q of opinions) {
    const m = q.kind === 'design' && q.by === by && q.text.split('\n')[0].match(/^결정 카드 \[(\w+)\] .* → (\S) /);
    if (m) out[m[1]] ??= m[2];
  }
  return out;
}

export function requestsText(list, { today, version }) {
  const parts = [`[피겨 홈트 앱 의견] ${today} · 앱 판 ${version}`];
  for (const [kind, title] of Object.entries(REQUEST_KINDS)) {
    const items = list.filter(q => q.kind === kind);
    if (!items.length) continue;
    const again = items.some((q, i) => /^결정 카드 \[\w+\]/.test(q.text) && items.slice(0, i).some(p => p.by === q.by && p.text.split(']')[0] === q.text.split(']')[0]));
    parts.push('', `■ ${title} (${items.length})${again ? ' — 같은 카드가 여러 번이면 위쪽이 최신' : ''}`,
      ...items.map((q, i) => `${i + 1}. (${md(q.at)} · ${q.by === 'kid' ? '아이' : '어른'}) ${q.text.replaceAll('\n', '\n   ')}`));
  }
  return parts.join('\n');
}
