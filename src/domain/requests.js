// 의견 상자 — 적은 글을 Claude 에게 붙여 넣을 한 덩어리 글로. docs/specs/2026-12-27-requests-inbox-design.md
// 아이 이름은 넣지 않는다(아이/어른만).
export const REQUEST_MAX = 1000;
export const REQUEST_KINDS = { idea: '만들고 싶은 기능', bug: '불편한 점' };

const md = at => { const d = new Date(at); return `${d.getMonth() + 1}/${d.getDate()}`; };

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
