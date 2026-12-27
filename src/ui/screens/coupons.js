// 아이의 마일리지 선물 창 — 계획 2026-12-27-coupons-plan 4. 스탯의 '쌓인 훈련 시간' 카드에서 연다(#journal 자리를 같이 씀).
import { esc } from '../format.js';
import { icon } from '../icons.js';
import { mileage } from '../../domain/mileage.js';
import { tapGuard } from '../tap-guard.js';
import { wallet, canRequest, missing } from '../../domain/coupons.js';

const num = n => n.toLocaleString('ko-KR');

export function mountCoupons(el, { store, repo, today, sync = null }) {
  let drawn = null; // 열려 있으면 그려 둔 내용 (같으면 다시 안 그려 스크롤을 지킨다)
  let error = '';
  const once = tapGuard();

  const state = () => {
    const { points } = mileage({ today: today(), sessions: repo.sessions(), days: repo.days(), settings: repo.settings() });
    return wallet({ points, requests: repo.requests(), answers: repo.answers() });
  };

  function html() {
    const w = state();
    const gifts = Object.values(repo.gifts()).filter(g => !g.off).sort((a, b) => a.cost - b.cost || a.id.localeCompare(b.id));
    const declined = Object.values(repo.answers()).filter(a => !a.ok).sort((a, b) => b.updatedAt - a.updatedAt).slice(0, 3);
    const unsent = sync?.status().coupons === 'pending'
      && [repo.gifts(), repo.requests(), repo.answers()].some(m => Object.keys(m).length);
    const row = (name, sub, right = '') => `<div class="min-h-[64px] py-3 border-t border-line flex items-center gap-3 flex-wrap">
      <div class="flex-1 min-w-0"><div class="text-lg font-semibold break-words">${esc(name)}</div><div class="text-base text-muted nums">${sub}</div></div>${right}</div>`;
    const list = (title, rows) => (rows.length ? `<div><div class="text-xl font-bold mb-1">${title}</div>${rows.join('')}</div>` : '');
    return `
      <div class="fixed inset-0 z-[60] flex items-start justify-center p-3 pt-6 short:pt-2 overflow-y-auto" style="background:color-mix(in srgb, var(--text) 30%, transparent)">
        <div class="w-[760px] max-w-full rounded-[28px] bg-surface shadow-2xl p-7 portrait:p-5 short:p-4 flex flex-col gap-4">
          <div class="flex items-center gap-3">
            <div class="flex-1 min-w-0"><div class="text-base font-semibold text-muted">쓸 수 있는 점수</div>
              <div class="text-[40px] leading-tight font-bold tracking-tight nums">${num(w.available)}점</div>
              ${w.waiting ? `<div class="text-base text-muted nums">이 중 ${num(w.waiting)}점은 확인을 기다리고 있어</div>` : ''}</div>
            <button data-action="coupon-close" class="h-12 w-12 shrink-0 rounded-xl bg-surface2 text-xl flex items-center justify-center" aria-label="닫기">${icon('x')}</button>
          </div>
          ${unsent ? '<div class="text-base font-semibold text-[color:var(--prep)]">아직 서버에 못 올렸어</div>' : ''}
          ${error ? `<div class="text-lg font-semibold text-[color:var(--prep)]">${error}</div>` : ''}
          ${gifts.length ? list('선물', gifts.map(g => row(g.name, `${num(g.cost)}점`, canRequest(w, g)
      ? `<button data-action="coupon-ask" data-id="${esc(g.id)}" class="h-12 px-4 rounded-xl text-lg font-semibold bg-accent text-white whitespace-nowrap">바꾸고 싶어요</button>`
      : `<div class="text-base font-semibold text-muted nums whitespace-nowrap">앞으로 ${num(missing(w, g))}점</div>`)))
      : '<div class="text-lg text-muted">엄마·아빠가 선물을 정하면 여기에 보여</div>'}
          ${list('확인 기다리는 중', w.pendingList.map(r => row(r.name, `${num(r.cost)}점`,
      `<button data-action="coupon-cancel" data-id="${esc(r.id)}" class="h-12 px-4 rounded-xl text-lg font-semibold bg-surface2 whitespace-nowrap">취소</button>`)))}
          ${list('받은 것', w.doneList.map(a => row(a.name, `${num(a.cost)}점`)))}
          ${list('다음에 다시 해 보자', declined.map(a => row(a.name, `${num(a.cost)}점`)))}
        </div>
      </div>`;
  }

  function render() {
    const next = html();
    if (next !== drawn) el.innerHTML = drawn = next;
  }
  function open() { error = ''; drawn = ''; render(); }
  function close() { drawn = null; el.innerHTML = ''; }

  el.addEventListener('click', e => {
    const b = e.target.closest('[data-action]');
    if (!b || drawn == null) return;
    const { action, id } = b.dataset;
    if (action === 'coupon-close') { close(); return; }
    if (action.startsWith('coupon-') && !once()) return;
    let r;
    if (action === 'coupon-ask') {
      const gift = repo.gifts()[id];
      r = gift && canRequest(state(), gift) ? repo.requestGift(id, today()) : null;
    } else if (action === 'coupon-cancel') r = repo.cancelRequest(id);
    else return;
    error = r && !r.ok && r.error !== 'invalid' ? '저장 공간이 부족해서 저장하지 못했어. 엄마·아빠에게 보여 줘' : '';
    render();
  });
  store.subscribe((st, prev) => {
    if (drawn != null && (st.recordsTick !== prev.recordsTick || st.syncTick !== prev.syncTick)) render();
  });
  return { open };
}
