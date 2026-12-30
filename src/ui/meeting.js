// 디자인 회의 웹: 모든 층의 결정을 한자리에서 끝내고 글 하나로 보낸다. 답은 이 기기에만 저장한다.
import { CARDS, DAY, LEVELS, MOCK_CSS, OTHER, WHYS } from '../data/decisions.js';
import { FEATURES, FEATURE_MAX, SAY_EXAMPLES, SCENES, sceneOf } from '../data/meeting.js';
import { cleanAnswers, leftCards, meetingText, WHO } from '../domain/meeting.js';
import { esc } from './format.js';
import { icon } from './icons.js';
import { advance, goScene, moveUp, newPreview, previewHtml, secondsOf } from './meeting-preview.js';

const $ = s => document.querySelector(s);
const STEPS = [...CARDS.map(c => c.id), 'new', 'done'];
const TABS = [...LEVELS, { id: 'new', name: '새 기능' }, { id: 'done', name: '완성' }];
const keyOf = who => `meeting.${who}`;
const read = who => { try { return JSON.parse(localStorage.getItem(keyOf(who))) ?? {}; } catch { return {}; } };

let msgTimer;
let by = '', a = cleanAnswers({}), step = '', pv = newPreview(), rec = null, recKey = '', msg = '', asking = false, saveFailed = false;

const cardOf = id => CARDS.find(c => c.id === id);
const levelOf = id => cardOf(id)?.level ?? id;
const save = () => { try { localStorage.setItem(keyOf(by), JSON.stringify({ ...a, step })); saveFailed = false; } catch { saveFailed = true; } };
const today = () => new Date().toLocaleDateString('sv-SE');
const getText = k => (k === 'idea' || k === 'last' ? a[k] : a.says[k] ?? '');
const setText = (k, v) => { if (k === 'idea' || k === 'last') a[k] = v; else a.says[k] = v; save(); };

function sayBox(key, label, examples) {
  const on = recKey === key;
  return `<div class="say"><label for="say">${label}</label>
    <textarea id="say" data-say="${key}" rows="3" maxlength="600" placeholder="없으면 비워 둬도 돼요">${esc(getText(key))}</textarea>
    <button type="button" class="soft" data-act="mic" data-v="${key}" aria-pressed="${on}">${icon('mic')}${on ? '다 말했어요' : '말로 하기'}</button>
    <div class="ex"><b>이렇게 말하면 돼요</b>${examples.map(e => `<p>“${e}”</p>`).join('')}</div></div>`;
}

function cardPanel(c) {
  const pick = a.picks[c.id], whys = a.whys[c.id] ?? [];
  return `<h1 tabindex="-1">${c.q}</h1><p class="when">${c.when}</p>
    <div class="opts" role="group" aria-label="보기">${c.options.map(o => `
      <button type="button" class="opt" data-act="pick" data-v="${o.k}" aria-pressed="${pick === o.k}"><span class="k">${o.k}</span>
        <span class="grow"><b>${o.name}</b>${o.now ? '<em>지금 앱</em>' : ''}<span>${o.change}</span>
        ${pick === o.k ? `<span class="gb"><i>좋은 점</i>${o.good}</span><span class="gb"><i>아쉬운 점</i>${o.but}</span>` : ''}</span><span class="mk" aria-hidden="true">${o.art}</span></button>`).join('')}
      <div class="others">${OTHER.map(o => `<button type="button" class="soft" data-act="pick" data-v="${o.k}" aria-pressed="${pick === o.k}">${o.name}</button>`).join('')}</div></div>
    ${pick && pick !== '?' ? `${pick === '+' ? '' : `<div class="whys" role="group" aria-label="고른 이유"><b>왜 골랐어요?</b>${WHYS.map(w => `<button type="button" class="chipb" data-act="why" data-v="${w}" aria-pressed="${whys.includes(w)}">${w}</button>`).join('')}</div>`}
    ${sayBox(c.id, pick === '+' ? '어떤 모습이면 좋겠어요?' : '바꾸고 싶은 점이 있어요?', SAY_EXAMPLES[c.level])}` : ''}`;
}

function newPanel() {
  return `<h1 tabindex="-1">새로 생기면 좋을 기능은?</h1><p class="when">먼저 만들고 싶은 순서대로 ${FEATURE_MAX}개까지 골라요. 누르면 앱 화면에 나타나요.</p>
    <div class="opts" role="group" aria-label="새 기능">${FEATURES.map(f => { const n = a.feats.indexOf(f.id); return `
      <button type="button" class="opt" data-act="feat" data-v="${f.id}" aria-pressed="${n >= 0}"><span class="k">${n >= 0 ? n + 1 : icon('plus')}</span><span class="grow"><b>${f.name}</b><span>${f.desc}</span></span></button>`; }).join('')}</div>
    ${sayBox('idea', '여기 없는 생각도 말해 주세요', SAY_EXAMPLES.new)}`;
}

