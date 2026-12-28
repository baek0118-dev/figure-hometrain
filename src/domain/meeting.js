// 디자인 회의 웹의 답 모음 → Claude 에게 보낼 글 한 덩어리. 아이 이름은 넣지 않는다(아이/어른만).
import { CARDS, LEVELS, OTHER } from '../data/decisions.js';
import { FEATURES, FEATURE_MAX } from '../data/meeting.js';
import { decisionText } from './requests.js';

export const WHO = { kid: '아이', admin: '어른' };
const obj = v => (v && typeof v === 'object' && !Array.isArray(v) ? v : {});
const str = v => (typeof v === 'string' ? v : '');

// 저장된 답을 읽을 때 모양이 이상한 것과 없어진 보기를 버린다
export function cleanAnswers(raw) {
  const r = obj(raw), out = { picks: {}, whys: {}, says: {}, feats: [], idea: str(r.idea), last: str(r.last) };
  for (const c of CARDS) {
    const k = obj(r.picks)[c.id], w = obj(r.whys)[c.id], s = str(obj(r.says)[c.id]);
    if ([...c.options, ...OTHER].some(o => o.k === k)) out.picks[c.id] = k;
    if (Array.isArray(w)) out.whys[c.id] = w.filter(x => typeof x === 'string');
    if (s) out.says[c.id] = s;
  }
  if (Array.isArray(r.feats)) out.feats = FEATURES.map(f => f.id).filter(id => r.feats.includes(id)).sort((a, b) => r.feats.indexOf(a) - r.feats.indexOf(b)).slice(0, FEATURE_MAX);
  return out;
}

export const leftCards = a => CARDS.filter(c => !a.picks[c.id]);

export function meetingText(a, { by, today }) {
  const left = leftCards(a), lines = [`[피겨 홈트 디자인 회의] ${today} · ${by === 'kid' ? '아이가 정함' : '어른이 먼저 해 봄'} · 카드 ${CARDS.length}장 중 ${CARDS.length - left.length}장`];
  for (const l of LEVELS) {
    const cs = CARDS.filter(c => c.level === l.id && (a.picks[c.id] || a.says[c.id]?.trim()));
    if (!cs.length) continue;
    lines.push('', `■ ${l.name}`, ...cs.map(c => {
      const choice = [...c.options, ...OTHER].find(o => o.k === a.picks[c.id]) ?? { k: '-', name: '아직 안 정함' };
      return decisionText({ card: c, choice, whys: a.whys[c.id], say: a.says[c.id] }).replaceAll('\n', '\n   ');
    }));
  }
  const feats = a.feats.map((id, i) => `${i + 1}. ${FEATURES.find(f => f.id === id).name}`);
  if (feats.length || a.idea.trim()) lines.push('', '■ 새 기능 (먼저 고른 순서)', ...feats, ...(a.idea.trim() ? [`내 생각: ${a.idea.trim()}`] : []));
  if (a.last.trim()) lines.push('', '■ 완성된 모습을 보고', a.last.trim());
  if (left.length) lines.push('', `아직 안 정한 카드: ${left.map(c => c.q).join(' / ')}`);
  return lines.join('\n');
}
