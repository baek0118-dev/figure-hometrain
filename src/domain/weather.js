// 날씨로 밖/안 정하기 — docs/plans/2026-12-27-week-plan-plan.md, 교과 §3 '실내로 바꾸는 날'.
// 요청에는 고른 동네의 좌표(구 단위, 소수 둘째 자리)만 보낸다. 이름·기록은 안 보냄.

export const AREAS = [
  ['seoul-jongno', '서울 종로구', 37.57, 126.98], ['seoul-jung', '서울 중구', 37.56, 126.99], ['seoul-yongsan', '서울 용산구', 37.53, 126.98],
  ['seoul-seongdong', '서울 성동구', 37.56, 127.04], ['seoul-gwangjin', '서울 광진구', 37.54, 127.08], ['seoul-dongdaemun', '서울 동대문구', 37.57, 127.04],
  ['seoul-jungnang', '서울 중랑구', 37.61, 127.09], ['seoul-seongbuk', '서울 성북구', 37.59, 127.02], ['seoul-gangbuk', '서울 강북구', 37.64, 127.03],
  ['seoul-dobong', '서울 도봉구', 37.67, 127.05], ['seoul-nowon', '서울 노원구', 37.65, 127.06], ['seoul-eunpyeong', '서울 은평구', 37.60, 126.93],
  ['seoul-seodaemun', '서울 서대문구', 37.58, 126.94], ['seoul-mapo', '서울 마포구', 37.57, 126.90], ['seoul-yangcheon', '서울 양천구', 37.52, 126.87],
  ['seoul-gangseo', '서울 강서구', 37.55, 126.85], ['seoul-guro', '서울 구로구', 37.50, 126.89], ['seoul-geumcheon', '서울 금천구', 37.46, 126.90],
  ['seoul-yeongdeungpo', '서울 영등포구', 37.53, 126.90], ['seoul-dongjak', '서울 동작구', 37.51, 126.94], ['seoul-gwanak', '서울 관악구', 37.48, 126.95],
  ['seoul-seocho', '서울 서초구', 37.48, 127.03], ['seoul-gangnam', '서울 강남구', 37.52, 127.05], ['seoul-songpa', '서울 송파구', 37.51, 127.11],
  ['seoul-gangdong', '서울 강동구', 37.53, 127.12],
  ['incheon', '인천', 37.46, 126.71], ['suwon', '수원', 37.26, 127.03], ['seongnam', '성남', 37.42, 127.13], ['goyang', '고양', 37.66, 126.83],
  ['yongin', '용인', 37.24, 127.18], ['busan', '부산', 35.18, 129.08], ['daegu', '대구', 35.87, 128.60], ['daejeon', '대전', 36.35, 127.38],
  ['gwangju', '광주', 35.16, 126.85], ['ulsan', '울산', 35.54, 129.31],
  ['bucheon', '부천', 37.50, 126.77], ['anyang', '안양', 37.39, 126.96], ['hwaseong', '화성', 37.20, 126.83], ['pyeongtaek', '평택', 36.99, 127.11],
  ['uijeongbu', '의정부', 37.74, 127.03], ['namyangju', '남양주', 37.64, 127.22], ['chuncheon', '춘천', 37.88, 127.73], ['wonju', '원주', 37.34, 127.92],
  ['gangneung', '강릉', 37.75, 128.88], ['sejong', '세종', 36.48, 127.29], ['cheonan', '천안', 36.82, 127.11], ['asan', '아산', 36.79, 127.00],
  ['cheongju', '청주', 36.64, 127.49], ['jeonju', '전주', 35.82, 127.15], ['changwon', '창원', 35.23, 128.68], ['pohang', '포항', 36.02, 129.34], ['jeju', '제주', 33.50, 126.53],
].map(([key, name, lat, lon]) => ({ key, name, lat, lon }));

export const areaOf = key => AREAS.find(a => a.key === key) ?? null;

const q = ({ lat, lon }, hourly, days) => new URLSearchParams({ latitude: lat, longitude: lon, hourly, timezone: 'Asia/Seoul', past_days: 1, forecast_days: days });
export const weatherUrls = area => [
  `https://api.open-meteo.com/v1/forecast?${q(area, 'precipitation,snowfall,snow_depth,temperature_2m,apparent_temperature,weather_code', 8)}`,
  `https://air-quality-api.open-meteo.com/v1/air-quality?${q(area, 'pm10,pm2_5', 5)}`,
];

const FROM = 15, TO = 19;     // 오후 3~7시에 밖에서 한다고 봄
const RAIN_MM = 0.2, WET_MM = 1, FREEZE_WET_MM = 0.5;
const FEELS_MIN = -5, COLD_FEELS = 0;
const PM10_BAD = 80, PM25_BAD = 35; // 환경부 '나쁨' 시작 (81, 36 µg/m³)

const hourIdx = (time, date, from, to) => (time ?? []).map((t, i) => [t, i]).filter(([t]) => {
  if (t.slice(0, 10) !== date) return false;
  const h = Number(t.slice(11, 13));
  return h >= from && h <= to;
}).map(([, i]) => i);
const vals = (arr, idx) => idx.map(i => arr?.[i]).filter(v => Number.isFinite(v));
const sum = a => a.reduce((s, v) => s + v, 0);

// 그날 오후 날씨 → { bad, reasons, cold } | null(자료 없음)
export function verdictFor(data, date) {
  const h = data?.hourly;
  const win = hourIdx(h?.time, date, FROM, TO);
  if (!win.length) return null;
  const before = from => hourIdx(h.time, date, from, FROM - 1);
  const prev24 = [...hourIdx(h.time, prevDay(date), FROM, 23), ...before(0)];
  const reasons = [];
  if (vals(h.precipitation, win).some(v => v >= RAIN_MM) || vals(h.snowfall, win).some(v => v > 0) || vals(h.weather_code, win).some(v => v >= 51)) reasons.push('비·눈');
  else if (sum(vals(h.precipitation, before(FROM - 12))) >= WET_MM) reasons.push('땅이 젖어 있음');
  const minT = Math.min(...vals(h.temperature_2m, win));
  if (vals(h.snow_depth, win).some(v => v > 0) || (minT <= 0 && sum(vals(h.precipitation, prev24)) >= FREEZE_WET_MM)) reasons.push('땅이 얼었거나 눈이 쌓임');
  const feels = vals(h.apparent_temperature, win);
  if (feels.some(v => v < FEELS_MIN)) reasons.push('체감 영하 5도 아래');
  const a = data.air?.hourly;
  const aw = hourIdx(a?.time, date, FROM, TO);
  if (vals(a?.pm10, aw).some(v => v > PM10_BAD) || vals(a?.pm2_5, aw).some(v => v > PM25_BAD)) reasons.push('미세먼지 나쁨');
  return { bad: reasons.length > 0, reasons, cold: feels.some(v => v <= COLD_FEELS) };
}

function prevDay(date) {
  const d = new Date(`${date}T12:00:00Z`);
  d.setUTCDate(d.getUTCDate() - 1);
  return d.toISOString().slice(0, 10);
}
