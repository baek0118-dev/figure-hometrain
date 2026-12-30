// 의견 상자 창 — docs/specs/2026-12-27-requests-inbox-design.md. 메뉴·가족 화면 머리의 '의견' 단추로 연다.
// 가족 연결이 되어 있으면 맞추기 뒤 비공개 저장소 Issue 로 저절로 간다(sync/opinions.js). 안 되면 'Claude에게 보내기'로 공유 창·복사 → 어른이 프로젝트 채팅에 붙여 넣는다(공개 저장소엔 안 감).
import { esc } from '../format.js';
import { icon, backBtn } from '../icons.js';
import { REQUEST_KINDS, REQUEST_MAX, requestsText, designText, pinPlace, decisionText, readDecisions } from '../../domain/requests.js';
import { DESIGN_VIEWS, DESIGN_ROUNDS, designImg } from '../../data/designs.js';
import { LEVELS, CARDS, MOCK_CSS, WHYS, OTHER } from '../../data/decisions.js';

const HINT = { idea: '있으면 좋겠는 기능을 적어 주세요. 예) 음악을 골라서 틀고 싶어요', bug: '어느 화면에서, 무엇을 했더니, 어떻게 됐나요?', design: '한마디: 어디가, 왜 좋은지(바꾸고 싶은지)' };
const EXAMPLES = {
  idea: ['운동 끝나면 오늘 한 동작을 별로 보여 주면 좋겠어요. 얼마나 했는지 한눈에 보고 싶어서요.', '스핀 연습할 때 음악을 골라서 틀고 싶어요.', '쉬는 시간이 몇 초 남았는지 크게 보이면 좋겠어요.'],
  bug: ['운동 중 화면에서 다음 단추가 너무 작아서 잘 안 눌려요.', '기록 화면을 열면 글씨가 겹쳐 보여요.', '쉬는 시간이 끝날 때 소리가 안 나서 다음 동작을 놓쳤어요.'],
  design: ['B 화면의 큰 글씨가 좋아요. 멀리서도 잘 보여서요.', 'A 화면은 색이 너무 어두워요. 조금 밝으면 좋겠어요.', 'C 화면의 다음 급수 표시를 오늘 화면에도 넣어 주세요.'],
  card: ['두 개를 섞고 싶어요. 하나는 모양이 좋고, 하나는 쓰기 쉬워서요.', '이건 좋은데 글씨가 더 컸으면 좋겠어요.', '셋 다 아니에요. 저는 이렇게 하고 싶어요: '],
};
const ASK = '디자인 회의에서 이것도 정하고 싶어요:';
const PIN_COLOR = { like: '#1f9d6b', change: '#e8457a' };
const PIN_LABEL = { like: '좋아요', change: '바꾸고 싶어요' };
const MIC_FAIL = '!키보드의 마이크 단추를 눌러 말해도 돼요';
const CHIP = { new: ['새로 적음', 'bg-surface2'], sent: ['Claude에게 보냄', 'bg-accent text-white'], done: ['반영됨', 'bg-surface2 text-muted'] };
const md = at => { const d = new Date(at); return `${d.getMonth() + 1}/${d.getDate()}`; };

