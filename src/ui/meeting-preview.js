// 디자인 회의 웹의 앱 미리보기: 고른 답 전부를 한 화면에 합쳐 그린다. 진짜 앱이 아니라 본보기라 시간·숫자는 지어낸 것.
import { NIGHT, DAY } from '../data/decisions.js';

const COLORS = { A: ['#3182f6', '#6aa9ff'], B: ['#6d4bd8', '#b39dff'], C: ['#0b7f86', '#4fc3c9'] }; // [낮, 밤]
export const SKATES = [
  { id: 'warm', name: '제자리 걷기', cat: '몸풀기' }, { id: 'rope', name: '줄넘기', cat: '점프' }, { id: 'jump', name: '점프 준비', cat: '점프' },
  { id: 'spin', name: '스핀 자세', cat: '스핀' }, { id: 'leg', name: '한 발로 서기', cat: '균형' }, { id: 'balance', name: '뒤로 다리 들기', cat: '균형' },
];
const SEC = { play: 30, rest: 20, next: 5 };
export const secondsOf = scene => SEC[scene] ?? 0;
export const newPreview = () => ({ scene: 'today', idx: 0, night: false, all: false, first: '점프', seq: SKATES.map(s => s.id), left: 0, run: false });

export const isNight = (pv, a) => a.picks.light === 'B' || (a.picks.light === 'C' || !['A', 'B'].includes(a.picks.light)) && pv.night;

export function themeOf(pv, a) {
  const night = isNight(pv, a), c = COLORS[a.picks.color]?.[night ? 1 : 0];
  return `${night ? NIGHT : DAY}${c ? `;--accent:${c};--go:${c}` : `;--go:${night ? '#f0a35e' : '#191f28'}`}`;
}

export function orderOf(pv, a) {
  const by = id => SKATES.find(s => s.id === id);
  if (a.picks.order === 'B') return pv.seq.map(by);
  if (a.picks.order === 'C') return [SKATES[0], ...SKATES.slice(1).sort((x, y) => (y.cat === pv.first) - (x.cat === pv.first))];
  return SKATES;
}

export function goScene(pv, scene) { pv.scene = scene; pv.left = secondsOf(scene); }

// 미리보기 안에서 '시작'을 누른 뒤의 흐름. 두 동작만 하고 끝난다
export function advance(pv, a) {
  if (pv.scene === 'home' || pv.scene === 'today' || pv.scene === 'finish') { pv.idx = 0; pv.run = true; goScene(pv, 'play'); }
  else if (pv.scene === 'play') goScene(pv, pv.idx === 0 ? 'rest' : 'finish');
  else if (pv.scene === 'rest') { goScene(pv, 'next'); if (a.picks.next === 'A') pv.left = 1; }
  else { if (pv.scene === 'next') pv.idx = 1; goScene(pv, 'play'); }
  if (pv.scene === 'finish') pv.run = false;
}

export function moveUp(pv, id) {
  const i = pv.seq.indexOf(id);
  if (i > 1) [pv.seq[i - 1], pv.seq[i]] = [pv.seq[i], pv.seq[i - 1]]; // 0번 몸풀기는 언제나 맨 처음
}

const TONE = {
  A: { play: n => `${n} 30초`, rest: '20초 쉬기', finish: '운동 끝' },
  B: { play: () => '배에 힘을 주고 30초 버텨 볼게요', rest: '숨을 고르며 20초 쉬어요', finish: '오늘 운동을 끝까지 했어요' },
  C: { play: () => '이번엔 30초야 같이 해 보자', rest: '잘했어 20초만 쉬자', finish: '우리 끝까지 해냈다' },
};
const toneOf = a => TONE[a.picks.tone] ?? TONE.A;
const btn = (label, act, cls = '') => `<button type="button" class="${cls}" data-pv="${act}">${label}</button>`;
const goBtn = (a, label, act = 'go') => btn(label, act, `go go-${a.picks.button === 'B' || a.picks.button === 'C' ? a.picks.button : 'A'}`);
const photo = (pv, a, cls) => `<div class="ph ${cls}"><img src="designs/meeting/${isNight(pv, a) ? 'night' : 'day'}.jpg" alt=""></div>`;
const mmss = s => `0:${String(Math.max(0, s)).padStart(2, '0')}`;
const time = (pv, a) => (a.picks.time === 'B' ? `<div class="ring"><b data-t>${mmss(pv.left)}</b></div>` : `<div class="num" data-t>${mmss(pv.left)}</div>`);
const fill = a => (a.picks.time === 'C' ? '<div class="fill"></div>' : '');
const chip = t => `<span class="chip">${t}</span>`;

