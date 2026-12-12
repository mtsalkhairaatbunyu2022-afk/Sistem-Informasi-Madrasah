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
} from 'lucide-react';
import { AnimatePresence, motion } from 'motion/react';
import { AttendanceMap, AttendanceStatus, Student } from '../types';
import { useAuth } from '../context/AuthContext';
import {
  addStudent,
  appendLocalStudents,
  deleteStudent,
  getAttendanceMap,
  getStudents,
  markPendingOfflineSync,
  saveDayAttendance,
  saveStudents,
  updateStudent,
  updateStudentAttendanceByDates,
} from '../lib/storage';
import {
  addCloudStudent,
  addCloudStudents,
  deleteCloudStudent,
  replaceCloudStudents,
  saveCloudDayAttendance,
  subscribeCloudAttendance,
  subscribeCloudStudents,
  updateCloudStudent,
  updateCloudStudentAttendanceByDates,
} from '../lib/cloudStorage';
import {
  computeStudentAttendanceCounts,
  exportAttendanceRecapToExcel,
  exportAttendanceSemesterRecapToExcel,
  getBaseGrade,
  getCurrentAcademicContext,
  getSemesterMonthPrefixes,
  matchesMonthFilter,
  SemesterType,
} from '../lib/attendanceExcel';
import MiniCalendar, {
  BULAN_INDONESIA,
  formatIndonesianDate,
  getTodayDateStr,
} from './MiniCalendar';
import StudentDataManager from './StudentDataManager';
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

