// 피겨 공부 — 글·영상·카드·확인 문제·만화·이야기. 아이와 부모가 같이 본다. 외운 카드·틀린 문제·읽은 만화는 이 기기에만 저장한다.
import { esc, clock } from '../format.js';
import { icon, backBtn } from '../icons.js';
import { GUIDES } from '../../data/study/guides.js';
import { COMICS, COMIC_PARTS } from '../../data/study/comics.js';
import { TOPICS, CARDS, QUIZ } from '../../data/study/study.js';
import { STORIES } from '../../data/stories.js';
import { VIDEO_LEVELS } from '../../data/study/videos.js';
import { skatingFor } from '../../data/skating.js';
import { viewerTheme } from '../components/figure.js';
import { GROUPS, UNCHECKED, clipsOf, groupOf, comicOf, needsCoach, nextCards, mark, clipIdOf } from '../../domain/study.js';

const TABS = { guides: '글', videos: '영상', cards: '카드', quiz: '문제', comics: '만화', stories: '이야기' };
const FEET = '<p class="text-sm font-semibold text-center -mt-2 mb-4"><span style="color:var(--lf)">왼발(파랑)</span> <span class="ml-3" style="color:var(--rf)">오른발(빨강)</span></p>';
const NOTE = '<p class="rounded-2xl bg-surface2 px-4 py-3 text-[15px] text-muted">코치 확인 전이에요. 자세는 코치 선생님 말씀을 먼저 따라 주세요.</p>';
const PRIMARY = 'min-h-[56px] px-6 rounded-2xl bg-go text-ongo text-lg font-bold';
const PLAIN = 'min-h-[52px] px-5 rounded-2xl bg-surface2 text-base font-semibold text-left';

const shuffle = list => {
  const a = [...list];
  for (let i = a.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [a[i], a[j]] = [a[j], a[i]];
  }
  return a;
};
const btn = (action, arg, text, cls = PLAIN) => `<button data-action="${action}" data-arg="${arg}" class="${cls}">${text}</button>`;
const row = (action, arg, text, sub = '') => `<button data-action="${action}" data-arg="${arg}" class="w-full min-h-[56px] py-2.5 border-t border-line flex items-center gap-3 text-left text-[17px] font-semibold"><span class="flex-1">${text}</span>${sub ? `<span class="shrink-0 text-sm font-medium text-muted">${sub}</span>` : ''}<span class="text-muted">${icon('chevronRight')}</span></button>`;
const TALE_GROUPS = ['path', 'parents']; // 긴 이야기는 글 대신 이야기 탭에
const episodes = Object.keys(COMICS);
const panel = (k, i) => `src="assets/study/toon/${k}-${i}.webp" width="780" height="${i > 4 ? 630 : 624}"`;
const SLOW = `<button data-action="slow" aria-pressed="false" class="${PLAIN} aria-pressed:bg-go aria-pressed:text-ongo">느리게 보기</button>`;
const videoItem = key => VIDEO_LEVELS.flatMap(l => l.groups).flatMap(g => g.items).find(x => x.key === key);

