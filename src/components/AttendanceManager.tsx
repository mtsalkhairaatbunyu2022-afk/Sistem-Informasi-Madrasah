import { useState, useEffect, useCallback } from 'react';
import {
  CalendarCheck,
  BarChart3,
  Users,
  FileSpreadsheet,
  CheckCheck,
  Search,
  UserPlus,
  Save,
  CheckCircle2,
  X,
  Pencil,
  CalendarRange,
  Trash2,
  ChevronLeft,
  ChevronRight,
} from 'lucide-react';
import { AnimatePresence, motion } from 'motion/react';
import { AttendanceMap, AttendanceStatus, Student } from '../types';
import { useAuth } from '../context/AuthContext';
import {
  deleteDayAttendance,
  getAttendanceMap,
  markPendingOfflineSync,
  saveDayAttendance,
  updateStudentAttendanceByDates,
} from '../lib/storage';
import {
  deleteCloudDayAttendance,
  saveCloudDayAttendance,
  subscribeCloudAttendance,
  updateCloudStudentAttendanceByDates,
} from '../lib/cloudStorage';
import {
  computeStudentAttendanceCounts,
  exportAttendanceRecapToExcel,
  exportAttendanceSemesterRecapToExcel,
  getBaseGrade,
  getCurrentAcademicContext,
  getSemesterMonthPrefixes,
  SemesterType,
} from '../lib/attendanceExcel';
import MiniCalendar, {
  BULAN_INDONESIA,
  formatIndonesianDate,
  getTodayDateStr,
  isSundayDate,
} from './MiniCalendar';
import StudentAttendanceEditModal from './StudentAttendanceEditModal';

