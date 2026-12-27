// 빙상 일정에 맞춘 요일표 — docs/plans/2026-12-27-ice-schedule-plan.md (사용자 확인 2026-12-27).
// 2027-01-01(금)부터. 그 전 날짜는 data/templates.js 의 옛 요일표.
// 1월 금요일 점프는 data/level2.js 의 표 — docs/plans/2026-12-27-level2-jan-plan.md

import { addDays, daysBetween, weekday } from './dates.js';
import { fridayJumps } from '../data/level2.js';

const ICE_FROM = '2027-01-01';
export const SCHEDULE_FROM = '2027-01-01';
export const NO_IMPACT_DATES = ['2026-12-31']; // 1/1 첫 점프 전날은 강한 착지 없음
const ICE_MIN = { 0: 120, 1: 80, 2: 120, 6: 120 }; // 일·월·화·토 매주
const WED = 3;
const WED_MIN = 120;                                // 수요일은 격주
export const ICE_WED_CHOICES = ['2027-01-06', '2027-01-13'];
export const FIRST_WEEKS_CONTACTS = 35;             // 처음 2주는 몸 상태를 보는 때
const FIRST_DAY_CONTACTS = 30;                      // 1/1 첫날

// settings.iceWed = 빙상이 있는 첫 수요일. 안 골랐으면 매주 있다고 봄(지상을 적게 하는 쪽).
// 일요일 점검에서 그 주 수요일 빙상을 답했으면(settings.weeks[월].wedIce) 그 답이 먼저.
function wedIce(date, { iceWed, weeks } = {}) {
  const answered = weeks?.[addDays(date, -2)]?.wedIce;
  if (typeof answered === 'boolean') return answered;
  return !iceWed || Math.abs(daysBetween(iceWed, date)) % 14 === 0;
}

export function iceMinutesOn(date, settings = {}) {
  if (date < ICE_FROM) return 0;
  const wd = weekday(date);
  if (wd === WED) return wedIce(date, settings) ? WED_MIN : 0;
  return ICE_MIN[wd] ?? 0;
}

const focus = (category, prefer = []) => ({ category, focus: true, prefer });
const slot = (category, prefer = []) => ({ category, focus: false, prefer });

// 그날 할 일. kind: rest(완전 휴식) | ice(얼음 타는 날, 앱은 스트레칭만) | train. 새 요일표 전이면 null
// 일요일 점검에서 확정한 그 주 양(settings.weeks[월].volume)은 줄이기만 한다 — docs/plans/2026-12-27-week-plan-plan.md
//   noJump: 강한 착지·점프 자세 연습 없음 / half: 시간·착지 상한 절반 / same·up: 지금 규칙 그대로
//   아픈 곳을 적었으면 고른 값과 상관없이 noJump.
export function dayPlan(date, settings = {}) {
  const d = basePlan(date, settings);
  if (d?.kind !== 'train') return d;
  const cut = weekCut(date, settings);
  if (cut.noJump) return { ...d, noImpact: true, noJump: true };
  if (cut.half) return d.light ? d : { ...d, capSec: d.capSec / 2, contactScale: 0.5 };
  return d;
}

// 그 주(월요일 열쇠) 점검에서 정한 줄이기. 새 요일표 전 날짜(planner 의 옛 요일표)에도 씀.
export function weekCut(date, settings = {}) {
  const week = settings.weeks?.[addDays(date, -((weekday(date) + 6) % 7))];
  const pain = typeof week?.review?.pain === 'string' && week.review.pain.trim() !== '';
  const noJump = pain || week?.volume === 'noJump';
  return { noJump, half: !noJump && week?.volume === 'half' };
}

function basePlan(date, settings) {
  if (date < SCHEDULE_FROM) return null;
  const wd = weekday(date);
  const iceWeek = wedIce(addDays(date, WED - ((wd + 6) % 7 + 1)), settings); // 이번 주(월~일) 수요일
  const first = date === SCHEDULE_FROM;
  const contactMax = first ? FIRST_DAY_CONTACTS : daysBetween(SCHEDULE_FROM, date) < 14 ? FIRST_WEEKS_CONTACTS : Infinity;
  if (wd === 4) return { kind: 'rest' };
  if (wd === 5) {
    const slots = [{ ...focus('jump'), fixed: fridayJumps(date) }, slot('balance', ['B02']), slot('spin', ['S10'])];
    return iceWeek || first
      ? { kind: 'train', capSec: 30 * 60, contactMax, slots }
      : { kind: 'train', capSec: 45 * 60, contactMax, slots: [...slots, slot('flex')] };
  }
  if (wd === 1 && !iceWeek) {
    return { kind: 'train', light: true, noImpact: true, capSec: 12 * 60, contactMax, slots: [{ ...focus('balance'), only: ['B01', 'B03'] }] };
  }
  if (wd === WED && !iceWeek) {
    return {
      kind: 'train', noImpact: true, capSec: 45 * 60, contactMax,
      slots: [focus('spin', ['S10', 'S12', 'S13']), slot('balance', ['B03']), { ...slot('spin'), only: ['S01', 'S04'] },
        { ...slot('jump'), only: ['J11'], once: true }], // 런스루: 점프는 자세만, 한 번
    };
  }
  return { kind: 'ice' };
}
