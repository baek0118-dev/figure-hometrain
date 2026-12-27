// 의견 상자 창 — docs/specs/2026-12-27-requests-inbox-design.md. 메뉴·가족 화면 머리의 '의견' 단추로 연다.
// 적은 글은 이 기기에만 두고, 'Claude에게 보내기'로 공유 창·복사 → 어른이 프로젝트 채팅에 붙여 넣는다(공개 저장소엔 안 감).
import { esc } from '../format.js';
import { icon } from '../icons.js';
import { REQUEST_KINDS, REQUEST_MAX, requestsText } from '../../domain/requests.js';

const HINT = { idea: '있으면 좋겠는 기능을 적어 주세요. 예) 음악을 골라서 틀고 싶어요', bug: '어느 화면에서, 무엇을 했더니, 어떻게 됐나요?' };
const CHIP = { new: ['새로 적음', 'bg-surface2'], sent: ['Claude에게 보냄', 'bg-accent text-white'], done: ['반영됨', 'bg-surface2 text-muted'] };
const md = at => { const d = new Date(at); return `${d.getMonth() + 1}/${d.getDate()}`; };

export function mountRequests(el, { repo, today, isAdmin = () => false, version = async () => '', share = navigator.share?.bind(navigator), copy = t => navigator.clipboard ? navigator.clipboard.writeText(t) : Promise.reject(new Error('no clipboard')) }) {
  let open = false, kind = 'idea', msg = '', manual = '', ver = '';

  const unsent = () => repo.opinions().filter(q => q.status === 'new');
  const close = () => { open = false; el.innerHTML = ''; };
  const draft = () => el.querySelector('textarea[data-ref="text"]')?.value ?? '';

  function render(keep = draft()) {
    const list = repo.opinions().filter(q => q.kind === kind), n = unsent().length;
    const tab = k => `<button data-action="qkind" data-value="${k}" class="flex-1 h-14 short:h-11 rounded-xl text-lg font-semibold ${k === kind ? 'bg-surface shadow' : 'text-muted'}">${REQUEST_KINDS[k]}</button>`;
    const row = q => `<div class="flex items-start gap-3 py-3 border-t border-line first:border-t-0">
        <div class="flex-1 min-w-0"><div class="text-sm text-muted nums">${md(q.at)} · ${q.by === 'kid' ? '아이' : '어른'}</div>
          <div class="text-lg leading-snug whitespace-pre-line break-words">${esc(q.text)}</div></div>
        <span class="shrink-0 px-3 py-1 rounded-full text-sm font-semibold whitespace-nowrap ${CHIP[q.status][1]}">${CHIP[q.status][0]}</span>
        ${q.status === 'done' ? '' : `<button data-action="qdone" data-value="${esc(q.id)}" class="shrink-0 h-10 px-3 rounded-xl bg-surface2 text-sm font-semibold whitespace-nowrap">반영됐어요</button>`}
      </div>`;
    el.innerHTML = `
      <div class="fixed inset-0 z-[60] flex items-start justify-center p-3 pt-6 short:pt-2 overflow-y-auto" style="background:color-mix(in srgb, var(--text) 30%, transparent)">
        <div class="w-[760px] max-w-full rounded-[28px] bg-surface shadow-2xl p-7 portrait:p-5 short:p-4 flex flex-col gap-4 short:gap-2">
          <div class="flex items-center gap-3">
            <div class="flex-1 min-w-0"><div class="text-base short:text-sm font-semibold text-muted">앱을 더 좋게</div>
              <div class="text-[28px] portrait:text-2xl short:text-xl font-bold tracking-tight">의견 상자</div></div>
            <button data-action="qclose" class="h-12 w-12 short:h-10 short:w-10 shrink-0 rounded-xl bg-surface2 text-xl flex items-center justify-center" aria-label="닫기">${icon('x')}</button>
          </div>
          <div class="flex gap-1 p-1 rounded-2xl bg-surface2">${tab('idea')}${tab('bug')}</div>
          <textarea data-ref="text" maxlength="${REQUEST_MAX}" rows="3" placeholder="${HINT[kind]}" class="w-full short:h-20 p-4 rounded-2xl bg-surface2 text-xl leading-relaxed" style="-webkit-user-select:text;user-select:text">${esc(keep)}</textarea>
          <button data-action="qadd" class="h-14 short:h-11 rounded-2xl text-lg font-bold bg-surface2 flex items-center justify-center gap-2">${icon('plus')}적어 두기</button>
          ${msg ? `<div class="text-lg font-semibold ${msg.startsWith('!') ? 'text-[color:var(--prep)]' : 'text-accent'}">${esc(msg.replace(/^!/, ''))}</div>` : ''}
          ${manual ? `<textarea readonly rows="6" class="w-full p-3 rounded-2xl bg-surface2 text-base" style="-webkit-user-select:text;user-select:text">${esc(manual)}</textarea>` : ''}
          <div class="max-h-[36vh] overflow-y-auto">${list.map(row).join('') || `<div class="text-lg text-muted py-2">아직 적은 ${REQUEST_KINDS[kind]}이 없어요</div>`}</div>
          <button data-action="qsend" ${n ? '' : 'disabled'} class="h-16 short:h-12 rounded-2xl text-xl short:text-lg font-bold bg-accent text-white flex items-center justify-center gap-2 whitespace-nowrap ${n ? '' : 'opacity-40'}">${icon('arrowRight')}Claude에게 보내기 (${n}개)</button>
          <div class="text-base short:text-sm text-muted">보내기를 누르면 적은 글이 모여요. 엄마·아빠가 Claude 채팅에 붙여 넣으면 앱이 고쳐져요.</div>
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
    if (open) render();
  }

  el.addEventListener('click', e => {
    const b = e.target.closest('[data-action]');
    if (!b || !open || b.disabled) return;
    switch (b.dataset.action) {
      case 'qclose': close(); break;
      case 'qkind': kind = b.dataset.value; msg = ''; render(); break;
      case 'qadd': {
        const r = repo.saveOpinion({ kind, text: draft(), by: isAdmin() ? 'admin' : 'kid' });
        msg = r.ok ? '적어 뒀어요' : draft().trim() ? '!저장하지 못했어요. 글이 너무 길거나 저장 공간이 부족해요' : '!한 줄만 적어 주세요';
        render(r.ok ? '' : draft()); break;
      }
      case 'qdone': repo.markOpinions([b.dataset.value], 'done'); msg = ''; render(); break;
      case 'qsend': send(); break;
      default: break;
    }
  });

  return { open: () => { open = true; msg = ''; manual = ''; render(''); version().then(v => { ver = v; }, () => {}); }, isOpen: () => open };
}
