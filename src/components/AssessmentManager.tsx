import React, { useCallback, useEffect, useMemo, useState } from 'react';
import {
  BookOpen,
  CheckCircle2,
  ClipboardEdit,
  Edit3,
  FileSpreadsheet,
  FolderPlus,
  Plus,
  Save,
  Search,
  Table2,
  Trash2,
  UserPlus,
  Users,
  X,
} from 'lucide-react';
import { AnimatePresence, motion } from 'motion/react';
import {
  calculateNoteAverage,
  NOTE_COMPLETENESS_OPTIONS,
  NoteCompleteness,
  PH_COLUMNS,
  PhColumnKey,
  Student,
  StudentNoteAssessment,
  SubjectAssessment,
  WRITING_NEATNESS_OPTIONS,
  WritingNeatness,
} from '../types';
import { useAuth } from '../context/AuthContext';
import {
  deleteLocalAssessmentSubject,
  getAssessments,
  markPendingOfflineSync,
  saveLocalAssessmentNotes,
  saveLocalAssessmentPhScores,
  saveLocalAssessmentSubject,
} from '../lib/storage';
import {
  deleteCloudAssessmentSubject,
  saveCloudAssessmentNotes,
  saveCloudAssessmentPhScores,
  saveCloudAssessmentSubject,
  subscribeCloudAssessments,
} from '../lib/cloudStorage';
import { getBaseGrade } from '../lib/attendanceExcel';
import { exportAssessmentRecapToExcel } from '../lib/assessmentExcel';

interface Props {
  students: Student[];
  onOpenStudentsMenu?: () => void;
}

