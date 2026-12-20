import { useMemo, useState } from 'react';
import { CalendarPlus, Eraser, RotateCcw, Save, X } from 'lucide-react';
import { AttendanceMap, AttendanceStatus, Student } from '../types';
import { matchesMonthFilter } from '../lib/attendanceExcel';
import { formatIndonesianDate, getTodayDateStr, isSundayDate } from './MiniCalendar';

interface StudentAttendanceEditModalProps {
  student: Student;
  attendanceMap: AttendanceMap;
  activeMonthFilter?: string | string[];
  scopeLabel: string;
  onClose: () => void;
  onSave: (studentId: string, changes: Record<string, AttendanceStatus | null>) => Promise<void>;
}

const STATUS_OPTIONS: Array<{
  code: AttendanceStatus;
  label: string;
  activeClass: string;
  idleClass: string;
}> = [
  {
    code: 'H',
    label: 'Hadir',
    activeClass: 'bg-emerald-700 text-white border-emerald-700 shadow-sm',
    idleClass: 'bg-white text-slate-600 border-slate-200 hover:border-emerald-400 hover:text-emerald-700',
  },
  {
    code: 'I',
    label: 'Izin',
    activeClass: 'bg-blue-600 text-white border-blue-600 shadow-sm',
    idleClass: 'bg-white text-slate-600 border-slate-200 hover:border-blue-400 hover:text-blue-700',
  },
  {
    code: 'S',
    label: 'Sakit',
    activeClass: 'bg-amber-600 text-white border-amber-600 shadow-sm',
    idleClass: 'bg-white text-slate-600 border-slate-200 hover:border-amber-400 hover:text-amber-700',
  },
  {
    code: 'A',
    label: 'Alfa',
    activeClass: 'bg-red-600 text-white border-red-600 shadow-sm',
    idleClass: 'bg-white text-slate-600 border-slate-200 hover:border-red-400 hover:text-red-700',
  },
];

