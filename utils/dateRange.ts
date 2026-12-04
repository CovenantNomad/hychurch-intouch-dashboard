import {isValid, startOfDay} from "date-fns";

export type DateRange = {from?: Date; to?: Date};

export function isCompleteDateRange(range: DateRange): boolean {
  return Boolean(
    range.from && range.to && isValid(range.from) && isValid(range.to) &&
    startOfDay(range.from).getTime() <= startOfDay(range.to).getTime(),
  );
}

export function selectRangeDate(range: DateRange, selected: Date): DateRange {
  const date = startOfDay(selected);
  if (!range.from || !isValid(range.from) || range.to) return {from: date};
  const from = startOfDay(range.from);
  return date < from ? {from: date, to: from} : {from, to: date};
}
