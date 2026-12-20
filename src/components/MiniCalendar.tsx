import { useState, useEffect } from 'react';
import { ChevronLeft, ChevronRight, Calendar as CalendarIcon } from 'lucide-react';

export const BULAN_INDONESIA = [
  'Januari',
  'Februari',
  'Maret',
  'April',
  'Mei',
  'Juni',
  'Juli',
  'Agustus',
  'September',
  'Oktober',
  'November',
  'Desember',
];

export const HARI_INDONESIA = [
  'Minggu',
  'Senin',
  'Selasa',
  'Rabu',
  'Kamis',
  'Jumat',
  'Sabtu',
];

const HARI_SINGKAT = ['Sen', 'Sel', 'Rab', 'Kam', 'Jum', 'Sab', 'Min'];

export function getTodayDateStr(): string {
  const now = new Date();
  const year = now.getFullYear();
  const month = String(now.getMonth() + 1).padStart(2, '0');
  const day = String(now.getDate()).padStart(2, '0');
  return `${year}-${month}-${day}`;
}

export function formatIndonesianDate(dateStr: string): string {
  const [year, month, day] = dateStr.split('-').map(Number);
  if (!year || !month || !day) return dateStr;
  const dateObj = new Date(year, month - 1, day);
  const hari = HARI_INDONESIA[dateObj.getDay()];
  const bulan = BULAN_INDONESIA[month - 1];
  return `${hari}, ${day} ${bulan} ${year}`;
}

export function isSundayDate(dateStr: string): boolean {
  const [year, month, day] = dateStr.split('-').map(Number);
  if (!year || !month || !day) return false;
  return new Date(year, month - 1, day).getDay() === 0;
}

export function formatIndonesianMonthYear(year: number, monthIndex: number): string {
  return `${BULAN_INDONESIA[monthIndex]} ${year}`;
}

interface Props {
  selectedDate: string; // YYYY-MM-DD
  onSelectDate: (dateStr: string) => void;
  recordedDates?: Set<string>;
  onViewMonthChange?: (year: number, monthIndex: number) => void;
}

