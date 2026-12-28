// 디자인 회의 웹의 앱 미리보기: 고른 답 전부를 한 화면에 합쳐 그린다. 진짜 앱이 아니라 본보기라 시간·숫자는 지어낸 것.
import { NIGHT, DAY, MID, LOOKS, lookTheme, lookDeco } from '../data/decisions.js';

const COLORS = { A: ['#3182f6', '#6aa9ff'], B: ['#bc3041', '#ff8d98'], C: ['#0b7f86', '#4fc3c9'], D: ['#d99a20', '#f2c14e'], E: ['#23272b', '#f2f0ea'] }; // [낮, 밤]
export const SKATES = [
  { id: 'warm', name: '제자리 걷기', cat: '몸풀기' }, { id: 'rope', name: '줄넘기', cat: '점프' }, { id: 'jump', name: '점프 준비', cat: '점프' },
  { id: 'spin', name: '스핀 자세', cat: '스핀' }, { id: 'leg', name: '한 발로 서기', cat: '균형' }, { id: 'balance', name: '뒤로 다리 들기', cat: '균형' },
];
const MIN = { warm: 6, rope: 4, jump: 5, spin: 7, leg: 5, balance: 5 }; // 합쳐서 32분
const SEC = { play: 30, rest: 20, next: 5 };
export const secondsOf = scene => SEC[scene] ?? 0;
export const newPreview = () => ({ scene: 'today', idx: 0, night: false, all: false, first: '점프', seq: SKATES.map(s => s.id), left: 0, run: false, stars: [] });

export const isNight = (pv, a) => {
  const l = a.picks.light;
  if (l === 'D') return ['play', 'rest', 'next'].includes(pv.scene);
  return l === 'B' || (l !== 'A' && l !== 'E' && pv.night);
};

export function themeOf(pv, a) {
  const night = isNight(pv, a), n = night ? 1 : 0, look = LOOKS[a.picks.look], c = COLORS[a.picks.color], mid = a.picks.light === 'E';
  let t = mid ? MID : night ? NIGHT : DAY;
  if (look) {
    const [bg, ink, accent] = look[n];
    // --pb·--pi·--ax: 바탕과 글자를 뒤집은 판에서 쓰는 색
    t = `${lookTheme(a.picks.look, night)};--pb:${bg};--pi:${ink};--ax:${look[1 - n][2]};--go:${accent}`;
    if (mid) t += `;--bg:color-mix(in srgb, ${bg}, ${ink} 18%);--accent:color-mix(in srgb, ${accent}, ${ink} 35%);--muted:${ink}`;
  } else t += `;--go:${night ? '#f0a35e' : '#191f28'}`;
  if (c) t += `;--accent:${c[n]};--go:${c[n]};--ax:${c[1 - n]}`;
  if (a.picks.color === 'D' && !night) t += ';--on-phase:#191f28;--at:#7a5200'; // 금빛은 밝아서 글자로 쓸 때만 짙게
  return t;
}

export function orderOf(pv, a) {
  const by = id => SKATES.find(s => s.id === id);
  if (a.picks.order === 'B') return pv.seq.map(by);
  if (a.picks.order === 'D') return ['warm', 'spin', 'rope', 'jump', 'leg', 'balance'].map(by);
  if (a.picks.order === 'E') return ['warm', 'balance', 'jump', 'leg', 'rope', 'spin'].map(by);
  if (a.picks.order === 'C') return [SKATES[0], ...SKATES.slice(1).sort((x, y) => (y.cat === pv.first) - (x.cat === pv.first))];
  return SKATES;
}

export function goScene(pv, scene) { pv.scene = scene; pv.left = secondsOf(scene); }

