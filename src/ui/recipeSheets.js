// 나만의 레시피 창: 목록 → 고치기 → 물음. 닫는 순서는 위에서부터 한 칸씩(back).
import { byId } from '../data/exercises.js';
import { CATEGORIES } from '../domain/validate.js';
import { candidatesFor } from '../domain/planner.js';
import { RECIPE_MAX, RECIPE_NAME_MAX, liveRecipes, recipeItems, recipeName } from '../domain/recipes.js';
import { CAT_KO, PLACE_KO, esc } from './format.js';
import { icon, catDot } from './icons.js';

// 지금 메뉴·끝낸 운동을 바로 레시피로. 담은 이름을, 못 담으면 null 을 준다.
export function saveAsRecipe(repo, ids) {
  const name = recipeName('', repo.recipes());
  return repo.saveRecipe({ name, items: recipeItems(ids) }).ok ? name : null;
}

const btn = 'h-16 short:h-14 px-5 shrink-0 rounded-xl text-lg font-semibold flex items-center justify-center gap-1.5';
const exName = id => byId(id)?.name ?? '지금은 없는 동작';
const row = (name, sub, buttons) => `<div class="min-h-[72px] shrink-0 rounded-2xl bg-surface2 px-4 py-2 flex flex-wrap items-center gap-2">
      <div class="grow basis-40 min-w-0"><div class="text-xl font-semibold truncate">${esc(name)}</div>${sub ? `<div class="text-base text-muted nums">${sub}</div>` : ''}</div>${buttons}</div>`;

