import {CalendarDaysIcon, ChevronLeftIcon, ChevronRightIcon} from "@heroicons/react/24/outline";
import {addDays, addMonths, differenceInCalendarDays, format, isSameDay, isSameMonth, isValid, startOfMonth, startOfWeek} from "date-fns";
import {forwardRef, useEffect, useId, useState} from "react";
import {DateRange, isCompleteDateRange, selectRangeDate} from "../../../utils/dateRange";

type Props = {
  label: string;
  value: DateRange;
  onChange: (value: DateRange) => void;
  onBlur: () => void;
  open: boolean;
  onToggle: () => void;
  disabled?: boolean;
  error?: string;
};

const DateRangePicker = forwardRef<HTMLButtonElement, Props>(function DateRangePicker(
  {label, value, onChange, onBlur, open, onToggle, disabled, error}, ref,
) {
  const id = useId();
  const [month, setMonth] = useState(() => startOfMonth(value.from && isValid(value.from) ? value.from : new Date()));
  useEffect(() => {
    if (open) setMonth(startOfMonth(value.from && isValid(value.from) ? value.from : new Date()));
    // Reopening returns to the selected start; selecting a date keeps the visible month.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [open]);
  const first = startOfWeek(month, {weekStartsOn: 0});
  const complete = isCompleteDateRange(value);
  const displayDate = (date: Date | undefined, placeholder: string) =>
    date && isValid(date) ? format(date, "yyyy. MM. dd") : placeholder;

  return (
    <div>
      <button
        ref={ref}
        type="button"
        disabled={disabled}
        onClick={onToggle}
        onBlur={onBlur}
        aria-expanded={open}
        aria-controls={`${id}-calendar`}
        aria-describedby={error ? `${id}-error` : undefined}
        className={`flex w-full items-center justify-between gap-2 rounded-xl border bg-white px-4 py-3 text-left disabled:opacity-50 focus-visible:outline focus-visible:outline-2 focus-visible:outline-blue-600 ${open ? "border-blue-600 ring-2 ring-blue-50" : "border-gray-200"}`}
      >
        <span>
          <span className="mb-1 block text-xs text-gray-500">{label}</span>
          <span className="block text-xs font-medium tabular-nums text-gray-900 sm:text-sm">
            {displayDate(value.from, "시작일 선택")} — {displayDate(value.to, "종료일 선택")}
          </span>
        </span>
        <CalendarDaysIcon className="h-5 w-5 shrink-0 text-gray-400" aria-hidden="true" />
      </button>
      {open && (
        <div id={`${id}-calendar`} className="mt-2 rounded-xl border border-gray-200 bg-white p-2 sm:p-3">
          <div className="mb-2 flex items-center justify-between">
            <button type="button" disabled={disabled} aria-label="이전 달" onClick={() => setMonth(addMonths(month, -1))} className="flex h-11 w-11 items-center justify-center rounded-lg border border-gray-200 hover:bg-gray-50">
              <ChevronLeftIcon className="h-4 w-4" aria-hidden="true" />
            </button>
            <span className="text-sm font-semibold" aria-live="polite">{format(month, "yyyy년 M월")}</span>
            <button type="button" disabled={disabled} aria-label="다음 달" onClick={() => setMonth(addMonths(month, 1))} className="flex h-11 w-11 items-center justify-center rounded-lg border border-gray-200 hover:bg-gray-50">
              <ChevronRightIcon className="h-4 w-4" aria-hidden="true" />
            </button>
          </div>
          <div className="grid grid-cols-7 text-center text-xs text-gray-500" aria-hidden="true">
            {["일", "월", "화", "수", "목", "금", "토"].map(day => <span key={day} className="py-2">{day}</span>)}
          </div>
          <div className="grid grid-cols-7" role="group" aria-label={`${label} 날짜 선택`}>
            {Array.from({length: 42}, (_, index) => {
              const date = addDays(first, index);
              const start = Boolean(value.from && isSameDay(date, value.from));
              const end = Boolean(value.to && isSameDay(date, value.to));
              const inRange = complete && differenceInCalendarDays(date, value.from!) >= 0 && differenceInCalendarDays(value.to!, date) >= 0;
              const today = isSameDay(date, new Date());
              return (
                <button
                  key={format(date, "yyyy-MM-dd")}
                  type="button"
                  disabled={disabled}
                  aria-label={`${format(date, "yyyy년 M월 d일")}${start ? " 시작일" : ""}${end ? " 종료일" : ""}`}
                  aria-pressed={start || end || inRange}
                  aria-current={today ? "date" : undefined}
                  onClick={() => {onChange(selectRangeDate(value, date)); onBlur();}}
                  className={`my-0.5 flex h-11 min-w-0 items-center justify-center text-sm focus-visible:z-10 focus-visible:outline focus-visible:outline-2 focus-visible:outline-blue-600 ${inRange ? "bg-blue-50 text-blue-600" : "hover:bg-gray-50"} ${start ? "rounded-l-lg" : ""} ${end ? "rounded-r-lg" : ""}`}
                >
                  <span className={`flex h-8 w-8 items-center justify-center rounded-lg ${start || end ? "bg-blue-600 font-semibold text-white" : !isSameMonth(date, month) ? "text-gray-400" : "text-gray-800"} ${today && !start && !end ? "ring-1 ring-inset ring-blue-600" : ""}`}>
                    {format(date, "d")}
                  </span>
                </button>
              );
            })}
          </div>
          <div className="mt-2 flex items-center justify-between border-t border-gray-100 px-1 pt-3 text-xs" aria-live="polite">
            <span className="text-gray-500">{complete ? "시작일 · 종료일 선택됨" : value.from ? "종료일을 선택해 주세요" : "시작일을 선택해 주세요"}</span>
            {complete && <span className="font-semibold text-blue-600">{differenceInCalendarDays(value.to!, value.from!) + 1}일간</span>}
          </div>
        </div>
      )}
      {error && <p id={`${id}-error`} role="alert" className="mt-1 text-xs text-red-600">{error}</p>}
    </div>
  );
});

export default DateRangePicker;
