// 의견 상자 창 — docs/specs/2026-12-27-requests-inbox-design.md. 메뉴·가족 화면 머리의 '의견' 단추로 연다.
// 적은 글은 이 기기에만 두고, 'Claude에게 보내기'로 공유 창·복사 → 어른이 프로젝트 채팅에 붙여 넣는다(공개 저장소엔 안 감).
import { esc } from '../format.js';
import { icon } from '../icons.js';
import { REQUEST_KINDS, REQUEST_MAX, requestsText, designText, pinPlace } from '../../domain/requests.js';
import { DESIGN_VIEWS, DESIGN_ROUNDS, designImg } from '../../data/designs.js';

const HINT = { idea: '있으면 좋겠는 기능을 적어 주세요. 예) 음악을 골라서 틀고 싶어요', bug: '어느 화면에서, 무엇을 했더니, 어떻게 됐나요?', design: '한마디: 어디가, 왜 좋은지(바꾸고 싶은지)' };
const EXAMPLES = {
  idea: ['운동 끝나면 오늘 한 동작을 별로 보여 주면 좋겠어요. 얼마나 했는지 한눈에 보고 싶어서요.', '스핀 연습할 때 음악을 골라서 틀고 싶어요.', '쉬는 시간이 몇 초 남았는지 크게 보이면 좋겠어요.'],
  bug: ['운동 중 화면에서 다음 단추가 너무 작아서 잘 안 눌려요.', '기록 화면을 열면 글씨가 겹쳐 보여요.', '쉬는 시간이 끝날 때 소리가 안 나서 다음 동작을 놓쳤어요.'],
  design: ['B 화면의 큰 글씨가 좋아요. 멀리서도 잘 보여서요.', 'A 화면은 색이 너무 어두워요. 조금 밝으면 좋겠어요.', 'C 화면의 다음 급수 표시를 오늘 화면에도 넣어 주세요.'],
};
const PIN_COLOR = { like: '#1f9d6b', change: '#e8457a' };
const PIN_LABEL = { like: '좋아요', change: '바꾸고 싶어요' };
const MIC_FAIL = '!키보드의 마이크 단추를 눌러 말해도 돼요';
const CHIP = { new: ['새로 적음', 'bg-surface2'], sent: ['Claude에게 보냄', 'bg-accent text-white'], done: ['반영됨', 'bg-surface2 text-muted'] };
const md = at => { const d = new Date(at); return `${d.getMonth() + 1}/${d.getDate()}`; };

