import type { Timeline } from './types';

function padDatePart(value: number) {
  return String(value).padStart(2, '0');
}

export function getLocalDateKey(date = new Date()) {
  return `${date.getFullYear()}-${padDatePart(date.getMonth() + 1)}-${padDatePart(
    date.getDate()
  )}`;
}

export function getLocalMonthKey(date = new Date()) {
  return `${date.getFullYear()}-${padDatePart(date.getMonth() + 1)}`;
}

export function getLocalYearKey(date = new Date()) {
  return String(date.getFullYear());
}

export function getLocalWeekKey(date = new Date()) {
  const startOfWeek = new Date(date.getFullYear(), date.getMonth(), date.getDate());

  startOfWeek.setDate(startOfWeek.getDate() - startOfWeek.getDay());

  return `week-${getLocalDateKey(startOfWeek)}`;
}

export function getPeriodKey(timeline: Timeline, date = new Date()) {
  switch (timeline) {
    case 'Once':
      return 'once';
    case 'Daily':
      return getLocalDateKey(date);
    case 'Weekly':
      return getLocalWeekKey(date);
    case 'Monthly':
      return getLocalMonthKey(date);
    case 'Yearly':
      return getLocalYearKey(date);
  }
}

export function getPeriodLabel(timeline: Timeline) {
  switch (timeline) {
    case 'Once':
      return 'once';
    case 'Daily':
      return 'today';
    case 'Weekly':
      return 'this week';
    case 'Monthly':
      return 'this month';
    case 'Yearly':
      return 'this year';
  }
}

export function getRemainingTime(timeline: Timeline) {
  switch (timeline) {
    case 'Once':
      return 'One time';
    case 'Daily':
      return 'Today';
    case 'Weekly':
      return 'This week';
    case 'Monthly':
      return 'This month';
    case 'Yearly':
      return 'This year';
  }
}