export default function MiniCalendar({
  selectedDate,
  onSelectDate,
  recordedDates,
  onViewMonthChange,
}: Props) {
  const [viewYear, setViewYear] = useState(() => Number(selectedDate.split('-')[0]) || new Date().getFullYear());
  const [viewMonth, setViewMonth] = useState(() => {
    const parsedMonth = Number(selectedDate.split('-')[1]);
    return Number.isFinite(parsedMonth) && parsedMonth >= 1 && parsedMonth <= 12
      ? parsedMonth - 1
      : new Date().getMonth();
  });

  useEffect(() => {
    onViewMonthChange?.(viewYear, viewMonth);
  }, [viewYear, viewMonth, onViewMonthChange]);

  const todayStr = getTodayDateStr();

  const daysInMonth = new Date(viewYear, viewMonth + 1, 0).getDate();
  // Convert Sunday=0..Saturday=6 into Monday=0..Sunday=6
  const firstDayOfMonth = new Date(viewYear, viewMonth, 1).getDay();
  const startOffset = firstDayOfMonth === 0 ? 6 : firstDayOfMonth - 1;

  const handlePrevMonth = () => {
    if (viewMonth === 0) {
      setViewYear(prev => prev - 1);
      setViewMonth(11);
    } else {
      setViewMonth(prev => prev - 1);
    }
  };

  const handleNextMonth = () => {
    if (viewMonth === 11) {
      setViewYear(prev => prev + 1);
      setViewMonth(0);
    } else {
      setViewMonth(prev => prev + 1);
    }
  };

  const handleGoToday = () => {
    const now = new Date();
    setViewYear(now.getFullYear());
    setViewMonth(now.getMonth());
    onSelectDate(todayStr);
  };

  const cells: Array<{ day: number | null; dateStr?: string; isSunday?: boolean }> = [];
  for (let i = 0; i < startOffset; i++) {
    cells.push({ day: null });
  }
  for (let day = 1; day <= daysInMonth; day++) {
    const monthPadded = String(viewMonth + 1).padStart(2, '0');
    const dayPadded = String(day).padStart(2, '0');
    const dateStr = `${viewYear}-${monthPadded}-${dayPadded}`;
    const dayOfWeek = new Date(viewYear, viewMonth, day).getDay();
    cells.push({
      day,
      dateStr,
      isSunday: dayOfWeek === 0,
    });
  }

  return (
    <div className="bg-white rounded-xl border border-slate-200 p-4 select-none">
      {/* Calendar Header */}
      <div className="flex items-center justify-between gap-2 mb-3">
        <div className="flex items-center gap-2">
          <CalendarIcon size={16} className="text-emerald-700 shrink-0" />
          <h3 className="text-sm font-bold text-slate-800 whitespace-nowrap">
            {BULAN_INDONESIA[viewMonth]} {viewYear}
          </h3>
        </div>
        <div className="flex items-center gap-1">
          <button
            type="button"
            onClick={handleGoToday}
            className="px-2 py-1 text-xs font-medium text-emerald-700 bg-emerald-50 hover:bg-emerald-100 rounded-md transition-colors whitespace-nowrap"
          >
            Hari Ini
          </button>
          <button
            type="button"
            onClick={handlePrevMonth}
            className="p-1.5 text-slate-600 hover:text-slate-900 hover:bg-slate-100 rounded-md transition-colors"
            title="Bulan Sebelumnya"
          >
            <ChevronLeft size={16} />
          </button>
          <button
            type="button"
            onClick={handleNextMonth}
            className="p-1.5 text-slate-600 hover:text-slate-900 hover:bg-slate-100 rounded-md transition-colors"
            title="Bulan Berikutnya"
          >
            <ChevronRight size={16} />
          </button>
        </div>
      </div>

      {/* Day Names */}
      <div className="grid grid-cols-7 gap-1 mb-1">
        {HARI_SINGKAT.map((hari, idx) => (
          <div
            key={hari}
            className={`text-center text-[11px] font-semibold py-1 ${
              idx === 6 ? 'text-red-600' : 'text-slate-500'
            }`}
          >
            {hari}
          </div>
        ))}
      </div>

      {/* Dates Grid */}
      <div className="grid grid-cols-7 gap-1">
        {cells.map((cell, idx) => {
          if (!cell.day || !cell.dateStr) {
            return <div key={`empty-${idx}`} className="h-9" />;
          }

          const isSelected = cell.dateStr === selectedDate;
          const isToday = cell.dateStr === todayStr;
          const hasData = recordedDates?.has(cell.dateStr);

          return (
            <button
              key={cell.dateStr}
              type="button"
              onClick={() => onSelectDate(cell.dateStr!)}
              className={`relative h-9 w-full rounded-lg text-xs font-medium tabular-nums flex flex-col items-center justify-center transition-colors ${
                isSelected
                  ? cell.isSunday
                    ? 'bg-red-600 text-white font-bold shadow-sm'
                    : 'bg-emerald-700 text-white font-bold shadow-sm'
                  : isToday
                    ? cell.isSunday
                      ? 'bg-red-50 text-red-700 ring-1 ring-red-500 font-semibold hover:bg-red-100'
                      : 'bg-emerald-50 text-emerald-800 ring-1 ring-emerald-500 font-semibold hover:bg-emerald-100'
                    : cell.isSunday
                      ? 'bg-red-50/70 text-red-600 font-semibold hover:bg-red-100'
                      : 'text-slate-700 hover:bg-slate-100'
              }`}
              title={formatIndonesianDate(cell.dateStr)}
            >
              <span>{cell.day}</span>
              {hasData && (
                <span
                  className={`w-1 h-1 rounded-full mt-0.5 ${
                    isSelected ? 'bg-yellow-300' : 'bg-emerald-500'
                  }`}
                />
              )}
            </button>
          );
        })}
      </div>

      {/* Selected Date Info in Indonesian */}
      <div className="mt-3 pt-3 border-t border-slate-100 flex items-center justify-between gap-2 text-xs">
        <span className="text-slate-500">Dipilih:</span>
        <span
          className={`font-semibold text-right ${
            isSundayDate(selectedDate) ? 'text-red-600' : 'text-emerald-800'
          }`}
        >
          {formatIndonesianDate(selectedDate)}
        </span>
      </div>
    </div>
  );
}