function menuBar(pv) {
  return `<nav class="menu" aria-label="본보기 메뉴">${['오늘', '달력', '기록', '의견'].map((t, i) => `<span class="${i ? '' : 'on'}">${t}</span>`).join('')}</nav>`;
}
const dday = a => (a.feats.includes('dday') ? '<div class="note"><b>12일</b> 뒤 기다리는 날</div>' : '');

function todayBody(pv, a) {
  const p = a.picks, items = orderOf(pv, a), few = p.busy === 'A' && !pv.all, shown = few ? items.slice(0, 1) : p.busy === 'B' && !pv.all ? items.slice(0, 3) : items;
  const kind = p.list === 'B' || p.list === 'C' ? p.list : 'A';
  const li = (s, i) => `<li><div class="grow"><b>${s.name}</b>${p.busy === 'A' ? '' : `<small>${s.cat}, 30초씩 3번</small>`}</div>${p.order === 'B' && i > 1 ? btn('위로', `up:${s.id}`, 'tiny') : ''}</li>`;
  return `
    <header class="row"><div class="grow"><h3>오늘 운동</h3>${p.busy === 'A' ? '' : '<p>여섯 가지, 32분쯤</p>'}</div>${p.friend === 'B' ? photo(pv, a, 'small') : ''}</header>
    ${dday(a)}
    ${a.feats.includes('myset') ? `<div class="row">${chip('내 묶음: 점프 잘되는 날')}${chip('새 묶음 만들기')}</div>` : ''}
    ${p.order === 'C' ? `<div class="row" role="group" aria-label="먼저 할 운동">${['점프', '스핀', '균형'].map(c => `<button type="button" class="seg${pv.first === c ? ' on' : ''}" data-pv="first:${c}" aria-pressed="${pv.first === c}">${c} 먼저</button>`).join('')}</div>` : ''}
    ${p.friend === 'A' ? photo(pv, a, 'hero') : ''}
    <ol class="list l-${kind}">${shown.map(li).join('')}</ol>
    ${shown.length < items.length ? btn(`모두 보기 (${items.length - shown.length}가지 더)`, 'all', 'text') : ''}
    ${p.busy === 'C' ? '<div class="stats"><div><b>4일</b><small>이번 주</small></div><div><b>26초</b><small>한 발 서기</small></div><div><b>82번</b><small>줄넘기</small></div></div>' : ''}
    <div class="foot">${goBtn(a, '시작')}</div>`;
}

function homeBody(pv, a) {
  const h = a.picks.home;
  if (h !== 'B' && h !== 'C') return todayBody(pv, a);
  const body = h === 'B'
    ? `<h3>이번 주</h3><div class="week">${['월', '화', '수', '목', '금', '토', '일'].map((d, i) => `<div class="${i < 3 ? 'did' : i === 3 ? 'now' : ''}"><small>${d}</small><b>${i < 3 ? '했어요' : i === 3 ? '오늘' : i === 6 ? '쉬는 날' : ''}</b></div>`).join('')}</div><p>오늘은 여섯 가지, 32분쯤이에요.</p>`
    : '<h3>지금 연습하는 목표</h3><div class="card"><b class="big">흔들리지 않고 한 발로 30초</b><div class="bar"><i style="width:66%"></i></div><p>지난번에는 20초 했어요</p></div>';
  return `${dday(a)}${a.picks.friend === 'A' ? photo(pv, a, 'hero') : ''}${body}<div class="foot">${goBtn(a, '오늘 운동 시작')}</div>`;
}

function playBody(pv, a) {
  const p = a.picks, s = orderOf(pv, a)[pv.idx + 4] ?? SKATES[4], big = p.big === 'B' || p.big === 'C' ? p.big : 'A';
  const tip = '무릎을 펴고 앞을 봐요';
  const extra = [a.feats.includes('duo') ? '이번 차례는 나, 다음은 가족' : '', a.feats.includes('music') ? '내가 고른 음악 나오는 중' : ''].filter(Boolean);
  return `${fill(a)}<div class="play b-${big}">
    ${photo(pv, a, 'stage')}
    <div class="info"><h3>${s.name}</h3><p class="say">${toneOf(a).play(s.name)}</p>
      ${time(pv, a)}
      ${p.busy === 'A' && big !== 'C' ? '' : `<p class="tip">${tip}</p>`}
      ${p.busy === 'C' ? '<div class="stats"><div><b>1/3</b><small>세트</small></div><div><b>26초</b><small>최고 기록</small></div></div>' : ''}
      ${extra.map(chip).join('')}
      <div class="row foot">${goBtn(a, '다 했어요')}${btn('어려워요', 'hard', 'text')}</div></div></div>`;
}