// 미리보기 안에서 '시작'을 누른 뒤의 흐름. 두 동작만 하고 끝난다
export function advance(pv, a) {
  if (pv.scene === 'home' || pv.scene === 'today' || pv.scene === 'finish') { pv.idx = 0; pv.run = true; goScene(pv, 'play'); }
  else if (pv.scene === 'play') goScene(pv, pv.idx === 0 ? 'rest' : 'finish');
  else if (pv.scene === 'rest') { goScene(pv, 'next'); if (a.picks.next === 'A' || a.picks.next === 'E') pv.left = 1; }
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
  D: { play: () => '나는 30초 버틸 수 있어', rest: '나는 지금 숨을 고르는 중', finish: '나는 오늘 끝까지 했다' },
  E: { play: () => '하나, 둘, 쭉!', rest: '후, 내쉬고!', finish: '여기까지, 차렷!' },
};
const toneOf = a => TONE[a.picks.tone] ?? TONE.A;
const btn = (label, act, cls = '') => `<button type="button" class="${cls}" data-pv="${act}">${label}</button>`;
// 단추·목록을 따로 안 골랐으면 분위기(look)가 정한 모양(0)을 쓴다
const shape = (a, id) => ('ABCDE'.includes(a.picks[id] || '-') ? a.picks[id] : LOOKS[a.picks.look] ? '0' : 'A');
const goBtn = (a, label, act = 'go') => btn(label, act, `go go-${shape(a, 'button')}`);
const fig = (d, cls = '') => `<svg class="fig ${cls}" viewBox="0 0 100 100" fill="none" stroke="currentColor" stroke-width="7" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${d}</svg>`;
const head = (x, y) => `<circle cx="${x}" cy="${y}" r="8" fill="currentColor" stroke="none"/>`;
const SPIRAL = `${head(24, 25)}<path d="M33 34L55 44M55 44L52 68L54 90M36 36L14 48M38 36L52 20"/><path class="leg" d="M55 44L90 26"/>`;
const STAND = `${head(50, 16)}<path d="M50 30V58L42 90M50 58L58 90M50 36L34 52M50 36L66 52"/>`;
const LIFT = `${head(46, 16)}<path d="M46 30L48 58L48 92M48 58L70 72M46 36L26 42M46 36L68 36"/>`;
const STAR = '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M12 2.8l2.8 5.9 6.4.8-4.7 4.4 1.2 6.4L12 17.2l-5.7 3.1 1.2-6.4L2.8 9.5l6.4-.8z" stroke="currentColor" stroke-width="1.8" stroke-linejoin="round"/></svg>';
const photo = (pv, a, cls) => `<div class="ph ${cls}"><img src="designs/meeting/${isNight(pv, a) ? 'night' : 'day'}.jpg" alt=""></div>`;
const mmss = s => `0:${String(Math.max(0, s)).padStart(2, '0')}`;
const RINK = (cls, more = '') => `<svg class="rink" viewBox="0 0 200 110" fill="none" aria-hidden="true"><rect x="8" y="8" width="184" height="94" rx="44" stroke="var(--line)" stroke-width="9"/>${cls ? `<rect class="${cls}" x="8" y="8" width="184" height="94" rx="44" pathLength="100" stroke="var(--accent)" stroke-width="9"/>` : ''}${more}</svg>`;
const time = (pv, a) => {
  const t = a.picks.time;
  if (t === 'B') return `<div class="ring"><b data-t>${mmss(pv.left)}</b></div>`;
  if (t === 'D') return `<div class="cells" aria-hidden="true">${Array.from({ length: 10 }, (_, i) => `<i style="--i:${i}"></i>`).join('')}</div><b class="big" data-t>${mmss(pv.left)}</b>`;
  if (t === 'E') return `<div class="lap">${RINK('lapline')}<b data-t>${mmss(pv.left)}</b></div>`;
  return `<div class="num" data-t>${mmss(pv.left)}</div>`;
};
const fill = a => (a.picks.time === 'C' ? '<div class="fill"></div>' : '');
const chip = t => `<span class="chip">${t}</span>`;

function menuBar(a) {
  const tabs = ['오늘', '달력', '기록', '의견'].map((t, i) => `<span class="${i ? '' : 'on'}">${t}</span>`).join('');
  return a.picks.menu === 'E' ? `<details class="menu sheet"><summary>메뉴 열기</summary><div>${tabs}</div></details>` : `<nav class="menu" aria-label="본보기 메뉴">${tabs}</nav>`;
}
const dday = a => (a.feats.includes('dday') ? '<div class="note"><b>12일</b> 뒤 기다리는 날</div>' : '');

const hd = (title, sub = '', more = '') => `<header class="row hd"><div class="grow"><h3>${title}</h3>${sub}</div>${more}</header>`;