export function mountStudy(el, { store, local, media, leave = () => store.set({ screen: 'menu' }) }) {
  // stack: 뒤로 가기용으로 지나온 화면과 스크롤 자리를 쌓는다
  let view, stack;
  const saved = () => ({ known: {}, wrong: {}, read: {}, ...local.get('study', {}) });
  const save = (name, id, on) => { const s = saved(); local.set('study', { ...s, [name]: mark(s[name], id, on) }); };

  function deck(topic, left) {
    const { known } = saved();
    return CARDS.filter(c => (!topic || c[1] === topic) && (!left || !known[c[0]])).map(c => c[0]);
  }
  const newCards = (topic = '', left = true) => ({ page: 'cards', topic, left, list: deck(topic, left), shown: false });
  const newQuiz = (list, topic = '', key = '') => ({
    page: 'quiz', topic, key, i: 0, picked: null, missed: [],
    list: list.map(q => ({ q, opts: shuffle(q[3]) })),
  });
  function quizFor(topic) {
    const { wrong } = saved();
    const pool = QUIZ.filter(q => (topic === 'wrong' ? wrong[q[0]] : !topic || q[1] === topic));
    return newQuiz(shuffle(pool).slice(0, 10), topic);
  }

  const chips = (action, items, on) => `<div class="flex flex-wrap gap-2">${items.map(([k, t]) => `<button data-action="${action}" data-arg="${k}" aria-pressed="${k === on}" class="min-h-[44px] px-4 rounded-full text-[15px] font-semibold ${k === on ? 'bg-go text-ongo' : 'bg-surface2'}">${t}</button>`).join('')}</div>`;
  const topics = [['', '전체'], ...Object.entries(TOPICS)];
  const fig = f => (f ? `<div class="fig small">${f}</div>` : '');

  const pages = {
    guides: () => `<div class="grid grid-cols-2 portrait:grid-cols-1 short:grid-cols-1 gap-x-10 gap-y-7">${Object.entries(GROUPS).filter(([g]) => !TALE_GROUPS.includes(g)).map(([g, name]) => `<section>
        <h2 class="text-xl font-bold mb-2">${name}</h2>${Object.keys(GUIDES).filter(k => groupOf(k) === g).map(k => row('guide', k, GUIDES[k].t)).join('')}</section>`).join('')}</div>`,

    guide: () => {
      const g = GUIDES[view.key], group = groupOf(view.key), clips = clipsOf(view.key), comic = comicOf(view.key);
      const quiz = QUIZ.filter(q => q[5] === view.key).length;
      const text = ([h, b]) => `<h2>${h}</h2>${Array.isArray(b) ? (t => `<${t}>${b.map(x => `<li>${x}</li>`).join('')}</${t}>`)(h.includes('순서') ? 'ol' : 'ul') : `${b.startsWith('<') ? b : `<p>${b}</p>`}`}`;
      const more = `${quiz ? `<p>${btn('guideQuiz', view.key, `확인 문제 ${quiz}개 풀기`, PRIMARY)}</p>` : ''}
        ${g.next.length ? `<h2>이어서 읽기</h2>${g.next.map(k => row('guide', k, GUIDES[k].t)).join('')}` : ''}
        ${clips.length ? `<h2>참고 영상</h2><p class="text-muted text-[15px]">누르면 유튜브로 열려요.</p><ul>${clips.map(c => `<li><a target="_blank" rel="noopener" href="https://www.youtube.com/watch?v=${c[1]}${c[2] ? `&t=${c[2]}s` : ''}">${esc(c[3])}</a> <span class="text-muted text-sm">${esc(c[4])}${c[2] ? `, ${clock(c[2])}부터` : ''}</span></li>`).join('')}</ul>
          ${!g.story && clips.some(c => !c[11]) ? '<p class="text-muted text-[15px]">읽을 수 있는 자막이 없는 영상이 있어요. 그 영상에 대한 글은 영상을 옮긴 것이 아니라 일반적인 설명이에요.</p>' : ''}` : ''}`;
      if (g.story) return `<article class="read">
        <div class="novel"><p class="kind">${g.lv} · 읽는 데 ${g.min}분쯤</p><h1 tabindex="-1">${g.t}</h1><p class="lead">${g.lead}</p>${g.html}<p class="fin">끝</p></div>
        <h2>엄마에게 남는 것</h2><ul>${g.mom.map(x => `<li>${x}</li>`).join('')}</ul>
        <h2>아이에게는</h2><p>${g.kid}</p>
        <p class="text-muted text-[15px]">${g.lv === '실화' ? '사실을 바탕으로 장면을 이야기답게 이어 썼어요. ' : ''}${g.src} 그림은 상상해서 그린 것이라 실제 인물의 모습이 아니에요.</p>
        ${comic ? btn('comic', comic, `만화로 보기: ${COMICS[comic].t}`) : ''}${more}</article>`;
      return `<article class="read">
        <p class="text-sm font-semibold text-muted">${g.lv}</p><h1 tabindex="-1">${g.t}</h1>
        ${UNCHECKED[group] ? NOTE : ''}<p>${g.lead}</p>
        ${comic ? btn('comic', comic, `만화로 먼저 보기: ${COMICS[comic].t}`) : ''}
        ${g.figs.map(f => `<div class="fig">${f}</div>`).join('')}${g.figs.some(f => /var\(--[lr]f\)|assets\/study\/(?!story)/.test(f)) ? FEET : ''}
        ${g.body.map(text).join('')}
        <h2>${g.sec ? '엄마가 해 볼 것' : '엄마가 볼 곳'}</h2><ul>${g.watch.map(x => `<li>${x}</li>`).join('')}</ul>
        <h2>아이에게는</h2><p>${g.kid}</p>
        ${more}
      </article>`;
    },

    videos: () => {
      const level = VIDEO_LEVELS.find(l => l.key === view.level);
      return `<div class="flex flex-col gap-5">${chips('videoLevel', VIDEO_LEVELS.map(l => [l.key, l.t]), level.key)}
        <p class="rounded-2xl bg-surface2 px-4 py-3 text-[15px] text-muted">혼자 새로 시도하지 말고, 코치 선생님과 배운 동작만 얼음에서 연습해요.</p>
        <div class="grid grid-cols-2 portrait:grid-cols-1 short:grid-cols-1 gap-x-10 gap-y-7">${level.groups.map(g => `<section><h2 class="text-xl font-bold mb-2">${g.t}</h2>${g.items.map(x => row('video', x.key, x.t, `영상 ${x.v.length}개`)).join('')}</section>`).join('')}</div></div>`;
    },

    video: () => {
      const x = videoItem(view.key), [id, from, to, name, channel, lang, scenes] = x.v[view.i];
      const { mine } = view; // 직접 올린 영상
      const fits = !mine || Math.abs(mine.sec - (to - from)) <= 3; // 길이가 다르게 잘렸으면 장면 시각이 안 맞는다
      const marks = fits ? scenes : [];
      const src = `https://www.youtube-nocookie.com/embed/${id}?start=${from}&end=${to}&enablejsapi=1&playsinline=1&rel=0`;
      return `<div class="max-w-4xl mx-auto"><h1 tabindex="-1" class="text-[28px] font-bold tracking-tight">${x.t}</h1><p class="mb-4 text-lg text-muted">${x.d}</p>
        ${skatingFor(x.key) ? `<div class="mb-4">${chips('videoShow', [['film', '동영상'], ['doll', '캐릭터']], view.doll ? 'doll' : 'film')}</div>` : ''}
        ${view.doll ? `<div data-doll class="relative overflow-hidden w-full aspect-video narrow:aspect-square rounded-2xl bg-surface2"><p role="status" class="p-6 text-lg">캐릭터를 불러오고 있어요.</p></div>
          <div class="mt-4">${SLOW}</div>
          <p class="mt-4 text-[15px] text-muted">동작의 순서와 모양을 보여 줘요. 끌어서 돌려 볼 수 있어요. 얼음 위 초록 선은 왼발, 주황 선은 오른발이 지나간 자리예요. 자세한 자세는 동영상과 코치님 설명을 따라요.</p>
          ${x.guide ? `<div class="mt-4">${btn('guide', x.guide, `설명 읽기: ${GUIDES[x.guide].t}`)}</div>` : ''}</div>` : `
        ${x.v.length > 1 ? `<div class="mb-4">${chips('videoPick', x.v.map((v, i) => [i, `${i + 1}. ${esc(v[3])}`]), view.i)}</div>` : ''}
        ${mine ? `<video src="${mine.url}" playsinline controls preload="metadata" aria-label="${esc(name)}" class="w-full aspect-video rounded-2xl bg-surface2"></video>` : navigator.onLine === false ? '<p role="status" class="rounded-2xl bg-surface2 px-4 py-6 text-lg">인터넷에 연결되면 영상을 볼 수 있어요.</p>'
          : `<iframe src="${src}" title="${esc(name)}" class="w-full aspect-video rounded-2xl bg-surface2" allow="autoplay; encrypted-media; picture-in-picture; fullscreen" allowfullscreen referrerpolicy="strict-origin-when-cross-origin"></iframe>`}
        ${!mine && navigator.onLine === false ? '' : `<div class="mt-4 flex flex-wrap gap-2.5">${marks[0]?.[0] === from ? '' : btn('seek', from, '처음부터')}${marks.map(([s, t]) => btn('seek', s, `<span class="nums text-muted mr-2">${clock(mine ? s - from : s)}</span>${esc(t)}`)).join('')}${SLOW}</div>`}
        <p class="mt-4 text-[15px] text-muted">${mine ? '직접 올린 영상이에요.' : `${clock(from)}부터 ${clock(to)}까지 필요한 부분만 나와요.`}${lang === 'en' ? ' 영어로 설명하는 영상이에요.' : ''}${channel ? ` 만든 곳: ${esc(channel)}` : ''}</p>
        <div class="mt-4 flex flex-wrap gap-3">${x.guide ? btn('guide', x.guide, `설명 읽기: ${GUIDES[x.guide].t}`) : ''}<a href="https://www.youtube.com/watch?v=${id}" target="_blank" rel="noopener" class="${PLAIN} inline-flex items-center">유튜브에서 전체 보기</a></div></div>`}`;
    },

    cards: () => {
      const { known } = saved();
      const all = CARDS.filter(c => !view.topic || c[1] === view.topic);
      const n = all.filter(c => known[c[0]]).length;
      const c = CARDS.find(x => x[0] === view.list[0]);
      return `<div class="max-w-2xl mx-auto flex flex-col gap-4">${chips('cardTopic', topics, view.topic)}
        <label class="min-h-[44px] flex items-center gap-3 text-base font-semibold"><input type="checkbox" data-action="cardLeft" class="w-6 h-6" ${view.left ? 'checked' : ''}>아직 못 외운 카드만</label>
        <div><p class="text-sm font-semibold text-muted nums mb-1.5">외운 카드 ${n} / ${all.length}</p><div class="h-2 rounded-full bg-surface2 overflow-hidden"><div class="h-full bg-go" style="width:${100 * n / all.length}%"></div></div></div>
        ${NOTE}
        ${c ? `<div class="card rounded-3xl p-6 short:p-4 text-center"><h1 tabindex="-1" class="text-2xl font-bold leading-snug">${c[2]}</h1>${fig(c[5])}
          ${view.shown ? `<p role="status" class="mt-5 text-xl leading-relaxed">${c[3]}</p><p class="mt-3">${btn('guide', c[4], `설명 읽기: ${GUIDES[c[4]].t}`)}</p>
            <div class="mt-5 grid grid-cols-2 gap-3">${btn('card', '', '헷갈려요', 'min-h-[60px] rounded-2xl bg-surface2 text-lg font-bold')}${btn('card', '1', '알아요', 'min-h-[60px] rounded-2xl bg-go text-ongo text-lg font-bold')}</div>
            <p class="mt-3 text-sm text-muted">“헷갈려요”를 누르면 조금 뒤에 다시 나와요.</p>`
          : `<div class="mt-6">${btn('show', '', '답 보기', PRIMARY)}</div>`}</div>`
        : `<div class="card rounded-3xl p-6 text-center"><h1 tabindex="-1" class="text-2xl font-bold">${n === all.length ? '남은 카드가 없어요. 모두 외웠어요!' : '이 묶음을 끝까지 봤어요!'}</h1><div class="mt-5">${btn('cardAll', '', '처음부터 다시 보기', PRIMARY)}</div></div>`}</div>`;
    },

    quiz: () => {
      const wrong = QUIZ.filter(q => saved().wrong[q[0]]).length;
      const head = view.key ? `<p class="text-base font-semibold text-muted">${GUIDES[view.key].t}</p>`
        : chips('quizTopic', wrong || view.topic === 'wrong' ? [...topics, ['wrong', `틀린 문제 ${wrong}`]] : topics, view.topic);
      const wrap = body => `<div class="max-w-2xl mx-auto flex flex-col gap-4">${head}${NOTE}${body}</div>`;
      if (!view.list.length) return wrap('<h1 tabindex="-1" class="text-2xl font-bold">틀린 문제가 없어요.</h1>');
      const total = view.list.length, cur = view.list[view.i];
      if (!cur) {
        const keys = [...new Set(view.missed.map(q => q[5]))];
        return wrap(`<div class="card rounded-3xl p-6 text-center"><h1 tabindex="-1" class="text-2xl font-bold nums">${total}문제 중 ${total - view.missed.length}문제 맞았어요</h1>
          <p class="mt-2 text-lg">${view.missed.length ? '틀린 문제는 설명을 한 번 읽고 다시 풀면 오래 기억나요.' : '완벽해요. 이제 서로 문제를 내 보세요.'}</p>
          <div class="mt-5 flex flex-wrap justify-center gap-3">${view.missed.length ? btn('retry', '', `틀린 ${view.missed.length}문제 다시 풀기`, PRIMARY) : ''}${btn('again', '', '새로 풀기')}</div></div>
          ${keys.length ? `<section><h2 class="text-xl font-bold mb-2">다시 볼 설명</h2>${keys.map(k => row('guide', k, GUIDES[k].t)).join('')}</section>` : ''}`);
      }
      const { q, opts } = cur, done = view.picked != null, right = q[3][0];
      return wrap(`<div class="card rounded-3xl p-6 short:p-4"><p class="text-sm font-semibold text-muted nums">${view.i + 1} / ${total}</p>
        <h1 tabindex="-1" class="mt-1 text-2xl font-bold leading-snug">${q[2]}</h1>${fig(q[6])}
        <div class="mt-5 grid gap-2.5">${opts.map((o, i) => {
          const mk = !done ? '' : o === right ? 'border-go' : i === view.picked ? 'border-accent' : 'opacity-50';
          return `<button data-action="pick" data-arg="${i}" ${done ? 'disabled' : ''} class="min-h-[56px] px-5 py-2.5 rounded-2xl border-2 ${mk || 'border-line'} text-left text-lg font-semibold flex items-center gap-3"><span class="flex-1">${o}</span>${done && o === right ? icon('check') : done && i === view.picked ? icon('x') : ''}</button>`;
        }).join('')}</div>
        ${done ? `<div role="status" class="mt-5"><p class="text-xl font-bold" tabindex="-1" data-focus>${opts[view.picked] === right ? '맞았어요!' : `아쉬워요. 정답은 “${right}”`}</p><p class="mt-1.5 text-lg leading-relaxed">${q[4]}</p></div>
          <div class="mt-4 flex flex-wrap gap-3">${btn('next', '', view.i + 1 < total ? '다음 문제' : '결과 보기', PRIMARY)}${btn('guide', q[5], `설명 읽기: ${GUIDES[q[5]].t}`)}</div>` : ''}</div>`);
    },

    comics: () => {
      const { read } = saved(), n = episodes.filter(k => read[k]).length;
      const book = k => {
        const c = COMICS[k];
        return `<div class="slot"><button data-action="comic" data-arg="${k}" class="book p${c.part}"><span class="spine"><span>${episodes.indexOf(k) + 1}화</span><span>${read[k] ? `읽음 ${icon('check')}` : c.badge}</span></span>
          <img ${panel(k, c.cover)} alt="" loading="lazy"><b>${c.t}</b><small>${c.sub}</small></button></div>`;
      };
      return `<div class="flex flex-col gap-4">
        ${chips('comicPart', [['', '전체'], ...Object.entries(COMIC_PARTS).map(([i, [, , short]]) => [i, `${i}부 ${short}`])], view.part ?? '')}
        <div><p class="text-sm font-semibold text-muted nums mb-1.5">읽은 만화 ${n} / ${episodes.length}</p><div class="h-2 rounded-full bg-surface2 overflow-hidden"><div class="h-full bg-go" style="width:${100 * n / episodes.length}%"></div></div></div>
        ${Object.entries(COMIC_PARTS).filter(([i]) => !view.part || i === view.part).map(([i, [name, about]]) => `<section class="bookcase"><h2 class="text-xl font-bold">${i}부. ${name}</h2><p class="text-[15px] text-muted">${about}</p>
          <div class="books">${episodes.filter(k => COMICS[k].part === +i).map(book).join('')}</div></section>`).join('')}</div>`;
    },

    comic: () => {
      const { key } = view, c = COMICS[key], i = episodes.indexOf(key), prev = episodes[i - 1], next = episodes[i + 1];
      const quiz = QUIZ.filter(q => q[5] === key).length;
      return `<div class="max-w-4xl mx-auto"><p class="text-sm font-semibold text-muted">${i + 1}화 · ${c.badge}</p><h1 tabindex="-1" class="text-[28px] font-bold tracking-tight">${c.t}</h1><p class="mb-4 text-lg text-muted">${c.sub}</p>${needsCoach(key) ? `<div class="mb-4">${NOTE}</div>` : ''}
        <div class="grid grid-cols-2 narrow:grid-cols-1 gap-3">${c.p.map((p, j) => `<img ${panel(key, j + 1)} alt="${j + 1}번째 칸. ${esc(p)}" ${j > 1 ? 'loading="lazy"' : ''} class="w-full h-auto rounded-xl">`).join('')}</div>
        <div class="mt-5 flex flex-wrap gap-3">${next ? btn('comicTurn', next, `다음 만화: ${COMICS[next].t}`, PRIMARY) : ''}${prev ? btn('comicTurn', prev, `이전 만화: ${COMICS[prev].t}`) : ''}${c.g.map(g => btn('guide', g, `글로 읽기: ${GUIDES[g].t}`)).join('')}${quiz ? btn('guideQuiz', key, `확인 문제 ${quiz}개 풀기`) : ''}</div></div>`;
    },

    stories: () => `<div class="flex flex-col gap-8">${TALE_GROUPS.map(s => `<section><h2 class="text-xl font-bold mb-3">${GROUPS[s]}</h2>
        <div class="tales">${Object.keys(GUIDES).filter(k => groupOf(k) === s).map(k => { const g = GUIDES[k]; return `<button data-action="guide" data-arg="${k}" class="tale"><img src="assets/study/story/${g.cover}.webp" width="1200" height="800" alt="" loading="lazy"><b>${g.t}</b><span>${g.note}</span><small>${g.lv} · 읽는 데 ${g.min}분쯤</small></button>`; }).join('')}</div></section>`).join('')}
      <section><h2 class="text-xl font-bold mb-2">한 줄 이야기</h2><ul>${STORIES.map(s => `<li class="py-3.5 border-t border-line first:border-t-0 text-lg">${esc(s)}</li>`).join('')}</ul></section></div>`,
  };

  function render(top = 0) {
    const tab = TABS[view.page] && !view.key ? view.page : null;
    el.innerHTML = `
      <header class="min-h-[76px] short:min-h-[60px] shrink-0 px-6 portrait:px-3 py-2 flex flex-wrap items-center gap-x-4 gap-y-2">
        ${backBtn()}
        <div class="text-[28px] short:text-2xl font-bold tracking-tight">피겨 공부</div>
        ${tab ? `<div class="seg ml-auto narrow:ml-0 narrow:w-full">${Object.entries(TABS).map(([k, t]) => `<button data-action="tab" data-arg="${k}" aria-pressed="${k === tab}" class="flex-1 h-11 px-4 text-base ${k === tab ? 'on' : ''}">${t}</button>`).join('')}</div>` : ''}
      </header>
      <div data-body class="flex-1 min-h-0 scroll-y px-6 portrait:px-4 pt-3 pb-10">${pages[view.page]()}</div>`;
    el.querySelector('[data-body]').scrollTop = top;
    el.querySelector('[data-focus], h1[tabindex]')?.focus({ preventScroll: true });
    doll?.stop();
    if (view.doll) showDoll();
  }
  const body = () => el.querySelector('[data-body]').scrollTop;
  const go = next => { stack.push([view, body()]); view = next; render(); };
  const swap = (next, top) => { view = next; render(top); };

  // 캐릭터: 화면은 하나만 만들어 두고 자리만 옮긴다
  let doll = null, dollBox, turn = 0;
  async function showDoll(slow = 1) {
    const at = view, n = ++turn, alive = () => n === turn && view === at && store.get().screen === 'study';
    try {
      const { createCharacterViewer } = await import('../three/character-viewer.js');
      if (!alive()) return;
      if (!doll) {
        dollBox = document.createElement('div');
        dollBox.className = 'absolute inset-0';
        doll = createCharacterViewer(dollBox);
      }
      doll.setTheme(viewerTheme(document.body.dataset.theme));
      await doll.show(skatingFor(at.key), { slow, alive });
      if (alive()) el.querySelector('[data-doll]').replaceChildren(dollBox);
    } catch (e) {
      console.warn('캐릭터를 못 그림', e);
      if (alive()) el.querySelector('[data-doll] p')?.replaceChildren(navigator.onLine === false ? '인터넷에 연결되면 캐릭터를 볼 수 있어요.' : '캐릭터를 불러오지 못했어요. 동영상으로 봐 주세요.');
    }
  }

  // 직접 올린 영상이 있으면 유튜브 대신 그것을 보여 준다. 주소는 한 번에 하나만 쥔다
  let mineUrl = null;
  async function openVideo(key, i, show) {
    const from = view;
    const c = await media().then(m => m.getByExercise(clipIdOf(key, i))).catch(() => null);
    if (view !== from) return; // 찾는 사이 다른 곳을 눌렀으면 그만둔다
    if (mineUrl) URL.revokeObjectURL(mineUrl);
    mineUrl = c && URL.createObjectURL(c.blob);
    show({ page: 'video', key, i, mine: c && { url: mineUrl, sec: c.durationSec } });
  }

  const player = (func, ...args) => el.querySelector('iframe')?.contentWindow.postMessage(JSON.stringify({ event: 'command', func, args }), '*');
  const isSlow = () => el.querySelector('[data-action="slow"]').getAttribute('aria-pressed') === 'true';

  const act = {
    back() {
      if (!stack.length) return leave();
      const [v, top] = stack.pop();
      swap(v, top);
    },
    tab: k => swap(k === 'cards' ? newCards() : k === 'quiz' ? quizFor('') : k === 'videos' ? { page: k, level: '2' } : { page: k }),
    guide: key => go({ page: 'guide', key }),
    videoLevel: level => swap({ page: 'videos', level }, 0),
    video: key => openVideo(key, 0, go),
    videoPick: i => openVideo(view.key, +i, next => swap(next, body())),
    videoShow: k => swap({ ...view, doll: k === 'doll' }, body()),
    seek(s) { // seekTo 는 끝나는 시각을 풀어 버려서 구간째 다시 부른다
      const [videoId, from, endSeconds] = videoItem(view.key).v[view.i];
      const own = el.querySelector('video');
      if (own) { own.currentTime = s - from; own.play().catch(() => {}); return; }
      player('loadVideoById', { videoId, startSeconds: +s, endSeconds });
      player('setPlaybackRate', isSlow() ? 0.5 : 1);
    },
    slow() {
      const on = !isSlow();
      el.querySelector('[data-action="slow"]').setAttribute('aria-pressed', on);
      if (view.doll) { showDoll(on ? 2 : 1); return; }
      const own = el.querySelector('video');
      if (own) own.playbackRate = on ? 0.5 : 1; else player('setPlaybackRate', on ? 0.5 : 1);
    },
    comicPart: part => swap({ page: 'comics', part }, 0),
    comic: key => { save('read', key, true); go({ page: 'comic', key }); },
    comicTurn: key => { save('read', key, true); swap({ page: 'comic', key }); }, // 뒤로는 책장으로
    guideQuiz: key => go(newQuiz(QUIZ.filter(q => q[5] === key), '', key)),
    cardTopic: k => swap(newCards(k, view.left)),
    cardLeft: () => swap(newCards(view.topic, !view.left)),
    cardAll: () => swap(newCards(view.topic, false)),
    show: () => swap({ ...view, shown: true }, body()),
    card(on) {
      save('known', view.list[0], !!on);
      swap({ ...view, list: nextCards(view.list, !!on), shown: false }, body());
    },
    quizTopic: k => swap(quizFor(k)),
    pick(i) {
      const { q, opts } = view.list[view.i], ok = opts[i] === q[3][0];
      save('wrong', q[0], !ok);
      swap({ ...view, picked: +i, missed: ok ? view.missed : [...view.missed, q] }, body());
      el.querySelector('[data-focus]').scrollIntoView({ block: 'nearest' });
    },
    next: () => swap({ ...view, i: view.i + 1, picked: null }),
    retry: () => swap(newQuiz(view.missed, view.topic, view.key)),
    again: () => swap(view.key ? newQuiz(QUIZ.filter(q => q[5] === view.key), '', view.key) : quizFor(view.topic)),
  };
  el.addEventListener('click', e => {
    const b = e.target.closest('[data-action]');
    if (b) act[b.dataset.action]?.(b.dataset.arg);
  });
  store.subscribe((st, prev) => {
    if (st.screen === 'study' && prev.screen !== 'study') { view = { page: 'guides' }; stack = []; render(); }
    if (st.screen !== 'study' && prev.screen === 'study') doll?.stop();
  });
  return { isOpen: () => !!stack?.length, back: () => act.back() };
}