export default function AttendanceManager() {
  const { user, authReady } = useAuth();
  const [subTab, setSubTab] = useState<'input' | 'rekap' | 'semester' | 'siswa'>('input');
  const [students, setStudents] = useState<Student[]>([]);
  const [attendanceMap, setAttendanceMap] = useState<AttendanceMap>({});

  // Input Absensi states
  const [selectedDate, setSelectedDate] = useState<string>(getTodayDateStr);
  const [draftDayRecords, setDraftDayRecords] = useState<Record<string, AttendanceStatus>>({});
  const [hasUnsavedChanges, setHasUnsavedChanges] = useState(false);
  const [isSaving, setIsSaving] = useState(false);
  const [saveNotification, setSaveNotification] = useState<string | null>(null);
  const [isToastPaused, setIsToastPaused] = useState(false);

  // Filters
  const [classFilter, setClassFilter] = useState<'ALL' | 'VII' | 'VIII' | 'IX'>('ALL');
  const [searchQuery, setSearchQuery] = useState('');

  // Rekap Absensi Siswa states
  const [recapScope, setRecapScope] = useState<'all' | 'month'>('all');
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
    const [loadedStudents, loadedAttendance] = await Promise.all([
      getStudents(),
      getAttendanceMap(),
    ]);
    setStudents(loadedStudents);
    setAttendanceMap(loadedAttendance);
  }, []);

  // Preload local/mirrored students & attendance immediately so offline launch shows all data right away
  useEffect(() => {
    void loadLocalData();
  }, [loadLocalData]);

  useEffect(() => {
    if (!authReady) return;

    if (!user || !user.emailVerified) {
      void loadLocalData();
      return;
    }

    const unsubStudents = subscribeCloudStudents(user.uid, setStudents);
    const unsubAttendance = subscribeCloudAttendance(user.uid, setAttendanceMap);

    return () => {
      unsubStudents();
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

  const filteredStudents = students.filter(student => {
    const matchesClass = classFilter === 'ALL' ? true : getBaseGrade(student.kelas) === classFilter;
    const matchesSearch = searchQuery
      ? student.nama.toLowerCase().includes(searchQuery.toLowerCase()) ||
        String(student.nomor).includes(searchQuery)
      : true;
    return matchesClass && matchesSearch;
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
  const activeMonthFilter = recapScope === 'month' ? recapMonthPrefix : undefined;
  const activeScopeLabel =
    recapScope === 'month'
      ? `${BULAN_INDONESIA[recapMonth]} ${recapYear}`
      : 'Semua Tanggal';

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

  const handleDownloadRecap = async () => {
    const targetStudents =
      classFilter === 'ALL'
        ? students
        : students.filter(s => getBaseGrade(s.kelas) === classFilter);

    const parts: string[] = [];
    if (classFilter !== 'ALL') parts.push(`Kelas_${classFilter}`);
    if (recapScope === 'month') {
      parts.push(`${BULAN_INDONESIA[recapMonth]}_${recapYear}`);
    }

    await exportAttendanceRecapToExcel(targetStudents, attendanceMap, {
      monthPrefix: activeMonthFilter,
      fileSuffix: parts.join('_'),
    });
  };

  const recordedDates = new Set(Object.keys(attendanceMap));

  // Daily draft summary counts for Input Absensi header
  const dailySummary = filteredStudents.reduce(
    (acc, s) => {
      const st = draftDayRecords[s.id];
      if (st) acc[st]++;
      return acc;
    },
    { H: 0, I: 0, S: 0, A: 0 }
  );

  // Recap aggregate metrics for Rekap Absensi Siswa
  const recordedDatesInScope = Object.keys(attendanceMap).filter(date =>
    activeMonthFilter ? date.startsWith(activeMonthFilter) : true
  );

  const recapTotalsAll = filteredStudents.reduce(
    (acc, student) => {
      const counts = computeStudentAttendanceCounts(
        student.id,
        attendanceMap,
        activeMonthFilter
      );
      acc.H += counts.H;
      acc.I += counts.I;
      acc.S += counts.S;
      acc.A += counts.A;
      return acc;
    },
    { H: 0, I: 0, S: 0, A: 0 }
  );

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

  const recordedDatesInSemester = Object.keys(attendanceMap).filter((date) =>
    matchesMonthFilter(date, semesterMonthPrefixes)
  );

  const semesterTotalsAll = filteredStudents.reduce(
    (acc, student) => {
      const counts = computeStudentAttendanceCounts(
        student.id,
        attendanceMap,
        semesterMonthPrefixes
      );
      acc.H += counts.H;
      acc.I += counts.I;
      acc.S += counts.S;
      acc.A += counts.A;
      return acc;
    },
    { H: 0, I: 0, S: 0, A: 0 }
  );

  const currentAcademic = getCurrentAcademicContext().academicStartYear;
  const availableAcademicStartYears = [currentAcademic, currentAcademic + 1];

  const handleDownloadSemesterRecap = async () => {
    const targetStudents =
      classFilter === 'ALL'
        ? students
        : students.filter((s) => getBaseGrade(s.kelas) === classFilter);

    await exportAttendanceSemesterRecapToExcel(targetStudents, attendanceMap, {
      academicStartYear,
      semester: semesterType,
      gradeLabel: classFilter === 'ALL' ? undefined : `Kelas ${classFilter}`,
    });
  };

  return (
    <div className="space-y-6">
      {/* 3 Sub-Menu Tabs: Data Siswa, Input Absensi, Rekap Absensi Siswa */}
      <div className="flex flex-wrap items-center gap-2 border-b border-slate-200 pb-4">
        <button
          type="button"
          onClick={() => setSubTab('siswa')}
          className={`px-4 py-2 rounded-lg text-sm font-semibold transition-colors flex items-center gap-2 whitespace-nowrap ${
            subTab === 'siswa'
              ? 'bg-emerald-800 text-white shadow-sm'
              : 'bg-white text-slate-600 border border-slate-200 hover:bg-slate-50'
          }`}
        >
          <Users size={17} />
          <span>Data Siswa ({students.length})</span>
        </button>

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
            <div className="p-4 sm:p-5 border-b border-slate-200 bg-slate-50 flex flex-col sm:flex-row justify-between items-start sm:items-center gap-4">
              <div>
                <p className="text-xs font-semibold text-emerald-700 uppercase tracking-wider">
                  Input Absensi Tanggal Terpilih
                </p>
                <h2 className="text-lg sm:text-xl font-bold text-slate-800 mt-0.5">
                  {formatIndonesianDate(selectedDate)}
                </h2>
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

              {students.length > 0 && (
                <div className="flex flex-wrap items-center gap-2">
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
                </div>
              )}
            </div>

            {students.length > 0 && (
              <div className="p-4 border-b border-slate-100 flex flex-col md:flex-row justify-between items-stretch md:items-center gap-3">
                <div className="flex flex-wrap items-center gap-3">
                  <div className="inline-flex p-1 bg-slate-100 rounded-lg w-fit">
                    {(['ALL', 'VII', 'VIII', 'IX'] as const).map(grade => (
                      <button
                        key={grade}
                        type="button"
                        onClick={() => setClassFilter(grade)}
                        className={`px-3 py-1.5 text-xs font-semibold rounded-md transition-colors whitespace-nowrap ${
                          classFilter === grade
                            ? 'bg-white text-emerald-800 shadow-sm'
                            : 'text-slate-600 hover:text-slate-900'
                        }`}
                      >
                        {grade === 'ALL' ? 'Semua' : `Kelas ${grade}`}
                      </button>
                    ))}
                  </div>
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

            {students.length === 0 ? (
              <div className="p-12 text-center">
                <div className="flex justify-center mb-3 text-slate-300">
                  <Users size={48} />
                </div>
                <h3 className="text-base font-semibold text-slate-700">Data siswa belum tersedia</h3>
                <p className="text-sm text-slate-500 mt-1 max-w-md mx-auto">
                  Silakan buka sub-menu <strong>Data Siswa</strong> untuk mengunggah daftar siswa dalam format Excel atau menambahkannya secara manual.
                </p>
                <button
                  type="button"
                  onClick={() => setSubTab('siswa')}
                  className="mt-4 px-4 py-2 bg-emerald-700 hover:bg-emerald-800 text-white rounded-lg text-sm font-medium inline-flex items-center gap-2 transition-colors"
                >
                  <UserPlus size={16} />
                  <span>Buka Data Siswa</span>
                </button>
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
                            Tidak ada siswa yang sesuai dengan filter kelas atau pencarian.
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
        <div className="space-y-6">
          {/* Recap Controls & Summary Strip */}
          <div className="bg-white rounded-xl border border-slate-200 p-5 space-y-5">
            <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4">
              <div>
                <h2 className="text-lg font-bold text-slate-800">Rekap Absensi Siswa</h2>
                <p className="text-sm text-slate-500 mt-0.5">
                  Ringkasan jumlah kehadiran siswa (H, I, S, A) dari data absensi yang telah disimpan.
                </p>
              </div>

              <div className="flex flex-wrap items-center gap-2">
                <div className="inline-flex p-1 bg-slate-100 rounded-lg">
                  <button
                    type="button"
                    onClick={() => setRecapScope('all')}
                    className={`px-3 py-1.5 text-xs font-semibold rounded-md transition-colors whitespace-nowrap ${
                      recapScope === 'all'
                        ? 'bg-white text-slate-900 shadow-sm'
                        : 'text-slate-600 hover:text-slate-900'
                    }`}
                  >
                    Semua Tanggal
                  </button>
                  <button
                    type="button"
                    onClick={() => setRecapScope('month')}
                    className={`px-3 py-1.5 text-xs font-semibold rounded-md transition-colors whitespace-nowrap ${
                      recapScope === 'month'
                        ? 'bg-white text-slate-900 shadow-sm'
                        : 'text-slate-600 hover:text-slate-900'
                    }`}
                  >
                    Per Bulan
                  </button>
                </div>

                {recapScope === 'month' && (
                  <div className="flex items-center gap-2">
                    <select
                      value={recapMonth}
                      onChange={(e) => setRecapMonth(Number(e.target.value))}
                      className="px-3 py-1.5 border border-slate-200 rounded-lg text-xs font-semibold bg-white text-slate-700 focus:ring-2 focus:ring-emerald-500"
                    >
                      {BULAN_INDONESIA.map((bulan, idx) => (
                        <option key={bulan} value={idx}>{bulan}</option>
                      ))}
                    </select>
                    <select
                      value={recapYear}
                      onChange={(e) => setRecapYear(Number(e.target.value))}
                      className="px-3 py-1.5 border border-slate-200 rounded-lg text-xs font-semibold bg-white text-slate-700 focus:ring-2 focus:ring-emerald-500 tabular-nums"
                    >
                      {availableYears.map(year => (
                        <option key={year} value={year}>{year}</option>
                      ))}
                    </select>
                  </div>
                )}

                <button
                  type="button"
                  disabled={students.length === 0}
                  onClick={handleDownloadRecap}
                  className="px-4 py-2 bg-emerald-700 hover:bg-emerald-800 text-white rounded-lg text-sm font-semibold transition-colors flex items-center gap-2 whitespace-nowrap shrink-0 disabled:opacity-50"
                >
                  <FileSpreadsheet size={16} />
                  <span>Unduh Rekap Excel</span>
                </button>
              </div>
            </div>

            {/* Summary KPI Strip */}
            <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-6 gap-3 pt-4 border-t border-slate-100">
              <div className="p-3 rounded-lg bg-slate-50 border border-slate-200/80">
                <span className="text-xs text-slate-500 block">Jumlah Siswa</span>
                <span className="text-lg font-bold text-slate-800 tabular-nums">{filteredStudents.length}</span>
              </div>
              <div className="p-3 rounded-lg bg-slate-50 border border-slate-200/80">
                <span className="text-xs text-slate-500 block">Hari Tercatat</span>
                <span className="text-lg font-bold text-slate-800 tabular-nums">{recordedDatesInScope.length}</span>
              </div>
              <div className="p-3 rounded-lg bg-emerald-50/70 border border-emerald-200/80">
                <span className="text-xs text-emerald-700 font-medium block">Total Hadir (H)</span>
                <span className="text-lg font-bold text-emerald-800 tabular-nums">{recapTotalsAll.H}</span>
              </div>
              <div className="p-3 rounded-lg bg-blue-50/70 border border-blue-200/80">
                <span className="text-xs text-blue-700 font-medium block">Total Izin (I)</span>
                <span className="text-lg font-bold text-blue-800 tabular-nums">{recapTotalsAll.I}</span>
              </div>
              <div className="p-3 rounded-lg bg-amber-50/70 border border-amber-200/80">
                <span className="text-xs text-amber-700 font-medium block">Total Sakit (S)</span>
                <span className="text-lg font-bold text-amber-800 tabular-nums">{recapTotalsAll.S}</span>
              </div>
              <div className="p-3 rounded-lg bg-red-50/70 border border-red-200/80">
                <span className="text-xs text-red-700 font-medium block">Total Alfa (A)</span>
                <span className="text-lg font-bold text-red-800 tabular-nums">{recapTotalsAll.A}</span>
              </div>
            </div>
          </div>

          {/* Recap Table */}
          <div className="bg-white rounded-xl border border-slate-200 overflow-hidden">
            {students.length > 0 && (
              <div className="p-4 border-b border-slate-100 flex flex-col md:flex-row justify-between items-stretch md:items-center gap-3">
                <div className="inline-flex p-1 bg-slate-100 rounded-lg w-fit">
                  {(['ALL', 'VII', 'VIII', 'IX'] as const).map(grade => (
                    <button
                      key={grade}
                      type="button"
                      onClick={() => setClassFilter(grade)}
                      className={`px-3 py-1.5 text-xs font-semibold rounded-md transition-colors whitespace-nowrap ${
                        classFilter === grade
                          ? 'bg-white text-emerald-800 shadow-sm'
                          : 'text-slate-600 hover:text-slate-900'
                      }`}
                    >
                      {grade === 'ALL' ? 'Semua' : `Kelas ${grade}`}
                    </button>
                  ))}
                </div>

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

            {students.length === 0 ? (
              <div className="p-12 text-center">
                <div className="flex justify-center mb-3 text-slate-300">
                  <Users size={48} />
                </div>
                <h3 className="text-base font-semibold text-slate-700">Data siswa belum tersedia</h3>
                <p className="text-sm text-slate-500 mt-1 max-w-md mx-auto">
                  Silakan tambahkan atau unggah data siswa terlebih dahulu melalui sub-menu <strong>Data Siswa</strong>.
                </p>
                <button
                  type="button"
                  onClick={() => setSubTab('siswa')}
                  className="mt-4 px-4 py-2 bg-emerald-700 hover:bg-emerald-800 text-white rounded-lg text-sm font-medium inline-flex items-center gap-2 transition-colors"
                >
                  <UserPlus size={16} />
                  <span>Buka Data Siswa</span>
                </button>
              </div>
            ) : (
              <div className="overflow-x-auto">
                <table className="w-full text-left border-collapse">
                  <thead>
                    <tr className="bg-slate-100 text-slate-700 text-xs uppercase tracking-wider border-b border-slate-200">
                      <th className="py-3 px-4 font-semibold text-center border-r border-slate-200 w-20">NOMOR</th>
                      <th className="py-3 px-4 font-semibold border-r border-slate-200">NAMA</th>
                      <th className="py-3 px-4 font-semibold text-center border-r border-slate-200 w-24">KELAS</th>
                      <th className="py-3 px-4 font-bold text-center text-emerald-700 border-r border-slate-200 w-20">H</th>
                      <th className="py-3 px-4 font-bold text-center text-blue-700 border-r border-slate-200 w-20">I</th>
                      <th className="py-3 px-4 font-bold text-center text-amber-700 border-r border-slate-200 w-20">S</th>
                      <th className="py-3 px-4 font-bold text-center text-red-700 border-r border-slate-200 w-20">A</th>
                      <th className="py-3 px-4 font-semibold text-center w-28">AKSI</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100 text-sm">
                    {filteredStudents.length === 0 ? (
                      <tr>
                        <td colSpan={8} className="p-8 text-center text-slate-500">
                          Tidak ada siswa yang sesuai dengan filter atau pencarian.
                        </td>
                      </tr>
                    ) : (
                      filteredStudents.map(student => {
                        const totals = computeStudentAttendanceCounts(
                          student.id,
                          attendanceMap,
                          activeMonthFilter
                        );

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

      {/* SUB MENU 4: REKAP SEMESTER (GANJIL & GENAP) */}
      {subTab === 'semester' && (
        <div className="space-y-6">
          <div className="bg-white rounded-xl border border-slate-200 p-5 space-y-5">
            <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4">
              <div>
                <h2 className="text-lg font-bold text-slate-800">
                  Rekap Absensi Semester ({semesterType === 'ganjil' ? 'Ganjil' : 'Genap'})
                </h2>
                <p className="text-sm text-slate-500 mt-0.5">
                  Akumulasi kehadiran siswa selama 1 semester · Tahun Pelajaran{' '}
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
                  disabled={students.length === 0}
                  onClick={() => void handleDownloadSemesterRecap()}
                  className="px-4 py-2 bg-emerald-700 hover:bg-emerald-800 text-white rounded-lg text-sm font-semibold transition-colors flex items-center gap-2 whitespace-nowrap shrink-0 disabled:opacity-50"
                >
                  <FileSpreadsheet size={16} />
                  <span>Unduh Rekap Semester</span>
                </button>
              </div>
            </div>

            {/* Semester Summary KPI Strip */}
            <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-6 gap-3 pt-4 border-t border-slate-100">
              <div className="p-3 rounded-lg bg-slate-50 border border-slate-200/80">
                <span className="text-xs text-slate-500 block">Jumlah Siswa</span>
                <span className="text-lg font-bold text-slate-800 tabular-nums">{filteredStudents.length}</span>
              </div>
              <div className="p-3 rounded-lg bg-slate-50 border border-slate-200/80">
                <span className="text-xs text-slate-500 block">Hari Tercatat</span>
                <span className="text-lg font-bold text-slate-800 tabular-nums">{recordedDatesInSemester.length}</span>
              </div>
              <div className="p-3 rounded-lg bg-emerald-50/70 border border-emerald-200/80">
                <span className="text-xs text-emerald-700 font-medium block">Total Hadir (H)</span>
                <span className="text-lg font-bold text-emerald-800 tabular-nums">{semesterTotalsAll.H}</span>
              </div>
              <div className="p-3 rounded-lg bg-blue-50/70 border border-blue-200/80">
                <span className="text-xs text-blue-700 font-medium block">Total Izin (I)</span>
                <span className="text-lg font-bold text-blue-800 tabular-nums">{semesterTotalsAll.I}</span>
              </div>
              <div className="p-3 rounded-lg bg-amber-50/70 border border-amber-200/80">
                <span className="text-xs text-amber-700 font-medium block">Total Sakit (S)</span>
                <span className="text-lg font-bold text-amber-800 tabular-nums">{semesterTotalsAll.S}</span>
              </div>
              <div className="p-3 rounded-lg bg-red-50/70 border border-red-200/80">
                <span className="text-xs text-red-700 font-medium block">Total Alfa (A)</span>
                <span className="text-lg font-bold text-red-800 tabular-nums">{semesterTotalsAll.A}</span>
              </div>
            </div>
          </div>

          <div className="bg-white rounded-xl border border-slate-200 overflow-hidden">
            {students.length > 0 && (
              <div className="p-4 border-b border-slate-100 flex flex-col md:flex-row justify-between items-stretch md:items-center gap-3">
                <div className="inline-flex p-1 bg-slate-100 rounded-lg w-fit">
                  {(['ALL', 'VII', 'VIII', 'IX'] as const).map((grade) => (
                    <button
                      key={grade}
                      type="button"
                      onClick={() => setClassFilter(grade)}
                      className={`px-3 py-1.5 text-xs font-semibold rounded-md transition-colors whitespace-nowrap ${
                        classFilter === grade
                          ? 'bg-white text-emerald-800 shadow-sm'
                          : 'text-slate-600 hover:text-slate-900'
                      }`}
                    >
                      {grade === 'ALL' ? 'Semua' : `Kelas ${grade}`}
                    </button>
                  ))}
                </div>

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

            {students.length === 0 ? (
              <div className="p-12 text-center">
                <div className="flex justify-center mb-3 text-slate-300">
                  <Users size={48} />
                </div>
                <h3 className="text-base font-semibold text-slate-700">Data siswa belum tersedia</h3>
                <p className="text-sm text-slate-500 mt-1 max-w-md mx-auto">
                  Silakan tambahkan atau unggah data siswa terlebih dahulu melalui sub-menu <strong>Data Siswa</strong>.
                </p>
                <button
                  type="button"
                  onClick={() => setSubTab('siswa')}
                  className="mt-4 px-4 py-2 bg-emerald-700 hover:bg-emerald-800 text-white rounded-lg text-sm font-medium inline-flex items-center gap-2 transition-colors"
                >
                  <UserPlus size={16} />
                  <span>Buka Data Siswa</span>
                </button>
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

      {/* SUB MENU 3: DATA SISWA */}
      {subTab === 'siswa' && (
        <StudentDataManager
          students={students}
          onAppendStudents={async (newList) => {
            if (user && user.emailVerified) {
              await addCloudStudents(user.uid, newList);
            } else {
              await appendLocalStudents(newList);
              markPendingOfflineSync();
              await loadLocalData();
            }
          }}
          onReplaceStudents={async (list) => {
            if (user && user.emailVerified) {
              await replaceCloudStudents(user.uid, list);
            } else {
              await saveStudents(list);
              markPendingOfflineSync();
              await loadLocalData();
            }
          }}
          onAddStudent={async (student) => {
            if (user && user.emailVerified) {
              await addCloudStudent(user.uid, student);
            } else {
              await addStudent(student);
              markPendingOfflineSync();
              await loadLocalData();
            }
          }}
          onUpdateStudent={async (student) => {
            if (user && user.emailVerified) {
              await updateCloudStudent(user.uid, student);
            } else {
              await updateStudent(student);
              markPendingOfflineSync();
              await loadLocalData();
            }
          }}
          onDeleteStudent={async (id) => {
            if (user && user.emailVerified) {
              await deleteCloudStudent(user.uid, id);
            } else {
              await deleteStudent(id);
              markPendingOfflineSync();
              await loadLocalData();
            }
          }}
        />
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
    </div>
  );
}