function donePanel() {
  const left = leftCards(a);
  return `<h1 tabindex="-1">이대로 만들까요?</h1>
    <p class="when">앱 화면의 시작 단추를 눌러 처음부터 끝까지 해 보세요. 마음에 안 드는 곳은 아래에서 눌러 고쳐요.</p>
    ${left.length ? `<div class="warn"><b>아직 ${left.length}개를 안 정했어요</b><button type="button" class="soft" data-act="go" data-v="${left[0].id}">안 정한 것 고르기</button></div>` : ''}
    ${LEVELS.map(l => `<h2>${l.name}</h2><ul class="sum">${CARDS.filter(c => c.level === l.id).map(c => {
    const o = [...c.options, ...OTHER].find(x => x.k === a.picks[c.id]);
    return `<li><button type="button" data-act="go" data-v="${c.id}"><span>${c.q}</span><b class="${o ? '' : 'none'}">${o ? o.name : '아직 안 정했어요'}</b></button></li>`;
  }).join('')}</ul>`).join('')}
    <h2>새 기능</h2><ul class="sum"><li><button type="button" data-act="go" data-v="new"><span>먼저 만들 것</span><b class="${a.feats.length ? '' : 'none'}">${a.feats.map(id => FEATURES.find(f => f.id === id).name).join(', ') || '고르지 않았어요'}</b></button></li></ul>
    ${sayBox('last', '다 보고 나서 하고 싶은 말', SAY_EXAMPLES.done)}
    <p class="when">보내기를 누르면 글 하나가 만들어져요. Claude 채팅에 붙여 넣으면 이 내용으로 앱을 만들어요.</p>
    <details><summary>보낼 글 보기</summary><textarea id="out" readonly rows="10" aria-label="보낼 글">${esc(meetingText(a, { by, today: today() }))}</textarea></details>
    <div class="reset">${asking ? `<b>고른 것을 모두 지울까요? 되돌릴 수 없어요.</b><button type="button" class="soft" data-act="reset">모두 지우기</button><button type="button" class="soft" data-act="keep">그대로 두기</button>` : '<button type="button" class="soft" data-act="ask">처음부터 다시 하기</button>'}</div>`;
}

function startPage() {
  const row = (who, title, desc) => {
    const n = CARDS.length - leftCards(cleanAnswers(read(who))).length;
    return `<button type="button" class="who" data-act="who" data-v="${who}"><b>${title}</b><span>${n ? `이어서 하기, ${CARDS.length}개 중 ${n}개 정했어요` : desc}</span></button>`;
  };
  return `<div class="start"><div><h1 tabindex="-1">우리 앱을 어떻게 만들까?</h1>
    <p>질문 ${CARDS.length}개와 새 기능을 고르면 앱 모습이 바로 바뀌어요. 끝까지 고른 다음 한 번만 보내면 돼요.</p>
    ${row('kid', '내가 정하기', '앱을 쓰는 사람이 골라요')}${row('admin', '어른이 먼저 해 보기', '답은 따로 저장돼요')}
    <p class="when">쉬었다가 이어서 해도 돼요. 정답은 없어요. 앱 모습 속 그림과 숫자는 본보기예요.</p><a href="index.html">운동 앱으로 돌아가기</a></div>
    <img src="designs/meeting/day.jpg" alt="발레 바 옆에서 뒤로 다리를 든 앱 캐릭터"></div>`;
}

const drawPreview = () => {
  const s = $('#screen .body')?.scrollTop ?? 0;
  $('#screen').innerHTML = previewHtml(pv, a);
  $('#screen .body').scrollTop = s;
  $('#scenes').innerHTML = Object.entries(SCENES).map(([id, n]) => `<button type="button" data-act="scene" data-v="${id}" aria-pressed="${pv.scene === id}">${n}</button>`).join('')
    + ('ABDE'.includes(a.picks.light || '-') ? '' : `<button type="button" class="night" data-act="night" aria-pressed="${pv.night}">${pv.night ? '낮으로 보기' : '밤으로 보기'}</button>`);
};

