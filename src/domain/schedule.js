// 빙상 일정에 맞춘 요일표 — docs/plans/2026-12-27-ice-schedule-plan.md (사용자 확인 2026-12-27).
// 2027-01-04(월)부터. 그 전 날짜는 data/templates.js 의 옛 요일표.

import { addDays, daysBetween, weekday } from './dates.js';

const ICE_FROM = '2027-01-01';
export const SCHEDULE_FROM = '2027-01-04';
const ICE_MIN = { 0: 120, 1: 80, 2: 120, 6: 120 }; // 일·월·화·토 매주
const WED = 3;
const WED_MIN = 120;                                // 수요일은 격주
export const ICE_WED_CHOICES = ['2027-01-06', '2027-01-13'];
export const FIRST_WEEK_CONTACTS = 35;              // 첫 주는 몸 상태를 보는 주

// settings.iceWed = 빙상이 있는 첫 수요일. 안 골랐으면 매주 있다고 봄(지상을 적게 하는 쪽).
function wedIce(date, { iceWed } = {}) {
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
export function dayPlan(date, settings = {}) {
  if (date < SCHEDULE_FROM) return null;
  const wd = weekday(date);
  const iceWeek = wedIce(addDays(date, WED - ((wd + 6) % 7 + 1)), settings); // 이번 주(월~일) 수요일
  const contactMax = daysBetween(SCHEDULE_FROM, date) < 7 ? FIRST_WEEK_CONTACTS : Infinity;
  if (wd === 4) return { kind: 'rest' };
  if (wd === 5) {
    const slots = [focus('jump', ['J01', 'J03', 'J05']), slot('balance', ['B02']), slot('spin', ['S10'])];
    return iceWeek
      ? { kind: 'train', capSec: 30 * 60, contactMax, slots }
      : { kind: 'train', capSec: 45 * 60, contactMax, slots: [...slots, slot('flex')] };
  }
  if (wd === 1 && !iceWeek) {
    return { kind: 'train', light: true, noImpact: true, capSec: 12 * 60, contactMax, slots: [{ ...focus('balance'), only: ['B01', 'B03'] }] };
  }
  if (wd === WED && !iceWeek) {
    return {
      kind: 'train', noImpact: true, capSec: 45 * 60, contactMax,
      slots: [focus('spin', ['S10', 'S01', 'S04']), slot('balance', ['B03']), slot('flex', ['F01']),
        { ...slot('jump'), only: ['J11'], once: true }], // 런스루: 점프는 자세만, 한 번
    };
  }
  return { kind: 'ice' };
}