export default function StudentAttendanceEditModal({
  student,
  attendanceMap,
  activeMonthFilter,
  scopeLabel,
  onClose,
  onSave,
}: StudentAttendanceEditModalProps) {
  const [draftChanges, setDraftChanges] = useState<Record<string, AttendanceStatus | null>>({});
  const [customDates, setCustomDates] = useState<string[]>([]);
  const [newDateInput, setNewDateInput] = useState<string>(getTodayDateStr);
  const [statusFilter, setStatusFilter] = useState<'ALL' | AttendanceStatus | 'EMPTY'>('ALL');
  const [showAllDates, setShowAllDates] = useState<boolean>(!activeMonthFilter);
  const [isSaving, setIsSaving] = useState(false);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);

  const effectiveMonthPrefix = !showAllDates ? activeMonthFilter : undefined;

  const allSortedDates = useMemo(() => {
    const dateSet = new Set<string>(customDates);
    Object.keys(attendanceMap).forEach((date) => {
      if (matchesMonthFilter(date, effectiveMonthPrefix)) {
        dateSet.add(date);
      }
    });
    return Array.from(dateSet).sort((a, b) => b.localeCompare(a));
  }, [attendanceMap, customDates, effectiveMonthPrefix]);

  const getOriginalStatus = (date: string): AttendanceStatus | null => {
    return attendanceMap[date]?.[student.id] ?? null;
  };

  const getEffectiveStatus = (date: string): AttendanceStatus | null => {
    if (Object.prototype.hasOwnProperty.call(draftChanges, date)) {
      return draftChanges[date];
    }
    return getOriginalStatus(date);
  };

  const handleSetStatus = (date: string, nextStatus: AttendanceStatus | null) => {
    const original = getOriginalStatus(date);
    setDraftChanges((prev) => {
      const next = { ...prev };
      if (nextStatus === original) {
        delete next[date];
      } else {
        next[date] = nextStatus;
      }
      return next;
    });
    setErrorMessage(null);
  };

  const handleAddCustomDate = () => {
    if (!newDateInput || !/^[0-9]{4}-[0-9]{2}-[0-9]{2}$/.test(newDateInput)) return;
    if (!customDates.includes(newDateInput)) {
      setCustomDates((prev) => [newDateInput, ...prev]);
    }
    if (!matchesMonthFilter(newDateInput, effectiveMonthPrefix)) {
      setShowAllDates(true);
    }
    setStatusFilter('ALL');
  };

  const filteredDates = useMemo(() => {
    return allSortedDates.filter((date) => {
      if (statusFilter === 'ALL') return true;
      const current = getEffectiveStatus(date);
      if (statusFilter === 'EMPTY') return current === null;
      return current === statusFilter;
    });
  }, [allSortedDates, statusFilter, draftChanges, attendanceMap, student.id]);

  // Live preview of counts reflecting pending edits
  const liveCounts = useMemo(() => {
    const counts = { H: 0, I: 0, S: 0, A: 0 };
    const datePool = new Set<string>([
      ...Object.keys(attendanceMap),
      ...Object.keys(draftChanges),
    ]);

    datePool.forEach((date) => {
      if (!matchesMonthFilter(date, effectiveMonthPrefix)) return;
      const st = Object.prototype.hasOwnProperty.call(draftChanges, date)
        ? draftChanges[date]
        : (attendanceMap[date]?.[student.id] ?? null);
      if (st === 'H') counts.H++;
      else if (st === 'I') counts.I++;
      else if (st === 'S') counts.S++;
      else if (st === 'A') counts.A++;
    });

    return counts;
  }, [attendanceMap, draftChanges, effectiveMonthPrefix, student.id]);

  const modifiedCount = Object.keys(draftChanges).length;

  const handleConfirmSave = async () => {
    if (modifiedCount === 0) return;
    setIsSaving(true);
    setErrorMessage(null);
    try {
      await onSave(student.id, draftChanges);
    } catch (err) {
      setErrorMessage(
        err instanceof Error
          ? err.message
          : 'Gagal menyimpan perbaikan absensi. Silakan coba lagi.'
      );
      setIsSaving(false);
    }
  };

  return (
    <div
      className="fixed inset-0 z-50 bg-slate-900/50 backdrop-blur-xs flex items-center justify-center p-4"
      role="dialog"
      aria-modal="true"
      aria-labelledby="edit-recap-modal-title"
    >
      <div className="bg-white rounded-2xl border border-slate-200 shadow-2xl w-full max-w-2xl max-h-[90vh] flex flex-col overflow-hidden">
        {/* Modal Header */}
        <div className="px-5 py-4 bg-emerald-900 text-white flex items-start justify-between gap-4">
          <div>
            <p className="text-xs font-semibold uppercase tracking-wider text-emerald-200">
              Perbaiki Input Absensi Siswa
            </p>
            <h3 id="edit-recap-modal-title" className="text-lg font-bold mt-0.5">
              {student.nama}
            </h3>
            <p className="text-xs text-emerald-100 mt-0.5">
              No. {student.nomor} · Kelas {student.kelas} · Periode:{' '}
              <span className="font-semibold text-white">
                {showAllDates ? 'Semua Tanggal' : scopeLabel}
              </span>
            </p>
          </div>

          <button
            type="button"
            onClick={onClose}
            disabled={isSaving}
            className="p-1.5 rounded-lg text-emerald-200 hover:text-white hover:bg-emerald-800 transition-colors disabled:opacity-50"
            aria-label="Tutup jendela perbaikan absensi"
          >
            <X size={20} />
          </button>
        </div>

        {/* Live Count Strip & Controls */}
        <div className="p-4 sm:px-5 bg-slate-50 border-b border-slate-200 space-y-3">
          <div className="grid grid-cols-4 gap-2 text-center">
            <div className="p-2 rounded-lg bg-emerald-50 border border-emerald-200">
              <span className="text-[11px] font-medium text-emerald-700 block">Hadir (H)</span>
              <span className="text-base font-bold text-emerald-800 tabular-nums">{liveCounts.H}</span>
            </div>
            <div className="p-2 rounded-lg bg-blue-50 border border-blue-200">
              <span className="text-[11px] font-medium text-blue-700 block">Izin (I)</span>
              <span className="text-base font-bold text-blue-800 tabular-nums">{liveCounts.I}</span>
            </div>
            <div className="p-2 rounded-lg bg-amber-50 border border-amber-200">
              <span className="text-[11px] font-medium text-amber-700 block">Sakit (S)</span>
              <span className="text-base font-bold text-amber-800 tabular-nums">{liveCounts.S}</span>
            </div>
            <div className="p-2 rounded-lg bg-red-50 border border-red-200">
              <span className="text-[11px] font-medium text-red-700 block">Alfa (A)</span>
              <span className="text-base font-bold text-red-800 tabular-nums">{liveCounts.A}</span>
            </div>
          </div>

          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2.5">
            {/* Status Filter Tabs */}
            <div className="flex flex-wrap items-center gap-1">
              {(['ALL', 'H', 'I', 'S', 'A', 'EMPTY'] as const).map((filterCode) => (
                <button
                  key={filterCode}
                  type="button"
                  onClick={() => setStatusFilter(filterCode)}
                  className={`px-2.5 py-1 rounded-md text-xs font-semibold transition-colors ${
                    statusFilter === filterCode
                      ? 'bg-emerald-800 text-white'
                      : 'bg-white text-slate-600 border border-slate-200 hover:bg-slate-100'
                  }`}
                >
                  {filterCode === 'ALL'
                    ? 'Semua'
                    : filterCode === 'EMPTY'
                    ? 'Belum Diisi'
                    : filterCode}
                </button>
              ))}
            </div>

            {activeMonthFilter && (
              <button
                type="button"
                onClick={() => setShowAllDates((prev) => !prev)}
                className="text-xs font-semibold text-emerald-700 hover:text-emerald-800 underline underline-offset-2 text-left sm:text-right"
              >
                {showAllDates ? `Tampilkan ${scopeLabel} Saja` : 'Tampilkan Semua Tanggal'}
              </button>
            )}
          </div>

          {/* Add/Fix Specific Date */}
          <div className="flex flex-wrap items-center gap-2 pt-1">
            <label htmlFor="custom-fix-date" className="text-xs font-medium text-slate-600">
              Tambah/Pilih Tanggal:
            </label>
            <input
              id="custom-fix-date"
              type="date"
              value={newDateInput}
              onChange={(e) => setNewDateInput(e.target.value)}
              className="px-2.5 py-1 border border-slate-200 rounded-lg text-xs text-slate-700 bg-white focus:outline-none focus:ring-2 focus:ring-emerald-500"
            />
            <button
              type="button"
              onClick={handleAddCustomDate}
              className="px-3 py-1 bg-white hover:bg-emerald-50 text-emerald-800 border border-emerald-300 rounded-lg text-xs font-semibold inline-flex items-center gap-1.5 transition-colors"
            >
              <CalendarPlus size={14} />
              <span>Buka Tanggal Ini</span>
            </button>
          </div>
        </div>

        {/* Date List */}
        <div className="flex-1 overflow-y-auto divide-y divide-slate-100 p-4 sm:px-5">
          {errorMessage && (
            <div className="mb-3 p-3 rounded-lg bg-red-50 border border-red-200 text-xs text-red-700 font-medium">
              {errorMessage}
            </div>
          )}

          {filteredDates.length === 0 ? (
            <div className="py-10 text-center space-y-2">
              <p className="text-sm font-medium text-slate-600">
                Tidak ada catatan absensi pada filter ini.
              </p>
              <p className="text-xs text-slate-500">
                Gunakan pemilih tanggal di atas jika ingin menambahkan atau memperbaiki absensi pada tanggal tertentu.
              </p>
            </div>
          ) : (
            filteredDates.map((date) => {
              const originalStatus = getOriginalStatus(date);
              const currentStatus = getEffectiveStatus(date);
              const isModified = Object.prototype.hasOwnProperty.call(draftChanges, date);
              const isSunday = isSundayDate(date);

              return (
                <div
                  key={date}
                  className={`py-3 flex flex-col sm:flex-row sm:items-center justify-between gap-3 ${
                    isModified
                      ? 'bg-amber-50/60 -mx-2 px-2 rounded-lg'
                      : isSunday
                        ? 'bg-red-50/50 -mx-2 px-2 rounded-lg'
                        : ''
                  }`}
                >
                  <div>
                    <div className="flex items-center gap-2">
                      <span
                        className={`text-sm font-semibold ${
                          isSunday ? 'text-red-600' : 'text-slate-800'
                        }`}
                      >
                        {formatIndonesianDate(date)}
                      </span>
                      {isSunday && (
                        <span className="text-[11px] font-bold px-1.5 py-0.5 rounded bg-red-100 text-red-700 border border-red-200">
                          Minggu
                        </span>
                      )}
                      {isModified && (
                        <span className="text-[11px] font-bold px-1.5 py-0.5 rounded bg-amber-100 text-amber-800 border border-amber-300">
                          Diubah
                        </span>
                      )}
                    </div>
                    <p className="text-xs text-slate-500 mt-0.5 tabular-nums">
                      {date} · Status awal:{' '}
                      <strong className="text-slate-700">
                        {originalStatus ?? 'Belum diisi'}
                      </strong>
                    </p>
                  </div>

                  <div className="flex items-center gap-1.5">
                    {STATUS_OPTIONS.map((item) => {
                      const isSelected = currentStatus === item.code;
                      return (
                        <button
                          key={item.code}
                          type="button"
                          onClick={() => handleSetStatus(date, item.code)}
                          className={`w-9 h-8 rounded-md border text-xs font-bold transition-all ${
                            isSelected ? item.activeClass : item.idleClass
                          }`}
                          title={`${item.label} (${item.code})`}
                        >
                          {item.code}
                        </button>
                      );
                    })}

                    <button
                      type="button"
                      disabled={currentStatus === null}
                      onClick={() => handleSetStatus(date, null)}
                      title="Kosongkan status pada tanggal ini"
                      className="h-8 px-2 rounded-md border border-slate-200 bg-white text-slate-500 hover:text-red-600 hover:border-red-300 transition-colors disabled:opacity-35 disabled:pointer-events-none inline-flex items-center gap-1 text-xs font-medium"
                    >
                      <Eraser size={14} />
                    </button>

                    {isModified && (
                      <button
                        type="button"
                        onClick={() => handleSetStatus(date, originalStatus)}
                        title="Kembalikan ke status awal"
                        className="h-8 px-2 rounded-md border border-slate-200 bg-white text-slate-500 hover:text-slate-800 hover:border-slate-300 transition-colors inline-flex items-center text-xs"
                      >
                        <RotateCcw size={14} />
                      </button>
                    )}
                  </div>
                </div>
              );
            })
          )}
        </div>

        {/* Footer */}
        <div className="px-5 py-3.5 bg-slate-50 border-t border-slate-200 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <span className="text-xs text-slate-600">
            {modifiedCount > 0 ? (
              <>
                <strong className="text-emerald-800">{modifiedCount}</strong> tanggal akan diperbarui
              </>
            ) : (
              'Klik H / I / S / A pada tanggal di atas untuk memperbaiki status.'
            )}
          </span>

          <div className="flex items-center justify-end gap-2">
            <button
              type="button"
              onClick={onClose}
              disabled={isSaving}
              className="px-4 py-2 bg-white hover:bg-slate-100 text-slate-700 border border-slate-200 rounded-lg text-sm font-medium transition-colors disabled:opacity-50"
            >
              Batal
            </button>
            <button
              type="button"
              disabled={isSaving || modifiedCount === 0}
              onClick={handleConfirmSave}
              className="px-4 py-2 bg-emerald-700 hover:bg-emerald-800 text-white rounded-lg text-sm font-semibold transition-colors inline-flex items-center gap-2 shadow-sm disabled:opacity-50 disabled:cursor-not-allowed"
            >
              <Save size={16} />
              <span>{isSaving ? 'Menyimpan...' : 'Simpan Perubahan'}</span>
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}
