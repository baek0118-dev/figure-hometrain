// 훈련일지 창 — 설계 2026-12-27-daily-log-design §4.1. 요약·메뉴·스탯(달력)에서 연다.
// 말로 쓰기 = 아이패드 키보드의 받아쓰기 마이크. 글자만 저장하고, 쓰던 글은 앱이 꺼져도 남는다(초안).
import { esc, hm } from '../format.js';
import { icon, backBtn } from '../icons.js';
import { weekday } from '../../domain/dates.js';
import { iceMinutesOn } from '../../domain/schedule.js';
import { stampPick, stickerChoices } from '../../domain/sticker.js';
import { STICKERS } from '../stickers.js';
import { MEMO_MAX } from '../../storage/repo.js';

const WD = ['일', '월', '화', '수', '목', '금', '토'];
const MAX_ICE_MIN = 480;
const DRAFTS = 'journal.drafts'; // { [날짜]: { note?, noteAt, iceMin?, iceAt, memo?, memoAt } } 저장 전 글. 손댄 칸만, ...At = 쓰기 시작한 저장본의 시각
// 저장본에서 그 칸을 고친 시각 (칸이 비었으면 null)
const AT = { note: 'noteAt', iceMin: 'iceAt', memo: 'memoAt' };
const cellAt = (d, k) => (d?.[k] == null ? null : d[AT[k]] ?? d.updatedAt ?? 0);

// 격주 수요일을 아직 안 골랐으면 짐작하지 않는다(쉬는 주까지 쌓이지 않게)
const plannedIce = (date, settings) => (weekday(date) === 3 && !settings.iceWed ? 0 : iceMinutesOn(date, settings));
// 30분씩. 시간표 시간(예: 1시간 20분)을 지나칠 때는 거기서 한 번 선다
function stepIce(now, delta, plan) {
  const next = Math.min(MAX_ICE_MIN, Math.max(0, now + delta));
  return (plan - now) * (plan - next) < 0 ? plan : next;
}