export function createRecipeSheets({ repo, store, today, sheetFrame, flash, rebuildPlan, todayButton = () => '' }) {
  let draft = null; // { id, name, items, cat, was, ask: null | 'leave' | 'off' }

  const start = r => {
    draft = { id: r?.id, name: r?.name ?? '', items: [...(r?.items ?? [])], cat: CATEGORIES[0], ask: null };
    draft.was = JSON.stringify([draft.name, draft.items]);
  };
  const changed = () => JSON.stringify([draft.name, draft.items]) !== draft.was;

  const list = () => sheetFrame('closeSheet', 'Recipe', '나만의 레시피', `
          ${liveRecipes(repo.recipes()).map(r => row(r.name, `동작 ${r.items.length}개`, `
            <button data-action="recipeEdit" data-id="${esc(r.id)}" aria-label="${esc(r.name)} 고치기" class="${btn} bg-surface">${icon('edit')}고치기</button>
            <button data-action="pick" data-pick="recipe-${esc(r.id)}" aria-label="${esc(r.name)} 이걸로 하기" class="${btn} bg-accent text-onphase">이걸로 하기</button>`)).join('') || '<div class="text-xl font-semibold text-muted p-2">좋아하는 동작을 모아 봐</div>'}
          <button data-action="recipeNew" class="${btn} mt-2 bg-ink text-bg">${icon('plus')}새로 만들기</button>${todayButton()}`);

  function editor() {
    const d = draft;
    const small = 'w-16 h-16 short:w-14 short:h-14 shrink-0 rounded-xl bg-surface text-xl font-semibold flex items-center justify-center disabled:opacity-30';
    const mine = d.items.map((id, i) => row(exName(id), '', `
            <button data-action="recipeUp" data-i="${i}" ${i ? '' : 'disabled'} aria-label="${esc(exName(id))} 위로" class="${small}">↑</button>
            <button data-action="recipeDown" data-i="${i}" ${i < d.items.length - 1 ? '' : 'disabled'} aria-label="${esc(exName(id))} 아래로" class="${small}">↓</button>
            <button data-action="recipeDrop" data-i="${i}" aria-label="${esc(exName(id))} 빼기" class="${small}">${icon('minus')}</button>`)).join('')
      || '<div class="text-lg text-muted p-2">아래에서 담아 보자!</div>';
    const lib = candidatesFor(d.cat, { places: Object.keys(PLACE_KO), hidden: repo.settings().hidden, gymJump: true, date: today() })
      .filter(ex => !d.items.includes(ex.id))
      .map(ex => row(ex.name, '', `<button data-action="recipeAdd" data-id="${ex.id}" aria-label="${esc(ex.name)} 담기" class="${btn} bg-accent text-onphase">${icon('plus')}담기</button>`)).join('')
      || '<div class="text-base text-muted p-2">더 담을 동작이 없어</div>';
    const cats = CATEGORIES.map(c => `<button data-action="recipeCat" data-cat="${c}" aria-pressed="${c === d.cat}" class="${btn} grow ${c === d.cat ? 'bg-ink text-bg' : 'bg-surface2'}">${catDot(c)}${CAT_KO[c]}</button>`).join('');
    return sheetFrame('recipeBack', 'Recipe', d.id ? '레시피 고치기' : '레시피 만들기', `
          <input data-ref="recipeName" value="${esc(d.name)}" maxlength="${RECIPE_NAME_MAX}" aria-label="레시피 이름" placeholder="이름 (안 쓰면 내가 지어 줄게)" class="w-full h-16 short:h-14 shrink-0 px-4 rounded-xl bg-surface2 text-xl" style="-webkit-user-select:text;user-select:text">
          <div class="kicker mt-1">담은 동작 ${d.items.length}개</div>${mine}
          <div class="kicker mt-4">담을 동작</div><div class="shrink-0 flex flex-wrap gap-2">${cats}</div>${lib}
          ${d.id ? `<button data-action="recipeOff" class="${btn} mt-4 bg-surface2">이 레시피 치우기</button>` : ''}`,
    `<button data-action="recipeSave" class="h-16 short:h-14 px-6 rounded-2xl bg-ink text-bg text-lg font-bold flex items-center gap-2">${icon('check')}저장하기</button>`);
  }

  function question() {
    const [text, yes, no] = draft.ask === 'leave'
      ? ['만들던 레시피가 사라져. 나갈까?', '나갈래', '더 만들래']
      : ['이 레시피를 치울까?', '치울래', '그대로 둘래'];
    return `<div class="fixed inset-0 z-50 flex items-center justify-center p-4" role="dialog" aria-modal="true" aria-label="${text}" style="background:color-mix(in srgb, var(--text) 28%, transparent)">
      <div class="w-[480px] max-w-full rounded-[28px] bg-surface shadow-2xl p-6 flex flex-col gap-5">
        <div class="text-2xl font-bold break-keep">${text}</div>
        <div class="flex gap-3"><button data-action="recipeYes" class="${btn} flex-1 bg-surface2">${yes}</button><button data-action="recipeNo" class="${btn} flex-1 bg-ink text-bg">${no}</button></div>
      </div></div>`;
  }

  // 고른 레시피가 달라졌으면 오늘 메뉴도 다시 짠다
  const follow = id => { if (store.get().pick?.id === `recipe-${id}`) rebuildPlan(); };

  function save() {
    const d = draft;
    if (!d.items.length) return flash('동작을 하나는 담아 줘');
    const name = recipeName(d.name, repo.recipes().filter(r => r.id !== d.id));
    const r = repo.saveRecipe({ id: d.id, name, items: d.items, off: false });
    if (!r.ok) return flash('저장하지 못했어. 다시 눌러 줘');
    draft = null;
    flash(`'${name}'에 저장했어`);
    follow(r.id);
  }

  function confirmed() {
    const { ask, id } = draft;
    if (ask === 'off') {
      const old = repo.recipes().find(r => r.id === id);
      if (!repo.saveRecipe({ ...old, off: true }).ok) { draft.ask = null; return flash('치우지 못했어. 다시 눌러 줘'); }
    }
    draft = null;
    if (ask === 'off') follow(id);
  }

  const swap = (i, j) => { const a = draft.items; if (a[i] && a[j]) [a[i], a[j]] = [a[j], a[i]]; };

  function back() {
    if (draft.ask) draft.ask = null;
    else if (changed()) draft.ask = 'leave';
    else draft = null;
  }

  return {
    html: open => `${open ? list() : ''}${draft ? editor() : ''}${draft?.ask ? question() : ''}`,
    isEditing: () => draft != null,
    drop: () => { draft = null; },
    back,
    input: t => { if (draft && t.dataset?.ref === 'recipeName') draft.name = t.value; },
    // 레시피 창의 단추면 처리하고 true
    click(action, data) {
      const i = Number(data.i);
      if (action === 'recipeNew') start();
      else if (action === 'recipeEdit') start(repo.recipes().find(r => r.id === data.id));
      else if (!draft || !action.startsWith('recipe') || action === 'recipes') return false;
      else if (action === 'recipeBack') back();
      else if (action === 'recipeCat') draft.cat = data.cat;
      else if (action === 'recipeAdd') {
        if (draft.items.length >= RECIPE_MAX) flash(`${RECIPE_MAX}개까지 담을 수 있어`);
        else if (!draft.items.includes(data.id)) draft.items.push(data.id);
      }
      else if (action === 'recipeUp') swap(i, i - 1);
      else if (action === 'recipeDown') swap(i, i + 1);
      else if (action === 'recipeDrop') draft.items.splice(i, 1);
      else if (action === 'recipeSave') save();
      else if (action === 'recipeOff') draft.ask = 'off';
      else if (action === 'recipeNo') draft.ask = null;
      else if (action === 'recipeYes') confirmed();
      return true;
    },
  };
}