function draw(moved) {
  if (!by) { document.body.className = 'at-start'; $('#app').innerHTML = startPage(); return; }
  document.body.className = '';
  if (!$('#panel')) $('#app').innerHTML = `<header id="top"></header><main><section id="view" aria-label="앱 미리보기"><div id="screen"></div><div id="scenes" role="group" aria-label="볼 장면"></div></section>
    <section id="side" aria-label="질문"><div id="panel"></div><footer id="nav"></footer></section></main><p id="msg" role="status"></p>`;
  const active = document.activeElement?.closest?.('[data-act]'), focus = active && [active.dataset.act, active.dataset.v];
  const lv = levelOf(step), i = STEPS.indexOf(step), c = cardOf(step);
  $('#top').innerHTML = `<button type="button" class="soft" data-act="out" aria-label="처음 화면으로">${icon('back')}</button><nav aria-label="정할 것">${TABS.map(t => {
    const cs = CARDS.filter(x => x.level === t.id), n = cs.filter(x => a.picks[x.id]).length;
    return `<button type="button" data-act="tab" data-v="${t.id}" ${t.id === lv ? 'aria-current="step"' : ''}>${t.name}${cs.length ? `<small>${n}/${cs.length}</small>` : t.id === 'new' && a.feats.length ? `<small>${a.feats.length}개</small>` : ''}</button>`;
  }).join('')}</nav><span class="by">${WHO[by] === '어른' ? '어른이 해 보는 중' : ''}</span>`;
  $('#panel').innerHTML = c ? cardPanel(c) : step === 'new' ? newPanel() : donePanel();
  $('#nav').innerHTML = `<button type="button" class="soft" data-act="go" data-v="${STEPS[i - 1] ?? ''}" ${i ? '' : 'disabled'}>이전</button><span>${c ? `질문 ${i + 1} / ${CARDS.length}` : ''}</span>${step === 'done' ? '<button type="button" class="main" data-act="send">이대로 보내기</button>' : `<button type="button" class="main" data-act="go" data-v="${STEPS[i + 1]}">${step === 'new' ? '완성된 모습 보기' : c && !a.picks[c.id] ? '나중에 정하기' : '다음'}</button>`}`;
  $('#msg').textContent = saveFailed ? '이 기기에 저장하지 못했어요. 창을 닫기 전에 보내 주세요.' : msg;
  clearTimeout(msgTimer); if (msg && !saveFailed) msgTimer = setTimeout(() => { msg = $('#msg').textContent = ''; }, 6000);
  drawPreview();
  if (moved) { $('#side').scrollTop = $('#panel').scrollTop = 0; $('#screen .body').scrollTop = 0; $('#panel h1').focus({ preventScroll: true }); $('#top [aria-current]')?.scrollIntoView({ block: 'nearest', inline: 'center' }); }
  else if (focus) [...document.querySelectorAll('[data-act]')].find(b => b.dataset.act === focus[0] && b.dataset.v === focus[1])?.focus({ preventScroll: true });
}

function go(id) {
  if (!STEPS.includes(id)) return;
  stopMic(); step = id; msg = ''; asking = false; pv.run = false; pv.idx = 0; pv.all = false;
  goScene(pv, sceneOf(id, a.picks[id]) ?? (id === 'done' ? 'home' : 'today'));
  save(); draw(true);
}

function stopMic() { const r = rec; rec = null; recKey = ''; r?.abort(); }

function mic(key) {
  if (rec) { stopMic(); msg = ''; draw(); return; } // 아이패드는 onend 가 늦거나 안 와서 기다리지 않는다
  const SR = window.SpeechRecognition || window.webkitSpeechRecognition, hint = '글 칸을 누르고 키보드의 마이크 단추를 눌러 말해도 돼요';
  if (!SR) { msg = hint; draw(); $('#say').focus(); return; }
  const before = getText(key), r = new SR();
  Object.assign(r, { lang: 'ko-KR', interimResults: true });
  r.onresult = e => {
    if (rec !== r) return;
    setText(key, [before, Array.from(e.results, x => x[0].transcript).join('')].filter(Boolean).join(' ').slice(0, 600));
    const t = $(`[data-say="${key}"]`); if (t) t.value = getText(key);
  };
  r.onerror = e => { if (rec === r && e.error !== 'aborted') msg = hint; };
  r.onend = () => { if (rec === r) { rec = null; recKey = ''; draw(); } };
  try { r.start(); rec = r; recKey = key; msg = '듣고 있어요. 천천히 말해 주세요'; } catch { msg = hint; }
  draw();
}

