// 설정(엄마용) — 설계 §4.6. 내 영상, 소리, 화면·저소음, 기록(백업·다시 계산·초기화), AI.
import { EXERCISES, byId } from '../../data/exercises.js';
import { CATEGORIES } from '../../domain/validate.js';
import { CAT_KO, PLACE_KO, esc, clock } from '../format.js';
import { matchClipFiles } from '../../domain/clipfiles.js';
import { listZip } from '../../domain/zip.js';
import { STUDY_CLIPS } from '../../domain/study.js';
import { VIDEO_LEVELS } from '../../data/study/videos.js';
import { icon, backBtn } from '../icons.js';
import { MUSIC_KEY } from '../../engine/music.js';
import { autoTrim } from '../../ai/autotrim.js';
import { MONTHLY_LIMIT_USD } from '../../ai/client.js';
import { ICE_WED_CHOICES } from '../../domain/schedule.js';
import { weeklyLoad, weekStartOf, contactLimitFor, typeIce } from '../../domain/load.js';
import { BACKUP_MSG, BACKUP_HINT } from '../../app/backup.js';
import { AREAS } from '../../domain/weather.js';
import { SYNC_KO, LOGIN_KO } from '../sync-text.js';
import { MB, WARN_MB, MAX_MB, fmtMB, videoDuration } from '../media-file.js';