function todayBody(pv, a) {
  const p = a.picks, items = orderOf(pv, a), max = { A: 1, B: 3, D: 2 }[p.busy], shown = max && !pv.all ? items.slice(0, max) : items;
  const li = (s, i) => {
    const name = `<b>${s.name}</b>`, sub = `<small>${s.cat}, 30초씩 3번</small>`;
    const text = p.busy === 'E' ? `<details class="grow"><summary>${name}</summary>${sub}<small>무릎을 펴고 앞을 봐요</small></details>` : `<div class="grow">${name}${p.busy === 'A' ? '' : sub}</div>`;
    return `<li style="--m:${MIN[s.id]}">${text}<span class="m">${MIN[s.id]}분</span>${p.order === 'B' && i > 1 ? btn('위로', `up:${s.id}`, 'tiny') : ''}</li>`;
  };
  const board = p.look === 'B' && p.busy !== 'A' ? '<div class="num">32<small>분</small></div>' : '';
  return `${hd('오늘 운동', p.busy === 'A' ? '' : '<p>여섯 가지, 32분쯤</p>', board + (p.friend === 'B' ? photo(pv, a, 'small') : ''))}
    <div class="b">
    ${dday(a)}
    ${a.feats.includes('myset') ? `<div class="row">${chip('내 묶음: 점프 잘되는 날')}${chip('새 묶음 만들기')}</div>` : ''}
    ${p.order === 'C' ? `<div class="row" role="group" aria-label="먼저 할 운동">${['점프', '스핀', '균형'].map(c => `<button type="button" class="seg${pv.first === c ? ' on' : ''}" data-pv="first:${c}" aria-pressed="${pv.first === c}">${c} 먼저</button>`).join('')}</div>` : ''}
    ${p.order === 'D' ? '<p class="say">오늘의 기술은 스핀이에요</p>' : p.order === 'E' ? '<p class="say">선생님이 적어 준 순서예요</p>' : ''}
    ${p.friend === 'A' ? photo(pv, a, 'hero') : ''}
    <ol class="list l-${shape(a, 'list')}${p.busy === 'D' && !pv.all ? ' duo' : ''}${p.busy === 'E' ? ' fold' : ''}">${shown.map(li).join('')}</ol>
    ${shown.length < items.length ? btn(`모두 보기 (${items.length - shown.length}가지 더)`, 'all', 'text') : ''}
    ${p.busy === 'C' ? '<div class="stats"><div><b>4일</b><small>이번 주</small></div><div><b>26초</b><small>한 발 서기</small></div><div><b>82번</b><small>줄넘기</small></div></div>' : ''}
    </div>
    <div class="foot">${goBtn(a, '시작')}</div>`;
}

const HOME = {
  B: ['이번 주', () => `<div class="week">${['월', '화', '수', '목', '금', '토', '일'].map((d, i) => `<div class="${i < 3 ? 'did' : i === 3 ? 'now' : ''}"><small>${d}</small><b>${i < 3 ? '했어요' : i === 3 ? '오늘' : i === 6 ? '쉬는 날' : ''}</b></div>`).join('')}</div><p>오늘은 여섯 가지, 32분쯤이에요.</p>`],
  C: ['연습하는 목표', () => '<div class="card"><b class="big">흔들리지 않고 한 발로 30초</b><div class="bar"><i style="width:66%"></i></div><p>지난번에는 20초 했어요</p></div>'],
  D: ['지난번에 멈춘 자리', () => `<ol class="list trail">${SKATES.map((s, i) => `<li class="${i < 4 ? 'did' : i === 4 ? 'now' : ''}"><b class="grow">${s.name}</b><small>${i < 4 ? '했어요' : i === 4 ? '여기부터' : ''}</small></li>`).join('')}</ol>`, '이어서 하기'],
  E: ['내가 해낸 기록', () => '<div class="recs"><div><b>26초</b><p>한 발로 서기</p></div><div><b>82번</b><p>줄넘기</p></div><div><b>14일</b><p>이번 달에 운동한 날</p></div></div>'],
};
function homeBody(pv, a) {
  const h = HOME[a.picks.home];
  if (!h) return todayBody(pv, a);
  return `${hd(h[0])}<div class="b">${dday(a)}${a.picks.friend === 'A' ? photo(pv, a, 'hero') : ''}${h[1]()}</div><div class="foot">${goBtn(a, h[2] ?? '오늘 운동 시작')}</div>`;
}