export default function AssessmentManager({ students, onOpenStudentsMenu }: Props) {
  const { user, authReady } = useAuth();
  const [subjects, setSubjects] = useState<SubjectAssessment[]>([]);
  const [selectedSubjectId, setSelectedSubjectId] = useState<string>('');
  const [subTab, setSubTab] = useState<'input' | 'catatan' | 'rekap'>('input');

  // Manual subject creation & editing
  const [newSubjectName, setNewSubjectName] = useState('');
  const [isSavingSubject, setIsSavingSubject] = useState(false);
  const [subjectFeedback, setSubjectFeedback] = useState<{
    type: 'success' | 'error';
    message: string;
  } | null>(null);
  const [editingSubject, setEditingSubject] = useState<SubjectAssessment | null>(null);
  const [editingSubjectName, setEditingSubjectName] = useState('');
  const [deletingSubject, setDeletingSubject] = useState<SubjectAssessment | null>(null);

  // PH1-PH15 score input state
  const [selectedPh, setSelectedPh] = useState<PhColumnKey>('PH1');
  const [draftInputs, setDraftInputs] = useState<Record<string, string>>({});
  const [hasUnsavedScores, setHasUnsavedScores] = useState(false);
  const [isSavingScores, setIsSavingScores] = useState(false);

  // Penilaian Catatan state
  const [draftNotes, setDraftNotes] = useState<Record<string, StudentNoteAssessment>>({});
  const [draftNoteScores, setDraftNoteScores] = useState<
    Record<string, { c1: string; c2: string; c3: string }>
  >({});
  const [hasUnsavedNotes, setHasUnsavedNotes] = useState(false);
  const [isSavingNotes, setIsSavingNotes] = useState(false);

  // Score delete state
  const [deletingScoreItem, setDeletingScoreItem] = useState<{
    type: 'ph' | 'catatan';
    studentId: string;
    studentName: string;
    ph?: PhColumnKey;
  } | null>(null);
  const [isDeletingScore, setIsDeletingScore] = useState(false);

  // Filters
  const [classFilter, setClassFilter] = useState<'VII' | 'VIII' | 'IX'>('VII');
  const [searchQuery, setSearchQuery] = useState('');

  // Floating save toast
  const [saveNotification, setSaveNotification] = useState<string | null>(null);
  const [isToastPaused, setIsToastPaused] = useState(false);

  const loadLocalData = useCallback(async () => {
    const loadedSubjects = await getAssessments();
    setSubjects(loadedSubjects);
  }, []);

  // Preload local/mirrored assessments immediately so offline boot shows all subjects & scores
  useEffect(() => {
    void loadLocalData();
  }, [loadLocalData]);

  useEffect(() => {
    if (!authReady) return;

    if (!user || !user.emailVerified) {
      void loadLocalData();
      return;
    }

    const unsubAssessments = subscribeCloudAssessments(user.uid, setSubjects);

    return () => {
      unsubAssessments();
    };
  }, [authReady, user, loadLocalData]);

  // Keep a valid selectedSubjectId whenever subjects list changes
  useEffect(() => {
    if (subjects.length === 0) {
      if (selectedSubjectId) setSelectedSubjectId('');
      return;
    }
    const exists = subjects.some((s) => s.id === selectedSubjectId);
    if (!exists) {
      setSelectedSubjectId(subjects[0].id);
    }
  }, [subjects, selectedSubjectId]);

  const activeSubject = useMemo(
    () => subjects.find((s) => s.id === selectedSubjectId) || null,
    [subjects, selectedSubjectId]
  );

  // Sync draftInputs & draftNotes with saved data whenever activeSubject or selectedPh changes
  useEffect(() => {
    if (!activeSubject) {
      setDraftInputs({});
      setHasUnsavedScores(false);
      setDraftNotes({});
      setDraftNoteScores({});
      setHasUnsavedNotes(false);
      return;
    }

    const nextDraft: Record<string, string> = {};
    const nextNotes: Record<string, StudentNoteAssessment> = {};
    const nextScores: Record<string, { c1: string; c2: string; c3: string }> = {};

    students.forEach((student) => {
      const val = activeSubject.scores?.[student.id]?.[selectedPh];
      nextDraft[student.id] = val !== undefined && val !== null ? String(val) : '';

      const savedNote = activeSubject.notes?.[student.id];
      nextScores[student.id] = {
        c1: savedNote?.c1 !== undefined && savedNote?.c1 !== null ? String(savedNote.c1) : '',
        c2: savedNote?.c2 !== undefined && savedNote?.c2 !== null ? String(savedNote.c2) : '',
        c3: savedNote?.c3 !== undefined && savedNote?.c3 !== null ? String(savedNote.c3) : '',
      };

      if (
        savedNote &&
        (savedNote.kelengkapan ||
          savedNote.kerapian ||
          savedNote.c1 !== undefined ||
          savedNote.c2 !== undefined ||
          savedNote.c3 !== undefined)
      ) {
        nextNotes[student.id] = { ...savedNote };
      }
    });

    setDraftInputs(nextDraft);
    setHasUnsavedScores(false);
    setDraftNotes(nextNotes);
    setDraftNoteScores(nextScores);
    setHasUnsavedNotes(false);
  }, [activeSubject, selectedPh, students]);

  useEffect(() => {
    if (!saveNotification || isToastPaused) return;
    const timer = window.setTimeout(() => {
      setSaveNotification(null);
    }, 6000);
    return () => window.clearTimeout(timer);
  }, [saveNotification, isToastPaused]);

  const filteredStudents = useMemo(
    () =>
      students.filter((student) => {
        const matchesClass = getBaseGrade(student.kelas) === classFilter;
        const matchesSearch = searchQuery
          ? student.nama.toLowerCase().includes(searchQuery.toLowerCase()) ||
            String(student.nomor).includes(searchQuery)
          : true;
        return matchesClass && matchesSearch;
      }),
    [students, classFilter, searchQuery]
  );

  const handleCreateSubject = async (e: React.FormEvent) => {
    e.preventDefault();
    const trimmed = newSubjectName.trim();
    if (!trimmed) {
      setSubjectFeedback({
        type: 'error',
        message: 'Nama mata pelajaran wajib diisi.',
      });
      return;
    }

    const duplicate = subjects.some(
      (s) => s.namaMapel.trim().toLowerCase() === trimmed.toLowerCase()
    );
    if (duplicate) {
      setSubjectFeedback({
        type: 'error',
        message: `Mata pelajaran "${trimmed}" sudah ada.`,
      });
      return;
    }

    setIsSavingSubject(true);
    setSubjectFeedback(null);
    const newSubject: SubjectAssessment = {
      id: crypto.randomUUID(),
      namaMapel: trimmed.slice(0, 120),
      scores: {},
      notes: {},
    };

    try {
      if (user && user.emailVerified) {
        await saveCloudAssessmentSubject(user.uid, newSubject);
      } else {
        const updated = await saveLocalAssessmentSubject(newSubject);
        markPendingOfflineSync();
        setSubjects(updated);
      }
      setNewSubjectName('');
      setSelectedSubjectId(newSubject.id);
      setSubjectFeedback({
        type: 'success',
        message: `Mata pelajaran "${newSubject.namaMapel}" berhasil disimpan.`,
      });
    } finally {
      setIsSavingSubject(false);
    }
  };

  const handleRenameSubject = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!editingSubject) return;
    const trimmed = editingSubjectName.trim();
    if (!trimmed) return;

    const updatedSubject: SubjectAssessment = {
      ...editingSubject,
      namaMapel: trimmed.slice(0, 120),
    };

    if (user && user.emailVerified) {
      await saveCloudAssessmentSubject(user.uid, updatedSubject);
    } else {
      const updated = await saveLocalAssessmentSubject(updatedSubject);
      markPendingOfflineSync();
      setSubjects(updated);
    }

    setEditingSubject(null);
    setEditingSubjectName('');
    setSubjectFeedback({
      type: 'success',
      message: `Nama mata pelajaran diperbarui menjadi "${updatedSubject.namaMapel}".`,
    });
  };

  const handleConfirmDeleteSubject = async () => {
    if (!deletingSubject) return;
    const targetName = deletingSubject.namaMapel;
    if (user && user.emailVerified) {
      await deleteCloudAssessmentSubject(user.uid, deletingSubject.id);
    } else {
      const updated = await deleteLocalAssessmentSubject(deletingSubject.id);
      markPendingOfflineSync();
      setSubjects(updated);
    }
    setDeletingSubject(null);
    setSubjectFeedback({
      type: 'success',
      message: `Mata pelajaran "${targetName}" telah dihapus.`,
    });
  };

  const handleScoreInputChange = (studentId: string, raw: string) => {
    // Allow empty string or numeric input up to 100
    if (raw === '') {
      setDraftInputs((prev) => ({ ...prev, [studentId]: '' }));
      setHasUnsavedScores(true);
      return;
    }

    // Normalize comma to dot for mobile keyboards
    const normalized = raw.replace(',', '.');
    if (!/^\d{0,3}(\.\d{0,2})?$/.test(normalized)) return;

    const numVal = Number(normalized);
    if (Number.isFinite(numVal) && numVal > 100) {
      setDraftInputs((prev) => ({ ...prev, [studentId]: '100' }));
    } else {
      setDraftInputs((prev) => ({ ...prev, [studentId]: normalized }));
    }
    setHasUnsavedScores(true);
  };

  const handleSavePhScores = async () => {
    if (!activeSubject) return;

    const changes: Record<string, number | null> = {};
    filteredStudents.forEach((student) => {
      const raw = (draftInputs[student.id] ?? '').trim();
      if (raw === '') {
        changes[student.id] = null;
      } else {
        const parsed = Number(raw);
        if (Number.isFinite(parsed) && parsed >= 0 && parsed <= 100) {
          changes[student.id] = Math.round(parsed * 100) / 100;
        }
      }
    });

    if (Object.keys(changes).length === 0) return;

    setIsSavingScores(true);
    try {
      if (user && user.emailVerified) {
        await saveCloudAssessmentPhScores(
          user.uid,
          activeSubject.id,
          activeSubject.namaMapel,
          selectedPh,
          changes
        );
      } else {
        const updated = await saveLocalAssessmentPhScores(
          activeSubject.id,
          selectedPh,
          changes
        );
        markPendingOfflineSync();
        setSubjects(updated);
      }
      setHasUnsavedScores(false);
      setIsToastPaused(false);
      setSaveNotification(
        `Nilai ${selectedPh} untuk mata pelajaran ${activeSubject.namaMapel} berhasil disimpan!`
      );
    } finally {
      setIsSavingScores(false);
    }
  };

  const handleNoteScoreChange = (
    studentId: string,
    field: 'c1' | 'c2' | 'c3',
    val: string
  ) => {
    // Normalize comma to dot and keep only numbers and decimals
    const cleanStr = val.replace(',', '.').replace(/[^0-9.]/g, '');
    setDraftNoteScores((prev) => ({
      ...prev,
      [studentId]: {
        c1: prev[studentId]?.c1 ?? '',
        c2: prev[studentId]?.c2 ?? '',
        c3: prev[studentId]?.c3 ?? '',
        [field]: cleanStr,
      },
    }));

    setDraftNotes((prev) => {
      const current: StudentNoteAssessment = { ...(prev[studentId] || {}) };
      if (cleanStr.trim() === '') {
        delete current[field];
      } else {
        const num = Number(cleanStr);
        if (Number.isFinite(num) && num >= 0 && num <= 100) {
          current[field] = Math.round(num * 10) / 10;
        } else {
          delete current[field];
        }
      }

      const avg = calculateNoteAverage(current);
      if (avg !== null) {
        current.average = avg;
      } else {
        delete current.average;
      }

      return {
        ...prev,
        [studentId]: current,
      };
    });
    setHasUnsavedNotes(true);
  };

  const handleToggleNoteCompleteness = (
    studentId: string,
    value: NoteCompleteness
  ) => {
    setDraftNotes((prev) => {
      const current = prev[studentId] || {};
      const nextVal = current.kelengkapan === value ? undefined : value;
      const updatedEntry: StudentNoteAssessment = { ...current };
      if (nextVal) {
        updatedEntry.kelengkapan = nextVal;
      } else {
        delete updatedEntry.kelengkapan;
      }
      return {
        ...prev,
        [studentId]: updatedEntry,
      };
    });
    setHasUnsavedNotes(true);
  };

  const handleToggleWritingNeatness = (
    studentId: string,
    value: WritingNeatness
  ) => {
    setDraftNotes((prev) => {
      const current = prev[studentId] || {};
      const nextVal = current.kerapian === value ? undefined : value;
      const updatedEntry: StudentNoteAssessment = { ...current };
      if (nextVal) {
        updatedEntry.kerapian = nextVal;
      } else {
        delete updatedEntry.kerapian;
      }
      return {
        ...prev,
        [studentId]: updatedEntry,
      };
    });
    setHasUnsavedNotes(true);
  };

  const handleSaveNotes = async () => {
    if (!activeSubject) return;

    const changes: Record<string, StudentNoteAssessment | null> = {};
    filteredStudents.forEach((student) => {
      const entry = draftNotes[student.id];
      const rawScores = draftNoteScores[student.id];

      const parseNum = (s: string | undefined): number | undefined => {
        if (!s || s.trim() === '') return undefined;
        const n = Number(s.trim());
        if (Number.isFinite(n) && n >= 0 && n <= 100) return Math.round(n * 10) / 10;
        return undefined;
      };

      const c1 = parseNum(rawScores?.c1);
      const c2 = parseNum(rawScores?.c2);
      const c3 = parseNum(rawScores?.c3);
      const kelengkapan = entry?.kelengkapan;
      const kerapian = entry?.kerapian;

      if (
        c1 === undefined &&
        c2 === undefined &&
        c3 === undefined &&
        !kelengkapan &&
        !kerapian
      ) {
        changes[student.id] = null;
      } else {
        const payload: StudentNoteAssessment = {};
        if (c1 !== undefined) payload.c1 = c1;
        if (c2 !== undefined) payload.c2 = c2;
        if (c3 !== undefined) payload.c3 = c3;
        const avg = calculateNoteAverage(payload);
        if (avg !== null) payload.average = avg;
        if (kelengkapan) payload.kelengkapan = kelengkapan;
        if (kerapian) payload.kerapian = kerapian;

        changes[student.id] = payload;
      }
    });

    if (Object.keys(changes).length === 0) return;

    setIsSavingNotes(true);
    try {
      if (user && user.emailVerified && navigator.onLine) {
        await saveCloudAssessmentNotes(
          user.uid,
          activeSubject.id,
          activeSubject.namaMapel,
          changes
        );
      } else {
        const updated = await saveLocalAssessmentNotes(activeSubject.id, changes);
        markPendingOfflineSync();
        setSubjects(updated);
      }
      setHasUnsavedNotes(false);
      setIsToastPaused(false);
      setSaveNotification(
        `Penilaian catatan untuk mata pelajaran ${activeSubject.namaMapel} berhasil disimpan!`
      );
    } finally {
      setIsSavingNotes(false);
    }
  };

  const noteSummaryStats = useMemo(() => {
    const stats = {
      totalGraded: 0,
      classAverage: null as number | null,
      lengkap: 0,
      tidakLengkap: 0,
      sangatRapih: 0,
      cukupRapih: 0,
      kurangRapih: 0,
    };
    const validAverages: number[] = [];

    filteredStudents.forEach((student) => {
      const note = draftNotes[student.id];
      const avg = note ? calculateNoteAverage(note) : null;
      if (avg !== null) {
        stats.totalGraded++;
        validAverages.push(avg);
      }

      if (note?.kelengkapan === 'Lengkap') stats.lengkap++;
      else if (note?.kelengkapan === 'Tidak Lengkap') stats.tidakLengkap++;

      if (note?.kerapian === 'Sangat Rapih') stats.sangatRapih++;
      else if (note?.kerapian === 'Cukup Rapih') stats.cukupRapih++;
      else if (note?.kerapian === 'Kurang Rapih') stats.kurangRapih++;
    });

    if (validAverages.length > 0) {
      const sum = validAverages.reduce((acc, v) => acc + v, 0);
      stats.classAverage = Math.round((sum / validAverages.length) * 10) / 10;
    }

    return stats;
  }, [filteredStudents, draftNotes]);

  const getPhFilledCount = (subject: SubjectAssessment | null, ph: PhColumnKey): number => {
    if (!subject) return 0;
    return filteredStudents.reduce((count, s) => {
      const val = subject.scores?.[s.id]?.[ph];
      return val !== undefined && val !== null ? count + 1 : count;
    }, 0);
  };

  const handleDownloadRecap = async () => {
    if (!activeSubject) return;
    const gradeLabel = `Kelas ${classFilter}`;
    await exportAssessmentRecapToExcel(activeSubject, filteredStudents, gradeLabel);
  };

  const handleFocusPhInput = (studentId: string) => {
    const el = document.getElementById(`ph-input-${studentId}`) as HTMLInputElement | null;
    if (el) {
      el.focus();
      el.select();
      el.scrollIntoView({ behavior: 'smooth', block: 'center' });
    }
  };

  const handleFocusCatatanInput = (studentId: string) => {
    const el = document.getElementById(`c1-input-${studentId}`) as HTMLInputElement | null;
    if (el) {
      el.focus();
      el.select();
      el.scrollIntoView({ behavior: 'smooth', block: 'center' });
    }
  };

  const handleConfirmDeleteScore = async () => {
    if (!activeSubject || !deletingScoreItem) return;

    setIsDeletingScore(true);
    try {
      const { type, studentId, studentName, ph } = deletingScoreItem;

      if (type === 'ph' && ph) {
        setDraftInputs((prev) => ({ ...prev, [studentId]: '' }));

        if (user && user.emailVerified && navigator.onLine) {
          await saveCloudAssessmentPhScores(
            user.uid,
            activeSubject.id,
            activeSubject.namaMapel,
            ph,
            { [studentId]: null }
          );
        } else {
          const updated = await saveLocalAssessmentPhScores(activeSubject.id, ph, {
            [studentId]: null,
          });
          markPendingOfflineSync();
          setSubjects(updated);
        }

        setIsToastPaused(false);
        setSaveNotification(`Nilai ${ph} untuk siswa ${studentName} berhasil dihapus.`);
      } else if (type === 'catatan') {
        setDraftNoteScores((prev) => ({
          ...prev,
          [studentId]: { c1: '', c2: '', c3: '' },
        }));
        setDraftNotes((prev) => {
          const next = { ...prev };
          delete next[studentId];
          return next;
        });

        if (user && user.emailVerified && navigator.onLine) {
          await saveCloudAssessmentNotes(
            user.uid,
            activeSubject.id,
            activeSubject.namaMapel,
            { [studentId]: null }
          );
        } else {
          const updated = await saveLocalAssessmentNotes(activeSubject.id, {
            [studentId]: null,
          });
          markPendingOfflineSync();
          setSubjects(updated);
        }

        setIsToastPaused(false);
        setSaveNotification(`Penilaian catatan untuk siswa ${studentName} berhasil dihapus.`);
      }
      setDeletingScoreItem(null);
    } finally {
      setIsDeletingScore(false);
    }
  };

  return (
    <div className="space-y-6">
      {/* Panel 1: Tambah & Pilih Mata Pelajaran Manual */}
      <div className="bg-white rounded-xl border border-slate-200 p-5 space-y-4">
        <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4">
          <div>
            <h2 className="text-lg font-bold text-slate-800 flex items-center gap-2">
              <BookOpen size={20} className="text-emerald-700" />
              <span>Mata Pelajaran Penilaian Harian</span>
            </h2>
            <p className="text-sm text-slate-500 mt-0.5">
              Tambahkan mata pelajaran secara manual, lalu pilih mata pelajaran untuk mengisi nilai siswa (PH1–PH15).
            </p>
          </div>

          <form
            onSubmit={handleCreateSubject}
            className="flex flex-col sm:flex-row items-stretch sm:items-center gap-2 w-full lg:w-auto"
          >
            <input
              type="text"
              value={newSubjectName}
              onChange={(e) => setNewSubjectName(e.target.value)}
              placeholder="Ketik nama mata pelajaran..."
              maxLength={120}
              className="w-full sm:w-72 px-3.5 py-2 border border-slate-300 rounded-lg text-sm text-slate-800 focus:outline-none focus:ring-2 focus:ring-emerald-500 focus:border-emerald-500"
            />
            <button
              type="submit"
              disabled={isSavingSubject || !newSubjectName.trim()}
              className="px-4 py-2 bg-emerald-700 hover:bg-emerald-800 disabled:opacity-50 disabled:cursor-not-allowed text-white rounded-lg text-sm font-semibold transition-colors flex items-center justify-center gap-2 whitespace-nowrap shadow-sm"
            >
              <Save size={16} />
              <span>{isSavingSubject ? 'Menyimpan...' : 'Simpan Mata Pelajaran'}</span>
            </button>
          </form>
        </div>

        {subjectFeedback && (
          <div
            className={`p-3 rounded-lg border text-sm flex items-center justify-between gap-3 ${
              subjectFeedback.type === 'success'
                ? 'bg-emerald-50 border-emerald-200 text-emerald-800'
                : 'bg-red-50 border-red-200 text-red-700'
            }`}
          >
            <span>{subjectFeedback.message}</span>
            <button
              type="button"
              onClick={() => setSubjectFeedback(null)}
              className="p-1 hover:opacity-70"
            >
              <X size={15} />
            </button>
          </div>
        )}

        {/* Daftar Mata Pelajaran Tersimpan */}
        {subjects.length === 0 ? (
          <div className="p-5 rounded-xl bg-slate-50 border border-dashed border-slate-300 text-center">
            <FolderPlus size={28} className="mx-auto text-slate-400 mb-2" />
            <p className="text-sm font-semibold text-slate-700">
              Belum ada mata pelajaran tersimpan
            </p>
            <p className="text-xs text-slate-500 mt-1">
              Ketik nama mata pelajaran di atas lalu tekan tombol <strong>Simpan Mata Pelajaran</strong>.
            </p>
          </div>
        ) : (
          <div className="pt-1">
            <p className="text-xs font-semibold text-slate-500 uppercase tracking-wider mb-2">
              Pilih Mata Pelajaran ({subjects.length})
            </p>
            <div className="flex flex-wrap gap-2">
              {subjects.map((subj) => {
                const isActive = subj.id === activeSubject?.id;
                const filledCount = new Set([
                  ...Object.keys(subj.scores || {}),
                  ...Object.keys(subj.notes || {}),
                ]).size;
                return (
                  <div
                    key={subj.id}
                    className={`inline-flex items-center rounded-lg border transition-all ${
                      isActive
                        ? 'bg-emerald-800 text-white border-emerald-800 shadow-sm'
                        : 'bg-slate-50 text-slate-700 border-slate-200 hover:bg-slate-100'
                    }`}
                  >
                    <button
                      type="button"
                      onClick={() => setSelectedSubjectId(subj.id)}
                      className="px-3.5 py-2 text-sm font-semibold flex items-center gap-2 text-left"
                    >
                      <span>{subj.namaMapel}</span>
                      {filledCount > 0 && (
                        <span
                          className={`text-[11px] px-1.5 py-0.5 rounded font-bold tabular-nums ${
                            isActive
                              ? 'bg-emerald-950/60 text-emerald-200'
                              : 'bg-emerald-100 text-emerald-800'
                          }`}
                        >
                          {filledCount} siswa
                        </span>
                      )}
                    </button>
                    <div
                      className={`flex items-center pr-1.5 border-l ${
                        isActive ? 'border-emerald-700' : 'border-slate-200'
                      }`}
                    >
                      <button
                        type="button"
                        onClick={() => {
                          setEditingSubject(subj);
                          setEditingSubjectName(subj.namaMapel);
                        }}
                        className={`p-1.5 rounded transition-colors ${
                          isActive
                            ? 'text-emerald-200 hover:text-white hover:bg-emerald-700'
                            : 'text-slate-400 hover:text-blue-600 hover:bg-blue-50'
                        }`}
                        title={`Ubah nama ${subj.namaMapel}`}
                      >
                        <Edit3 size={14} />
                      </button>
                      <button
                        type="button"
                        onClick={() => setDeletingSubject(subj)}
                        className={`p-1.5 rounded transition-colors ${
                          isActive
                            ? 'text-emerald-200 hover:text-red-200 hover:bg-red-700/60'
                            : 'text-slate-400 hover:text-red-600 hover:bg-red-50'
                        }`}
                        title={`Hapus ${subj.namaMapel}`}
                      >
                        <Trash2 size={14} />
                      </button>
                    </div>
                  </div>
                );
              })}
            </div>
          </div>
        )}
      </div>

      {/* Floating Toast Notification */}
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
                    Lihat Rekap Nilai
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

      {/* Panel 2: Workspace Mata Pelajaran Aktif */}
      {activeSubject && (
        <div className="space-y-4">
          {/* Sub-tab Switcher: Input Nilai vs Penilaian Catatan vs Rekap Tabel */}
          <div className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-200 pb-3">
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
                <Plus size={17} />
                <span>Input Nilai Harian</span>
              </button>

              <button
                type="button"
                onClick={() => setSubTab('catatan')}
                className={`px-4 py-2 rounded-lg text-sm font-semibold transition-colors flex items-center gap-2 whitespace-nowrap ${
                  subTab === 'catatan'
                    ? 'bg-emerald-800 text-white shadow-sm'
                    : 'bg-white text-slate-600 border border-slate-200 hover:bg-slate-50'
                }`}
              >
                <ClipboardEdit size={17} />
                <span>Penilaian Catatan</span>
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
                <Table2 size={17} />
                <span>Rekap Nilai &amp; Catatan</span>
              </button>
            </div>

            <div className="text-sm font-bold text-emerald-900 bg-emerald-50 border border-emerald-200 px-3.5 py-1.5 rounded-lg">
              Mapel: {activeSubject.namaMapel}
            </div>
          </div>

          {students.length === 0 ? (
            <div className="bg-white rounded-xl border border-slate-200 p-12 text-center">
              <div className="flex justify-center mb-3 text-slate-300">
                <Users size={48} />
              </div>
              <h3 className="text-base font-semibold text-slate-700">
                Data siswa belum tersedia
              </h3>
              <p className="text-sm text-slate-500 mt-1 max-w-md mx-auto">
                Tambahkan atau unggah data siswa terlebih dahulu melalui menu{' '}
                <strong>Data Siswa</strong> agar daftar nama siswa muncul otomatis di sini.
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
          ) : subTab === 'input' ? (
            <div className="bg-white rounded-xl border border-slate-200 overflow-hidden">
              {/* Header & PH1-PH15 Column Selector */}
              <div className="p-4 sm:p-5 border-b border-slate-200 bg-slate-50 space-y-4">
                <div className="flex flex-col sm:flex-row justify-between items-start sm:items-center gap-3">
                  <div>
                    <p className="text-xs font-semibold text-emerald-700 uppercase tracking-wider">
                      Input Nilai Setelah Pelajaran Berakhir
                    </p>
                    <h3 className="text-lg font-bold text-slate-800 mt-0.5">
                      {activeSubject.namaMapel} · {selectedPh}
                    </h3>
                  </div>

                  <button
                    type="button"
                    disabled={isSavingScores || filteredStudents.length === 0}
                    onClick={() => void handleSavePhScores()}
                    className="px-4 py-2 bg-emerald-700 hover:bg-emerald-800 text-white rounded-lg text-sm font-semibold transition-colors flex items-center gap-2 whitespace-nowrap shadow-sm disabled:opacity-50"
                  >
                    <Save size={16} />
                    <span>{isSavingScores ? 'Menyimpan...' : `Simpan Nilai ${selectedPh}`}</span>
                  </button>
                </div>

                {/* PH1 - PH15 Selector Grid */}
                <div>
                  <p className="text-xs font-semibold text-slate-500 mb-2">
                    Pilih Kolom Penilaian Harian (PH1–PH15):
                  </p>
                  <div className="grid grid-cols-5 sm:grid-cols-8 lg:grid-cols-15 gap-1.5">
                    {PH_COLUMNS.map((ph) => {
                      const isSelected = selectedPh === ph;
                      const filled = getPhFilledCount(activeSubject, ph);
                      return (
                        <button
                          key={ph}
                          type="button"
                          onClick={() => setSelectedPh(ph)}
                          className={`relative px-2 py-1.5 rounded-lg text-xs font-bold border transition-all tabular-nums ${
                            isSelected
                              ? 'bg-emerald-800 text-white border-emerald-800 shadow-sm'
                              : filled > 0
                              ? 'bg-emerald-50 text-emerald-900 border-emerald-300 hover:bg-emerald-100'
                              : 'bg-white text-slate-600 border-slate-200 hover:bg-slate-100'
                          }`}
                          title={
                            filled > 0
                              ? `${ph}: ${filled} siswa sudah dinilai`
                              : `${ph}: Belum ada nilai`
                          }
                        >
                          <span>{ph}</span>
                          {filled > 0 && !isSelected && (
                            <span className="block text-[9px] font-semibold text-emerald-700">
                              {filled}✓
                            </span>
                          )}
                        </button>
                      );
                    })}
                  </div>
                </div>
              </div>

              {/* Filter & Search Bar */}
              <div className="p-4 border-b border-slate-100 flex flex-col md:flex-row justify-between items-stretch md:items-center gap-3">
                <div className="flex flex-wrap items-center gap-3">
                  <div className="inline-flex p-1 bg-slate-100 rounded-lg w-fit">
                    {(['VII', 'VIII', 'IX'] as const).map((grade) => (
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
                        {`Kelas ${grade}`}
                      </button>
                    ))}
                  </div>
                  {hasUnsavedScores && (
                    <span className="text-xs font-medium text-amber-700">
                      Ada nilai belum disimpan
                    </span>
                  )}
                </div>

                <div className="relative w-full md:w-64">
                  <Search
                    size={16}
                    className="absolute left-3 top-1/2 -translate-y-1/2 text-slate-400"
                  />
                  <input
                    type="text"
                    value={searchQuery}
                    onChange={(e) => setSearchQuery(e.target.value)}
                    placeholder="Cari nama atau nomor siswa..."
                    className="w-full pl-9 pr-4 py-1.5 border border-slate-200 rounded-lg text-sm text-slate-700 focus:outline-none focus:ring-2 focus:ring-emerald-500"
                  />
                </div>
              </div>

              {/* Score Entry Table */}
              <div className="overflow-x-auto">
                <table className="w-full text-left border-collapse">
                  <thead>
                    <tr className="bg-slate-100 text-slate-700 text-xs uppercase tracking-wider border-b border-slate-200">
                      <th className="py-3 px-4 font-semibold text-center border-r border-slate-200 w-20">
                        NOMOR
                      </th>
                      <th className="py-3 px-4 font-semibold border-r border-slate-200">NAMA</th>
                      <th className="py-3 px-4 font-semibold text-center border-r border-slate-200 w-24">
                        KELAS
                      </th>
                      <th className="py-3 px-4 font-bold text-center text-emerald-800 border-r border-slate-200 w-40">
                        NILAI {selectedPh} (0–100)
                      </th>
                      <th className="py-3 px-4 font-bold text-center text-slate-700 w-36">
                        AKSI
                      </th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100 text-sm">
                    {filteredStudents.length === 0 ? (
                      <tr>
                        <td colSpan={5} className="p-8 text-center text-slate-500">
                          Tidak ada siswa yang sesuai dengan filter kelas atau pencarian.
                        </td>
                      </tr>
                    ) : (
                      filteredStudents.map((student) => (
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
                          <td className="py-2 px-4 text-center border-r border-slate-100">
                            <input
                              id={`ph-input-${student.id}`}
                              type="text"
                              inputMode="decimal"
                              value={draftInputs[student.id] ?? ''}
                              onChange={(e) => handleScoreInputChange(student.id, e.target.value)}
                              placeholder="—"
                              aria-label={`Nilai ${selectedPh} untuk ${student.nama}`}
                              className="w-24 px-3 py-1.5 text-center font-bold text-slate-800 border border-slate-300 rounded-lg text-sm tabular-nums focus:outline-none focus:ring-2 focus:ring-emerald-500 focus:border-emerald-500"
                            />
                          </td>
                          <td className="py-2 px-3 text-center">
                            <div className="flex items-center justify-center gap-1.5">
                              <button
                                type="button"
                                onClick={() => handleFocusPhInput(student.id)}
                                className="px-2.5 py-1 text-xs font-semibold rounded-md border border-slate-300 bg-white text-slate-700 hover:bg-slate-50 hover:text-emerald-700 hover:border-emerald-300 transition-colors flex items-center gap-1 shadow-xs"
                                title={`Edit nilai ${selectedPh} untuk ${student.nama}`}
                              >
                                <Edit3 size={13} />
                                <span>Edit</span>
                              </button>
                              <button
                                type="button"
                                disabled={
                                  !draftInputs[student.id] &&
                                  !activeSubject.scores?.[student.id]?.[selectedPh]
                                }
                                onClick={() =>
                                  setDeletingScoreItem({
                                    type: 'ph',
                                    studentId: student.id,
                                    studentName: student.nama,
                                    ph: selectedPh,
                                  })
                                }
                                className="px-2.5 py-1 text-xs font-semibold rounded-md border border-rose-200 bg-white text-rose-600 hover:bg-rose-50 hover:border-rose-300 disabled:opacity-30 disabled:cursor-not-allowed transition-colors flex items-center gap-1 shadow-xs"
                                title={`Hapus nilai ${selectedPh} untuk ${student.nama}`}
                              >
                                <Trash2 size={13} />
                                <span>Hapus</span>
                              </button>
                            </div>
                          </td>
                        </tr>
                      ))
                    )}
                  </tbody>
                </table>
              </div>

              {/* Bottom Save Footer */}
              <div className="p-4 bg-slate-50 border-t border-slate-200 flex flex-col sm:flex-row items-center justify-between gap-3">
                <span className="text-xs text-slate-500">
                  Nilai yang disimpan langsung masuk ke tabel <strong>Rekap Nilai (PH1–PH15)</strong>.
                </span>
                <button
                  type="button"
                  disabled={isSavingScores || filteredStudents.length === 0}
                  onClick={() => void handleSavePhScores()}
                  className="w-full sm:w-auto px-5 py-2.5 bg-emerald-700 hover:bg-emerald-800 text-white rounded-lg text-sm font-semibold transition-colors flex items-center justify-center gap-2 whitespace-nowrap shadow-sm disabled:opacity-50"
                >
                  <Save size={16} />
                  <span>{isSavingScores ? 'Menyimpan...' : `Simpan Nilai ${selectedPh}`}</span>
                </button>
              </div>
            </div>
          ) : subTab === 'catatan' ? (
            /* SUB TAB 2: PENILAIAN CATATAN (KELENGKAPAN & KERAPIAN TULISAN) */
            <div className="bg-white rounded-xl border border-slate-200 overflow-hidden">
              <div className="p-4 sm:p-5 border-b border-slate-200 bg-slate-50 space-y-4">
                <div className="flex flex-col sm:flex-row justify-between items-start sm:items-center gap-3">
                  <div>
                    <p className="text-xs font-semibold text-emerald-700 uppercase tracking-wider">
                      Penilaian Buku Catatan Siswa
                    </p>
                    <h3 className="text-lg font-bold text-slate-800 mt-0.5">
                      {activeSubject.namaMapel} · Kelas {classFilter}
                    </h3>
                  </div>

                  <button
                    type="button"
                    disabled={isSavingNotes || filteredStudents.length === 0}
                    onClick={() => void handleSaveNotes()}
                    className="px-4 py-2 bg-emerald-700 hover:bg-emerald-800 text-white rounded-lg text-sm font-semibold transition-colors flex items-center gap-2 whitespace-nowrap shadow-sm disabled:opacity-50"
                  >
                    <Save size={16} />
                    <span>{isSavingNotes ? 'Menyimpan...' : 'Simpan Penilaian Catatan'}</span>
                  </button>
                </div>

                {/* Ringkasan Penilaian Catatan Kelas */}
                <div className="grid grid-cols-2 sm:grid-cols-4 lg:grid-cols-7 gap-2">
                  <div className="rounded-lg border border-emerald-300 bg-emerald-50/90 px-3 py-2">
                    <p className="text-[11px] font-semibold text-emerald-800">Siswa Dinilai</p>
                    <p className="text-lg font-bold text-emerald-950 tabular-nums">
                      {noteSummaryStats.totalGraded}{' '}
                      <span className="text-xs font-normal text-emerald-700">/ {filteredStudents.length}</span>
                    </p>
                  </div>
                  <div className="rounded-lg border border-blue-200 bg-blue-50/80 px-3 py-2">
                    <p className="text-[11px] font-semibold text-blue-800">Rerata Catatan</p>
                    <p className="text-lg font-bold text-blue-950 tabular-nums">
                      {noteSummaryStats.classAverage !== null ? noteSummaryStats.classAverage : '—'}
                    </p>
                  </div>
                  <div className="rounded-lg border border-emerald-200 bg-emerald-50/70 px-3 py-2">
                    <p className="text-[11px] font-semibold text-emerald-800">Lengkap</p>
                    <p className="text-lg font-bold text-emerald-900 tabular-nums">
                      {noteSummaryStats.lengkap}
                    </p>
                  </div>
                  <div className="rounded-lg border border-rose-200 bg-rose-50/70 px-3 py-2">
                    <p className="text-[11px] font-semibold text-rose-800">Tidak Lengkap</p>
                    <p className="text-lg font-bold text-rose-900 tabular-nums">
                      {noteSummaryStats.tidakLengkap}
                    </p>
                  </div>
                  <div className="rounded-lg border border-teal-200 bg-teal-50/70 px-3 py-2">
                    <p className="text-[11px] font-semibold text-teal-800">Sangat Rapih</p>
                    <p className="text-lg font-bold text-teal-900 tabular-nums">
                      {noteSummaryStats.sangatRapih}
                    </p>
                  </div>
                  <div className="rounded-lg border border-amber-200 bg-amber-50/70 px-3 py-2">
                    <p className="text-[11px] font-semibold text-amber-800">Cukup Rapih</p>
                    <p className="text-lg font-bold text-amber-900 tabular-nums">
                      {noteSummaryStats.cukupRapih}
                    </p>
                  </div>
                  <div className="rounded-lg border border-orange-200 bg-orange-50/70 px-3 py-2 col-span-2 sm:col-span-1">
                    <p className="text-[11px] font-semibold text-orange-800">Kurang Rapih</p>
                    <p className="text-lg font-bold text-orange-900 tabular-nums">
                      {noteSummaryStats.kurangRapih}
                    </p>
                  </div>
                </div>

                <div className="bg-emerald-50/60 border border-emerald-200/80 rounded-lg p-3 text-xs text-emerald-900 flex flex-col sm:flex-row items-start sm:items-center justify-between gap-2">
                  <p>
                    <strong>Petunjuk Penilaian:</strong> Masukkan nilai <strong>Catatan 1, 2, dan 3 (rentang 80–95)</strong>. Rata-rata dari nilai catatan yang diisi akan otomatis dihitung sebagai <strong>Nilai Asli</strong> siswa.
                  </p>
                  <span className="text-[11px] text-emerald-700 bg-white/80 border border-emerald-300 px-2 py-0.5 rounded font-semibold whitespace-nowrap">
                    Rentang: 80 – 95
                  </span>
                </div>
              </div>

              {/* Filter & Search Bar */}
              <div className="p-4 border-b border-slate-100 flex flex-col md:flex-row justify-between items-stretch md:items-center gap-3">
                <div className="flex flex-wrap items-center gap-3">
                  <div className="inline-flex p-1 bg-slate-100 rounded-lg w-fit">
                    {(['VII', 'VIII', 'IX'] as const).map((grade) => (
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
                        {`Kelas ${grade}`}
                      </button>
                    ))}
                  </div>
                  {hasUnsavedNotes && (
                    <span className="text-xs font-medium text-amber-700">
                      Ada penilaian catatan belum disimpan
                    </span>
                  )}
                </div>

                <div className="relative w-full md:w-64">
                  <Search
                    size={16}
                    className="absolute left-3 top-1/2 -translate-y-1/2 text-slate-400"
                  />
                  <input
                    type="text"
                    value={searchQuery}
                    onChange={(e) => setSearchQuery(e.target.value)}
                    placeholder="Cari nama atau nomor siswa..."
                    className="w-full pl-9 pr-4 py-1.5 border border-slate-200 rounded-lg text-sm text-slate-700 focus:outline-none focus:ring-2 focus:ring-emerald-500"
                  />
                </div>
              </div>

              {/* Penilaian Catatan Table */}
              <div className="overflow-x-auto">
                <table className="w-full text-left border-collapse">
                  <thead>
                    <tr className="bg-slate-100 text-slate-700 text-xs uppercase tracking-wider border-b border-slate-200">
                      <th className="py-3 px-3 font-semibold text-center border-r border-slate-200 w-14">
                        NO
                      </th>
                      <th className="py-3 px-3 font-semibold border-r border-slate-200 min-w-[170px]">
                        NAMA SISWA
                      </th>
                      <th className="py-3 px-2 font-semibold text-center border-r border-slate-200 w-16">
                        KELAS
                      </th>
                      <th className="py-3 px-2 font-bold text-center text-emerald-800 border-r border-slate-200 min-w-[155px] bg-emerald-50/50">
                        CATATAN 1 (80–95)
                      </th>
                      <th className="py-3 px-2 font-bold text-center text-emerald-800 border-r border-slate-200 min-w-[155px] bg-emerald-50/50">
                        CATATAN 2 (80–95)
                      </th>
                      <th className="py-3 px-2 font-bold text-center text-emerald-800 border-r border-slate-200 min-w-[155px] bg-emerald-50/50">
                        CATATAN 3 (80–95)
                      </th>
                      <th className="py-3 px-2 font-black text-center text-emerald-950 border-r border-slate-200 min-w-[130px] bg-emerald-100/70">
                        RATA-RATA (NILAI ASLI)
                      </th>
                      <th className="py-3 px-3 font-bold text-center text-emerald-800 border-r border-slate-200 min-w-[180px]">
                        KET. CATATAN
                      </th>
                      <th className="py-3 px-3 font-bold text-center text-emerald-800 border-r border-slate-200 min-w-[250px]">
                        KERAPIAN TULISAN
                      </th>
                      <th className="py-3 px-3 font-bold text-center text-slate-700 min-w-[130px]">
                        AKSI
                      </th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100 text-sm">
                    {filteredStudents.length === 0 ? (
                      <tr>
                        <td colSpan={10} className="p-8 text-center text-slate-500">
                          Tidak ada siswa yang sesuai dengan filter kelas atau pencarian.
                        </td>
                      </tr>
                    ) : (
                      filteredStudents.map((student) => {
                        const studentNote = draftNotes[student.id] || {};
                        const scores = draftNoteScores[student.id] || { c1: '', c2: '', c3: '' };
                        const avg = calculateNoteAverage(studentNote);
                        return (
                          <tr key={student.id} className="hover:bg-slate-50/70 transition-colors">
                            <td className="py-2.5 px-3 text-center font-medium text-slate-600 tabular-nums border-r border-slate-100">
                              {student.nomor}
                            </td>
                            <td className="py-2.5 px-3 font-medium text-slate-800 border-r border-slate-100 whitespace-nowrap">
                              {student.nama}
                            </td>
                            <td className="py-2.5 px-2 text-center font-semibold text-slate-600 border-r border-slate-100">
                              {student.kelas}
                            </td>

                            {/* CATATAN 1 */}
                            <td className="py-2 px-2 border-r border-slate-100 text-center bg-emerald-50/20">
                              <div className="flex flex-col items-center gap-1">
                                <input
                                  id={`c1-input-${student.id}`}
                                  type="text"
                                  inputMode="decimal"
                                  maxLength={5}
                                  value={scores.c1}
                                  onChange={(e) => handleNoteScoreChange(student.id, 'c1', e.target.value)}
                                  placeholder="80–95"
                                  aria-label={`Catatan 1 untuk ${student.nama}`}
                                  className={`w-20 px-2 py-1 text-center font-bold text-slate-800 rounded-md text-xs tabular-nums border transition-all focus:outline-none focus:ring-2 ${
                                    scores.c1 && (Number(scores.c1) < 80 || Number(scores.c1) > 95)
                                      ? 'border-amber-400 bg-amber-50/60 text-amber-900 focus:ring-amber-400'
                                      : 'border-slate-300 bg-white focus:border-emerald-500 focus:ring-emerald-500'
                                  }`}
                                />
                                <div className="flex items-center gap-1">
                                  {[80, 85, 90, 95].map((preset) => (
                                    <button
                                      key={preset}
                                      type="button"
                                      onClick={() => handleNoteScoreChange(student.id, 'c1', String(preset))}
                                      className={`text-[10px] px-1 py-0.5 rounded font-bold transition-colors ${
                                        scores.c1 === String(preset)
                                          ? 'bg-emerald-700 text-white'
                                          : 'bg-slate-100 text-slate-600 hover:bg-slate-200'
                                      }`}
                                      title={`Pilih ${preset}`}
                                    >
                                      {preset}
                                    </button>
                                  ))}
                                </div>
                              </div>
                            </td>

                            {/* CATATAN 2 */}
                            <td className="py-2 px-2 border-r border-slate-100 text-center bg-emerald-50/20">
                              <div className="flex flex-col items-center gap-1">
                                <input
                                  type="text"
                                  inputMode="decimal"
                                  maxLength={5}
                                  value={scores.c2}
                                  onChange={(e) => handleNoteScoreChange(student.id, 'c2', e.target.value)}
                                  placeholder="80–95"
                                  aria-label={`Catatan 2 untuk ${student.nama}`}
                                  className={`w-20 px-2 py-1 text-center font-bold text-slate-800 rounded-md text-xs tabular-nums border transition-all focus:outline-none focus:ring-2 ${
                                    scores.c2 && (Number(scores.c2) < 80 || Number(scores.c2) > 95)
                                      ? 'border-amber-400 bg-amber-50/60 text-amber-900 focus:ring-amber-400'
                                      : 'border-slate-300 bg-white focus:border-emerald-500 focus:ring-emerald-500'
                                  }`}
                                />
                                <div className="flex items-center gap-1">
                                  {[80, 85, 90, 95].map((preset) => (
                                    <button
                                      key={preset}
                                      type="button"
                                      onClick={() => handleNoteScoreChange(student.id, 'c2', String(preset))}
                                      className={`text-[10px] px-1 py-0.5 rounded font-bold transition-colors ${
                                        scores.c2 === String(preset)
                                          ? 'bg-emerald-700 text-white'
                                          : 'bg-slate-100 text-slate-600 hover:bg-slate-200'
                                      }`}
                                      title={`Pilih ${preset}`}
                                    >
                                      {preset}
                                    </button>
                                  ))}
                                </div>
                              </div>
                            </td>

                            {/* CATATAN 3 */}
                            <td className="py-2 px-2 border-r border-slate-100 text-center bg-emerald-50/20">
                              <div className="flex flex-col items-center gap-1">
                                <input
                                  type="text"
                                  inputMode="decimal"
                                  maxLength={5}
                                  value={scores.c3}
                                  onChange={(e) => handleNoteScoreChange(student.id, 'c3', e.target.value)}
                                  placeholder="80–95"
                                  aria-label={`Catatan 3 untuk ${student.nama}`}
                                  className={`w-20 px-2 py-1 text-center font-bold text-slate-800 rounded-md text-xs tabular-nums border transition-all focus:outline-none focus:ring-2 ${
                                    scores.c3 && (Number(scores.c3) < 80 || Number(scores.c3) > 95)
                                      ? 'border-amber-400 bg-amber-50/60 text-amber-900 focus:ring-amber-400'
                                      : 'border-slate-300 bg-white focus:border-emerald-500 focus:ring-emerald-500'
                                  }`}
                                />
                                <div className="flex items-center gap-1">
                                  {[80, 85, 90, 95].map((preset) => (
                                    <button
                                      key={preset}
                                      type="button"
                                      onClick={() => handleNoteScoreChange(student.id, 'c3', String(preset))}
                                      className={`text-[10px] px-1 py-0.5 rounded font-bold transition-colors ${
                                        scores.c3 === String(preset)
                                          ? 'bg-emerald-700 text-white'
                                          : 'bg-slate-100 text-slate-600 hover:bg-slate-200'
                                      }`}
                                      title={`Pilih ${preset}`}
                                    >
                                      {preset}
                                    </button>
                                  ))}
                                </div>
                              </div>
                            </td>

                            {/* RATA-RATA (NILAI ASLI) */}
                            <td className="py-2 px-2 border-r border-slate-100 text-center bg-emerald-50/40">
                              {avg !== null ? (
                                <div className="flex flex-col items-center justify-center">
                                  <span className="inline-flex items-center justify-center min-w-[46px] px-2 py-0.5 rounded-full text-xs font-black bg-emerald-700 text-white shadow-sm tabular-nums">
                                    {avg}
                                  </span>
                                  <span className="text-[10px] text-emerald-800 font-semibold mt-0.5">
                                    Nilai Asli
                                  </span>
                                </div>
                              ) : (
                                <span className="text-slate-400 font-medium text-xs">—</span>
                              )}
                            </td>

                            {/* KETERANGAN CATATAN */}
                            <td className="py-2 px-3 border-r border-slate-100">
                              <div className="flex items-center justify-center gap-1.5 flex-wrap">
                                {NOTE_COMPLETENESS_OPTIONS.map((opt) => {
                                  const isSelected = studentNote.kelengkapan === opt;
                                  const activeCls =
                                    opt === 'Lengkap'
                                      ? 'bg-emerald-700 text-white border-emerald-700 shadow-sm'
                                      : 'bg-rose-600 text-white border-rose-600 shadow-sm';
                                  return (
                                    <button
                                      key={opt}
                                      type="button"
                                      onClick={() => handleToggleNoteCompleteness(student.id, opt)}
                                      className={`px-2.5 py-1 rounded-lg text-xs font-semibold border transition-all whitespace-nowrap ${
                                        isSelected
                                          ? activeCls
                                          : 'bg-white text-slate-600 border-slate-200 hover:bg-slate-100'
                                      }`}
                                    >
                                      {opt}
                                    </button>
                                  );
                                })}
                              </div>
                            </td>

                            {/* KERAPIAN TULISAN */}
                            <td className="py-2 px-3 border-r border-slate-100">
                              <div className="flex items-center justify-center gap-1 flex-wrap">
                                {WRITING_NEATNESS_OPTIONS.map((opt) => {
                                  const isSelected = studentNote.kerapian === opt;
                                  const activeCls =
                                    opt === 'Sangat Rapih'
                                      ? 'bg-teal-700 text-white border-teal-700 shadow-sm'
                                      : opt === 'Cukup Rapih'
                                      ? 'bg-amber-500 text-white border-amber-500 shadow-sm'
                                      : 'bg-orange-600 text-white border-orange-600 shadow-sm';
                                  return (
                                    <button
                                      key={opt}
                                      type="button"
                                      onClick={() => handleToggleWritingNeatness(student.id, opt)}
                                      className={`px-2 py-1 rounded-lg text-[11px] font-semibold border transition-all whitespace-nowrap ${
                                        isSelected
                                          ? activeCls
                                          : 'bg-white text-slate-600 border-slate-200 hover:bg-slate-100'
                                      }`}
                                    >
                                      {opt}
                                    </button>
                                  );
                                })}
                              </div>
                            </td>

                            {/* AKSI: EDIT & HAPUS */}
                            <td className="py-2 px-3 text-center">
                              <div className="flex items-center justify-center gap-1.5">
                                <button
                                  type="button"
                                  onClick={() => handleFocusCatatanInput(student.id)}
                                  className="px-2.5 py-1 text-xs font-semibold rounded-md border border-slate-300 bg-white text-slate-700 hover:bg-slate-50 hover:text-emerald-700 hover:border-emerald-300 transition-colors flex items-center gap-1 shadow-xs"
                                  title={`Edit penilaian catatan untuk ${student.nama}`}
                                >
                                  <Edit3 size={13} />
                                  <span>Edit</span>
                                </button>
                                <button
                                  type="button"
                                  disabled={
                                    !scores.c1 &&
                                    !scores.c2 &&
                                    !scores.c3 &&
                                    !studentNote.kelengkapan &&
                                    !studentNote.kerapian &&
                                    !activeSubject.notes?.[student.id]
                                  }
                                  onClick={() =>
                                    setDeletingScoreItem({
                                      type: 'catatan',
                                      studentId: student.id,
                                      studentName: student.nama,
                                    })
                                  }
                                  className="px-2.5 py-1 text-xs font-semibold rounded-md border border-rose-200 bg-white text-rose-600 hover:bg-rose-50 hover:border-rose-300 disabled:opacity-30 disabled:cursor-not-allowed transition-colors flex items-center gap-1 shadow-xs"
                                  title={`Hapus seluruh penilaian catatan untuk ${student.nama}`}
                                >
                                  <Trash2 size={13} />
                                  <span>Hapus</span>
                                </button>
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
                  Klik ulang tombol pilihan untuk membatalkan status. Data yang disimpan langsung masuk ke tabel <strong>Rekap Nilai &amp; Catatan</strong>.
                </span>
                <button
                  type="button"
                  disabled={isSavingNotes || filteredStudents.length === 0}
                  onClick={() => void handleSaveNotes()}
                  className="w-full sm:w-auto px-5 py-2.5 bg-emerald-700 hover:bg-emerald-800 text-white rounded-lg text-sm font-semibold transition-colors flex items-center justify-center gap-2 whitespace-nowrap shadow-sm disabled:opacity-50"
                >
                  <Save size={16} />
                  <span>{isSavingNotes ? 'Menyimpan...' : 'Simpan Penilaian Catatan'}</span>
                </button>
              </div>
            </div>
          ) : (
            /* SUB TAB 3: REKAP NILAI & CATATAN SPREADSHEET STYLE */
            <div className="bg-white rounded-xl border border-slate-200 overflow-hidden">
              <div className="p-4 sm:p-5 border-b border-slate-200 bg-slate-50 flex flex-col lg:flex-row lg:items-center justify-between gap-4">
                <div>
                  <h3 className="text-lg font-bold text-slate-800">
                    Rekap Penilaian Harian &amp; Catatan · {activeSubject.namaMapel}
                  </h3>
                  <p className="text-xs sm:text-sm text-slate-500 mt-0.5">
                    Klik judul kolom <strong>PH1–PH15</strong> atau kolom <strong>CATATAN</strong> jika ingin mengedit nilai atau catatan tersebut.
                  </p>
                </div>

                <button
                  type="button"
                  disabled={filteredStudents.length === 0}
                  onClick={() => void handleDownloadRecap()}
                  className="px-4 py-2 bg-emerald-700 hover:bg-emerald-800 text-white rounded-lg text-sm font-semibold transition-colors flex items-center gap-2 whitespace-nowrap shrink-0 disabled:opacity-50"
                >
                  <FileSpreadsheet size={16} />
                  <span>Unduh Rekap Excel</span>
                </button>
              </div>

              {/* Filter & Search Bar */}
              <div className="p-4 border-b border-slate-200 flex flex-col md:flex-row justify-between items-stretch md:items-center gap-3">
                <div className="inline-flex p-1 bg-slate-100 rounded-lg w-fit">
                  {(['VII', 'VIII', 'IX'] as const).map((grade) => (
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
                      {`Kelas ${grade}`}
                    </button>
                  ))}
                </div>

                <div className="relative w-full md:w-72">
                  <Search
                    size={16}
                    className="absolute left-3 top-1/2 -translate-y-1/2 text-slate-400"
                  />
                  <input
                    type="text"
                    value={searchQuery}
                    onChange={(e) => setSearchQuery(e.target.value)}
                    placeholder="Cari nama atau nomor siswa..."
                    className="w-full pl-9 pr-4 py-1.5 border border-slate-200 rounded-lg text-sm text-slate-700 focus:outline-none focus:ring-2 focus:ring-emerald-500"
                  />
                </div>
              </div>

              {/* Crisp Grid Table: NOMOR | NAMA | PH1 .. PH15 | KET. CATATAN | KERAPIAN TULISAN */}
              <div className="overflow-x-auto p-3 sm:p-4">
                <table className="w-full border-collapse border border-slate-400 text-sm bg-white">
                  <thead>
                    <tr className="bg-white text-slate-900 text-xs font-bold uppercase">
                      <th className="py-2 px-3 text-center border border-slate-400 w-16 whitespace-nowrap">
                        NOMOR
                      </th>
                      <th className="py-2 px-3 text-center border border-slate-400 min-w-[200px] whitespace-nowrap sticky left-0 bg-white z-[1]">
                        NAMA
                      </th>
                      {PH_COLUMNS.map((ph) => (
                        <th
                          key={ph}
                          className="py-2 px-2 text-center border border-slate-400 min-w-[54px] whitespace-nowrap"
                        >
                          <button
                            type="button"
                            onClick={() => {
                              setSelectedPh(ph);
                              setSubTab('input');
                            }}
                            className="w-full font-bold text-slate-900 hover:text-emerald-700 transition-colors"
                            title={`Input atau edit nilai ${ph}`}
                          >
                            {ph}
                          </button>
                        </th>
                      ))}
                      <th className="py-2 px-2 text-center border border-slate-400 min-w-[60px] whitespace-nowrap bg-emerald-50/50">
                        <button
                          type="button"
                          onClick={() => setSubTab('catatan')}
                          className="w-full font-bold text-emerald-950 hover:text-emerald-700 transition-colors"
                          title="Input atau edit Catatan 1 (C1)"
                        >
                          C1
                        </button>
                      </th>
                      <th className="py-2 px-2 text-center border border-slate-400 min-w-[60px] whitespace-nowrap bg-emerald-50/50">
                        <button
                          type="button"
                          onClick={() => setSubTab('catatan')}
                          className="w-full font-bold text-emerald-950 hover:text-emerald-700 transition-colors"
                          title="Input atau edit Catatan 2 (C2)"
                        >
                          C2
                        </button>
                      </th>
                      <th className="py-2 px-2 text-center border border-slate-400 min-w-[60px] whitespace-nowrap bg-emerald-50/50">
                        <button
                          type="button"
                          onClick={() => setSubTab('catatan')}
                          className="w-full font-bold text-emerald-950 hover:text-emerald-700 transition-colors"
                          title="Input atau edit Catatan 3 (C3)"
                        >
                          C3
                        </button>
                      </th>
                      <th className="py-2 px-2 text-center border border-slate-400 min-w-[100px] whitespace-nowrap bg-emerald-100/70">
                        <button
                          type="button"
                          onClick={() => setSubTab('catatan')}
                          className="w-full font-bold text-emerald-950 hover:text-emerald-700 transition-colors"
                          title="Rata-rata 3 Penilaian Catatan (Nilai Asli)"
                        >
                          NILAI ASLI (RERATA)
                        </button>
                      </th>
                      <th className="py-2 px-3 text-center border border-slate-400 min-w-[125px] whitespace-nowrap bg-slate-50">
                        <button
                          type="button"
                          onClick={() => setSubTab('catatan')}
                          className="w-full font-bold text-slate-800 hover:text-emerald-700 transition-colors"
                          title="Edit penilaian keterangan catatan"
                        >
                          KET. CATATAN
                        </button>
                      </th>
                      <th className="py-2 px-3 text-center border border-slate-400 min-w-[135px] whitespace-nowrap bg-slate-50">
                        <button
                          type="button"
                          onClick={() => setSubTab('catatan')}
                          className="w-full font-bold text-slate-800 hover:text-emerald-700 transition-colors"
                          title="Edit penilaian kerapian tulisan"
                        >
                          KERAPIAN TULISAN
                        </button>
                      </th>
                    </tr>
                  </thead>
                  <tbody>
                    {filteredStudents.length === 0 ? (
                      <tr>
                        <td
                          colSpan={23}
                          className="p-8 text-center text-slate-500 border border-slate-400"
                        >
                          Tidak ada siswa yang sesuai dengan filter atau pencarian.
                        </td>
                      </tr>
                    ) : (
                      filteredStudents.map((student) => {
                        const studentScores = activeSubject.scores?.[student.id] || {};
                        const studentNotes = activeSubject.notes?.[student.id];
                        const noteAvg =
                          studentNotes?.average !== undefined
                            ? studentNotes.average
                            : calculateNoteAverage(studentNotes);
                        return (
                          <tr key={student.id} className="hover:bg-emerald-50/40 transition-colors">
                            <td className="py-1.5 px-3 text-center text-slate-800 tabular-nums border border-slate-400">
                              {student.nomor}
                            </td>
                            <td className="py-1.5 px-3 text-left text-slate-900 font-medium border border-slate-400 whitespace-nowrap sticky left-0 bg-white z-[1]">
                              {student.nama}
                            </td>
                            {PH_COLUMNS.map((ph) => {
                              const val = studentScores[ph];
                              return (
                                <td
                                  key={ph}
                                  className="py-1.5 px-2 text-center text-slate-800 tabular-nums border border-slate-400"
                                >
                                  {val !== undefined && val !== null ? val : ''}
                                </td>
                              );
                            })}
                            {/* CATATAN 1 */}
                            <td className="py-1.5 px-2 text-center text-slate-800 tabular-nums border border-slate-400 bg-emerald-50/20">
                              {studentNotes?.c1 !== undefined && studentNotes?.c1 !== null ? studentNotes.c1 : ''}
                            </td>
                            {/* CATATAN 2 */}
                            <td className="py-1.5 px-2 text-center text-slate-800 tabular-nums border border-slate-400 bg-emerald-50/20">
                              {studentNotes?.c2 !== undefined && studentNotes?.c2 !== null ? studentNotes.c2 : ''}
                            </td>
                            {/* CATATAN 3 */}
                            <td className="py-1.5 px-2 text-center text-slate-800 tabular-nums border border-slate-400 bg-emerald-50/20">
                              {studentNotes?.c3 !== undefined && studentNotes?.c3 !== null ? studentNotes.c3 : ''}
                            </td>
                            {/* RATA-RATA NILAI ASLI */}
                            <td className="py-1.5 px-2 text-center font-bold text-emerald-900 bg-emerald-100/60 tabular-nums border border-slate-400">
                              {noteAvg !== null && noteAvg !== undefined ? (
                                <span className="inline-block px-1.5 py-0.5 rounded bg-emerald-700 text-white text-xs font-black">
                                  {noteAvg}
                                </span>
                              ) : (
                                ''
                              )}
                            </td>
                            {/* KET. CATATAN */}
                            <td className="py-1.5 px-3 text-center border border-slate-400 whitespace-nowrap">
                              {studentNotes?.kelengkapan ? (
                                <span
                                  className={`text-xs font-bold ${
                                    studentNotes.kelengkapan === 'Lengkap'
                                      ? 'text-emerald-700'
                                      : 'text-rose-600'
                                  }`}
                                >
                                  {studentNotes.kelengkapan}
                                </span>
                              ) : (
                                ''
                              )}
                            </td>
                            {/* KERAPIAN TULISAN */}
                            <td className="py-1.5 px-3 text-center border border-slate-400 whitespace-nowrap">
                              {studentNotes?.kerapian ? (
                                <span
                                  className={`text-xs font-bold ${
                                    studentNotes.kerapian === 'Sangat Rapih'
                                      ? 'text-teal-700'
                                      : studentNotes.kerapian === 'Cukup Rapih'
                                      ? 'text-amber-600'
                                      : 'text-orange-600'
                                  }`}
                                >
                                  {studentNotes.kerapian}
                                </span>
                              ) : (
                                ''
                              )}
                            </td>
                          </tr>
                        );
                      })
                    )}
                  </tbody>
                </table>
              </div>
            </div>
          )}
        </div>
      )}

      {/* Rename Subject Modal */}
      {editingSubject && (
        <div className="fixed inset-0 z-50 bg-black/50 flex items-center justify-center p-4">
          <div className="bg-white rounded-xl p-6 max-w-md w-full shadow-xl border border-slate-200">
            <div className="flex items-center justify-between mb-4">
              <h3 className="text-lg font-bold text-slate-800">Ubah Nama Mata Pelajaran</h3>
              <button
                type="button"
                onClick={() => setEditingSubject(null)}
                className="p-1 text-slate-400 hover:text-slate-700 rounded"
              >
                <X size={18} />
              </button>
            </div>
            <form onSubmit={handleRenameSubject} className="space-y-4">
              <div className="space-y-1.5">
                <label className="block text-sm font-medium text-slate-700">
                  Nama Mata Pelajaran
                </label>
                <input
                  required
                  type="text"
                  maxLength={120}
                  value={editingSubjectName}
                  onChange={(e) => setEditingSubjectName(e.target.value)}
                  className="w-full px-3.5 py-2 border border-slate-300 rounded-lg text-sm focus:ring-2 focus:ring-emerald-500 focus:border-emerald-500"
                />
              </div>
              <div className="flex justify-end gap-2">
                <button
                  type="button"
                  onClick={() => setEditingSubject(null)}
                  className="px-4 py-2 border border-slate-300 rounded-lg text-sm font-medium text-slate-700 hover:bg-slate-50"
                >
                  Batal
                </button>
                <button
                  type="submit"
                  className="px-4 py-2 bg-emerald-700 hover:bg-emerald-800 text-white rounded-lg text-sm font-medium"
                >
                  Simpan
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Delete Subject Confirmation Modal */}
      {deletingSubject && (
        <div className="fixed inset-0 z-50 bg-black/50 flex items-center justify-center p-4">
          <div className="bg-white rounded-xl p-6 max-w-sm w-full shadow-xl border border-slate-200">
            <h3 className="text-lg font-bold text-slate-800 mb-2">Hapus Mata Pelajaran</h3>
            <p className="text-sm text-slate-600 mb-6">
              Yakin ingin menghapus mata pelajaran{' '}
              <span className="font-semibold text-slate-800">{deletingSubject.namaMapel}</span>{' '}
              beserta seluruh nilai PH1–PH15 dan penilaian catatan di dalamnya?
            </p>
            <div className="flex justify-end gap-2">
              <button
                type="button"
                onClick={() => setDeletingSubject(null)}
                className="px-4 py-2 border border-slate-300 rounded-lg text-sm font-medium text-slate-700 hover:bg-slate-50"
              >
                Batal
              </button>
              <button
                type="button"
                onClick={() => void handleConfirmDeleteSubject()}
                className="px-4 py-2 bg-red-600 hover:bg-red-700 text-white rounded-lg text-sm font-medium"
              >
                Hapus
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Delete Score / Note Confirmation Modal */}
      {deletingScoreItem && (
        <div className="fixed inset-0 z-50 bg-black/50 flex items-center justify-center p-4">
          <div className="bg-white rounded-xl p-6 max-w-sm w-full shadow-xl border border-slate-200">
            <h3 className="text-lg font-bold text-slate-800 mb-2">
              Hapus {deletingScoreItem.type === 'ph' ? `Nilai ${deletingScoreItem.ph}` : 'Penilaian Catatan'}
            </h3>
            <p className="text-sm text-slate-600 mb-6 leading-relaxed">
              Yakin ingin menghapus{' '}
              <span className="font-semibold text-slate-800">
                {deletingScoreItem.type === 'ph'
                  ? `nilai ${deletingScoreItem.ph}`
                  : 'seluruh penilaian catatan (C1, C2, C3, keterangan & kerapian)'}
              </span>{' '}
              untuk siswa <strong className="text-slate-900">{deletingScoreItem.studentName}</strong>?
            </p>
            <div className="flex justify-end gap-2">
              <button
                type="button"
                disabled={isDeletingScore}
                onClick={() => setDeletingScoreItem(null)}
                className="px-4 py-2 border border-slate-300 rounded-lg text-sm font-medium text-slate-700 hover:bg-slate-50 disabled:opacity-50"
              >
                Batal
              </button>
              <button
                type="button"
                disabled={isDeletingScore}
                onClick={() => void handleConfirmDeleteScore()}
                className="px-4 py-2 bg-red-600 hover:bg-red-700 text-white rounded-lg text-sm font-medium disabled:opacity-50"
              >
                {isDeletingScore ? 'Menghapus...' : 'Hapus'}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
