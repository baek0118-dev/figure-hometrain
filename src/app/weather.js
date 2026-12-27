// Open-Meteo 예보·대기질 가져오기 (열쇠 필요 없음). 3시간 동안 이 기기에만 보관 — 백업에는 안 들어감.
// 동네를 안 골랐거나 인터넷이 안 되면 null → 화면은 날씨 없이 가족이 장소를 고른다.
import { areaOf, weatherUrls } from '../domain/weather.js';

const KEEP_MS = 3 * 3600e3;
const KEY = 'weather';

export function createWeather({ local, fetch = globalThis.fetch, now = Date.now }) {
  async function get(areaKey) {
    const area = areaOf(areaKey);
    if (!area) return null;
    const cache = local.get(KEY, null);
    if (cache?.area === areaKey && now() - cache.at < KEEP_MS) return cache.data;
    const json = u => fetch(u).then(r => { if (!r.ok) throw new Error(String(r.status)); return r.json(); });
    const [f, a] = await Promise.allSettled(weatherUrls(area).map(json));
    if (f.status !== 'fulfilled' || !f.value?.hourly) return null;
    const data = { hourly: f.value.hourly, air: a.status === 'fulfilled' ? a.value : null };
    local.set(KEY, { area: areaKey, at: now(), data });
    return data;
  }
  return { get };
}

// 오늘 날씨 알림을 지금 날짜·동네(key)에 맞춤: 바뀌었으면 알림을 비우고(동네를 지웠으면 그대로 사라짐) 다시 받음. 메뉴는 건드리지 않음
export function refreshDayWeather(store, key, check) {
  if (store.get().weatherFor !== key) store.set({ weatherFor: key, weather: null });
  check(key);
}

// 같은 key(날짜|동네)로 한 번만: task 가 true 를 돌려줄 때만 '받음', 진행 중이면 겹쳐 부르지 않음
export function onceOk(task) {
  let done = null, busy = null;
  return key => {
    if (key === done || key === busy) return;
    done = null; busy = key; // 다른 key 로 가면 예전 '받음'은 잊음 — 돌아오면 비운 알림을 다시 받게
    new Promise(r => r(task(key))).then(ok => { if (ok && busy === key) done = key; }, () => {}).finally(() => { if (busy === key) busy = null; });
  };
}