// '끝나기 5초 전에 미리 보기'를 고르면 5초 남았을 때 다음 동작이 아래에서 올라온다
const peek = (pv, a, name) => (a.picks.next === 'E' && pv.left <= 5 ? `<div class="peek">곧 <b>${name}</b></div>` : '');
const feet = side => `<svg class="feet" viewBox="0 0 120 100" stroke="currentColor" stroke-width="5" aria-hidden="true">${['왼발', '오른발'].map((f, i) => `<path transform="${i ? 'translate(120 0) scale(-1 1)' : ''}" fill="${side === f || side === '두 발' ? 'var(--accent)' : 'none'}" d="M34 8C18 8 12 28 18 48C21 60 17 68 19 80C21 94 41 94 42 80C43 66 48 56 49 40C50 20 46 8 34 8Z"/>`).join('')}</svg>`;

function playBody(pv, a) {
  const p = a.picks, s = orderOf(pv, a)[pv.idx + 4] ?? SKATES[4], big = 'BCDE'.includes(p.big || '-') ? p.big : 'A';
  const after = orderOf(pv, a)[5].name, side = s.cat === '균형' ? '왼발' : '두 발';
  const tip = '무릎을 펴고 앞을 봐요';
  const extra = [a.feats.includes('duo') ? '이번 차례는 나, 다음은 가족' : '', a.feats.includes('music') ? '내가 고른 음악 나오는 중' : ''].filter(Boolean);
  return `${fill(a)}<div class="play b-${big}">
    ${p.friend === 'D' || p.friend === 'E' ? `<div class="ph stage draw">${fig(SPIRAL)}</div>` : photo(pv, a, 'stage')}
    <div class="info">${big === 'E' ? `<div class="side1">${feet(side)}<b>${side}</b></div>` : ''}<h3>${s.name}</h3><p class="say">${toneOf(a).play(s.name)}</p>
      ${time(pv, a)}
      ${p.busy === 'A' && big !== 'C' ? '' : `<p class="tip">${tip}</p>`}
      ${p.busy === 'C' ? '<div class="stats"><div><b>1/3</b><small>세트</small></div><div><b>26초</b><small>최고 기록</small></div></div>' : ''}
      ${p.busy === 'D' && !pv.idx ? `<p>다음: ${after}</p>` : ''}
      ${extra.map(chip).join('')}
      <div class="row foot">${goBtn(a, '다 했어요')}${btn('어려워요', 'hard', 'text')}</div></div></div>${pv.idx ? '' : peek(pv, a, after)}`;
}

function restBody(pv, a) {
  const r = a.picks.rest, next = orderOf(pv, a)[5];
  const body = r === 'A' ? '<div class="breath"><span>천천히 숨 쉬기</span></div>'
    : r === 'C' ? '<div class="card"><small>피겨 이야기</small><b class="big">악셀은 여섯 점프 중 앞으로 뛰는 하나뿐인 점프예요</b></div>'
      : r === 'D' ? '<div class="ice"><i></i><span>빙판이 다시 깨끗해지는 중</span></div>'
      : r === 'E' ? '<div class="cup"><i></i></div><b class="big">물 한 모금 마셔요</b>'
      : `<div class="card row">${['C', 'D', 'E'].includes(a.picks.friend) ? '' : photo(pv, a, 'small')}<div><small>다음 동작</small><b class="big">${next.name}</b></div></div>`;
  return `${fill(a)}<div class="mid">${a.picks.friend === 'D' ? photo(pv, a, 'hero') : ''}<h3>${toneOf(a).rest}</h3>${body}${time(pv, a)}${a.picks.next === 'D' ? '<p>20초를 다 쉬면 넘어가요</p>' : btn('그만 쉬기', 'go', 'text')}</div>${peek(pv, a, next.name)}`;
}

function nextBody(pv, a) {
  const n = a.picks.next, name = orderOf(pv, a)[5].name;
  return `<div class="mid"><p>다음 동작</p><h3 class="big">${name}</h3>
    ${n === 'A' ? '<p>쉬는 시간이 끝나면 바로 시작해요</p>' : n === 'C' ? goBtn(a, '준비됐어요') : `<div class="num" data-n>${pv.left}</div><p>${n === 'D' ? '충분히 쉬었으니 이제 시작해요' : '숫자가 끝나면 저절로 시작해요'}</p>`}
    ${a.feats.includes('voice') ? chip('“다음”이라고 말해도 넘어가요') : ''}</div>`;
}