export function mountRequests(el, { repo, today, isAdmin = () => false, version = async () => '', share = navigator.share?.bind(navigator), copy = t => navigator.clipboard ? navigator.clipboard.writeText(t) : Promise.reject(new Error('no clipboard')) }) {
  let open = false, kind = 'idea', msg = '', manual = '', ver = '';
  let shown = kind, text = '', say = '', view = 'today', pick = '', mode = 'like', pins = [], rec = null; // 쓰는 중인 것 — 저장 안 함
  const round = DESIGN_ROUNDS.at(-1);

  const unsent = () => repo.opinions().filter(q => q.status === 'new');
  const stopMic = () => { const r = rec; rec = null; r?.abort(); };
  const close = () => { stopMic(); open = false; el.innerHTML = ''; };
  const box = () => el.querySelector('textarea[data-ref="text"]');
  const draft = () => (kind === 'design' ? say : text);
  const setDraft = v => { if (kind === 'design') say = v; else text = v; };
  // 다시 그리기 전에 입력 중인 글을 읽어 둔다 (핀 번호가 바뀌기 전에)
  function read() {
    const a = box();
    if (a) { if (shown === 'design') say = a.value; else text = a.value; }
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

  function draw() {
    const y = el.querySelector('[data-ref="scroll"]')?.scrollTop;
    const list = repo.opinions().filter(q => q.kind === kind), n = unsent().length;
    const tab = k => `<button data-action="qkind" data-value="${k}" class="flex-1 h-14 short:h-11 rounded-xl text-lg font-semibold ${k === kind ? 'bg-surface shadow' : 'text-muted'}">${REQUEST_KINDS[k]}</button>`;
    const row = q => `<div class="flex items-start gap-3 py-3 border-t border-line first:border-t-0">
        <div class="flex-1 min-w-0"><div class="text-sm text-muted nums">${md(q.at)} · ${q.by === 'kid' ? '아이' : '어른'}</div>
          <div class="text-lg leading-snug whitespace-pre-line break-words">${esc(q.text)}</div></div>
        <span class="shrink-0 px-3 py-1 rounded-full text-sm font-semibold whitespace-nowrap ${CHIP[q.status][1]}">${CHIP[q.status][0]}</span>
        ${q.status === 'done' ? '' : `<button data-action="qdone" data-value="${esc(q.id)}" class="shrink-0 h-10 px-3 rounded-xl bg-surface2 text-sm font-semibold whitespace-nowrap">반영됐어요</button>`}
      </div>`;
    shown = kind;
    el.innerHTML = `
      <div data-ref="scroll" class="fixed inset-0 z-[60] flex items-start justify-center p-3 pt-6 short:pt-2 overflow-y-auto" style="background:color-mix(in srgb, var(--text) 30%, transparent)">
        <div class="w-[1000px] max-w-full rounded-[28px] bg-surface shadow-2xl p-7 portrait:p-5 short:p-4 flex flex-col gap-4 short:gap-2">
          <div class="flex items-center gap-3">
            <div class="flex-1 min-w-0"><div class="text-base short:text-sm font-semibold text-muted">앱을 더 좋게</div>
              <div class="text-[28px] portrait:text-2xl short:text-xl font-bold tracking-tight">의견 상자</div></div>
            <button data-action="qclose" class="h-12 w-12 short:h-10 short:w-10 shrink-0 rounded-xl bg-surface2 text-xl flex items-center justify-center" aria-label="닫기">${icon('x')}</button>
          </div>
          <div class="flex gap-1 p-1 rounded-2xl bg-surface2">${Object.keys(REQUEST_KINDS).map(tab).join('')}</div>
          ${kind === 'design' ? designPanel() : ''}
          <div class="flex flex-col landscape:flex-row gap-3">
            <div class="flex-1 min-w-0 flex flex-col gap-3 short:gap-2">
              <div class="flex gap-2 items-stretch">
                <textarea data-ref="text" maxlength="${REQUEST_MAX}" rows="3" placeholder="${HINT[kind]}" class="flex-1 min-w-0 short:h-20 p-4 rounded-2xl bg-surface2 text-xl leading-relaxed" style="-webkit-user-select:text;user-select:text">${esc(draft())}</textarea>
                <button data-action="qmic" aria-pressed="${!!rec}" aria-label="${rec ? '듣기 멈추기' : '말로 적기'}" class="shrink-0 w-16 rounded-2xl text-2xl flex flex-col items-center justify-center gap-1 ${rec ? 'bg-accent text-white animate-pulse' : 'bg-surface2'}">${icon('mic')}<span class="text-sm font-semibold">${rec ? '듣는 중' : '말하기'}</span></button>
              </div>
              <button data-action="qadd" class="h-14 short:h-11 rounded-2xl text-lg font-bold bg-surface2 flex items-center justify-center gap-2">${icon('plus')}적어 두기</button>
            </div>
            <div class="landscape:w-[300px] shrink-0 flex flex-col gap-2 p-3 rounded-2xl border border-line">
              <div class="text-base font-bold">이렇게 말해 보세요</div>
              ${EXAMPLES[kind].map((t, i) => `<button data-action="qex" data-value="${i}" class="min-h-[44px] px-3 py-2 rounded-xl bg-surface2 text-base text-left leading-snug">${t}</button>`).join('')}
              <div class="text-sm text-muted">어디서 · 무엇을 · 왜 를 말하면 Claude가 잘 알아들어요</div>
            </div>
          </div>
          ${msg ? `<div class="text-lg font-semibold ${msg.startsWith('!') ? 'text-[color:var(--prep)]' : 'text-accent'}">${esc(msg.replace(/^!/, ''))}</div>` : ''}
          ${manual ? `<textarea readonly rows="6" class="w-full p-3 rounded-2xl bg-surface2 text-base" style="-webkit-user-select:text;user-select:text">${esc(manual)}</textarea>` : ''}
          <div class="max-h-[36vh] overflow-y-auto">${list.map(row).join('') || `<div class="text-lg text-muted py-2">아직 적은 ${kind === 'design' ? '디자인 의견' : REQUEST_KINDS[kind]}이 없어요</div>`}</div>
          <button data-action="qsend" ${n ? '' : 'disabled'} class="h-16 short:h-12 rounded-2xl text-xl short:text-lg font-bold bg-accent text-white flex items-center justify-center gap-2 whitespace-nowrap ${n ? '' : 'opacity-40'}">${icon('arrowRight')}Claude에게 보내기 (${n}개)</button>
          <div class="text-base short:text-sm text-muted">보내기를 누르면 적은 글이 모여요. 부모님이 Claude 채팅에 붙여 넣으면 앱이 고쳐져요.</div>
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

  el.addEventListener('click', e => {
    const b = e.target.closest('[data-action]');
    if (!b || !open || b.disabled) return;
    const { action, value } = b.dataset;
    read();
    const listening = rec;
    if (action === 'qmic' && listening) { listening.stop(); return; } // onend 가 다시 그린다
    stopMic();
    switch (action) {
      case 'qclose': close(); return;
      case 'qkind': kind = value; msg = ''; break;
      case 'qadd': add(); break;
      case 'qmic': listen(); break;
      case 'qex': setDraft(draft().trim() ? `${draft().trimEnd()}\n${EXAMPLES[kind][value]}` : EXAMPLES[kind][value]); break;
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

  function add() {
    let body = text;
    if (kind === 'design') {
      const sel = round.options.find(o => o.k === pick);
      if (!sel) { msg = '!시안을 하나 골라 주세요'; return; }
      body = designText({ round, pick: sel, view, pins, say });
      if (body.length >= REQUEST_MAX) { msg = '!글이 너무 길어요. 조금 줄여 주세요'; return; } // 잘린 채 저장하고 지우지 않게
    }
    const r = repo.saveOpinion({ kind, text: body, by: isAdmin() ? 'admin' : 'kid' });
    msg = r.ok ? '적어 뒀어요' : body.trim() ? '!저장하지 못했어요. 글이 너무 길거나 저장 공간이 부족해요' : '!한 줄만 적어 주세요';
    if (!r.ok) return;
    if (kind === 'design') { say = ''; pick = ''; pins = []; mode = 'like'; view = 'today'; } else text = '';
  }

  return { open: () => { stopMic(); open = true; msg = ''; manual = ''; text = ''; draw(); version().then(v => { ver = v; }, () => {}); }, isOpen: () => open };
}