export function mountJournal(el, { repo, local, today, isAdmin = () => false }) {
  let cur = null; // { date, note, memo, iceMin, touched: { note, iceMin, memo }, at: { 같은 셋 }, onClose }
  let error = '';

  const drafts = () => local.get(DRAFTS, {});
  const needsStamp = date => repo.sessions().some(s => s.date === date && !s.stamp);

  function open(date, onClose) {
    const saved = repo.day(date);
    const draft = isAdmin() ? undefined : drafts()[date]; // 관리자는 아이가 쓰다 만 글을 보지도 지우지도 않는다
    // 쓰던 사이 저장된 기록이 바뀌었으면(백업 불러오기) 어느 쪽도 지우지 않게: 불러온 기록 + 쓰던 글
    const at = { note: cellAt(saved, 'note'), iceMin: cellAt(saved, 'iceMin'), memo: cellAt(saved, 'memo') };
    const touched = { note: draft?.note != null, iceMin: draft?.iceMin != null, memo: draft?.memo != null };
    const old = draft && 'base' in draft; // 2026-12-27 첫 판이 남긴 초안: 시각이 하루에 하나
    const moved = k => saved?.[k] != null && (old ? draft.base !== saved.updatedAt : draft[AT[k]] !== at[k]);
    const note = !touched.note ? saved?.note : moved('note') ? [...new Set([saved.note, draft.note])].filter(Boolean).join('\n\n') : draft.note;
    if (touched.iceMin && moved('iceMin')) touched.iceMin = false;
    if (touched.memo && moved('memo')) touched.memo = false;
    const memo = (touched.memo ? draft : saved)?.memo ?? '';
    // 빙상 칸이 비었으면 그날 시간표로 미리 채움 — 저장을 눌러야 기록된다(초안에도 안 남김)
    const plan = plannedIce(date, repo.settings());
    const planned = !touched.iceMin && saved?.iceMin == null ? plan : 0;
    cur = { date, note: note ?? '', memo, iceMin: (touched.iceMin ? draft : saved)?.iceMin ?? planned, plan, planned: planned > 0, touched, at, isDraft: !!draft, pick: stampPick(repo.sessions(), date), onClose };
    cur.choices = stickerChoices(date, cur.pick); // 여는 때 정함 — 다시 그려도 목록이 안 줄게
    error = ''; draftLost = false; warned = false;
    render();
  }

  function close(result) {
    const done = cur?.onClose;
    cur = null;
    el.innerHTML = '';
    done?.(result);
  }

  // 손댄 칸만 — 창을 연 사이 다른 기기가 고친 칸을 덮지 않게. 저장할 때만 미리 채운 빙상 시간도(그 칸이 아직 비었으면)
  const guessing = () => cur.planned && !cur.touched.iceMin;
  const patch = (saving = false) => {
    const ice = cur.touched.iceMin || (saving && guessing() && repo.day(cur.date)?.iceMin == null);
    return { ...(cur.touched.note ? { note: cur.note } : {}), ...(ice ? { iceMin: cur.iceMin } : {}), ...(cur.touched.memo ? { memo: cur.memo } : {}) };
  };
  const readNote = () => { cur.note = el.querySelector('textarea')?.value ?? cur.note; cur.memo = el.querySelector('[data-ref="memo"]')?.value ?? cur.memo; };
  let draftLost = false, warned = false; // 초안을 못 남긴 상태 / 그 사실을 닫기 전에 알렸는지
  const keepDraft = () => {
    if (isAdmin()) return;
    warned = false;
    draftLost = !local.set(DRAFTS, { ...drafts(), [cur.date]: { ...patch(), noteAt: cur.at.note, iceAt: cur.at.iceMin, memoAt: cur.at.memo } }).ok;
  };
  const dropDraft = () => { const { [cur.date]: _, ...rest } = drafts(); local.set(DRAFTS, rest); };

  function render() {
    const admin = isAdmin();
    const [, m, d] = cur.date.split('-').map(Number);
    const step = (delta, name, label) => `<button data-action="jice" data-value="${delta}" class="h-12 w-12 short:h-10 short:w-10 shrink-0 rounded-xl bg-surface2 text-xl flex items-center justify-center" aria-label="${label}">${icon(name)}</button>`;
    // 키보드가 아래 절반을 가리므로 창은 위쪽에 붙인다
    el.innerHTML = `<style>.jstamp[aria-pressed=true] { box-shadow:0 0 0 4px var(--accent); }</style>
      <div class="fixed inset-0 z-[60] flex items-start justify-center p-3 pt-6 short:pt-2 overflow-y-auto" style="background:color-mix(in srgb, var(--text) 30%, transparent)">
        <div class="w-[760px] max-w-full rounded-[28px] bg-surface shadow-2xl p-7 portrait:p-5 short:p-4 flex flex-col gap-4 short:gap-2">
          <div class="flex items-center gap-3">
            ${backBtn('jclose')}
            <div class="flex-1 min-w-0"><div class="text-base short:text-sm font-semibold text-muted">${m}월 ${d}일 ${WD[weekday(cur.date)]}요일 훈련일지</div>
              <div class="text-[28px] portrait:text-2xl short:text-xl font-bold tracking-tight">${cur.date === today() ? '오늘' : '이날'} ${admin ? '훈련 기록' : '뭐가 잘 됐어?'}</div></div>
          </div>
          ${admin ? (cur.memo ? `<div class="text-lg font-semibold">달력에 보일 짧은 글: ${esc(cur.memo)}</div>` : '') : `<label class="flex flex-wrap items-center gap-x-3 gap-y-1 text-lg short:text-base font-semibold">달력에 보일 짧은 글
            <input data-ref="memo" type="text" maxlength="${MEMO_MAX * 2}" autocomplete="off" placeholder="${MEMO_MAX}자까지" value="${esc(cur.memo)}" class="flex-1 min-w-[220px] h-12 short:h-10 px-4 rounded-2xl bg-surface2 text-xl short:text-lg font-normal" style="-webkit-user-select:text;user-select:text"></label>`}
          ${admin ? `<div class="min-h-[96px] max-h-[45vh] overflow-y-auto p-4 rounded-2xl bg-surface2 text-xl leading-relaxed whitespace-pre-line">${esc(cur.note) || '<span class="text-muted">아직 일지가 없어요</span>'}</div>` : `<textarea data-ref="note" maxlength="1000" rows="5" placeholder="잘 된 것, 어려웠던 것, 다음에 해 보고 싶은 것" class="w-full short:h-20 p-4 rounded-2xl bg-surface2 text-xl leading-relaxed" style="-webkit-user-select:text;user-select:text">${esc(cur.note)}</textarea>
          <div class="text-base short:text-sm text-muted">글 상자를 누르고 키보드의 마이크를 누르면 말로 쓸 수 있어${cur.isDraft ? ' · <b class="text-accent">아직 저장 전인 글이야</b>' : ''}</div>`}
          <div class="flex flex-wrap items-center gap-3"><div class="text-lg font-semibold flex-1 min-w-0 narrow:basis-full">빙상 연습${guessing() ? `<div data-ref="guess" class="text-base short:text-sm font-normal text-muted">${admin ? '시간표대로 채운 시간이에요. 다르면 고쳐 주세요' : '시간표대로 채웠어. 다르면 고쳐 줘'}</div>` : ''}</div>
            ${step(-30, 'minus', '30분 빼기')}<div class="w-36 text-center text-2xl short:text-xl font-bold nums whitespace-nowrap"><span data-ref="ice">${hm(cur.iceMin)}</span></div>${step(30, 'plus', '30분 더하기')}</div>
          ${!admin && needsStamp(cur.date) ? `<div class="flex flex-wrap items-center gap-3"><div class="text-lg short:text-base font-semibold flex-1 min-w-0 narrow:basis-full">어떤 도장을 찍을까?</div>
            <div class="flex flex-wrap gap-2">${cur.choices.map(i => { const [name, svg] = STICKERS[i]; return `<button data-action="jstamp" data-value="${i}" aria-pressed="${cur.pick === i}" aria-label="${name} 도장" class="jstamp w-16 h-16 short:w-12 short:h-12 p-1 rounded-full">${svg}</button>`; }).join('')}</div></div>` : ''}
          ${error ? `<div class="text-lg font-semibold text-[color:var(--prep)]">${esc(error)}</div>` : ''}
          <div class="flex gap-3">
            ${!admin && needsStamp(cur.date) ? `<button data-action="jpaper" class="h-16 short:h-12 px-5 rounded-2xl text-lg short:text-base font-semibold bg-surface2 whitespace-nowrap">노트에 썼어요</button>` : ''}
            <button data-action="jsave" class="flex-1 h-16 short:h-12 rounded-2xl text-xl short:text-lg font-bold bg-accent text-white flex items-center justify-center gap-2 whitespace-nowrap">${icon('check')}저장</button>
          </div>
        </div>
      </div>`;
  }

  function save(paper) {
    readNote();
    if (isAdmin()) { // 관리자는 빙상 시간만
      const { iceMin } = patch(true);
      if (iceMin != null && !repo.saveDay(cur.date, { iceMin }, { guess: guessing() }).ok) { error = '저장 공간이 부족해서 저장하지 못했어요'; render(); return; }
      close({ saved: iceMin != null, stamped: false }); return;
    }
    const note = cur.note = cur.note.trim();
    const memo = cur.memo = cur.memo.trim();
    if (!paper && !note && !memo && !cur.iceMin && !repo.day(cur.date)) { error = '한 줄만 적어 볼까?'; render(); return; }
    let firstStamp = !!note && !repo.day(cur.date)?.note; // 앱 운동이 없는 날(빙상만)도 일지를 처음 쓰면 도장
    const r = repo.saveDay(cur.date, patch(true), { guess: guessing() });
    if (!r.ok) { error = '저장 공간이 부족해서 저장하지 못했어요. 이 창을 닫지 말고 엄마·아빠에게 보여 줘'; render(); return; }
    dropDraft();
    if ((paper || note) && needsStamp(cur.date)) {
      if (!repo.stampDay(cur.date, cur.pick).ok) { error = '글은 저장했는데 도장을 못 찍었어요. 다시 눌러 줘'; render(); return; }
      firstStamp = true;
    }
    close({ saved: true, stamped: firstStamp });
  }

  function back() {
    if (!cur) return;
    if (draftLost && !warned) { readNote(); keepDraft(); }
    if (draftLost && !warned) { warned = true; error = '저장 공간이 부족해서 지금 닫으면 글이 사라져요. 그래도 닫으려면 한 번 더 눌러 줘'; render(); return; }
    close({ saved: false, stamped: false });
  }

  el.addEventListener('input', e => {
    if (!cur) return;
    const t = e.target, isMemo = t?.dataset?.ref === 'memo';
    // maxlength 는 UTF-16 단위라 글자(코드포인트) 수는 여기서. 한글 조합 중에는 건드리지 않는다
    if (isMemo && !e.isComposing && [...t.value].length > MEMO_MAX) t.value = [...t.value].slice(0, MEMO_MAX).join('');
    cur.touched[isMemo ? 'memo' : 'note'] = true; readNote(); keepDraft();
  });
  el.addEventListener('click', e => {
    const b = e.target.closest('[data-action]');
    if (!b || !cur) return;
    switch (b.dataset.action) {
      case 'jclose': back(); break;
      case 'jice':
        cur.iceMin = stepIce(cur.iceMin, Number(b.dataset.value), cur.plan);
        cur.touched.iceMin = true; readNote(); keepDraft();
        el.querySelector('[data-ref="guess"]')?.remove();
        el.querySelector('[data-ref="ice"]').textContent = hm(cur.iceMin); // 전체를 다시 그리면 키보드·받아쓰기가 끊긴다
        break;
      case 'jstamp': // 여기도 다시 그리지 않는다
        cur.pick = Number(b.dataset.value);
        for (const x of el.querySelectorAll('[data-action="jstamp"]')) x.setAttribute('aria-pressed', String(Number(x.dataset.value) === cur.pick));
        break;
      case 'jpaper': save(true); break;
      case 'jsave': save(false); break;
      default: break;
    }
  });

  return { open, isOpen: () => !!cur, back };
}