// '오늘 길이'는 그날만 (저장하지 않음)
const SHORT_OPTIONS = [[null, '평소'], [25 * 60, '25분'], [15 * 60, '15분']];
export function mountSettings(el, { store, repo, local, audio, media, ai, coach, onVideoChanged, today, rebuildPlan, backup, sync = null, cloud = null, home = () => 'menu', leave = null, voice = null }) {
  let asking = false, askedMsg = '';
  let clips = [], est = null, confirmReset = false, msg = '', previewUrl = null, bulkBusy = '';
  let trimEd = null; // { clipId, url, duration, start, end, by }
  let pendingImport = null; // { obj, lost } 지금 기록이 사라지는 백업을 골랐을 때 한 번 더 묻기
  let planDirty = false; // 메뉴에 영향 주는 설정(키 크는 시기)을 바꿨을 때만 돌아가며 새로 짬 — 엄마가 고친 메뉴 지키기
  const BY_KO = { ai: 'AI', rule: '자동', parent: '직접' };
  const VIDEO_CATS = ['warmup', ...CATEGORIES, 'cooldown', 'car', 'chair'];
  const ex4video = EXERCISES.filter(e => VIDEO_CATS.includes(e.category));
  const studyClip = id => STUDY_CLIPS.find(x => x.id === id);
  let studyLevel = ''; // 펼친 급수

  // 선물 정하기(관리자만) — 계획 2026-12-27-coupons-plan 4
  let giftDrawn = '';
  function giftCard() {
    const admin = !!sync && cloud.account()?.role === 'admin';
    const field = (name, value, label, cls) => `<input data-field="${name}" ${name === 'cost' ? 'type="number" inputmode="numeric" min="1" max="100000"' : 'maxlength="40"'} value="${esc(value)}" placeholder="${label}" aria-label="${label}" class="h-12 px-3 rounded-xl bg-surface2 text-lg min-w-0 ${cls}">`;
    const btn = (action, label, id = '', main = false) => `<button data-action="${action}" data-id="${esc(id)}" class="h-12 px-4 rounded-xl text-base font-semibold whitespace-nowrap ${main ? 'bg-accent text-white' : 'bg-surface2'}">${label}</button>`;
    const row = (id, inner) => `<div data-gift="${esc(id)}" class="flex gap-2 items-center flex-wrap">${inner}</div>`;
    const unsent = sync?.status().coupons === 'pending'
      && [repo.gifts(), repo.requests(), repo.answers()].some(m => Object.keys(m).length);
    const body = !admin ? '<div class="text-lg text-muted">가족 연결을 하면 쓸 수 있어요</div>'
      : Object.values(repo.gifts()).sort((a, b) => a.id.localeCompare(b.id)).map(g => row(g.id, `${field('name', g.name, '선물 이름', 'flex-1 basis-40')}${field('cost', g.cost, '점수', 'w-28')}
          ${btn('giftSave', '저장', g.id)}${btn('giftOff', g.off ? '다시 보이기' : '숨기기', g.id)}${g.off ? '<span class="text-base text-muted">숨김</span>' : ''}`)).join('')
        + row('', `${field('name', '', '새 선물 이름', 'flex-1 basis-40')}${field('cost', '', '점수', 'w-28')}${btn('giftSave', '더하기', '', true)}`)
        + '<div class="text-base text-muted">운동 1분이 1점이에요(지상 운동은 하루 60점까지).</div>'
        + '<div data-ref="giftMsg" class="text-base font-semibold text-[color:var(--prep)]" role="status"></div>';
    giftDrawn = card('Gifts', '선물', `${unsent ? '<div class="text-base font-semibold text-[color:var(--prep)]">아직 서버에 못 올렸어요</div>' : ''}${body}`);
    return `<div data-ref="gifts">${giftDrawn}</div>`;
  }
  // 맞춘 뒤 달라졌을 때만 다시 그림. 적는 중이면 그대로 둔다
  function refreshGifts() {
    const box = el.querySelector('[data-ref="gifts"]');
    if (!box || box.contains(document.activeElement)) return;
    const was = giftDrawn, next = giftCard();
    if (giftDrawn !== was) putGifts(next);
  }
  // 선물 칸만 다시 그리고, 다른 줄에 적던 글은 그대로 둔다. done = 방금 저장한 줄
  function putGifts(html, { done = null, note = '' } = {}) {
    const typed = [...el.querySelectorAll('[data-gift] input')].filter(i => i.value !== i.defaultValue)
      .map(i => [i.closest('[data-gift]').dataset.gift, i.dataset.field, i.value]).filter(([id]) => id !== done);
    el.querySelector('[data-ref="gifts"]').outerHTML = html;
    for (const [id, field, value] of typed) {
      const i = el.querySelector(`[data-gift="${id}"] [data-field="${field}"]`);
      if (i) i.value = value;
    }
    const line = el.querySelector('[data-ref="giftMsg"]'); // 로그아웃하면 칸이 없다
    if (line) line.textContent = note;
  }

  async function refreshClips() {
    try {
      const m = await media();
      const all = await m.list();
      clips = all.filter(c => c.exerciseId !== MUSIC_KEY);
      est = await m.estimate();
    } catch { clips = []; }
    render();
  }

  const toggle = (key, on, label) => `<button data-action="toggle" data-key="${key}" class="h-12 px-4 rounded-xl text-lg font-semibold flex items-center gap-2 ${on ? 'bg-accent text-white' : 'bg-surface2'}">${on ? icon('check') : '<span class="inline-block w-4 h-4 rounded-full border-2 border-current opacity-50"></span>'}${label}</button>`;
  const card = (kicker, title, body) => `<section class="card rounded-3xl px-6 py-5 flex flex-col gap-3"><div><div class="kicker">${kicker}</div><div class="text-xl font-bold tracking-tight">${title}</div></div>${body}</section>`;

  function videos() {
    const map = repo.settings().videoMap ?? {};
    const byEx = Object.fromEntries(clips.map(c => [c.exerciseId, c]));
    const used = clips.reduce((s, c) => s + c.size, 0);
    const bar = est?.quota ? `<div class="text-lg text-muted">영상 ${fmtMB(used)} · 기기 저장 공간 ${fmtMB(est.usage ?? 0)} / ${fmtMB(est.quota)}</div>` : `<div class="text-lg text-muted">영상 ${fmtMB(used)}</div>`;
    const row = (e, study) => {
        const c = byEx[e.id];
        const linked = c && (study || map[e.id] === c.clipId);
        return `<div class="min-h-16 py-2 rounded-2xl bg-surface2 px-4 flex flex-wrap items-center gap-3">
          <div class="flex-1 min-w-[12rem] text-lg font-semibold truncate">${esc(e.name)}${linked ? ' <span class="text-base px-2 py-0.5 rounded-full bg-work text-onphase">내 영상</span>' : ''}${study ? `<div class="text-base font-normal text-muted nums">${e.id} · 유튜브 ${clock(e.from)}~${clock(e.to)}</div>` : ''}</div>
          ${linked ? `<div class="text-base text-muted nums">${fmtMB(c.size)}${c.trim ? ` · 구간 ${c.trim.startSec}~${c.trim.endSec}초 ${BY_KO[c.trim.by] ?? ''}` : c.durationSec ? ` · ${Math.round(c.durationSec)}초` : ''}</div>
            ${study ? '' : `<button data-action="trim" data-clip="${c.clipId}" class="h-12 px-4 rounded-xl bg-surface text-base font-semibold">구간</button>`}
            <button data-action="preview" data-clip="${c.clipId}" class="h-12 px-4 rounded-xl bg-surface text-base font-semibold">보기</button>
            <button data-action="delvideo" data-ex="${e.id}" data-clip="${c.clipId}" class="h-12 px-4 rounded-xl bg-surface text-base font-semibold">삭제</button>` : ''}
          <label class="h-12 px-4 rounded-xl bg-accent text-white text-base font-semibold flex items-center cursor-pointer">${linked ? '바꾸기' : '+ 영상 올리기'}
            <input type="file" accept="video/*" data-action="upload" data-ex="${e.id}" class="hidden"></label>
        </div>`;
    };
    const rows = VIDEO_CATS.map(cat => `<div class="kicker mt-3">${CAT_KO[cat]}</div>` + ex4video.filter(e => e.category === cat).map(e => row(e)).join('')).join('');
    const study = `<div class="text-xl font-bold mt-3">급수별 동작 영상</div>
      <div class="text-base text-muted">급수를 누르면 영상마다 올릴 자리가 나와요. 한꺼번에 올릴 때는 편집 목록의 파일 이름(예: 41 왈츠 점프 - 단계별 설명.mp4)이나 자리에 적힌 이름(예: waltz-1.mp4)으로 해 주세요. 묶음 파일(zip)은 급수마다 하나씩 나눠 올리면 좋아요. 영상 하나는 ${MAX_MB}MB까지예요.</div>
      <div class="flex flex-wrap gap-2">${VIDEO_LEVELS.map(l => {
        const all = STUDY_CLIPS.filter(x => x.level === l.key);
        return `<button data-action="studyLevel" data-level="${l.key}" aria-expanded="${l.key === studyLevel}" class="h-12 px-4 rounded-xl text-base font-semibold ${l.key === studyLevel ? 'bg-accent text-white' : 'bg-surface2'}">${l.t} <span class="nums">${all.filter(x => byEx[x.id]).length}/${all.length}</span></button>`;
      }).join('')}</div>${STUDY_CLIPS.filter(x => x.level === studyLevel).map(x => row(x, true)).join('')}`;
    const bulk = `<label class="h-14 px-5 rounded-2xl bg-accent text-white text-lg font-bold flex items-center justify-center cursor-pointer">${bulkBusy ? `올리는 중… ${bulkBusy}` : '영상 한꺼번에 올리기'}
      <input type="file" accept="video/*,.zip,application/zip" multiple data-action="bulkupload" class="hidden"${bulkBusy ? ' disabled' : ''}></label>
      <div class="text-base text-muted">파일 이름 앞 번호(예: W01_…)로 동작을 찾아 넣어요. 영상을 모두 담은 묶음 파일(zip) 하나만 골라도 돼요. 내 영상이 있으면 유튜브 대신 그 영상이 나와요.</div>`;
    return card('Videos', '운동별 내 시범 영상', `${bar}<div class="text-lg text-muted">운동 영상은 30초 안쪽으로 짧은 것이 좋아요. 올린 영상은 이 아이패드에만 저장돼요.</div>${bulk}${study}${rows}`);
  }

  function usageLine() {
    if (!ai) return '';
    const u = ai.usage(), bdg = ai.budget(), q = ai.pending().length;
    return `<div class="text-lg ${bdg.warn ? 'font-extrabold text-[color:var(--prep)]' : 'text-muted'}">이번 달 AI ${u.calls}번 · 약 $${(u.usd ?? 0).toFixed(2)} / 한도 $${MONTHLY_LIMIT_USD}${bdg.blocked ? ' · 한도라 AI 쉬는 중' : ''}${q ? ` · 대기 ${q}건` : ''}</div>`;
  }

  // 빙상 시간·몸 상태 (화면 2차 3단계, 훈련 내용 검토 §115·118): 주 10시간 안내, 키 크는 시기 착지 40
  function iceCard(s) {
    const date = today();
    const load = weeklyLoad({ date, sessions: repo.sessions(), settings: s, days: repo.days() });
    const limit = contactLimitFor({ history: repo.sessions(), date, settings: s });
    const step = (d, name, label) => `<button data-action="ice" data-delta="${d}" class="h-12 w-12 shrink-0 rounded-xl bg-surface2 text-xl flex items-center justify-center" aria-label="${label}">${icon(name)}</button>`;
    return card('Ice & Body', '빙상 시간·몸 상태', `
      <div class="flex items-center gap-3"><div class="text-xl font-bold flex-1 min-w-0">이번 주 빙상 <span class="text-base font-semibold text-muted">월~일</span></div>
        ${step(-0.5, 'minus', '30분 빼기')}<div class="w-24 text-center text-2xl font-bold nums">${load.iceHours}<span class="text-lg text-muted">시간</span></div>${step(0.5, 'plus', '30분 더하기')}</div>
      <div class="text-lg nums ${load.over ? 'font-bold text-[color:var(--prep)]' : 'text-muted'}">앱 운동 ${load.appHours}시간 · 합계 ${load.totalHours} / ${load.limit}시간${load.iceEntered ? '' : ' · 이번 주는 아직 안 적었어요'}${load.iceFromDays ? ` · 일지에 적은 빙상 ${load.iceFromDays}시간 포함` : ''}</div>
      <div class="flex items-center gap-3 flex-wrap"><div class="text-xl font-bold">격주 수요일 빙상</div>
        ${ICE_WED_CHOICES.map(d => `<button data-action="iceWed" data-value="${d}" class="h-12 px-4 rounded-xl text-lg font-semibold ${s.iceWed === d ? 'bg-accent text-white' : 'bg-surface2'}">1월 ${Number(d.slice(8))}일부터</button>`).join('')}</div>
      <div class="text-base text-muted">${s.iceWed ? '빙상 없는 주에는 월·수 지상훈련이 생겨요.' : '고르기 전에는 매주 수요일 빙상이 있다고 보고 지상훈련을 적게 잡아요.'}</div>
      <div class="flex gap-3 flex-wrap">${toggle('growthSpurt', !!s.growthSpurt, '요즘 키가 빨리 커요')}</div>
      <div class="text-base text-muted">오늘 점프 착지 상한 <b class="nums">${limit}번</b> · 처음 4주는 45번, 그 뒤 한 주에 10%씩 늘려 60번까지. 키가 빨리 크는 동안은 40번까지로 줄여요. 합계가 주 ${load.limit}시간을 넘으면 메뉴에서 쉬자고 알려 줘요.</div>`);
  }

  // 가족 연결(두 기기 맞추기) — 가입 화면은 없다. 시험 모드에서는 안 보임
  function syncCard() {
    if (!sync) return '';
    const on = cloud.signedIn();
    const role = { admin: '관리자', kid: '가족' }[cloud.account()?.role];
    const btn = (action, label, main = false) => `<button data-action="${action}" class="h-12 px-4 rounded-xl text-lg font-semibold ${main ? 'bg-accent text-white' : 'bg-surface2'}">${label}</button>`;
    return card('Family', '가족 연결', `
      <div data-ref="sync" class="text-lg font-semibold">${esc(SYNC_KO(sync.status()))}</div>
      ${on ? `<div class="flex gap-3 flex-wrap">${btn('syncNow', '지금 맞추기', true)}${btn('logout', '로그아웃')}</div>
        <div class="text-base text-muted">${role ? `${role} 계정으로 연결됐어요. ` : ''}로그아웃해도 이 기기의 기록은 남아요. 영상과 AI 키는 서버에 올리지 않아요.</div>`
    : `<form data-ref="login" class="flex flex-col gap-3">
          <input name="email" type="email" autocomplete="username" autocapitalize="off" placeholder="이메일" aria-label="이메일" class="h-14 px-4 rounded-2xl bg-surface2 text-xl w-full">
          <input name="password" type="password" autocomplete="current-password" placeholder="비밀번호" aria-label="비밀번호" class="h-14 px-4 rounded-2xl bg-surface2 text-xl w-full">
          <button type="submit" data-action="login" class="h-14 rounded-2xl text-lg font-bold bg-accent text-white">로그인</button></form>
        <div class="text-base text-muted">두 기기에서 로그인하면 기록과 일지가 저절로 같아져요. 비밀번호는 저장하지 않아요.</div>`}`);
  }

  function trimEditor() {
    if (!trimEd) return '';
    const t = trimEd;
    return `<div class="fixed inset-0 z-50 flex items-center justify-center" style="background:color-mix(in srgb, var(--bg) 85%, transparent)">
      <div class="rounded-3xl bg-surface p-5 flex flex-col gap-3 w-[900px] max-w-full max-h-full overflow-y-auto">
        <div class="flex">${backBtn('tclose')}</div>
        <div class="text-2xl font-extrabold">시범 구간 고르기 <span class="text-lg text-muted">${t.by ? `(${BY_KO[t.by]}${t.reason ? ` — ${esc(t.reason)}` : ''})` : ''}</span></div>
        <video data-ref="tvideo" src="${t.url}" playsinline muted autoplay class="max-h-[420px] rounded-2xl bg-surface2"></video>
        <div class="flex items-center gap-3 text-xl font-bold nums">시작 <input data-action="tstart" type="range" min="0" max="${t.duration}" step="0.1" value="${t.start}" class="flex-1 h-10"> <span>${t.start.toFixed(1)}초</span></div>
        <div class="flex items-center gap-3 text-xl font-bold nums">끝 <input data-action="tend" type="range" min="0" max="${t.duration}" step="0.1" value="${t.end}" class="flex-1 h-10"> <span>${t.end.toFixed(1)}초</span></div>
        <div class="flex gap-3">
          <button data-action="tsave" class="h-12 px-5 rounded-xl text-lg font-semibold bg-accent text-white">이대로 저장</button>
          <button data-action="tai" class="h-12 px-5 rounded-xl text-lg font-semibold bg-surface2">AI로 다시 자르기</button>
        </div></div></div>`;
  }

  const closePreview = () => { URL.revokeObjectURL(previewUrl); previewUrl = null; render(); };
  const closeTrim = () => { URL.revokeObjectURL(trimEd.url); trimEd = null; render(); refreshClips(); };
  function leaveScreen() {
    document.activeElement?.blur(); // 기기 뒤로가기는 쓰던 칸을 저장(change)시키지 않는다
    confirmReset = false;
    if (planDirty) { planDirty = false; rebuildPlan?.(); }
    if (leave) leave(); else store.set({ screen: home() });
  }

  // 편집기 영상은 고른 구간만 반복
  function loopTrimVideo() {
    const v = el.querySelector('[data-ref="tvideo"]');
    if (!v || !trimEd) return;
    v.onloadedmetadata = () => { v.currentTime = trimEd.start; };
    v.ontimeupdate = () => { if (v.currentTime >= trimEd.end || v.currentTime < trimEd.start - 0.3) v.currentTime = trimEd.start; };
  }

  function render() {
    const s = repo.settings();
    const vol = Math.round(s.volume);
    const key = local.get('ai.key');
    el.innerHTML = `
      <header class="h-[76px] shrink-0 px-6 portrait:px-3 flex items-center gap-4">
        ${backBtn()}
        <div class="text-[28px] font-bold tracking-tight">설정 <span class="text-lg font-semibold text-muted">엄마용</span></div>
        ${msg ? `<div class="ml-4 text-lg font-semibold text-accent">${esc(msg)}</div>` : ''}
      </header>
      <div class="scroll-y flex-1 min-h-0 p-6 pt-2 portrait:p-3 grid grid-cols-2 portrait:grid-cols-1 gap-4 content-start">
        <div class="flex flex-col gap-4">
          ${syncCard()}
          ${giftCard()}
          ${card('Sound', '소리', `
            <div class="flex items-center gap-4"><div class="text-xl font-bold w-20">볼륨</div>
              <input data-action="volume" type="range" min="0" max="100" value="${vol}" class="flex-1 h-10"><div class="text-xl nums w-12">${vol}</div></div>
            <div class="flex gap-3 flex-wrap">${toggle('beeps', s.beeps, '3·2·1 비프')}${toggle('chimes', s.chimes, '차임')}
              <button data-action="testsound" class="h-12 px-4 rounded-xl text-lg font-semibold bg-surface2">소리 시험</button></div>
            <div class="text-base text-muted">무음 모드에서 안 들리면 아이패드 소리를 켜 주세요.</div>
            ${voice?.supported ? `<div class="flex gap-3 items-center flex-wrap">${toggle('voiceNext', !!local.get('voiceNext'), '말로 넘기기')}</div>
            <div class="text-base text-muted">부모님이 정해 주세요. 켜면 운동하는 동안 마이크가 켜지고, “다음”이라고 말하면 넘어가요. ${voice.isLocal() ? '소리는 이 기기 안에서만 알아들어요.' : '말을 알아듣는 동안 소리가 애플이나 구글 서버로 갈 수 있어요.'} 앱은 소리와 말을 저장하지 않아요.</div>`
              : '<div class="text-base text-muted">말로 넘기기는 이 기기에서 쓸 수 없어요.</div>'}`)}
          ${card('Display', '화면·저소음', `
            <div class="flex gap-2 flex-wrap">${['auto', 'day', 'night', 'outdoor'].map(t => `<button data-action="theme" data-value="${t}" class="h-12 px-4 rounded-xl text-lg font-semibold ${s.theme === t ? 'bg-accent text-white' : 'bg-surface2'}">${{ auto: '자동', day: '낮', night: '밤', outdoor: '야외' }[t]}</button>`).join('')}</div>
            <div class="flex gap-3 items-center flex-wrap">${toggle('quietEnabled', s.quietEnabled, '야간 저소음 (아파트)')}
              <div class="text-xl font-bold">시작</div><select data-action="quietFrom" class="h-14 px-3 rounded-2xl bg-surface2 text-xl">${[19, 20, 21, 22].map(h => `<option value="${h}" ${s.quietFromHour === h ? 'selected' : ''}>${h}시</option>`).join('')}</select></div>`)}
          ${iceCard(s)}
          ${card('Place & Weather', '장소·날씨', `
            <div class="flex gap-2 items-center flex-wrap"><div class="text-xl font-bold">장소</div>${Object.entries(PLACE_KO).map(([p, label]) => `<button data-action="place" data-value="${p}" aria-pressed="${(store.get().places ?? []).includes(p)}" class="h-12 px-4 rounded-xl text-lg font-semibold ${(store.get().places ?? []).includes(p) ? 'bg-accent text-white' : 'bg-surface2'}">${label}</button>`).join('')}</div>
            <div class="flex gap-2 items-center flex-wrap"><div class="text-xl font-bold">오늘 길이</div>${SHORT_OPTIONS.map(([sec, label]) => { const on = (store.get().short ?? null) === sec; return `<button data-action="short" data-value="${sec ?? ''}" aria-pressed="${on}" ${store.get().pick?.id === 'light' ? 'disabled' : ''} class="h-12 px-4 rounded-xl text-lg font-semibold disabled:opacity-30 ${on ? 'bg-accent text-white' : 'bg-surface2'}">${label}</button>`; }).join('')}</div>
            <div class="flex gap-3 items-center flex-wrap"><div class="text-xl font-bold">동네</div><select data-action="area" class="h-14 px-3 rounded-2xl bg-surface2 text-xl"><option value="">고르지 않음 (날씨 안 봄)</option>${AREAS.map(a => `<option value="${a.key}" ${s.area === a.key ? 'selected' : ''}>${a.name}</option>`).join('')}</select></div>
            <div class="text-base text-muted">날씨를 볼 때 이 동네의 대표 좌표만 보내요. 이름·기록은 보내지 않아요. 비·눈·언 땅·강추위·미세먼지 나쁨이면 실내를 추천해요.</div>
            <div class="flex gap-3 flex-wrap">${toggle('gymJump', !!s.gymJump, '헬스장에서 점프해도 돼요')}</div>
            <div class="text-base text-muted">꺼 두면 헬스장에서는 점프를 빼고 매트 운동만 해요.</div>`)}
          ${card('Records', '기록', `
            <div class="flex gap-3 flex-wrap">
              <button data-action="backup" class="h-12 px-4 rounded-xl text-lg font-semibold bg-accent text-white flex items-center gap-2">${icon('save')}클라우드에 보관</button>
              <label class="h-12 px-4 rounded-xl text-lg font-semibold bg-surface2 flex items-center cursor-pointer">백업 불러오기<input type="file" accept="application/json,.json" data-action="import" class="hidden"></label>
              <button data-action="rebuild" class="h-12 px-4 rounded-xl text-lg font-semibold bg-surface2">통계 다시 계산</button>
              <button data-action="reset" class="h-12 px-4 rounded-xl text-lg font-semibold ${confirmReset ? 'bg-prep text-onprep' : 'bg-surface2'}">${confirmReset ? '한 번 더 누르면 전부 지워요' : '전체 초기화'}</button>
            </div>
            <div class="text-base text-muted">기록 ${repo.sessions().length}개 · 마지막 보관 ${s.lastBackupAt ? esc(s.lastBackupAt) : '아직 없음'}<br>${esc(BACKUP_HINT)} 를 골라 주세요 (영상은 빠져요).</div>
            ${pendingImport ? `<div class="rounded-2xl bg-surface2 p-4 flex flex-col gap-3"><div class="text-lg font-semibold">지금 기록 ${pendingImport.lost}개가 이 백업에 없거나 옛 내용이에요. 불러오면 사라지고, 설정도 그때 것으로 바뀌어요.</div>
              <div class="flex gap-3 flex-wrap"><button data-action="importCancel" class="h-12 px-4 rounded-xl text-lg font-semibold bg-accent text-white">그만두기</button>
              <button data-action="importForce" class="h-12 px-4 rounded-xl text-lg font-semibold bg-surface">그래도 불러오기</button></div></div>` : ''}`)}
          ${card('AI Coach', 'AI 코치', `
            <div class="flex gap-3 items-center flex-wrap"><button data-action="askcoach" ${asking ? 'disabled' : ''} class="h-12 px-4 rounded-xl text-lg font-semibold bg-accent text-white">코치에게 지금 물어보기</button>
              <div data-ref="asked" role="status" class="text-lg">${esc(askedMsg)}</div></div>
            <div class="text-base text-muted">이제 키 없이 가족 연결로 코치를 불러요. 마지막 운동 기록으로 다음 운동 추천을 다시 받아요.</div>
            <div class="text-lg">${key ? `키 저장됨: <span class="nums">${esc(String(key).slice(0, 8))}…</span>` : '아래 키 칸은 이제 비워 둬도 돼요. 코치가 답하는 게 확인되면 없앨게요.'}</div>
            <div class="flex gap-3"><input data-ref="aikey" type="password" autocomplete="off" placeholder="sk-ant-… 붙여 넣기" class="flex-1 h-14 px-4 rounded-2xl bg-surface2 text-xl">
              <button data-action="savekey" class="h-12 px-4 rounded-xl text-lg font-semibold bg-accent text-white">저장</button>
              ${key ? '<button data-action="delkey" class="h-12 px-4 rounded-xl text-lg font-semibold bg-surface2">키 지우기</button>' : ''}</div>
            <div class="flex gap-3 items-center"><div class="text-xl font-bold">2급 심사일</div><input data-action="exam" type="date" value="${s.examDate ?? ''}" class="h-14 px-4 rounded-2xl bg-surface2 text-xl"></div>
            <textarea data-action="memo" maxlength="200" rows="2" placeholder="코치 메모·몸 상태 (예: 왼발 착지가 흔들려요) — AI 가 다음 추천에 반영" class="p-3 rounded-2xl bg-surface2 text-lg">${esc(s.parentNote ?? '')}</textarea>
            ${usageLine()}
            <div class="text-base text-muted">키는 이 아이패드에만 저장되고 백업 파일에도 들어가지 않아요.</div>`)}
          <div class="px-6 text-base text-muted">캐릭터 움직임 자료: 카네기멜런대 모션 캡처(mocap.cs.cmu.edu, NSF EIA-0196217), FS-Jump3D 피겨 선수 모션 캡처(CC BY-NC-SA 4.0, 캐릭터에 맞게 바꿈)</div>
        </div>
        <div class="flex flex-col gap-4">${videos()}</div>
      </div>
      ${previewUrl ? `<div class="fixed inset-0 z-50 flex items-center justify-center" style="background:color-mix(in srgb, var(--bg) 85%, transparent)">
        <div class="rounded-3xl bg-surface p-5 flex flex-col gap-3 items-center max-h-full overflow-y-auto">${backBtn('closepreview', 'self-start')}<video src="${previewUrl}" playsinline muted loop autoplay controls class="max-h-[560px] max-w-full rounded-2xl"></video></div></div>` : ''}
      ${trimEditor()}`;
    loopTrimVideo();
  }

  async function openTrim(clipId) {
    const c = await (await media()).getClip(clipId);
    if (!c) return;
    const duration = c.durationSec ?? 30;
    trimEd = { clipId, url: URL.createObjectURL(c.blob), duration: Math.round(duration * 10) / 10,
      start: c.trim?.startSec ?? 0, end: c.trim?.endSec ?? Math.min(duration, 12), by: c.trim?.by, reason: c.trim?.reason };
    render();
  }

  function doImport(obj, force = false) {
    const r = repo.importJson(obj, { force });
    if (r.error === 'wouldLose') { pendingImport = { obj, lost: r.lost }; render(); return; }
    pendingImport = null;
    if (r.ok) planDirty = true;
    flash(r.ok ? `백업 불러오기 완료 (기록 ${r.sessions}개)` : ({ notOurs: '이 앱 백업 파일이 아니에요', newerVersion: '더 새 버전 앱의 백업이에요', broken: '파일이 깨졌어요' }[r.error] ?? '불러오기 실패'));
  }

  const flash = (t, ms = 3000) => { msg = t; render(); setTimeout(() => { if (msg === t) { msg = ''; render(); } }, ms); };

  el.addEventListener('click', async e => {
    const b = e.target.closest('[data-action]');
    if (!b) return;
    const s = repo.settings();
    switch (b.dataset.action) {
      case 'back': leaveScreen(); break;
      case 'syncNow': sync.run(); break;
      case 'giftSave': {
        const field = name => b.closest('[data-gift]').querySelector(`[data-field="${name}"]`).value;
        const r = repo.saveGift({ id: b.dataset.id || undefined, name: field('name'), cost: Number(field('cost')) });
        if (r.ok) putGifts(giftCard(), { done: b.dataset.id, note: '선물을 저장했어요' });
        else el.querySelector('[data-ref="giftMsg"]').textContent = r.error === 'invalid' ? '이름(40자까지)과 점수(1~100000)를 확인해 주세요' : '저장 공간이 부족해서 저장하지 못했어요';
        break;
      }
      case 'giftOff': {
        const g = repo.gifts()[b.dataset.id];
        const r = g ? repo.saveGift({ ...g, off: !g.off }) : { ok: true };
        putGifts(giftCard(), { note: r.ok ? '' : '저장 공간이 부족해서 저장하지 못했어요' });
        break;
      }
      case 'logout': sync.signOut(); flash('로그아웃했어요. 이 기기의 기록은 그대로예요'); break;
      case 'toggle':
        if (b.dataset.key === 'voiceNext') { // 기기마다 따로: 가족 맞추기로 다른 기기의 마이크가 켜지면 안 됨
          if (local.get('voiceNext')) { local.remove('voiceNext'); render(); break; }
          const got = await voice.ask();
          if (got === 'ok') { local.set('voiceNext', true); flash('말로 넘기기를 켰어요'); render(); }
          else flash(got === 'denied' ? '마이크를 쓸 수 없어요. 기기 설정에서 마이크를 허락해 주세요' : '지금은 말을 알아들을 수 없어요. 인터넷을 확인해 주세요');
          break;
        }
        repo.saveSettings({ [b.dataset.key]: !s[b.dataset.key] }); if (b.dataset.key === 'growthSpurt' || b.dataset.key === 'gymJump') planDirty = true; render(); break;
      case 'ice': {
        const { iceHours: cur, iceFromDays } = weeklyLoad({ date: today(), sessions: [], settings: s, days: repo.days() });
        const hours = Math.min(40, Math.max(iceFromDays, Math.round((cur + Number(b.dataset.delta)) * 2) / 2));
        repo.saveSettings(typeIce(weekStartOf(today()), hours));
        render();
        break;
      }
      case 'place': {
        const p = b.dataset.value;
        let places;
        if (p === 'home' || p === 'gym') places = [p]; // 실내는 하나만
        else {
          places = store.get().places.filter(x => x !== 'home' && x !== 'gym');
          places = places.includes(p) ? places.filter(x => x !== p) : [...places, p];
          if (!places.length) places = ['home'];
        }
        repo.saveSettings({ places }); store.set({ places }); planDirty = true; render(); break;
      }
      case 'short': store.set({ short: b.dataset.value ? Number(b.dataset.value) : null }); planDirty = true; render(); break;
      case 'iceWed': repo.saveSettings({ iceWed: b.dataset.value }); planDirty = true; render(); break;
      case 'theme': repo.saveSettings({ theme: b.dataset.value }); store.set({ themeTick: Date.now() }); render(); break;
      case 'testsound': await audio.unlock(); audio.play('count'); setTimeout(() => audio.play('go'), 500); setTimeout(() => audio.play('setDone'), 1200); break;
      case 'backup': backup.run().then(r => { if (BACKUP_MSG[r]) flash(BACKUP_MSG[r]); }); break;
      case 'importForce': { const obj = pendingImport.obj; pendingImport = null; doImport(obj, true); break; }
      case 'importCancel': pendingImport = null; render(); break;
      case 'rebuild': repo.rebuild(); flash('통계를 다시 계산했어요'); break;
      case 'reset':
        if (!confirmReset) { confirmReset = true; render(); setTimeout(() => { confirmReset = false; render(); }, 4000); break; }
        sync?.signOut(); // 먼저: 아니면 서버 기록이 바로 되살아난다
        for (const k of ['sessions', 'sessions.bak', 'days', 'days.bak', 'journal.drafts', 'progress', 'stats', 'settings', 'settingsAt', 'settingsOther', 'gifts', 'gifts.bak', 'requests', 'requests.bak', 'answers', 'answers.bak', 'opinions', 'opinions.bak', 'voiceNext', 'run', 'swaps']) local.remove(k);
        confirmReset = false; flash(sync ? '이 기기에서 전부 지웠어요. 서버 기록은 남아 있어요' : '전부 지웠어요'); break;
      case 'savekey': {
        const v = el.querySelector('[data-ref="aikey"]').value.trim();
        if (!/^sk-ant-/.test(v)) { flash('키 모양이 이상해요 (sk-ant- 로 시작)'); break; }
        local.set('ai.key', v); flash('키를 저장했어요'); break;
      }
      case 'delkey': local.remove('ai.key'); flash('키를 지웠어요'); break;
      case 'preview': {
        const c = await (await media()).getClip(b.dataset.clip);
        if (c) { previewUrl = URL.createObjectURL(c.blob); render(); }
        break;
      }
      case 'closepreview': closePreview(); break;
      case 'studyLevel': studyLevel = studyLevel === b.dataset.level ? '' : b.dataset.level; render(); break;
      case 'trim': openTrim(b.dataset.clip); break;
      case 'tclose': closeTrim(); break;
      case 'tsave':
        await (await media()).setTrim(trimEd.clipId, { startSec: trimEd.start, endSec: trimEd.end, by: 'parent' });
        URL.revokeObjectURL(trimEd.url); trimEd = null; flash('구간을 저장했어요'); refreshClips();
        break;
      case 'askcoach': {
        if (asking) break;
        // 답이 1분쯤 걸려 그사이 적던 글자를 지키려고 단추와 한 줄만 바꾼다
        const show = (on, text) => {
          asking = on; askedMsg = text;
          const btn = el.querySelector('[data-action="askcoach"]');
          if (btn) { btn.disabled = on; el.querySelector('[data-ref="asked"]').textContent = text; }
        };
        show(true, '코치가 생각하고 있어요…');
        const r = await coach.askNow(today()).catch(() => ({ status: 'failed', error: 'app' }));
        if (r.status === 'saved' && r.forDate === today()) {
          const at = store.get().screen;
          if (at === 'settings') planDirty = true; else if (at !== 'player') rebuildPlan?.();
        }
        show(false, r.status === 'saved' ? `코치가 답했어요 (${r.forDate} 운동 추천)`
          : r.status === 'nokey' ? '가족 연결이 필요해요. 위에서 로그인해 주세요.'
          : r.status === 'restDay' ? '앞으로 며칠은 쉬는 날이라 코치를 부르지 않았어요.'
          : r.error === 'nosession' ? '운동 기록이 하나 생긴 뒤에 물어볼 수 있어요.'
          : `지금은 안 돼요 (${r.error}). 규칙 추천으로 운동할 수 있어요.`);
        break;
      }
      case 'tai': {
        flash('AI 가 영상을 보고 있어요…');
        const r = await autoTrim({ media, ai, clipId: trimEd.clipId });
        if (r && trimEd) { Object.assign(trimEd, { start: r.startSec, end: r.endSec, by: r.by, reason: r.reason }); }
        flash(r?.by === 'ai' ? 'AI 가 구간을 골랐어요' : `AI 를 못 써서 움직임으로 골랐어요${r?.aiError ? ` (${r.aiError})` : ''}`);
        break;
      }
      case 'delvideo': {
        await (await media()).deleteClip(b.dataset.clip);
        const map = { ...(s.videoMap ?? {}) }; delete map[b.dataset.ex];
        repo.saveSettings({ videoMap: map });
        onVideoChanged?.();
        flash('영상을 지웠어요'); refreshClips();
        break;
      }
      default: break;
    }
  });

  el.addEventListener('submit', async e => {
    e.preventDefault();
    const f = e.target, b = f.querySelector('button');
    if (b.disabled) return;
    b.disabled = true; b.textContent = '로그인하는 중';
    const r = await cloud.signIn(f.elements.email.value.trim(), f.elements.password.value);
    if (!r.ok) { // 다시 그리면 적은 글자가 사라지므로 단추와 한 줄만
      b.disabled = false; b.textContent = '로그인';
      el.querySelector('[data-ref="sync"]').textContent = LOGIN_KO[r.error] ?? LOGIN_KO.failed;
      return;
    }
    render();
    await sync.run();
    if (!document.activeElement?.matches('input, textarea')) render(); // 그 사이 적던 글자를 지키려고
  });

  el.addEventListener('change', async e => {
    const t = e.target;
    const s = repo.settings();
    if (t.dataset.action === 'volume') { repo.saveSettings({ volume: Number(t.value) }); audio.setVolume(Number(t.value) / 100); render(); }
    if (t.dataset.action === 'quietFrom') repo.saveSettings({ quietFromHour: Number(t.value) });
    if (t.dataset.action === 'area') { repo.saveSettings({ area: t.value || null }); planDirty = true; } // 메뉴로 돌아가면 그날 예보를 받음
    if (t.dataset.action === 'exam') repo.saveSettings({ examDate: t.value || null });
    if (t.dataset.action === 'memo') { repo.saveSettings({ parentNote: t.value.slice(0, 200) }); flash('메모 저장 — 다음 AI 추천에 반영'); }
    if (t.dataset.action === 'tstart' && trimEd) { trimEd.start = Math.min(Number(t.value), trimEd.end - 1); render(); }
    if (t.dataset.action === 'tend' && trimEd) { trimEd.end = Math.max(Number(t.value), trimEd.start + 1); render(); }
    if (t.dataset.action === 'upload' && t.files?.[0]) {
      const f = t.files[0], study = studyClip(t.dataset.ex);
      if (f.size > MAX_MB * MB) { flash(`영상이 너무 커요(${fmtMB(f.size)}). ${study ? `${MAX_MB}MB 안쪽으로 줄여` : '30초 안쪽으로 잘라'} 주세요`); return; }
      if (!study && f.size > WARN_MB * MB) flash(`큰 영상이에요(${fmtMB(f.size)}). 짧게 자르면 더 좋아요`);
      const durationSec = await videoDuration(f);
      try {
        const clipId = await (await media()).putClip({ exerciseId: t.dataset.ex, blob: f, durationSec });
        if (study) { flash(`${study.name} 영상 저장!`); refreshClips(); return; }
        repo.saveSettings({ videoMap: { ...repo.settings().videoMap, [t.dataset.ex]: clipId } });
        onVideoChanged?.();
        flash(`${byId(t.dataset.ex).name} 영상 저장! 시범 구간 고르는 중…`);
        autoTrim({ media, ai, clipId }).then(r => { flash(r?.by === 'ai' ? 'AI 가 시범 구간을 골랐어요' : '움직임으로 시범 구간을 골랐어요'); refreshClips(); }).catch(() => {});
      } catch {
        flash('저장 공간이 부족해요. 다른 영상을 지워 주세요');
      }
      refreshClips();
    }
    if (t.dataset.action === 'bulkupload' && t.files?.length && !bulkBusy) {
      bulkBusy = '준비'; render();
      const files = []; // 묶음(zip)은 안에 든 영상으로 펼친다
      let badZip = 0;
      for (const f of [...t.files]) {
        if (!/\.zip$/i.test(f.name)) { files.push({ name: f.name, size: f.size, open: () => f }); continue; }
        try { files.push(...await listZip(f)); } catch { badZip++; }
      }
      const { matched, skipped } = matchClipFiles(files.map(f => f.name), new Set([...ex4video, ...STUDY_CLIPS].map(x => x.id)), STUDY_CLIPS);
      let ok = 0, big = 0, failed = 0, full = false;
      for (const [i, m] of matched.entries()) {
        bulkBusy = `${i + 1}/${matched.length}`; render();
        const f = files[m.index];
        if (f.size > MAX_MB * MB) { big++; continue; }
        try {
          const blob = await f.open();
          // 이미 시범 구간만 잘라 둔 영상이라 자동 구간 고르기(AI)는 하지 않는다
          const clipId = await (await media()).putClip({ exerciseId: m.exId, blob, durationSec: await videoDuration(blob) });
          if (!studyClip(m.exId)) repo.saveSettings({ videoMap: { ...repo.settings().videoMap, [m.exId]: clipId } }); // 그사이 바뀐 연결을 지우지 않게 매번 새로 읽음
          ok++;
        } catch (err) {
          failed++;
          if (err?.name === 'QuotaExceededError') { full = true; break; } // 공간이 없으면 더 넣어도 실패
        }
      }
      bulkBusy = '';
      t.value = '';
      if (ok) onVideoChanged?.();
      const n = r => skipped.filter(x => x.reason === r).length;
      flash([`영상 ${ok}개 저장`, n('alt') && `대안 ${n('alt')}개 건너뜀`, n('noid') && `이름이 안 맞는 ${n('noid')}개 건너뜀`, n('dup') && `같은 번호 ${n('dup')}개는 마지막 것만`, big && `${big}개는 너무 커서 뺌`, badZip && `묶음 파일 ${badZip}개는 못 열었어요. 다시 받아 주세요`, full ? '저장 공간이 부족해서 멈췄어요' : failed && `${failed}개는 못 읽었어요`].filter(Boolean).join(' · '), 10000);
      refreshClips();
    }
    if (t.dataset.action === 'import' && t.files?.[0]) {
      pendingImport = null;
      try {
        doImport(JSON.parse(await t.files[0].text()));
      } catch { flash('파일을 읽을 수 없어요'); }
    }
  });

  store.subscribe((st, prev) => {
    if (st.screen !== 'settings') return;
    if (prev.screen !== 'settings') { pendingImport = null; render(); refreshClips(); return; }
    const line = st.syncTick !== prev.syncTick && el.querySelector('[data-ref="sync"]'); // 적던 글자를 지키려고 한 줄만
    if (line) line.textContent = SYNC_KO(sync.status());
    if (st.syncTick !== prev.syncTick || st.recordsTick !== prev.recordsTick) refreshGifts();
    if (st.recordsTick !== prev.recordsTick) { // 다른 기기에서 바뀐 동네·켜고 끄기를 그 자리에서만 고침 (옛 값을 보고 누르지 않게)
      const s = repo.settings();
      const area = el.querySelector('[data-action="area"]');
      if (area && document.activeElement !== area) area.value = s.area ?? '';
      el.querySelectorAll('[data-action="toggle"]').forEach(b => { b.outerHTML = toggle(b.dataset.key, !!s[b.dataset.key], b.textContent); });
    }
  });
  return {
    render,
    isOpen: () => !!(trimEd || previewUrl),
    back: () => { if (previewUrl) closePreview(); else if (trimEd) closeTrim(); },
    leave: leaveScreen,
  };
}