export function mountRequests(el, { repo, today, isAdmin = () => false, version = async () => '', share = navigator.share?.bind(navigator), copy = t => navigator.clipboard ? navigator.clipboard.writeText(t) : Promise.reject(new Error('no clipboard')) }) {
  let open = false, kind = 'idea', msg = '', manual = '', ver = '';
  let warned = null, text = '', say = '', view = 'today', pick = '', mode = 'like', pins = [], rec = null, way = 'cards', cardId = '', choice = '', whys = [], cardSay = '', drafts = {}; // 쓰는 중인 것 — 저장 안 함
  const round = DESIGN_ROUNDS.at(-1);

  const unsent = () => repo.opinions().filter(q => q.status === 'new');
  const stopMic = () => { const r = rec; rec = null; r?.abort(); };
  const close = () => { stopMic(); open = false; el.innerHTML = ''; };
  const box = () => el.querySelector('textarea[data-ref="text"]');
  const draft = () => (inCards() ? cardSay : kind === 'design' ? say : text);
  const me = () => isAdmin() ? 'admin' : 'kid';
  const inCards = () => kind === 'design' && way === 'cards';
  const examples = () => EXAMPLES[inCards() ? 'card' : kind];
  // 카드를 옮겨도 적던 것이 안 사라지게 카드마다 따로 둔다
  const openCard = id => { drafts[cardId] = { choice, whys, cardSay }; cardId = id; ({ choice, whys, cardSay } = drafts[id] ?? { choice: '', whys: [], cardSay: '' }); };
  const setDraft = v => { if (inCards()) cardSay = v; else if (kind === 'design') say = v; else text = v; };
  // 다시 그리기 전에 입력 중인 글을 읽어 둔다 (핀 번호가 바뀌기 전에)
  function read() {
    const a = box();
    if (a) setDraft(a.value);
    el.querySelectorAll?.('input[data-pin]').forEach(i => { pins[i.dataset.pin].note = i.value; });
  }

  function listen() {
    const Speech = globalThis.SpeechRecognition || globalThis.webkitSpeechRecognition;
    if (!Speech) { msg = MIC_FAIL; return; }
    const r = new Speech(), base = draft().trimEnd();
    r.lang = 'ko-KR'; r.interimResults = true;
    r.onresult = e => {
      const a = box();
      if (rec !== r || !a) return;
      const heard = Array.from(e.results, x => x[0].transcript).join('');
      a.value = (base ? `${base} ${heard}` : heard).slice(0, REQUEST_MAX);
      setDraft(a.value);
    };
    r.onerror = e => { if (rec !== r || e.error === 'aborted') return; rec = null; msg = MIC_FAIL; read(); draw(); };
    r.onend = () => { if (rec !== r) return; rec = null; read(); draw(); };
    try { r.start(); rec = r; msg = ''; } catch { msg = MIC_FAIL; }
  }

  function designPanel() {
    const sel = round.options.find(o => o.k === pick);
    const seg = (action, value, on, label) => `<button data-action="${action}" data-value="${value}" aria-pressed="${on}" class="flex-1 h-11 px-4 rounded-xl text-base font-semibold whitespace-nowrap ${on ? 'bg-surface shadow' : 'text-muted'}">${label}</button>`;
    const card = o => `<button data-action="qpick" data-value="${o.k}" aria-pressed="${o.k === pick}" class="min-w-0 p-2 rounded-2xl bg-surface2 flex flex-col items-center gap-1 border-4 ${o.k === pick ? 'border-[color:var(--accent)]' : 'border-transparent'}">
        <img src="${designImg(round, o.k, view)}" alt="${o.k} ${o.name} ${DESIGN_VIEWS[view]}" width="1000" height="692" class="w-full h-auto max-h-[30vh] object-contain">
        <span class="text-base font-bold leading-tight">${o.k} ${o.name}</span><span class="text-sm text-muted leading-tight">${o.desc}</span></button>`;
    const dot = (p, i) => p.k === pick && p.view === view ? `<span class="absolute -translate-x-1/2 -translate-y-1/2 w-7 h-7 rounded-full border-2 border-white text-sm font-bold text-white flex items-center justify-center pointer-events-none" style="left:${p.x * 100}%;top:${p.y * 100}%;background:${PIN_COLOR[p.v]}">${i + 1}</span>` : '';
    const line = (p, i) => `<div class="flex items-center gap-2">
        <span class="shrink-0 w-7 h-7 rounded-full text-sm font-bold text-white flex items-center justify-center" style="background:${PIN_COLOR[p.v]}">${i + 1}</span>
        <div class="flex-1 min-w-0"><div class="text-sm text-muted">${PIN_LABEL[p.v]} · ${p.k} ${DESIGN_VIEWS[p.view]} ${pinPlace(p.x, p.y)}</div>
          <input data-pin="${i}" value="${esc(p.note)}" maxlength="100" placeholder="왜 그런지 한 줄" aria-label="${i + 1}번 핀 이유" class="w-full h-11 px-3 rounded-xl bg-surface2 text-base" style="-webkit-user-select:text;user-select:text"></div>
        <button data-action="qunpin" data-value="${i}" class="shrink-0 h-11 w-11 rounded-xl bg-surface2 flex items-center justify-center" aria-label="${i + 1}번 핀 지우기">${icon('x')}</button>
      </div>`;
    return `
      <div class="flex gap-1 p-1 rounded-2xl bg-surface2">${Object.entries(DESIGN_VIEWS).map(([v, label]) => seg('qview', v, v === view, label)).join('')}</div>
      <div class="grid grid-cols-3 gap-2">${round.options.map(card).join('')}</div>
      ${!sel ? '<div class="text-lg text-muted">마음에 드는 시안을 눌러 골라 주세요</div>' : `
      <div class="flex flex-col gap-3 items-center">
        <div data-action="qpin" class="relative max-w-full cursor-crosshair"><img src="${designImg(round, pick, view)}" alt="${pick} ${sel.name} 크게 보기" width="1000" height="692" class="block w-auto h-auto max-w-full max-h-[60vh] short:max-h-[75vh] rounded-2xl">${pins.map(dot).join('')}</div>
        <div class="self-stretch min-w-0 flex flex-col gap-2">
          <div class="flex gap-1 p-1 rounded-2xl bg-surface2">${Object.entries(PIN_LABEL).map(([v, label]) => seg('qmode', v, v === mode, `<span class="inline-block w-3 h-3 mr-2 rounded-full" style="background:${PIN_COLOR[v]}"></span>${label}`)).join('')}</div>
          <div class="text-base text-muted">그림에서 말하고 싶은 곳을 콕 눌러 주세요</div>
          ${pins.map(line).join('')}
        </div>
      </div>`}`;
  }

  const art = o => `<div class="mk" aria-hidden="true">${o.art}</div>`;

  // 결정 카드 모음: 층마다 카드 넷, 정한 카드에는 고른 그림이 붙는다
  function deckPanel() {
    const got = readDecisions(repo.opinions(), me()), n = CARDS.filter(c => got[c.id]).length, next = CARDS.find(c => !got[c.id]);
    const tile = c => {
      const o = [...c.options, ...OTHER].find(x => x.k === got[c.id]);
      return `<button data-action="qcard" data-value="${c.id}" class="min-w-0 p-3 rounded-2xl text-left flex items-center gap-3 ${o ? 'bg-surface2' : 'border-2 border-line'}">
        <div class="shrink-0 w-24">${o?.art ? art(o) : `<div class="w-full rounded-xl bg-surface2 text-3xl font-bold text-muted flex items-center justify-center" style="aspect-ratio:10/7">${o ? icon('mic') : '?'}</div>`}</div>
        <div class="flex-1 min-w-0"><div class="text-lg font-bold leading-snug" style="word-break:keep-all">${c.q}</div>
          <div class="text-base ${o ? 'text-accent font-semibold' : 'text-muted'}">${o ? o.name : '아직 안 정했어요'}</div></div></button>`;
    };
    return `
      <div class="flex narrow:flex-col items-center narrow:items-stretch gap-3">
        <div class="flex-1 min-w-0"><div class="text-xl font-bold">${next ? '카드를 하나씩 보고 앱을 정해요' : '카드를 모두 정했어요'}</div>
          <div class="text-base text-muted">${CARDS.length}장 중 ${n}장 정했어요. 정답은 없고, 언제든 다시 정할 수 있어요.</div></div>
        ${next ? `<button data-action="qcard" data-value="${next.id}" class="shrink-0 h-14 px-6 rounded-2xl bg-accent text-white text-lg font-bold flex items-center justify-center gap-2">${icon('play')}${n ? '이어서 정하기' : '첫 카드 열기'}</button>` : ''}
      </div>
      <a href="meeting.html" class="min-h-[56px] px-4 py-3 rounded-2xl bg-surface2 text-lg font-semibold flex items-center justify-center gap-2">한 번에 다 정하기: 앱 모습을 보면서 고르기</a>
      ${LEVELS.map((l, i) => { const cs = CARDS.filter(c => c.level === l.id); return `<section class="flex flex-col gap-2">
        <div class="flex items-baseline gap-2 flex-wrap"><h3 class="text-xl font-bold">${i + 1}. ${l.name}</h3><span class="text-base text-muted">${l.desc}</span><span class="ml-auto text-base font-semibold nums">${cs.filter(c => got[c.id]).length} / ${cs.length}</span></div>
        <div class="grid grid-cols-2 narrow:grid-cols-1 gap-2">${cs.map(tile).join('')}</div></section>`; }).join('')}
      <button data-action="qask" class="min-h-[56px] px-4 py-3 rounded-2xl border-2 border-dashed border-line text-lg font-semibold flex items-center justify-center gap-2">${icon('plus')}카드 문제 내기: 내가 정하고 싶은 것</button>`;
  }

  function cardPanel() {
    const c = CARDS.find(x => x.id === cardId), o = c.options.find(x => x.k === choice), lv = LEVELS.findIndex(l => l.id === c.level);
    const mine = CARDS.filter(x => x.level === c.level), before = readDecisions(repo.opinions(), me())[c.id];
    const opt = x => `<button data-action="qchoose" data-value="${x.k}" aria-pressed="${x.k === choice}" class="min-w-0 p-2 rounded-2xl bg-surface2 flex flex-col narrow:flex-row narrow:items-center narrow:text-left gap-2 border-4 ${x.k === choice ? 'border-[color:var(--accent)]' : 'border-transparent'}">
        <div class="w-full narrow:w-1/2 shrink-0">${art(x)}</div>
        <span class="min-w-0 narrow:flex-1 text-lg font-bold leading-tight" style="word-break:keep-all">${x.k}. ${x.name}${x.now ? '<span class="block text-sm font-semibold text-muted">지금 앱이 이래요</span>' : ''}${before === x.k ? '<span class="block text-sm font-semibold text-accent">지난번에 고른 것</span>' : ''}</span></button>`;
    const chip = (action, v, label, on) => `<button data-action="${action}" data-value="${v}" aria-pressed="${on}" class="min-h-[44px] px-4 rounded-xl text-base font-semibold ${on ? 'bg-accent text-white' : 'bg-surface2'}">${label}</button>`;
    const fact = (label, t) => `<div><div class="text-sm font-semibold text-muted">${label}</div><div class="text-lg leading-snug" style="word-break:keep-all">${t}</div></div>`;
    return `
      <div class="flex items-center gap-3"><button data-action="qdeck" class="h-11 px-4 rounded-xl bg-surface2 text-base font-semibold flex items-center gap-2">${icon('back')}카드 모음</button>
        <span class="text-base text-muted">${lv + 1}. ${LEVELS[lv].name}, 카드 ${mine.indexOf(c) + 1} / ${mine.length}</span></div>
      <div><h3 class="text-[26px] narrow:text-2xl short:text-xl font-bold leading-snug" style="word-break:keep-all">${c.q}</h3>
        <p class="mt-1 text-lg short:text-base leading-relaxed text-muted" style="word-break:keep-all">${c.when}</p></div>
      <div class="grid grid-cols-2 narrow:grid-cols-1 gap-2">${c.options.map(opt).join('')}</div>
      ${o ? `<div data-ref="picked" class="flex narrow:flex-col gap-4 items-center narrow:items-stretch p-4 rounded-2xl border border-line">
        <div class="w-1/2 narrow:w-full shrink-0">${art(o)}</div>
        <div class="flex-1 min-w-0 flex flex-col gap-3">${fact('이걸 고르면', o.change)}${fact('좋은 점', o.good)}${fact('아쉬운 점', o.but)}</div></div>
      <div class="flex flex-col gap-2"><div class="text-base font-bold">왜 골랐어요? 안 골라도 되고, 여러 개도 돼요</div>
        <div class="flex flex-wrap gap-2">${WHYS.map((w, i) => chip('qwhy', i, w, whys.includes(w))).join('')}</div></div>` : '<div class="text-lg text-muted">그림을 누르면 크게 보이고, 무엇이 달라지는지 알려 줘요</div>'}
      <div class="flex flex-wrap gap-2">${OTHER.map(x => chip('qchoose', x.k, x.name, x.k === choice)).join('')}</div>`;
  }

  function draw(top = false) {
    const y = top ? 0 : el.querySelector('[data-ref="scroll"]')?.scrollTop;
    const list = repo.opinions().filter(q => q.kind === kind), n = unsent().length;
    const tab = k => `<button data-action="qkind" data-value="${k}" class="flex-1 h-14 short:h-11 rounded-xl text-lg narrow:text-base leading-tight font-semibold ${k === kind ? 'bg-surface shadow' : 'text-muted'}" style="word-break:keep-all">${REQUEST_KINDS[k]}</button>`;
    const row = q => `<div class="flex items-start gap-3 py-3 border-t border-line first:border-t-0">
        <div class="flex-1 min-w-0"><div class="text-sm text-muted nums">${md(q.at)} · ${q.by === 'kid' ? '아이' : '어른'}</div>
          <div class="text-lg leading-snug whitespace-pre-line break-words">${esc(q.text.replace(/^(결정 카드) \[\w+\]/, '$1:'))}</div></div>
        <span class="shrink-0 px-3 py-1 rounded-full text-sm font-semibold whitespace-nowrap ${CHIP[q.status][1]}">${CHIP[q.status][0]}</span>
        ${q.status === 'done' ? '' : `<button data-action="qdone" data-value="${esc(q.id)}" class="shrink-0 h-10 px-3 rounded-xl bg-surface2 text-sm font-semibold whitespace-nowrap">반영됐어요</button>`}
      </div>`;
    const note = msg ? `<div class="text-lg font-semibold ${msg.startsWith('!') ? 'text-[color:var(--prep)]' : 'text-accent'}">${esc(msg.replace(/^!/, ''))}</div>` : '';
    el.innerHTML = `
      <div data-ref="scroll" class="fixed inset-0 z-[60] flex items-start justify-center p-3 pt-6 short:pt-2 overflow-y-auto" style="background:color-mix(in srgb, var(--text) 30%, transparent)">
        <div class="w-[1000px] max-w-full rounded-[28px] bg-surface shadow-2xl p-7 portrait:p-5 short:p-4 flex flex-col gap-4 short:gap-2">
          <div class="flex items-center gap-3">
            ${backBtn('qclose')}
            <div class="flex-1 min-w-0"><div class="text-base short:text-sm font-semibold text-muted">앱을 더 좋게</div>
              <div class="text-[28px] portrait:text-2xl short:text-xl font-bold tracking-tight">의견 상자</div></div>
          </div>
          ${warned !== null && warned === text ? '<div class="text-lg font-semibold text-[color:var(--prep)]">쓴 글이 사라져요. 나갈까? 나가려면 뒤로를 한 번 더 눌러 줘</div>' : ''}
          <div class="flex gap-1 p-1 rounded-2xl bg-surface2">${Object.keys(REQUEST_KINDS).map(tab).join('')}</div>
          ${kind === 'design' ? `<style>${MOCK_CSS}</style><div class="flex gap-1 p-1 rounded-2xl bg-surface2">${[['cards', '결정 카드'], ['full', '화면 통째로 고르기']].map(([v, label]) => `<button data-action="qway" data-value="${v}" aria-pressed="${v === way}" class="flex-1 h-11 rounded-xl text-base font-semibold ${v === way ? 'bg-surface shadow' : 'text-muted'}">${label}</button>`).join('')}</div>` : ''}
          ${inCards() && !msg.startsWith('!') ? note : ''}
          ${kind !== 'design' ? '' : way === 'full' ? designPanel() : cardId ? cardPanel() : deckPanel()}
          ${inCards() && !cardId ? '' : `<div class="flex flex-col landscape:flex-row gap-3">
            <div class="flex-1 min-w-0 flex flex-col gap-3 short:gap-2">
              <div class="flex gap-2 items-stretch">
                <textarea data-ref="text" maxlength="${REQUEST_MAX}" rows="3" placeholder="${inCards() ? '더 하고 싶은 말이 있으면 적거나 말해 주세요' : HINT[kind]}" class="flex-1 min-w-0 short:h-20 p-4 rounded-2xl bg-surface2 text-xl leading-relaxed" style="-webkit-user-select:text;user-select:text">${esc(draft())}</textarea>
                <button data-action="qmic" aria-pressed="${!!rec}" aria-label="${rec ? '듣기 멈추기' : '말로 적기'}" class="shrink-0 w-16 rounded-2xl text-2xl flex flex-col items-center justify-center gap-1 ${rec ? 'bg-accent text-white animate-pulse' : 'bg-surface2'}">${icon('mic')}<span class="text-sm font-semibold">${rec ? '멈추기' : '말하기'}</span></button>
              </div>
              <button data-action="qadd" class="h-14 short:h-11 rounded-2xl text-lg font-bold ${inCards() && choice ? 'bg-accent text-white' : 'bg-surface2'} flex items-center justify-center gap-2">${inCards() ? `${icon('check')}${choice === '?' ? '모르겠다고 남기기' : '이걸로 정하기'}` : `${icon('plus')}적어 두기`}</button>
            </div>
            <div class="landscape:w-[300px] shrink-0 flex flex-col gap-2 p-3 rounded-2xl border border-line">
              <div class="text-base font-bold">이렇게 말해 보세요</div>
              ${examples().map((t, i) => `<button data-action="qex" data-value="${i}" class="min-h-[44px] px-3 py-2 rounded-xl bg-surface2 text-base text-left leading-snug">${t}</button>`).join('')}
              <div class="text-sm text-muted">어디서 · 무엇을 · 왜 를 말하면 Claude가 잘 알아들어요</div>
            </div>
          </div>`}
          ${inCards() && !msg.startsWith('!') ? '' : note}
          ${manual ? `<textarea readonly rows="6" class="w-full p-3 rounded-2xl bg-surface2 text-base" style="-webkit-user-select:text;user-select:text">${esc(manual)}</textarea>` : ''}
          <div class="max-h-[36vh] overflow-y-auto">${list.map(row).join('') || `<div class="text-lg text-muted py-2">아직 적은 ${kind === 'design' ? '디자인 의견' : REQUEST_KINDS[kind]}이 없어요</div>`}</div>
          <button data-action="qsend" ${n ? '' : 'disabled'} class="h-16 short:h-12 rounded-2xl text-xl short:text-lg font-bold bg-accent text-white flex items-center justify-center gap-2 whitespace-nowrap ${n ? '' : 'opacity-40'}">${icon('arrowRight')}Claude에게 보내기 (${n}개)</button>
          <div class="text-base short:text-sm text-muted">적으면 자동으로 모여요(가족 연결이 되어 있을 때). 안 모인 글은 보내기를 눌러 부모님이 Claude 채팅에 붙여 넣어요.</div>
        </div>
      </div>`;
  }

  async function send() {
    const items = unsent();
    if (!items.length) return;
    const text = requestsText(items, { today: today(), version: ver || '?' }); // 기다리면 공유 창이 누른 순간을 잃는다 — 판 번호는 열 때 미리 받아 둠
    manual = '';
    try {
      if (share) await share({ text });
      else if (copy) await copy(text);
      else throw new Error('no way');
      msg = share ? '보냈어요. 채팅에 붙여 넣어 주세요' : '복사했어요. Claude 채팅에 붙여 넣어 주세요';
    } catch (e) {
      if (e?.name === 'AbortError') return; // 공유 창을 닫음 — 보낸 것으로 치지 않는다
      manual = text; msg = '!자동으로 못 보냈어요. 아래 글을 길게 눌러 복사해 주세요';
    }
    if (!manual && !repo.markOpinions(items.map(q => q.id), 'sent').ok) msg = '!보냈는데 표시를 못 바꿨어요';
    if (open) { read(); draw(); }
  }

  // 카드 안에서는 모음으로. 안 보낸 글은 open() 에서 비우므로 한 번 알리고 닫는다
  function back() {
    if (!open) return;
    read(); stopMic();
    if (inCards() && cardId) { openCard(''); msg = ''; draw(true); return; }
    if (text.trim() && warned !== text) { warned = text; draw(true); return; }
    close();
  }

  el.addEventListener('click', e => {
    const b = e.target.closest('[data-action]');
    if (!b || !open || b.disabled) return;
    const { action, value } = b.dataset;
    read();
    const listening = !!rec;
    // 아이패드는 onend 가 늦거나 안 와서 기다리지 않는다. 들은 말은 이미 글 칸에 있다
    stopMic();
    switch (action) {
      case 'qclose': back(); return;
      case 'qkind': kind = value; msg = ''; break;
      case 'qadd': if (inCards()) { draw(decide()); return; } add(); break;
      case 'qway': way = value; msg = ''; break;
      case 'qdeck': openCard(''); msg = ''; draw(true); return;
      case 'qcard': openCard(value); msg = ''; draw(true); return;
      case 'qchoose': choice = value; msg = ''; draw(); el.querySelector('[data-ref="picked"]')?.scrollIntoView?.({ block: 'nearest' }); return; // 큰 그림이 아래에 숨지 않게
      case 'qwhy': { const w = WHYS[value]; whys = whys.includes(w) ? whys.filter(x => x !== w) : [...whys, w]; break; }
      case 'qask': kind = 'idea'; text = `${text.trim() ? `${text.trimEnd()}\n` : ''}${ASK} `; msg = ''; draw(true); return;
      case 'qmic': if (listening) msg = ''; else listen(); break;
      case 'qex': setDraft(draft().trim() ? `${draft().trimEnd()}\n${examples()[value]}` : examples()[value]); break;
      case 'qview': view = value; break;
      case 'qpick': pick = value; msg = ''; break;
      case 'qmode': mode = value; break;
      case 'qpin': {
        const r = b.getBoundingClientRect();
        if (!r.width || !r.height) return;
        const at = v => Math.min(1, Math.max(0, v));
        pins.push({ v: mode, k: pick, view, x: at((e.clientX - r.left) / r.width), y: at((e.clientY - r.top) / r.height), note: '' });
        break;
      }
      case 'qunpin': pins.splice(Number(value), 1); break;
      case 'qdone': repo.markOpinions([value], 'done'); msg = ''; break;
      case 'qsend': draw(); send(); return;
      default: return;
    }
    draw();
  });

  // 카드 한 장 정하기. 정했으면 아직 안 정한 다음 카드로 넘어가고 true
  function decide() {
    const card = CARDS.find(c => c.id === cardId), sel = card && [...card.options, ...OTHER].find(o => o.k === choice);
    if (!sel) { msg = '!그림을 하나 골라 주세요. 잘 모르겠어요를 눌러도 돼요'; return; }
    if (choice === '+' && !cardSay.trim()) { msg = '!어떤 생각인지 한마디만 적거나 말해 주세요'; return; }
    const body = decisionText({ card, choice: sel, whys: sel.art ? whys : [], say: cardSay });
    if (body.length >= REQUEST_MAX) { msg = '!글이 너무 길어요. 조금 줄여 주세요'; return; }
    if (!repo.saveOpinion({ kind, text: body, by: me() }).ok) { msg = '!저장하지 못했어요. 저장 공간이 부족해요'; return; }
    const got = readDecisions(repo.opinions(), me()), at = CARDS.indexOf(card);
    const next = [...CARDS.slice(at + 1), ...CARDS.slice(0, at)].find(c => !got[c.id]);
    choice = ''; whys = []; cardSay = '';
    openCard(next?.id ?? '');
    msg = `정했어요: ${sel.name}.${next ? ' 다음 카드예요' : ' 카드를 모두 정했어요'}`;
    return true;
  }

  function add() {
    let body = text;
    if (kind === 'idea' && body.trim().endsWith(ASK)) { msg = '!무엇을 정하고 싶은지 뒤에 이어서 적어 주세요'; return; }
    if (kind === 'design') {
      const sel = round.options.find(o => o.k === pick);
      if (!sel) { msg = '!시안을 하나 골라 주세요'; return; }
      body = designText({ round, pick: sel, view, pins, say });
      if (body.length >= REQUEST_MAX) { msg = '!글이 너무 길어요. 조금 줄여 주세요'; return; } // 잘린 채 저장하고 지우지 않게
    }
    const r = repo.saveOpinion({ kind, text: body, by: me() });
    msg = r.ok ? '적어 뒀어요' : body.trim() ? '!저장하지 못했어요. 글이 너무 길거나 저장 공간이 부족해요' : '!한 줄만 적어 주세요';
    if (!r.ok) return;
    if (kind === 'design') { say = ''; pick = ''; pins = []; mode = 'like'; view = 'today'; } else text = '';
  }

  return { open: () => { stopMic(); open = true; msg = ''; manual = ''; text = ''; warned = null; draw(); version().then(v => { ver = v; }, () => {}); }, isOpen: () => open, back };
}