async function send() {
  const text = meetingText(a, { by, today: today() });
  try {
    if (navigator.share) { await navigator.share({ text }); msg = '보냈어요. 채팅에 붙여 넣어 주세요'; }
    else { await navigator.clipboard.writeText(text); msg = '복사했어요. Claude 채팅에 붙여 넣어 주세요'; }
    draw();
  } catch (e) {
    if (e?.name === 'AbortError') return;
    msg = '저절로 보내지 못했어요. 아래 글을 길게 눌러 복사해 주세요'; draw();
    $('#panel details').open = true; $('#out').focus(); $('#out').select();
  }
}

const ACT = {
  who(v) { by = v; const raw = read(v); a = cleanAnswers(raw); pv = newPreview(); go(STEPS.includes(raw.step) ? raw.step : STEPS[0]); },
  out() { stopMic(); by = ''; msg = ''; draw(); $('#app h1').focus(); },
  tab(v) { const cs = CARDS.filter(c => c.level === v); go(cs.length ? (cs.find(c => !a.picks[c.id]) ?? cs[0]).id : v); },
  go,
  pick(v) { if (a.picks[step] === v) delete a.picks[step]; else a.picks[step] = v; if (rec) stopMic(); goScene(pv, sceneOf(step, a.picks[step])); pv.run = false; pv.all = false; msg = ''; save(); draw(); },
  why(v) { const w = a.whys[step] ?? []; a.whys[step] = w.includes(v) ? w.filter(x => x !== v) : [...w, v]; save(); draw(); },
  feat(v) {
    msg = '';
    if (a.feats.includes(v)) a.feats = a.feats.filter(x => x !== v);
    else if (a.feats.length < FEATURE_MAX) a.feats = [...a.feats, v];
    else msg = `${FEATURE_MAX}개까지 고를 수 있어요. 하나를 다시 눌러 빼 주세요`;
    goScene(pv, FEATURES.find(f => f.id === v).scene); pv.run = false; save(); draw();
  },
  scene(v) { pv.run = false; pv.idx = 0; goScene(pv, v); drawPreview(); $(`#scenes [data-v="${v}"]`).focus({ preventScroll: true }); },
  night() { pv.night = !pv.night; drawPreview(); $('#scenes .night').focus({ preventScroll: true }); },
  mic, send,
  ask() { asking = true; draw(); }, keep() { asking = false; draw(); },
  reset() { a = cleanAnswers({}); pv = newPreview(); go(STEPS[0]); },
};
const PV = {
  star(id) { pv.stars = pv.stars.includes(id) ? pv.stars.filter(x => x !== id) : [...pv.stars, id]; },
  go() { advance(pv, a); }, home() { goScene(pv, 'home'); }, all() { pv.all = true; }, hard() { pv.run = false; goScene(pv, 'hard'); }, back() { goScene(pv, 'play'); pv.run = true; },
  up(id) { moveUp(pv, id); }, first(c) { pv.first = c; },
};

document.addEventListener('click', e => {
  const b = e.target.closest('[data-act],[data-pv]');
  if (!b || b.disabled) return;
  if (b.dataset.act) { ACT[b.dataset.act](b.dataset.v); return; }
  const [act, v] = b.dataset.pv.split(':'), was = pv.scene;
  PV[act](v); drawPreview();
  if (pv.scene !== was) $('#screen .body').scrollTop = 0;
  ($(`#screen [data-pv="${b.dataset.pv}"]`) ?? $('#screen button'))?.focus({ preventScroll: true });
});
document.addEventListener('input', e => { if (e.target.dataset.say) { setText(e.target.dataset.say, e.target.value); const o = $('#out'); if (o) o.value = meetingText(a, { by, today: today() }); } });

// 미리보기 시계: 숫자와 --p 만 바꾼다(다시 그리면 누르던 단추가 사라짐)
setInterval(() => {
  const total = by && !document.hidden ? secondsOf(pv.scene) : 0;
  if (!total || (pv.scene === 'next' && a.picks.next === 'C')) return;
  pv.left -= 1;
  if (pv.left <= 0) { if (pv.run) { advance(pv, a); drawPreview(); return; } pv.left = total; }
  if (pv.left === 5 && a.picks.next === 'E') drawPreview();
  $('.pv').style.setProperty('--p', pv.left / total);
  const t = $('[data-t]'), n = $('[data-n]');
  if (t) t.textContent = `0:${String(pv.left).padStart(2, '0')}`;
  if (n) n.textContent = pv.left;
}, 1000);
document.addEventListener('visibilitychange', () => { if (document.hidden && rec) { stopMic(); draw(); } });
document.head.append(Object.assign(document.createElement('style'), { textContent: `${MOCK_CSS}.opt .mk{${DAY};--rest:#00a77d}` }));
draw();