function hardBody(pv, a) {
  const h = a.picks.hard;
  const end = `<p>아프면 바로 멈추고 어른에게 말해요</p>${goBtn(a, '이렇게 할래요', 'back')}</div>`;
  if (h === 'D') return `<div class="mid"><h3>세 장으로 나눠 봐요</h3><ol class="steps">${[[STAND, '두 발로 서기'], [LIFT, '한 발 살짝 들기'], [SPIRAL, '뒤로 쭉 뻗기']].map(([d, t]) => `<li>${fig(d)}<b>${t}</b></li>`).join('')}</ol>${end}`;
  if (h === 'E') return `<div class="mid"><h3>천천히 같이 해요</h3>${fig(SPIRAL, 'slow')}<p>다리를 네 박자에 올리고 네 박자에 내려요</p>${end}`;
  const [title, was, now] = h === 'B' ? ['횟수를 줄였어요', '3번 하기', '2번 하기'] : h === 'C' ? ['맨 뒤로 옮겼어요', '지금 하기', '마지막에 하기'] : ['쉬운 동작으로 바꿨어요', '한 발로 서기', '벽 짚고 한 발로 서기'];
  return `<div class="mid"><h3>${title}</h3><div class="card"><small>원래는</small><p>${was}</p><small>이제는</small><b class="big">${now}</b></div>${end}`;
}

function finishBody(pv, a) {
  const f = a.picks.finish;
  const body = f === 'B' ? '<div class="card"><b class="big">오늘 어땠어요?</b><p class="line">한 줄로 적거나 말해요</p></div>'
    : f === 'C' ? '<div class="card"><small>한 발로 서기</small><div class="cmp"><span>지난번</span><i style="width:58%"></i><b>20초</b><span>오늘</span><i class="on" style="width:76%"></i><b>26초</b></div></div>'
      : f === 'D' ? `${RINK('', '<path d="M30 70C60 20 90 95 120 45S170 40 176 62M40 40C70 60 80 25 110 30S150 80 166 78M60 84C75 60 100 70 128 84" stroke="var(--text)" opacity=".45" stroke-width="2.5"/><path d="M26 58C50 90 78 78 92 54S124 22 142 44S132 78 112 66" stroke="var(--accent)" stroke-width="5" stroke-linecap="round"/>')}<p>오늘 새 자국이 하나 생겼어요. 이번 달 14번째예요</p>`
      : f === 'E' ? `<p>어려웠던 동작을 눌러요. 다음에 더 천천히 해요</p><div class="starred">${SKATES.map(s => `<button type="button" data-pv="star:${s.id}" aria-pressed="${pv.stars.includes(s.id)}">${STAR}${s.name}</button>`).join('')}</div>`
      : '<div class="stats"><div><b>32분</b><small>운동한 시간</small></div><div><b>6가지</b><small>해낸 동작</small></div><div><b>14번</b><small>이번 달</small></div></div>';
  return `<div class="mid"><h3 class="big">${toneOf(a).finish}</h3>${body}
    ${a.feats.includes('month') ? '<div class="card"><small>한 발로 서기, 한 달 동안</small><div class="cols"><i style="height:35%"></i><i style="height:50%"></i><i style="height:62%"></i><i style="height:90%"></i></div><p>12초에서 26초로 늘었어요</p></div>' : ''}
    ${goBtn(a, '처음으로', 'home')}</div>`;
}

const BODY = { home: homeBody, today: todayBody, play: playBody, rest: restBody, next: nextBody, hard: hardBody, finish: finishBody };

export function previewHtml(pv, a) {
  const menu = pv.scene === 'home' || pv.scene === 'today', at = { B: 'bottom', C: 'left', D: 'right', E: 'sheet' }[a.picks.menu] ?? 'top', total = secondsOf(pv.scene);
  const look = LOOKS[a.picks.look] ? a.picks.look : '', d = new Date();
  const deco = look === 'E' ? `<div class="side"><b>${d.getMonth() + 1}월<br>${d.getDate()}일</b><span>${{ home: '시작 전', today: '시작 전', finish: '다 했음' }[pv.scene] ?? '하는 중'}</span></div>` : look && look !== 'B' ? lookDeco(look) : '';
  return `<div class="pv m-${at}${look ? ` look look-${look}` : ''}${menu ? ' menued' : ''}" style="${themeOf(pv, a)};--p:${total ? pv.left / total : 1}">${deco}${menu ? menuBar(a) : ''}<div class="body s-${pv.scene}">${BODY[pv.scene](pv, a)}</div></div>`;
}