const STATUS_CONFIG: Array<{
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

interface Props {
  students: Student[];
  onOpenStudentsMenu?: () => void;
}

type AttendanceSubTab = 'input' | 'rekap' | 'semester';

const ATTENDANCE_SUBTABS: Array<{ key: AttendanceSubTab; label: string }> = [
  { key: 'input', label: 'Input Absensi' },
  { key: 'rekap', label: 'Rekap Absensi Siswa' },
  { key: 'semester', label: 'Rekap Semester' },
];

export default function AttendanceManager({ students, onOpenStudentsMenu }: Props) {
  const { user, authReady } = useAuth();
  const [subTab, setSubTab] = useState<AttendanceSubTab>('input');
  const [attendanceMap, setAttendanceMap] = useState<AttendanceMap>({});

  // Input Absensi states
  const [selectedDate, setSelectedDate] = useState<string>(getTodayDateStr);
  const [draftDayRecords, setDraftDayRecords] = useState<Record<string, AttendanceStatus>>({});
  const [hasUnsavedChanges, setHasUnsavedChanges] = useState(false);
  const [isSaving, setIsSaving] = useState(false);
  const [saveNotification, setSaveNotification] = useState<string | null>(null);
  const [isToastPaused, setIsToastPaused] = useState(false);

  // Delete attendance by selected day modal states
  const [isDeleteDayModalOpen, setIsDeleteDayModalOpen] = useState(false);
  const [deleteTargetDate, setDeleteTargetDate] = useState<string>(getTodayDateStr);
  const [isDeletingDay, setIsDeletingDay] = useState(false);

  // Filters (khusus siswa Kelas IX)
  const [searchQuery, setSearchQuery] = useState('');


  // Rekap Absensi Siswa states
  const [recapSelectedDate, setRecapSelectedDate] = useState<string>(getTodayDateStr);
  const [recapStatusFilter, setRecapStatusFilter] = useState<'ALL' | AttendanceStatus>('ALL');
  const [recapMonth, setRecapMonth] = useState<number>(() => new Date().getMonth());
  const [recapYear, setRecapYear] = useState<number>(() => new Date().getFullYear());
  const [editingRecapStudent, setEditingRecapStudent] = useState<Student | null>(null);

  // Rekap Semester states
  const [semesterType, setSemesterType] = useState<SemesterType>(
    () => getCurrentAcademicContext().semester
  );
  const [academicStartYear, setAcademicStartYear] = useState<number>(
    () => getCurrentAcademicContext().academicStartYear
  );

  const loadLocalData = useCallback(async () => {
    const loadedAttendance = await getAttendanceMap();
    setAttendanceMap(loadedAttendance);
  }, []);

  // Preload local/mirrored attendance immediately so offline launch shows all data right away
  useEffect(() => {
    void loadLocalData();
  }, [loadLocalData]);

  useEffect(() => {
    if (!authReady) return;

    if (!user || !user.emailVerified) {
      void loadLocalData();
      return;
    }

    const unsubAttendance = subscribeCloudAttendance(user.uid, setAttendanceMap);

    return () => {
      unsubAttendance();
    };
  }, [authReady, user, loadLocalData]);

  // Reset draft inputs whenever selectedDate changes
  useEffect(() => {
    setDraftDayRecords({});
    setHasUnsavedChanges(false);
  }, [selectedDate]);

  // Auto-dismiss floating notification after ~6 seconds unless hovered
  useEffect(() => {
    if (!saveNotification || isToastPaused) return;
    const timer = window.setTimeout(() => {
      setSaveNotification(null);
    }, 6000);
    return () => window.clearTimeout(timer);
  }, [saveNotification, isToastPaused]);

  const handleToggleDraftStatus = (studentId: string, code: AttendanceStatus) => {
    setDraftDayRecords(prev => {
      const next = { ...prev };
      if (next[studentId] === code) {
        delete next[studentId];
      } else {
        next[studentId] = code;
      }
      return next;
    });
    setHasUnsavedChanges(true);
  };

  const classIXStudents = students.filter(
    student => getBaseGrade(student.kelas) === 'IX'
  );

  const filteredStudents = classIXStudents.filter(student => {
    if (!searchQuery) return true;
    const q = searchQuery.toLowerCase();
    return (
      student.nama.toLowerCase().includes(q) ||
      String(student.nomor).includes(searchQuery) ||
      student.kelas.toLowerCase().includes(q)
    );
  });

  const handleMarkAllPresent = () => {
    if (filteredStudents.length === 0) return;
    setDraftDayRecords(prev => {
      const next = { ...prev };
      filteredStudents.forEach(s => {
        next[s.id] = 'H';
      });
      return next;
    });
    setHasUnsavedChanges(true);
  };

  const filledDraftCount = Object.keys(draftDayRecords).length;

  const handleSaveAttendance = async () => {
    if (filledDraftCount === 0) return;
    setIsSaving(true);
    try {
      if (user && user.emailVerified) {
        await saveCloudDayAttendance(user.uid, selectedDate, draftDayRecords);
      } else {
        const updated = await saveDayAttendance(selectedDate, draftDayRecords);
        markPendingOfflineSync();
        setAttendanceMap(updated);
      }
      setDraftDayRecords({});
      setHasUnsavedChanges(false);
      setIsToastPaused(false);
      setSaveNotification(
        `Absensi berhasil disimpan! Data absensi tanggal ${formatIndonesianDate(selectedDate)} telah masuk ke Rekap Absensi Siswa.`
      );
    } finally {
      setIsSaving(false);
    }
  };

  const recapMonthPrefix = `${recapYear}-${String(recapMonth + 1).padStart(2, '0')}`;
  const activeMonthFilter = recapMonthPrefix;
  const activeScopeLabel = `${BULAN_INDONESIA[recapMonth]} ${recapYear}`;

  const handleSaveRecapCorrection = async (
    studentId: string,
    changes: Record<string, AttendanceStatus | null>
  ) => {
    const changedCount = Object.keys(changes).length;
    if (changedCount === 0) return;

    if (user && user.emailVerified) {
      await updateCloudStudentAttendanceByDates(user.uid, studentId, changes);
    } else {
      const updated = await updateStudentAttendanceByDates(studentId, changes);
      markPendingOfflineSync();
      setAttendanceMap(updated);
    }

    const targetName =
      editingRecapStudent?.id === studentId
        ? editingRecapStudent.nama
        : students.find((s) => s.id === studentId)?.nama || 'Siswa';

    setEditingRecapStudent(null);
    setIsToastPaused(false);
    setSaveNotification(
      `Perbaikan absensi ${targetName} (${changedCount} tanggal) berhasil disimpan.`
    );
  };

  const handleRecapViewMonthChange = useCallback((year: number, monthIndex: number) => {
    setRecapYear(year);
    setRecapMonth(monthIndex);
  }, []);

  const handleDownloadRecap = async () => {
    const parts: string[] = ['Kelas_IX', `${BULAN_INDONESIA[recapMonth]}_${recapYear}`];
    await exportAttendanceRecapToExcel(classIXStudents, attendanceMap, {
      monthPrefix: activeMonthFilter,
      fileSuffix: parts.join('_'),
    });
  };

  const recordedDates = new Set(Object.keys(attendanceMap));
  const recordedDatesSorted = Object.keys(attendanceMap)
    .filter((d) => Object.keys(attendanceMap[d] || {}).length > 0)
    .sort((a, b) => b.localeCompare(a));

  const openDeleteDayModal = (preferredDate?: string) => {
    const initialDate =
      preferredDate && Object.keys(attendanceMap[preferredDate] || {}).length > 0
        ? preferredDate
        : recordedDatesSorted[0] || selectedDate;
    setDeleteTargetDate(initialDate);
    setIsDeleteDayModalOpen(true);
  };

  const deleteTargetRecordCount = Object.keys(attendanceMap[deleteTargetDate] || {}).length;

  const handleConfirmDeleteDayAttendance = async () => {
    if (!deleteTargetDate || deleteTargetRecordCount === 0) return;
    setIsDeletingDay(true);
    try {
      if (user && user.emailVerified) {
        await deleteCloudDayAttendance(user.uid, deleteTargetDate);
      } else {
        const updated = await deleteDayAttendance(deleteTargetDate);
        markPendingOfflineSync();
        setAttendanceMap(updated);
      }

      if (deleteTargetDate === selectedDate) {
        setDraftDayRecords({});
        setHasUnsavedChanges(false);
      }

      const deletedLabel = formatIndonesianDate(deleteTargetDate);
      const countLabel = deleteTargetRecordCount;
      setIsDeleteDayModalOpen(false);
      setIsToastPaused(false);
      setSaveNotification(
        `Semua absensi tanggal ${deletedLabel} (${countLabel} data) berhasil dihapus.`
      );
    } finally {
      setIsDeletingDay(false);
    }
  };

  // Daily draft summary counts for Input Absensi header
  const dailySummary = filteredStudents.reduce(
    (acc, s) => {
      const st = draftDayRecords[s.id];
      if (st) acc[st]++;
      return acc;
    },
    { H: 0, I: 0, S: 0, A: 0 }
  );

  // Selected day data for Rekap Absensi Siswa (in-tab inspection via MiniCalendar)
  const recapDayRecords = attendanceMap[recapSelectedDate] || {};
  const recapDayHasData = Object.keys(recapDayRecords).length > 0;
  const recapDaySummary = classIXStudents.reduce(
    (acc, s) => {
      const st = recapDayRecords[s.id];
      if (st) acc[st]++;
      return acc;
    },
    { H: 0, I: 0, S: 0, A: 0 }
  );
  const recapDisplayedStudents = filteredStudents.filter((student) => {
    if (recapStatusFilter === 'ALL') return true;
    return recapDayRecords[student.id] === recapStatusFilter;
  });

  const availableYears = Array.from(
    new Set([
      new Date().getFullYear(),
      ...Object.keys(attendanceMap).map(d => Number(d.split('-')[0])).filter(Boolean),
    ])
  ).sort((a, b) => b - a);

  // Semester aggregate metrics & helpers
  const semesterMonthPrefixes = getSemesterMonthPrefixes(academicStartYear, semesterType);
  const semesterPeriodLabel =
    semesterType === 'ganjil'
      ? `Juli – Desember ${academicStartYear}`
      : `Januari – Juni ${academicStartYear + 1}`;
  const semesterScopeLabel = `Semester ${semesterType === 'ganjil' ? 'Ganjil' : 'Genap'} ${academicStartYear}/${academicStartYear + 1} (${semesterPeriodLabel})`;

  const currentAcademic = getCurrentAcademicContext().academicStartYear;
  const availableAcademicStartYears = [currentAcademic, currentAcademic + 1];

  const handleDownloadSemesterRecap = async () => {
    await exportAttendanceSemesterRecapToExcel(classIXStudents, attendanceMap, {
      academicStartYear,
      semester: semesterType,
      gradeLabel: 'Kelas IX',
    });
  };

  const isSelectedDateSunday = isSundayDate(selectedDate);
  const isRecapDateSunday = isSundayDate(recapSelectedDate);
  const isDeleteTargetSunday = isSundayDate(deleteTargetDate);

  const currentSubTabIndex = ATTENDANCE_SUBTABS.findIndex((t) => t.key === subTab);
  const prevSubTab = currentSubTabIndex > 0 ? ATTENDANCE_SUBTABS[currentSubTabIndex - 1] : null;
  const nextSubTab =
    currentSubTabIndex < ATTENDANCE_SUBTABS.length - 1
      ? ATTENDANCE_SUBTABS[currentSubTabIndex + 1]
      : null;

  return (
    <div className="space-y-6">
      {/* 3 Sub-Menu Tabs: Input Absensi, Rekap Absensi Siswa, Rekap Semester */}
      <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-200 pb-4">
        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={() => setSubTab('input')}
            className={`px-4 py-2 rounded-lg text-sm font-semibold transition-colors flex items-center gap-2 whitespace-nowrap ${
              subTab === 'input'
                ? 'bg-emerald-800 text-white shadow-sm'
                : 'bg-white text-slate-600 border border-slate-200 hover:bg-slate-50'
            }`}
          >
            <CalendarCheck size={17} />
            <span>Input Absensi</span>
          </button>

          <button
            type="button"
            onClick={() => setSubTab('rekap')}
            className={`px-4 py-2 rounded-lg text-sm font-semibold transition-colors flex items-center gap-2 whitespace-nowrap ${
              subTab === 'rekap'
                ? 'bg-emerald-800 text-white shadow-sm'
                : 'bg-white text-slate-600 border border-slate-200 hover:bg-slate-50'
            }`}
          >
            <BarChart3 size={17} />
            <span>Rekap Absensi Siswa</span>
          </button>

          <button
            type="button"
            onClick={() => setSubTab('semester')}
            className={`px-4 py-2 rounded-lg text-sm font-semibold transition-colors flex items-center gap-2 whitespace-nowrap ${
              subTab === 'semester'
                ? 'bg-emerald-800 text-white shadow-sm'
                : 'bg-white text-slate-600 border border-slate-200 hover:bg-slate-50'
            }`}
          >
            <CalendarRange size={17} />
            <span>Rekap Semester</span>
          </button>
        </div>

        <div className="flex items-center gap-1.5">
          <button
            type="button"
            disabled={!prevSubTab}
            onClick={() => prevSubTab && setSubTab(prevSubTab.key)}
            className="inline-flex items-center gap-1 px-3 py-1.5 rounded-lg text-xs font-semibold bg-white text-slate-700 border border-slate-200 hover:bg-slate-50 hover:text-emerald-700 disabled:opacity-40 disabled:cursor-not-allowed transition-colors"
            title={prevSubTab ? `Back ke ${prevSubTab.label}` : 'Sudah di tab pertama'}
          >
            <ChevronLeft size={15} />
            <span>Back</span>
          </button>
          <button
            type="button"
            disabled={!nextSubTab}
            onClick={() => nextSubTab && setSubTab(nextSubTab.key)}
            className="inline-flex items-center gap-1 px-3 py-1.5 rounded-lg text-xs font-semibold bg-white text-slate-700 border border-slate-200 hover:bg-slate-50 hover:text-emerald-700 disabled:opacity-40 disabled:cursor-not-allowed transition-colors"
            title={nextSubTab ? `Next ke ${nextSubTab.label}` : 'Sudah di tab terakhir'}
          >
            <span>Next</span>
            <ChevronRight size={15} />
          </button>
        </div>
      </div>

      {/* Interactive Floating Toast Notification (auto-dismiss ~6 seconds) */}
      <AnimatePresence>
        {saveNotification && (
          <motion.div
            initial={{ opacity: 0, y: 24, scale: 0.96 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            exit={{ opacity: 0, y: 16, scale: 0.96 }}
            transition={{ duration: 0.22, ease: 'easeOut' }}
            onMouseEnter={() => setIsToastPaused(true)}
            onMouseLeave={() => setIsToastPaused(false)}
            className="fixed bottom-5 right-4 sm:right-6 z-50 max-w-md w-[calc(100%-2rem)] bg-emerald-950/95 backdrop-blur-md text-white border border-emerald-500/50 rounded-xl shadow-2xl overflow-hidden"
            role="status"
            aria-live="polite"
          >
            <div className="p-4 flex items-start gap-3">
              <CheckCircle2 size={20} className="text-emerald-400 shrink-0 mt-0.5" />
              <div className="flex-1 space-y-2">
                <p className="text-sm font-medium leading-snug text-white">
                  {saveNotification}
                </p>
                {subTab !== 'rekap' && (
                  <button
                    type="button"
                    onClick={() => {
                      setSubTab('rekap');
                      setSaveNotification(null);
                      setIsToastPaused(false);
                    }}
                    className="px-3 py-1 bg-emerald-600 hover:bg-emerald-500 text-white rounded-md text-xs font-semibold transition-colors"
                  >
                    Lihat Rekap Absensi
                  </button>
                )}
              </div>
              <button
                type="button"
                onClick={() => {
                  setSaveNotification(null);
                  setIsToastPaused(false);
                }}
                className="p-1 text-emerald-200 hover:text-white hover:bg-emerald-800/70 rounded-md transition-colors shrink-0"
                aria-label="Tutup notifikasi"
              >
                <X size={16} />
              </button>
            </div>
            {!isToastPaused && (
              <motion.div
                key={saveNotification}
                initial={{ scaleX: 1 }}
                animate={{ scaleX: 0 }}
                transition={{ duration: 6, ease: 'linear' }}
                className="h-1 bg-emerald-400 origin-left"
              />
            )}
          </motion.div>
        )}
      </AnimatePresence>

      {/* SUB MENU 1: INPUT ABSENSI */}
      {subTab === 'input' && (
        <div className="grid grid-cols-1 lg:grid-cols-[320px_1fr] gap-6 items-start">
          {/* Left Column: Indonesian Mini Calendar + Legend */}
          <div className="space-y-4">
            <MiniCalendar
              selectedDate={selectedDate}
              onSelectDate={setSelectedDate}
              recordedDates={recordedDates}
            />

            <div className="bg-white rounded-xl border border-slate-200 p-4 space-y-3">
              <h4 className="text-xs font-bold text-slate-500 uppercase tracking-wider">
                Keterangan Absensi
              </h4>
              <div className="grid grid-cols-2 gap-2 text-xs">
                <div className="flex items-center gap-2 text-slate-700">
                  <span className="w-6 h-6 rounded bg-emerald-700 text-white font-bold flex items-center justify-center shrink-0">H</span>
                  <span>Hadir</span>
                </div>
                <div className="flex items-center gap-2 text-slate-700">
                  <span className="w-6 h-6 rounded bg-blue-600 text-white font-bold flex items-center justify-center shrink-0">I</span>
                  <span>Izin</span>
                </div>
                <div className="flex items-center gap-2 text-slate-700">
                  <span className="w-6 h-6 rounded bg-amber-600 text-white font-bold flex items-center justify-center shrink-0">S</span>
                  <span>Sakit</span>
                </div>
                <div className="flex items-center gap-2 text-slate-700">
                  <span className="w-6 h-6 rounded bg-red-600 text-white font-bold flex items-center justify-center shrink-0">A</span>
                  <span>Alfa</span>
                </div>
              </div>
            </div>
          </div>

          {/* Right Column: Daily Attendance Input Form + Save Button */}
          <div className="bg-white rounded-xl border border-slate-200 overflow-hidden">
            <div
              className={`p-4 sm:p-5 border-b flex flex-col sm:flex-row justify-between items-start sm:items-center gap-4 ${
                isSelectedDateSunday
                  ? 'border-red-200 bg-red-50/70'
                  : 'border-slate-200 bg-slate-50'
              }`}
            >
              <div>
                <p
                  className={`text-xs font-semibold uppercase tracking-wider ${
                    isSelectedDateSunday ? 'text-red-700' : 'text-emerald-700'
                  }`}
                >
                  Input Absensi Kelas IX · Tanggal Terpilih
                </p>
                <div className="flex flex-wrap items-center gap-2 mt-0.5">
                  <h2
                    className={`text-lg sm:text-xl font-bold ${
                      isSelectedDateSunday ? 'text-red-600' : 'text-slate-800'
                    }`}
                  >
                    {formatIndonesianDate(selectedDate)}
                  </h2>
                  {isSelectedDateSunday && (
                    <span className="px-2 py-0.5 text-[11px] font-bold rounded bg-red-100 text-red-700 border border-red-200">
                      Hari Minggu
                    </span>
                  )}
                </div>
                <div className="flex flex-wrap items-center gap-3 text-xs text-slate-500 mt-1 tabular-nums">
                  <span>Hadir: <strong className="text-emerald-700">{dailySummary.H}</strong></span>
                  <span aria-hidden="true">·</span>
                  <span>Izin: <strong className="text-blue-700">{dailySummary.I}</strong></span>
                  <span aria-hidden="true">·</span>
                  <span>Sakit: <strong className="text-amber-700">{dailySummary.S}</strong></span>
                  <span aria-hidden="true">·</span>
                  <span>Alfa: <strong className="text-red-700">{dailySummary.A}</strong></span>
                </div>
              </div>

              {(classIXStudents.length > 0 || recordedDatesSorted.length > 0) && (
                <div className="flex flex-wrap items-center gap-2">
                  {classIXStudents.length > 0 && (
                    <>
                      <button
                        type="button"
                        onClick={handleMarkAllPresent}
                        className="px-3.5 py-2 bg-white hover:bg-emerald-50 text-emerald-800 border border-emerald-300 rounded-lg text-sm font-medium transition-colors flex items-center gap-1.5 whitespace-nowrap shrink-0"
                      >
                        <CheckCheck size={16} />
                        <span>Semua Hadir (H)</span>
                      </button>
                      <button
                        type="button"
                        disabled={isSaving || filledDraftCount === 0}
                        onClick={handleSaveAttendance}
                        className="px-4 py-2 bg-emerald-700 hover:bg-emerald-800 text-white rounded-lg text-sm font-semibold transition-colors flex items-center gap-2 whitespace-nowrap shrink-0 shadow-sm disabled:opacity-50 disabled:cursor-not-allowed"
                      >
                        <Save size={16} />
                        <span>{isSaving ? 'Menyimpan...' : 'Simpan Absensi'}</span>
                      </button>
                    </>
                  )}
                  {recordedDatesSorted.length > 0 && (
                    <button
                      type="button"
                      onClick={() => openDeleteDayModal(selectedDate)}
                      className="px-3.5 py-2 bg-red-50 hover:bg-red-100 text-red-700 border border-red-200 rounded-lg text-sm font-semibold transition-colors flex items-center gap-1.5 whitespace-nowrap shrink-0"
                      title="Hapus semua absensi siswa pada hari tertentu"
                    >
                      <Trash2 size={15} />
                      <span>
                        {recordedDates.has(selectedDate)
                          ? 'Hapus Absensi Hari Ini'
                          : 'Hapus Absensi Per Hari'}
                      </span>
                    </button>
                  )}
                </div>
              )}
            </div>

            {classIXStudents.length > 0 && (
              <div className="p-4 border-b border-slate-100 flex flex-col md:flex-row justify-between items-stretch md:items-center gap-3">
                <div className="flex flex-wrap items-center gap-3">
                  <span className="inline-flex items-center px-3 py-1.5 rounded-lg bg-emerald-50 border border-emerald-200 text-xs font-bold text-emerald-800">
                    Khusus Kelas IX ({classIXStudents.length} siswa)
                  </span>
                  {hasUnsavedChanges && (
                    <span className="text-xs font-medium text-amber-700">
                      Ada perubahan belum disimpan
                    </span>
                  )}
                </div>

                <div className="relative w-full md:w-64">
                  <Search size={16} className="absolute left-3 top-1/2 -translate-y-1/2 text-slate-400" />
                  <input
                    type="text"
                    value={searchQuery}
                    onChange={(e) => setSearchQuery(e.target.value)}
                    placeholder="Cari nama atau nomor siswa..."
                    className="w-full pl-9 pr-4 py-1.5 border border-slate-200 rounded-lg text-sm text-slate-700 focus:outline-none focus:ring-2 focus:ring-emerald-500"
                  />
                </div>
              </div>
            )}

            {classIXStudents.length === 0 ? (
              <div className="p-12 text-center">
                <div className="flex justify-center mb-3 text-slate-300">
                  <Users size={48} />
                </div>
                <h3 className="text-base font-semibold text-slate-700">
                  Data siswa Kelas IX belum tersedia
                </h3>
                <p className="text-sm text-slate-500 mt-1 max-w-md mx-auto">
                  Menu absensi ini khusus untuk siswa <strong>Kelas IX</strong>. Silakan buka menu <strong>Data Siswa</strong> untuk mengunggah atau menambahkan siswa Kelas IX.
                </p>
                {onOpenStudentsMenu && (
                  <button
                    type="button"
                    onClick={onOpenStudentsMenu}
                    className="mt-4 px-4 py-2 bg-emerald-700 hover:bg-emerald-800 text-white rounded-lg text-sm font-medium inline-flex items-center gap-2 transition-colors"
                  >
                    <UserPlus size={16} />
                    <span>Buka Menu Data Siswa</span>
                  </button>
                )}
              </div>
            ) : (
              <>
                <div className="overflow-x-auto">
                  <table className="w-full text-left border-collapse">
                    <thead>
                      <tr className="bg-slate-100 text-slate-700 text-xs uppercase tracking-wider border-b border-slate-200">
                        <th className="py-3 px-4 font-semibold text-center border-r border-slate-200 w-20">NOMOR</th>
                        <th className="py-3 px-4 font-semibold border-r border-slate-200">NAMA</th>
                        <th className="py-3 px-4 font-semibold text-center border-r border-slate-200 w-24">KELAS</th>
                        <th className="py-3 px-4 font-semibold text-center w-56">KETERANGAN (H / I / S / A)</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-100 text-sm">
                      {filteredStudents.length === 0 ? (
                        <tr>
                          <td colSpan={4} className="p-8 text-center text-slate-500">
                            Tidak ada siswa Kelas IX yang sesuai dengan pencarian.
                          </td>
                        </tr>
                      ) : (
                        filteredStudents.map(student => {
                          const dayStatus = draftDayRecords[student.id];
                          return (
                            <tr key={student.id} className="hover:bg-slate-50/60 transition-colors">
                              <td className="py-2.5 px-4 text-center font-medium text-slate-600 tabular-nums border-r border-slate-100">
                                {student.nomor}
                              </td>
                              <td className="py-2.5 px-4 font-medium text-slate-800 border-r border-slate-100">
                                {student.nama}
                              </td>
                              <td className="py-2.5 px-4 text-center font-semibold text-slate-600 border-r border-slate-100">
                                {student.kelas}
                              </td>
                              <td className="py-2 px-4">
                                <div className="flex items-center justify-center gap-1.5">
                                  {STATUS_CONFIG.map(item => {
                                    const isSelected = dayStatus === item.code;
                                    return (
                                      <button
                                        key={item.code}
                                        type="button"
                                        onClick={() => handleToggleDraftStatus(student.id, item.code)}
                                        className={`w-10 h-8 rounded-md border text-xs font-bold transition-all ${
                                          isSelected ? item.activeClass : item.idleClass
                                        }`}
                                        title={`${item.label} (${item.code})`}
                                      >
                                        {item.code}
                                      </button>
                                    );
                                  })}
                                </div>
                              </td>
                            </tr>
                          );
                        })
                      )}
                    </tbody>
                  </table>
                </div>

                {/* Bottom Save Footer */}
                <div className="p-4 bg-slate-50 border-t border-slate-200 flex flex-col sm:flex-row items-center justify-between gap-3">
                  <span className="text-xs text-slate-500">
                    Klik <strong>Simpan Absensi</strong> agar hasil input tersimpan ke menu <strong>Rekap Absensi Siswa</strong>.
                  </span>
                  <button
                    type="button"
                    disabled={isSaving || filledDraftCount === 0}
                    onClick={handleSaveAttendance}
                    className="w-full sm:w-auto px-5 py-2.5 bg-emerald-700 hover:bg-emerald-800 text-white rounded-lg text-sm font-semibold transition-colors flex items-center justify-center gap-2 whitespace-nowrap shadow-sm disabled:opacity-50 disabled:cursor-not-allowed"
                  >
                    <Save size={16} />
                    <span>{isSaving ? 'Menyimpan...' : 'Simpan Absensi'}</span>
                  </button>
                </div>
              </>
            )}
          </div>
        </div>
      )}

      {/* SUB MENU 2: REKAP ABSENSI SISWA */}
      {subTab === 'rekap' && (
        <div className="grid grid-cols-1 lg:grid-cols-[320px_1fr] gap-6 items-start">
          {/* Left Column: Mini Calendar + Legend */}
          <div className="space-y-4">
            <MiniCalendar
              selectedDate={recapSelectedDate}
              onSelectDate={setRecapSelectedDate}
              recordedDates={recordedDates}
              onViewMonthChange={handleRecapViewMonthChange}
            />

            <div className="bg-white rounded-xl border border-slate-200 p-4 space-y-3">
              <h4 className="text-xs font-bold text-slate-500 uppercase tracking-wider">
                Keterangan Absensi
              </h4>
              <div className="grid grid-cols-2 gap-2 text-xs">
                <div className="flex items-center gap-2 text-slate-700">
                  <span className="w-6 h-6 rounded bg-emerald-700 text-white font-bold flex items-center justify-center shrink-0">H</span>
                  <span>Hadir</span>
                </div>
                <div className="flex items-center gap-2 text-slate-700">
                  <span className="w-6 h-6 rounded bg-blue-600 text-white font-bold flex items-center justify-center shrink-0">I</span>
                  <span>Izin</span>
                </div>
                <div className="flex items-center gap-2 text-slate-700">
                  <span className="w-6 h-6 rounded bg-amber-600 text-white font-bold flex items-center justify-center shrink-0">S</span>
                  <span>Sakit</span>
                </div>
                <div className="flex items-center gap-2 text-slate-700">
                  <span className="w-6 h-6 rounded bg-red-600 text-white font-bold flex items-center justify-center shrink-0">A</span>
                  <span>Alfa</span>
                </div>
              </div>
              <p className="text-[11px] text-slate-500 pt-2 border-t border-slate-100 leading-relaxed">
                Klik tanggal pada kalender untuk melihat rincian siswa yang berstatus H, I, S, atau A pada hari tersebut di tabel sebelah kanan.
              </p>
            </div>
          </div>

          {/* Right Column: Recap Controls & Table */}
          <div className="space-y-6">
            <div className="bg-white rounded-xl border border-slate-200 p-5 space-y-4">
              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
                <div>
                  <h2 className="text-lg font-bold text-slate-800">Rekap Absensi Siswa · Kelas IX</h2>
                  <p className="text-sm text-slate-500 mt-0.5">
                    Tanggal dipilih:{' '}
                    <strong className={isRecapDateSunday ? 'text-red-600' : 'text-emerald-800'}>
                      {formatIndonesianDate(recapSelectedDate)}
                    </strong>{' '}
                    {isRecapDateSunday && (
                      <span className="inline-block mr-1 px-1.5 py-0.5 text-[10px] font-bold rounded bg-red-100 text-red-700 border border-red-200 align-middle">
                        Minggu
                      </span>
                    )}
                    · Rekap bulan <strong>{BULAN_INDONESIA[recapMonth]} {recapYear}</strong>
                  </p>
                </div>

                <div className="flex flex-wrap items-center gap-2">
                  <button
                    type="button"
                    disabled={classIXStudents.length === 0}
                    onClick={handleDownloadRecap}
                    className="px-4 py-2 bg-emerald-700 hover:bg-emerald-800 text-white rounded-lg text-sm font-semibold transition-colors flex items-center gap-2 whitespace-nowrap shrink-0 disabled:opacity-50"
                  >
                    <FileSpreadsheet size={16} />
                    <span>Unduh Rekap Excel</span>
                  </button>

                  {recordedDatesSorted.length > 0 && (
                    <button
                      type="button"
                      onClick={() => openDeleteDayModal(recapSelectedDate)}
                      className="px-3.5 py-2 bg-red-50 hover:bg-red-100 text-red-700 border border-red-200 rounded-lg text-sm font-semibold transition-colors flex items-center gap-1.5 whitespace-nowrap shrink-0"
                    >
                      <Trash2 size={15} />
                      <span>Hapus Absensi Per Hari</span>
                    </button>
                  )}
                </div>
              </div>

              {/* Filter Status H/I/S/A untuk Tanggal Terpilih */}
              {classIXStudents.length > 0 && (
                <div className="pt-3 border-t border-slate-100 flex flex-wrap items-center justify-between gap-3">
                  <div className="flex flex-wrap items-center gap-1.5">
                    <button
                      type="button"
                      onClick={() => setRecapStatusFilter('ALL')}
                      className={`px-3 py-1.5 rounded-lg text-xs font-semibold border transition-colors ${
                        recapStatusFilter === 'ALL'
                          ? 'bg-slate-800 text-white border-slate-800'
                          : 'bg-white text-slate-600 border-slate-200 hover:bg-slate-50'
                      }`}
                    >
                      Semua ({classIXStudents.length})
                    </button>
                    <button
                      type="button"
                      onClick={() => setRecapStatusFilter('H')}
                      className={`px-3 py-1.5 rounded-lg text-xs font-semibold border transition-colors tabular-nums ${
                        recapStatusFilter === 'H'
                          ? 'bg-emerald-700 text-white border-emerald-700'
                          : 'bg-emerald-50 text-emerald-800 border-emerald-200 hover:bg-emerald-100'
                      }`}
                    >
                      H · Hadir ({recapDaySummary.H})
                    </button>
                    <button
                      type="button"
                      onClick={() => setRecapStatusFilter('I')}
                      className={`px-3 py-1.5 rounded-lg text-xs font-semibold border transition-colors tabular-nums ${
                        recapStatusFilter === 'I'
                          ? 'bg-blue-600 text-white border-blue-600'
                          : 'bg-blue-50 text-blue-800 border-blue-200 hover:bg-blue-100'
                      }`}
                    >
                      I · Izin ({recapDaySummary.I})
                    </button>
                    <button
                      type="button"
                      onClick={() => setRecapStatusFilter('S')}
                      className={`px-3 py-1.5 rounded-lg text-xs font-semibold border transition-colors tabular-nums ${
                        recapStatusFilter === 'S'
                          ? 'bg-amber-600 text-white border-amber-600'
                          : 'bg-amber-50 text-amber-800 border-amber-200 hover:bg-amber-100'
                      }`}
                    >
                      S · Sakit ({recapDaySummary.S})
                    </button>
                    <button
                      type="button"
                      onClick={() => setRecapStatusFilter('A')}
                      className={`px-3 py-1.5 rounded-lg text-xs font-semibold border transition-colors tabular-nums ${
                        recapStatusFilter === 'A'
                          ? 'bg-red-600 text-white border-red-600'
                          : 'bg-red-50 text-red-800 border-red-200 hover:bg-red-100'
                      }`}
                    >
                      A · Alfa ({recapDaySummary.A})
                    </button>
                  </div>

                  {!recapDayHasData && (
                    <span className="text-xs font-medium text-amber-700 bg-amber-50 border border-amber-200 px-2.5 py-1 rounded-md">
                      Belum ada input absensi pada tanggal ini
                    </span>
                  )}
                </div>
              )}
            </div>

            {/* Recap Table */}
            <div className="bg-white rounded-xl border border-slate-200 overflow-hidden">
              {classIXStudents.length > 0 && (
                <div className="p-4 border-b border-slate-100 flex flex-col md:flex-row justify-between items-stretch md:items-center gap-3">
                  <span className="inline-flex items-center px-3 py-1.5 rounded-lg bg-emerald-50 border border-emerald-200 text-xs font-bold text-emerald-800 w-fit">
                    Khusus Kelas IX ({classIXStudents.length} siswa)
                  </span>

                  <div className="relative w-full md:w-72">
                    <Search size={16} className="absolute left-3 top-1/2 -translate-y-1/2 text-slate-400" />
                    <input
                      type="text"
                      value={searchQuery}
                      onChange={(e) => setSearchQuery(e.target.value)}
                      placeholder="Cari nama atau nomor siswa..."
                      className="w-full pl-9 pr-4 py-1.5 border border-slate-200 rounded-lg text-sm text-slate-700 focus:outline-none focus:ring-2 focus:ring-emerald-500"
                    />
                  </div>
                </div>
              )}

              {classIXStudents.length === 0 ? (
                <div className="p-12 text-center">
                  <div className="flex justify-center mb-3 text-slate-300">
                    <Users size={48} />
                  </div>
                  <h3 className="text-base font-semibold text-slate-700">
                    Data siswa Kelas IX belum tersedia
                  </h3>
                  <p className="text-sm text-slate-500 mt-1 max-w-md mx-auto">
                    Menu absensi ini khusus untuk siswa <strong>Kelas IX</strong>. Silakan tambahkan atau unggah data siswa Kelas IX terlebih dahulu melalui menu <strong>Data Siswa</strong>.
                  </p>
                  {onOpenStudentsMenu && (
                    <button
                      type="button"
                      onClick={onOpenStudentsMenu}
                      className="mt-4 px-4 py-2 bg-emerald-700 hover:bg-emerald-800 text-white rounded-lg text-sm font-medium inline-flex items-center gap-2 transition-colors"
                    >
                      <UserPlus size={16} />
                      <span>Buka Menu Data Siswa</span>
                    </button>
                  )}
                </div>
              ) : (
                <div className="overflow-x-auto">
                  <table className="w-full text-left border-collapse">
                    <thead>
                      <tr className="bg-slate-100 text-slate-700 text-[11px] uppercase tracking-wider border-b border-slate-200">
                        <th rowSpan={2} className="py-2.5 px-3 font-semibold text-center border-r border-slate-200 w-16">NOMOR</th>
                        <th rowSpan={2} className="py-2.5 px-4 font-semibold border-r border-slate-200">NAMA</th>
                        <th rowSpan={2} className="py-2.5 px-3 font-semibold text-center border-r border-slate-200 w-20">KELAS</th>
                        <th
                          className={`py-1.5 px-3 font-bold text-center border-r border-b border-slate-200 ${
                            isRecapDateSunday
                              ? 'text-red-800 bg-red-100/80'
                              : 'text-slate-800 bg-slate-200/70'
                          }`}
                        >
                          STATUS TGL
                        </th>
                        <th colSpan={4} className="py-1.5 px-3 font-bold text-center text-slate-700 border-r border-b border-slate-200">
                          TOTAL {BULAN_INDONESIA[recapMonth].toUpperCase()} {recapYear}
                        </th>
                        <th rowSpan={2} className="py-2.5 px-3 font-semibold text-center w-24">AKSI</th>
                      </tr>
                      <tr className="bg-slate-100 text-slate-700 text-xs uppercase tracking-wider border-b border-slate-200">
                        <th
                          className={`py-2 px-3 font-semibold text-center border-r border-slate-200 whitespace-nowrap tabular-nums ${
                            isRecapDateSunday
                              ? 'text-red-700 bg-red-50'
                              : 'text-emerald-800 bg-slate-50'
                          }`}
                        >
                          {recapSelectedDate.split('-').reverse().join('/')}
                        </th>
                        <th className="py-2 px-3 font-bold text-center text-emerald-700 border-r border-slate-200 w-14">H</th>
                        <th className="py-2 px-3 font-bold text-center text-blue-700 border-r border-slate-200 w-14">I</th>
                        <th className="py-2 px-3 font-bold text-center text-amber-700 border-r border-slate-200 w-14">S</th>
                        <th className="py-2 px-3 font-bold text-center text-red-700 border-r border-slate-200 w-14">A</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-100 text-sm">
                      {recapDisplayedStudents.length === 0 ? (
                        <tr>
                          <td colSpan={9} className="p-8 text-center text-slate-500">
                            {recapStatusFilter !== 'ALL'
                              ? `Tidak ada siswa dengan keterangan ${recapStatusFilter} pada ${formatIndonesianDate(recapSelectedDate)}.`
                              : 'Tidak ada siswa yang sesuai dengan pencarian.'}
                          </td>
                        </tr>
                      ) : (
                        recapDisplayedStudents.map(student => {
                          const dayStatus = recapDayRecords[student.id];
                          const totals = computeStudentAttendanceCounts(
                            student.id,
                            attendanceMap,
                            activeMonthFilter
                          );

                          const dayBadge =
                            dayStatus === 'H'
                              ? 'bg-emerald-700 text-white'
                              : dayStatus === 'I'
                                ? 'bg-blue-600 text-white'
                                : dayStatus === 'S'
                                  ? 'bg-amber-600 text-white'
                                  : dayStatus === 'A'
                                    ? 'bg-red-600 text-white'
                                    : 'bg-slate-100 text-slate-400';

                          const dayText =
                            dayStatus === 'H'
                              ? 'H · Hadir'
                              : dayStatus === 'I'
                                ? 'I · Izin'
                                : dayStatus === 'S'
                                  ? 'S · Sakit'
                                  : dayStatus === 'A'
                                    ? 'A · Alfa'
                                    : '—';

                          return (
                            <tr key={student.id} className="hover:bg-slate-50/70 transition-colors">
                              <td className="py-2.5 px-3 text-center font-medium text-slate-600 tabular-nums border-r border-slate-100">
                                {student.nomor}
                              </td>
                              <td className="py-2.5 px-4 font-medium text-slate-800 border-r border-slate-100">
                                {student.nama}
                              </td>
                              <td className="py-2.5 px-3 text-center font-semibold text-slate-600 border-r border-slate-100">
                                {student.kelas}
                              </td>
                              <td className="py-2 px-3 text-center border-r border-slate-100">
                                <span
                                  className={`inline-flex items-center justify-center px-2.5 py-1 rounded-md text-xs font-bold whitespace-nowrap ${dayBadge}`}
                                >
                                  {dayText}
                                </span>
                              </td>
                              <td className="py-2.5 px-3 text-center font-bold text-emerald-700 tabular-nums border-r border-slate-100">
                                {totals.H}
                              </td>
                              <td className="py-2.5 px-3 text-center font-bold text-blue-700 tabular-nums border-r border-slate-100">
                                {totals.I}
                              </td>
                              <td className="py-2.5 px-3 text-center font-bold text-amber-700 tabular-nums border-r border-slate-100">
                                {totals.S}
                              </td>
                              <td className="py-2.5 px-3 text-center font-bold text-red-700 tabular-nums border-r border-slate-100">
                                {totals.A}
                              </td>
                              <td className="py-2 px-3 text-center">
                                <button
                                  type="button"
                                  onClick={() => setEditingRecapStudent(student)}
                                  className="px-2.5 py-1.5 bg-white hover:bg-emerald-50 text-emerald-800 border border-emerald-300 rounded-lg text-xs font-semibold inline-flex items-center gap-1.5 transition-colors whitespace-nowrap"
                                  title={`Perbaiki absensi ${student.nama}`}
                                >
                                  <Pencil size={13} />
                                  <span>Perbaiki</span>
                                </button>
                              </td>
                            </tr>
                          );
                        })
                      )}
                    </tbody>
                  </table>
                </div>
              )}
            </div>
          </div>
        </div>
      )}

      {/* SUB MENU 4: REKAP SEMESTER (GANJIL & GENAP) */}
      {subTab === 'semester' && (
        <div className="space-y-6">
          <div className="bg-white rounded-xl border border-slate-200 p-5">
            <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4">
              <div>
                <h2 className="text-lg font-bold text-slate-800">
                  Rekap Absensi Semester ({semesterType === 'ganjil' ? 'Ganjil' : 'Genap'}) · Kelas IX
                </h2>
                <p className="text-sm text-slate-500 mt-0.5">
                  Akumulasi kehadiran siswa Kelas IX selama 1 semester · Tahun Pelajaran{' '}
                  <strong className="text-slate-700">
                    {academicStartYear}/{academicStartYear + 1}
                  </strong>{' '}
                  ({semesterPeriodLabel}).
                </p>
              </div>

              <div className="flex flex-wrap items-center gap-2">
                <div className="inline-flex p-1 bg-slate-100 rounded-lg">
                  <button
                    type="button"
                    onClick={() => setSemesterType('ganjil')}
                    className={`px-3 py-1.5 text-xs font-semibold rounded-md transition-colors whitespace-nowrap ${
                      semesterType === 'ganjil'
                        ? 'bg-white text-emerald-800 shadow-sm'
                        : 'text-slate-600 hover:text-slate-900'
                    }`}
                  >
                    Semester Ganjil (Jul–Des)
                  </button>
                  <button
                    type="button"
                    onClick={() => setSemesterType('genap')}
                    className={`px-3 py-1.5 text-xs font-semibold rounded-md transition-colors whitespace-nowrap ${
                      semesterType === 'genap'
                        ? 'bg-white text-emerald-800 shadow-sm'
                        : 'text-slate-600 hover:text-slate-900'
                    }`}
                  >
                    Semester Genap (Jan–Jun)
                  </button>
                </div>

                <select
                  value={academicStartYear}
                  onChange={(e) => setAcademicStartYear(Number(e.target.value))}
                  aria-label="Pilih Tahun Pelajaran"
                  className="px-3 py-1.5 border border-slate-200 rounded-lg text-xs font-semibold bg-white text-slate-700 focus:ring-2 focus:ring-emerald-500 tabular-nums"
                >
                  {availableAcademicStartYears.map((startYr) => (
                    <option key={startYr} value={startYr}>
                      TP {startYr}/{startYr + 1}
                    </option>
                  ))}
                </select>

                <button
                  type="button"
                  disabled={classIXStudents.length === 0}
                  onClick={() => void handleDownloadSemesterRecap()}
                  className="px-4 py-2 bg-emerald-700 hover:bg-emerald-800 text-white rounded-lg text-sm font-semibold transition-colors flex items-center gap-2 whitespace-nowrap shrink-0 disabled:opacity-50"
                >
                  <FileSpreadsheet size={16} />
                  <span>Unduh Rekap Semester</span>
                </button>

                {recordedDatesSorted.length > 0 && (
                  <button
                    type="button"
                    onClick={() => openDeleteDayModal()}
                    className="px-3.5 py-2 bg-red-50 hover:bg-red-100 text-red-700 border border-red-200 rounded-lg text-sm font-semibold transition-colors flex items-center gap-1.5 whitespace-nowrap shrink-0"
                  >
                    <Trash2 size={15} />
                    <span>Hapus Absensi Per Hari</span>
                  </button>
                )}
              </div>
            </div>
          </div>

          <div className="bg-white rounded-xl border border-slate-200 overflow-hidden">
            {classIXStudents.length > 0 && (
              <div className="p-4 border-b border-slate-100 flex flex-col md:flex-row justify-between items-stretch md:items-center gap-3">
                <span className="inline-flex items-center px-3 py-1.5 rounded-lg bg-emerald-50 border border-emerald-200 text-xs font-bold text-emerald-800 w-fit">
                  Khusus Kelas IX ({classIXStudents.length} siswa)
                </span>

                <div className="relative w-full md:w-72">
                  <Search size={16} className="absolute left-3 top-1/2 -translate-y-1/2 text-slate-400" />
                  <input
                    type="text"
                    value={searchQuery}
                    onChange={(e) => setSearchQuery(e.target.value)}
                    placeholder="Cari nama atau nomor siswa..."
                    className="w-full pl-9 pr-4 py-1.5 border border-slate-200 rounded-lg text-sm text-slate-700 focus:outline-none focus:ring-2 focus:ring-emerald-500"
                  />
                </div>
              </div>
            )}

            {classIXStudents.length === 0 ? (
              <div className="p-12 text-center">
                <div className="flex justify-center mb-3 text-slate-300">
                  <Users size={48} />
                </div>
                <h3 className="text-base font-semibold text-slate-700">
                  Data siswa Kelas IX belum tersedia
                </h3>
                <p className="text-sm text-slate-500 mt-1 max-w-md mx-auto">
                  Menu absensi ini khusus untuk siswa <strong>Kelas IX</strong>. Silakan tambahkan atau unggah data siswa Kelas IX terlebih dahulu melalui menu <strong>Data Siswa</strong>.
                </p>
                {onOpenStudentsMenu && (
                  <button
                    type="button"
                    onClick={onOpenStudentsMenu}
                    className="mt-4 px-4 py-2 bg-emerald-700 hover:bg-emerald-800 text-white rounded-lg text-sm font-medium inline-flex items-center gap-2 transition-colors"
                  >
                    <UserPlus size={16} />
                    <span>Buka Menu Data Siswa</span>
                  </button>
                )}
              </div>
            ) : (
              <div className="overflow-x-auto">
                <table className="w-full text-left border-collapse">
                  <thead>
                    <tr className="bg-slate-100 text-slate-700 text-xs uppercase tracking-wider border-b border-slate-200">
                      <th className="py-3 px-4 font-semibold text-center border-r border-slate-200 w-20">NOMOR</th>
                      <th className="py-3 px-4 font-semibold border-r border-slate-200">NAMA</th>
                      <th className="py-3 px-4 font-semibold text-center border-r border-slate-200 w-24">KELAS</th>
                      <th className="py-3 px-4 font-bold text-center text-emerald-700 border-r border-slate-200 w-16">H</th>
                      <th className="py-3 px-4 font-bold text-center text-blue-700 border-r border-slate-200 w-16">I</th>
                      <th className="py-3 px-4 font-bold text-center text-amber-700 border-r border-slate-200 w-16">S</th>
                      <th className="py-3 px-4 font-bold text-center text-red-700 border-r border-slate-200 w-16">A</th>
                      <th className="py-3 px-4 font-semibold text-center border-r border-slate-200 w-28">KEHADIRAN</th>
                      <th className="py-3 px-4 font-semibold text-center w-28">AKSI</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100 text-sm">
                    {filteredStudents.length === 0 ? (
                      <tr>
                        <td colSpan={9} className="p-8 text-center text-slate-500">
                          Tidak ada siswa yang sesuai dengan filter atau pencarian.
                        </td>
                      </tr>
                    ) : (
                      filteredStudents.map((student) => {
                        const totals = computeStudentAttendanceCounts(
                          student.id,
                          attendanceMap,
                          semesterMonthPrefixes
                        );
                        const totalEntries = totals.H + totals.I + totals.S + totals.A;
                        const attendancePct =
                          totalEntries > 0 ? Math.round((totals.H / totalEntries) * 100) : 0;

                        return (
                          <tr key={student.id} className="hover:bg-slate-50/70 transition-colors">
                            <td className="py-2.5 px-4 text-center font-medium text-slate-600 tabular-nums border-r border-slate-100">
                              {student.nomor}
                            </td>
                            <td className="py-2.5 px-4 font-medium text-slate-800 border-r border-slate-100">
                              {student.nama}
                            </td>
                            <td className="py-2.5 px-4 text-center font-semibold text-slate-600 border-r border-slate-100">
                              {student.kelas}
                            </td>
                            <td className="py-2.5 px-4 text-center font-bold text-emerald-700 tabular-nums border-r border-slate-100">
                              {totals.H}
                            </td>
                            <td className="py-2.5 px-4 text-center font-bold text-blue-700 tabular-nums border-r border-slate-100">
                              {totals.I}
                            </td>
                            <td className="py-2.5 px-4 text-center font-bold text-amber-700 tabular-nums border-r border-slate-100">
                              {totals.S}
                            </td>
                            <td className="py-2.5 px-4 text-center font-bold text-red-700 tabular-nums border-r border-slate-100">
                              {totals.A}
                            </td>
                            <td className="py-2.5 px-4 text-center font-semibold text-slate-700 tabular-nums border-r border-slate-100">
                              {totalEntries > 0 ? `${attendancePct}%` : '-'}
                            </td>
                            <td className="py-2 px-3 text-center">
                              <button
                                type="button"
                                onClick={() => setEditingRecapStudent(student)}
                                className="px-2.5 py-1.5 bg-white hover:bg-emerald-50 text-emerald-800 border border-emerald-300 rounded-lg text-xs font-semibold inline-flex items-center gap-1.5 transition-colors whitespace-nowrap"
                                title={`Perbaiki absensi ${student.nama}`}
                              >
                                <Pencil size={13} />
                                <span>Perbaiki</span>
                              </button>
                            </td>
                          </tr>
                        );
                      })
                    )}
                  </tbody>
                </table>
              </div>
            )}
          </div>
        </div>
      )}

      {editingRecapStudent && (
        <StudentAttendanceEditModal
          student={editingRecapStudent}
          attendanceMap={attendanceMap}
          activeMonthFilter={subTab === 'semester' ? semesterMonthPrefixes : activeMonthFilter}
          scopeLabel={subTab === 'semester' ? semesterScopeLabel : activeScopeLabel}
          onClose={() => setEditingRecapStudent(null)}
          onSave={handleSaveRecapCorrection}
        />
      )}

      {/* Modal Hapus Semua Absensi Berdasarkan Hari Tertentu */}
      {isDeleteDayModalOpen && (
        <div className="fixed inset-0 z-50 bg-black/50 flex items-center justify-center p-4">
          <div className="bg-white rounded-xl p-6 max-w-md w-full shadow-xl border border-slate-200 space-y-4">
            <div className="flex items-start justify-between gap-3">
              <div>
                <h3 className="text-lg font-bold text-slate-800">
                  Hapus Semua Absensi Per Hari
                </h3>
                <p className="text-xs sm:text-sm text-slate-500 mt-0.5">
                  Pilih tanggal tertentu untuk menghapus seluruh data absensi siswa pada hari tersebut.
                </p>
              </div>
              <button
                type="button"
                onClick={() => setIsDeleteDayModalOpen(false)}
                className="p-1 text-slate-400 hover:text-slate-700 rounded"
              >
                <X size={18} />
              </button>
            </div>

            <div className="space-y-1.5">
              <label className="block text-xs font-bold text-slate-700 uppercase tracking-wider">
                Pilih Tanggal
              </label>
              <input
                type="date"
                value={deleteTargetDate}
                onChange={(e) => setDeleteTargetDate(e.target.value)}
                className="w-full px-3.5 py-2 border border-slate-300 rounded-lg text-sm text-slate-800 focus:outline-none focus:ring-2 focus:ring-red-500 focus:border-red-500"
              />
            </div>

            {recordedDatesSorted.length > 0 && (
              <div className="space-y-1.5">
                <p className="text-xs font-semibold text-slate-500">
                  Atau pilih dari daftar tanggal yang memiliki data absensi ({recordedDatesSorted.length}):
                </p>
                <div className="max-h-40 overflow-y-auto border border-slate-200 rounded-lg divide-y divide-slate-100">
                  {recordedDatesSorted.map((dateStr) => {
                    const count = Object.keys(attendanceMap[dateStr] || {}).length;
                    const isPicked = deleteTargetDate === dateStr;
                    const isDateSunday = isSundayDate(dateStr);
                    return (
                      <button
                        key={dateStr}
                        type="button"
                        onClick={() => setDeleteTargetDate(dateStr)}
                        className={`w-full px-3 py-2 text-left text-xs flex items-center justify-between gap-2 transition-colors ${
                          isPicked
                            ? 'bg-red-50 text-red-900 font-bold'
                            : isDateSunday
                              ? 'bg-red-50/40 hover:bg-red-50 text-red-600 font-medium'
                              : 'bg-white hover:bg-slate-50 text-slate-700'
                        }`}
                      >
                        <span className={isDateSunday ? 'text-red-600' : undefined}>
                          {formatIndonesianDate(dateStr)}
                        </span>
                        <span
                          className={`px-2 py-0.5 rounded font-semibold tabular-nums ${
                            isPicked
                              ? 'bg-red-200/80 text-red-900'
                              : 'bg-slate-100 text-slate-600'
                          }`}
                        >
                          {count} data
                        </span>
                      </button>
                    );
                  })}
                </div>
              </div>
            )}

            <div
              className={`p-3 rounded-lg border text-xs leading-relaxed ${
                deleteTargetRecordCount > 0
                  ? 'bg-red-50 border-red-200 text-red-800'
                  : 'bg-slate-50 border-slate-200 text-slate-600'
              }`}
            >
              {deleteTargetRecordCount > 0 ? (
                <>
                  Seluruh <strong>{deleteTargetRecordCount} data absensi siswa</strong> pada hari{' '}
                  <strong className={isDeleteTargetSunday ? 'text-red-600' : undefined}>
                    {formatIndonesianDate(deleteTargetDate)}
                  </strong>{' '}
                  akan dihapus permanen.
                </>
              ) : (
                <>
                  Belum ada data absensi tersimpan pada tanggal{' '}
                  <strong className={isDeleteTargetSunday ? 'text-red-600' : undefined}>
                    {formatIndonesianDate(deleteTargetDate)}
                  </strong>
                  .
                </>
              )}
            </div>

            <div className="flex justify-end gap-2 pt-1">
              <button
                type="button"
                disabled={isDeletingDay}
                onClick={() => setIsDeleteDayModalOpen(false)}
                className="px-4 py-2 border border-slate-300 rounded-lg text-sm font-medium text-slate-700 hover:bg-slate-50"
              >
                Batal
              </button>
              <button
                type="button"
                disabled={isDeletingDay || deleteTargetRecordCount === 0}
                onClick={() => void handleConfirmDeleteDayAttendance()}
                className="px-4 py-2 bg-red-600 hover:bg-red-700 disabled:opacity-50 disabled:cursor-not-allowed text-white rounded-lg text-sm font-semibold flex items-center gap-1.5 transition-colors"
              >
                <Trash2 size={15} />
                <span>{isDeletingDay ? 'Menghapus...' : 'Hapus Semua Absensi'}</span>
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