function restBody(pv, a) {
  const r = a.picks.rest, next = orderOf(pv, a)[5];
  const body = r === 'A' ? '<div class="breath"><span>천천히 숨 쉬기</span></div>'
    : r === 'C' ? '<div class="card"><small>피겨 이야기</small><b class="big">악셀은 여섯 점프 중 앞으로 뛰는 하나뿐인 점프예요</b></div>'
      : `<div class="card row">${photo(pv, a, 'small')}<div><small>다음 동작</small><b class="big">${next.name}</b></div></div>`;
  return `${fill(a)}<div class="mid"><h3>${toneOf(a).rest}</h3>${body}${time(pv, a)}${btn('그만 쉬기', 'go', 'text')}</div>`;
}

function nextBody(pv, a) {
  const n = a.picks.next, name = orderOf(pv, a)[5].name;
  return `<div class="mid"><p>다음 동작</p><h3 class="big">${name}</h3>
    ${n === 'A' ? '<p>쉬는 시간이 끝나면 바로 시작해요</p>' : n === 'C' ? goBtn(a, '준비됐어요') : `<div class="num" data-n>${pv.left}</div><p>숫자가 끝나면 저절로 시작해요</p>`}
    ${a.feats.includes('voice') ? chip('“다음”이라고 말해도 넘어가요') : ''}</div>`;
}

function hardBody(pv, a) {
  const h = a.picks.hard;
  const [title, was, now] = h === 'B' ? ['횟수를 줄였어요', '3번 하기', '2번 하기'] : h === 'C' ? ['맨 뒤로 옮겼어요', '지금 하기', '마지막에 하기'] : ['쉬운 동작으로 바꿨어요', '한 발로 서기', '벽 짚고 한 발로 서기'];
  return `<div class="mid"><h3>${title}</h3><div class="card"><small>원래는</small><p>${was}</p><small>이제는</small><b class="big">${now}</b></div>
    <p>아프면 바로 멈추고 어른에게 말해요</p>${goBtn(a, '이렇게 할래요', 'back')}</div>`;
}

function finishBody(pv, a) {
  const f = a.picks.finish;
  const body = f === 'B' ? '<div class="card"><b class="big">오늘 어땠어요?</b><p class="line">한 줄로 적거나 말해요</p></div>'
    : f === 'C' ? '<div class="card"><small>한 발로 서기</small><div class="cmp"><span>지난번</span><i style="width:58%"></i><b>20초</b><span>오늘</span><i class="on" style="width:76%"></i><b>26초</b></div></div>'
      : '<div class="stats"><div><b>32분</b><small>운동한 시간</small></div><div><b>6가지</b><small>해낸 동작</small></div><div><b>14번</b><small>이번 달</small></div></div>';
  return `<div class="mid"><h3 class="big">${toneOf(a).finish}</h3>${body}
    ${a.feats.includes('month') ? '<div class="card"><small>한 발로 서기, 한 달 동안</small><div class="cols"><i style="height:35%"></i><i style="height:50%"></i><i style="height:62%"></i><i style="height:90%"></i></div><p>12초에서 26초로 늘었어요</p></div>' : ''}
    ${goBtn(a, '처음으로', 'home')}</div>`;
}

const BODY = { home: homeBody, today: todayBody, play: playBody, rest: restBody, next: nextBody, hard: hardBody, finish: finishBody };

export function previewHtml(pv, a) {
  const menu = pv.scene === 'home' || pv.scene === 'today', at = { B: 'bottom', C: 'left' }[a.picks.menu] ?? 'top', total = secondsOf(pv.scene);
  return `<div class="pv m-${at}" style="${themeOf(pv, a)};--p:${total ? pv.left / total : 1}">${menu ? menuBar(pv) : ''}<div class="body s-${pv.scene}">${BODY[pv.scene](pv, a)}</div></div>`;
}
