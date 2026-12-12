import React, { useState, useRef } from 'react';
import { Upload, FileSpreadsheet, Plus, Edit, Trash2, Search, CheckCircle2, AlertCircle, Users, X } from 'lucide-react';
import { Student } from '../types';
import {
  downloadStudentTemplateExcel,
  getBaseGrade,
  getNextNomorForKelas,
  normalizeKelas,
  parseStudentsFromExcel,
  sortStudentsByClassAndNomor,
} from '../lib/attendanceExcel';

interface Props {
  students: Student[];
  onAppendStudents: (students: Student[]) => Promise<void>;
  onReplaceStudents: (students: Student[]) => Promise<void>;
  onAddStudent: (student: Student) => Promise<void>;
  onUpdateStudent: (student: Student) => Promise<void>;
  onDeleteStudent: (id: string) => Promise<void>;
}

export default function StudentDataManager({
  students,
  onAppendStudents,
  onReplaceStudents,
  onAddStudent,
  onUpdateStudent,
  onDeleteStudent,
}: Props) {
  const fileInputRef = useRef<HTMLInputElement>(null);
  const [searchQuery, setSearchQuery] = useState('');
  const [classFilter, setClassFilter] = useState<'ALL' | 'VII' | 'VIII' | 'IX'>('ALL');
  const [feedback, setFeedback] = useState<{ type: 'success' | 'error'; message: string } | null>(null);
  const [isImporting, setIsImporting] = useState(false);

  // Manual form state
  const [isFormOpen, setIsFormOpen] = useState(false);
  const [editingStudent, setEditingStudent] = useState<Student | null>(null);
  const [nomorInput, setNomorInput] = useState('');
  const [isNomorManuallyEdited, setIsNomorManuallyEdited] = useState(false);
  const [namaInput, setNamaInput] = useState('');
  const [kelasInput, setKelasInput] = useState('VII');

  // Delete confirmation state
  const [deletingStudent, setDeletingStudent] = useState<Student | null>(null);
  const [confirmClearAll, setConfirmClearAll] = useState(false);

  const handleFileUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;

    setFeedback(null);
    setIsImporting(true);
    try {
      const parsed = await parseStudentsFromExcel(file);
      const existingCounts = new Map<string, number>();
      for (const s of students) {
        const key = `${s.nama.trim().toLowerCase()}::${normalizeKelas(s.kelas)}`;
        existingCounts.set(key, (existingCounts.get(key) || 0) + 1);
      }

      const batchSeenCounts = new Map<string, number>();
      const nextNomorByKelas: Record<string, number> = {};
      const newStudents: Student[] = [];
      let skippedCount = 0;

      for (const item of parsed) {
        const normalizedKelas = normalizeKelas(item.kelas);
        const key = `${item.nama.trim().toLowerCase()}::${normalizedKelas}`;
        const seenCount = (batchSeenCounts.get(key) || 0) + 1;
        batchSeenCounts.set(key, seenCount);

        if (seenCount <= (existingCounts.get(key) || 0)) {
          skippedCount++;
          continue;
        }

        if (nextNomorByKelas[normalizedKelas] === undefined) {
          nextNomorByKelas[normalizedKelas] = getNextNomorForKelas(students, normalizedKelas) - 1;
        }
        nextNomorByKelas[normalizedKelas] += 1;

        newStudents.push({
          ...item,
          kelas: normalizedKelas,
          nomor: nextNomorByKelas[normalizedKelas],
        });
      }

      if (newStudents.length > 0) {
        await onAppendStudents(newStudents);
      }

      if (newStudents.length > 0 && skippedCount > 0) {
        setFeedback({
          type: 'success',
          message: `Berhasil menambahkan ${newStudents.length} siswa baru ke daftar (${skippedCount} nama yang sudah ada tetap dipertahankan dan tidak diduplikasi).`,
        });
      } else if (newStudents.length > 0) {
        setFeedback({
          type: 'success',
          message: `Berhasil menambahkan ${newStudents.length} siswa baru ke daftar. Setiap kelas dimulai dari nomor urut 1.`,
        });
      } else {
        setFeedback({
          type: 'success',
          message: `Semua ${skippedCount} nama siswa dalam file ini sudah ada sebelumnya. Tidak ada data yang dihapus atau diduplikasi.`,
        });
      }
    } catch (err) {
      setFeedback({
        type: 'error',
        message: (err as Error).message || 'Gagal membaca file Excel.',
      });
    } finally {
      setIsImporting(false);
      if (fileInputRef.current) {
        fileInputRef.current.value = '';
      }
    }
  };

  const openAddForm = () => {
    const initialKelas = classFilter !== 'ALL' ? classFilter : 'VII';
    const nextNomor = getNextNomorForKelas(students, initialKelas);
    setEditingStudent(null);
    setKelasInput(initialKelas);
    setNomorInput(String(nextNomor));
    setIsNomorManuallyEdited(false);
    setNamaInput('');
    setIsFormOpen(true);
    setFeedback(null);
  };

  const openEditForm = (student: Student) => {
    setEditingStudent(student);
    setNomorInput(String(student.nomor));
    setIsNomorManuallyEdited(true);
    setNamaInput(student.nama);
    setKelasInput(student.kelas);
    setIsFormOpen(true);
    setFeedback(null);
  };

  const handleManualSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    const trimmedNama = namaInput.trim();
    const parsedNomor = parseInt(nomorInput, 10);
    if (!trimmedNama) {
      setFeedback({ type: 'error', message: 'Nama siswa wajib diisi.' });
      return;
    }

    const normalizedKelas = normalizeKelas(kelasInput);
    const nomor =
      !isNaN(parsedNomor) && parsedNomor > 0
        ? parsedNomor
        : getNextNomorForKelas(students, normalizedKelas);

    if (editingStudent) {
      await onUpdateStudent({
        ...editingStudent,
        nomor,
        nama: trimmedNama,
        kelas: normalizedKelas,
      });
      setFeedback({ type: 'success', message: `Data siswa "${trimmedNama}" berhasil diperbarui.` });
    } else {
      await onAddStudent({
        id: crypto.randomUUID(),
        nomor,
        nama: trimmedNama,
        kelas: normalizedKelas,
      });
      setFeedback({ type: 'success', message: `Siswa "${trimmedNama}" berhasil ditambahkan.` });
    }

    setIsFormOpen(false);
    setEditingStudent(null);
  };

  const filteredStudents = sortStudentsByClassAndNomor(
    students.filter(student => {
      const matchesClass = classFilter === 'ALL' ? true : getBaseGrade(student.kelas) === classFilter;
      const matchesSearch = searchQuery
        ? student.nama.toLowerCase().includes(searchQuery.toLowerCase()) ||
          String(student.nomor).includes(searchQuery) ||
          student.kelas.toLowerCase().includes(searchQuery.toLowerCase())
        : true;
      return matchesClass && matchesSearch;
    })
  );

  return (
    <div className="space-y-6">
      {/* Excel Upload & Actions Panel */}
      <div className="bg-white rounded-xl border border-slate-200 p-5 sm:p-6">
        <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4 pb-5 border-b border-slate-100">
          <div>
            <h2 className="text-lg font-bold text-slate-800">Data Siswa &amp; Unggah Excel</h2>
            <p className="text-sm text-slate-500 mt-0.5">
              Bisa dalam <span className="font-semibold text-slate-700">1 sheet tunggal</span> maupun{' '}
              <span className="font-semibold text-slate-700">multi sheet</span> (misal tiap kelas di sheet terpisah: VII, VIII, IX). Kolom:{' '}
              <span className="font-semibold text-slate-700">NAMA</span>,{' '}
              <span className="font-semibold text-slate-700">KELAS</span> (opsional jika sudah tertulis di nama sheet), dan{' '}
              <span className="font-semibold text-slate-700">NOMOR</span> (opsional).
            </p>
          </div>
          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={downloadStudentTemplateExcel}
              className="px-3.5 py-2 bg-slate-100 hover:bg-slate-200 text-slate-700 rounded-lg text-sm font-medium transition-colors flex items-center gap-2 whitespace-nowrap shrink-0"
            >
              <FileSpreadsheet size={16} className="text-emerald-700" />
              <span>Unduh Template Excel</span>
            </button>
            <button
              type="button"
              onClick={openAddForm}
              className="px-3.5 py-2 bg-emerald-700 hover:bg-emerald-800 text-white rounded-lg text-sm font-medium transition-colors flex items-center gap-2 whitespace-nowrap shrink-0"
            >
              <Plus size={16} />
              <span>Tambah Siswa</span>
            </button>
          </div>
        </div>

        <div className="pt-5 flex flex-col md:flex-row items-stretch md:items-center justify-between gap-4">
          <div className="flex items-center gap-2 text-xs text-emerald-800 bg-emerald-50 border border-emerald-200/80 rounded-lg px-3.5 py-2">
            <CheckCircle2 size={15} className="text-emerald-700 shrink-0" />
            <span>
              <strong>Aman:</strong> Mengunggah file baru hanya menambahkan siswa baru—nama siswa yang sudah ada tidak akan terhapus.
            </span>
          </div>

          <div className="flex items-center gap-2">
            <input
              ref={fileInputRef}
              type="file"
              accept=".xlsx,.xls,.csv"
              onChange={handleFileUpload}
              className="hidden"
            />
            <button
              type="button"
              disabled={isImporting}
              onClick={() => fileInputRef.current?.click()}
              className="w-full md:w-auto px-4 py-2.5 bg-emerald-50 hover:bg-emerald-100 text-emerald-800 border border-emerald-300 rounded-lg text-sm font-semibold transition-colors flex items-center justify-center gap-2 whitespace-nowrap disabled:opacity-60"
            >
              <Upload size={16} />
              <span>{isImporting ? 'Memproses...' : 'Unggah File Excel Siswa (.xlsx / .xls)'}</span>
            </button>
            {students.length > 0 && (
              <button
                type="button"
                onClick={() => setConfirmClearAll(true)}
                className="px-3.5 py-2.5 bg-red-50 hover:bg-red-100 text-red-700 border border-red-200 rounded-lg text-sm font-medium transition-colors whitespace-nowrap shrink-0"
              >
                Hapus Semua
              </button>
            )}
          </div>
        </div>

        {feedback && (
          <div
            className={`mt-4 p-3.5 rounded-lg border text-sm flex items-center justify-between gap-3 ${
              feedback.type === 'success'
                ? 'bg-emerald-50 border-emerald-200 text-emerald-800'
                : 'bg-red-50 border-red-200 text-red-700'
            }`}
          >
            <div className="flex items-center gap-2">
              {feedback.type === 'success' ? <CheckCircle2 size={18} /> : <AlertCircle size={18} />}
              <span>{feedback.message}</span>
            </div>
            <button type="button" onClick={() => setFeedback(null)} className="p-1 hover:opacity-70">
              <X size={16} />
            </button>
          </div>
        )}
      </div>

      {/* Student List Table */}
      <div className="bg-white rounded-xl border border-slate-200 overflow-hidden">
        <div className="p-4 sm:p-5 border-b border-slate-100 flex flex-col md:flex-row justify-between items-stretch md:items-center gap-4">
          <div className="flex flex-wrap items-center gap-2">
            <div className="inline-flex p-1 bg-slate-100 rounded-lg">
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
                  {grade === 'ALL'
                    ? 'Semua Kelas'
                    : `Kelas ${grade} (${grade === 'VII' ? '7' : grade === 'VIII' ? '8' : '9'})`}
                </button>
              ))}
            </div>
            <span className="text-xs text-slate-500 font-medium tabular-nums ml-1">
              {filteredStudents.length} dari {students.length} siswa
            </span>
          </div>

          <div className="relative w-full md:w-72">
            <Search size={16} className="absolute left-3 top-1/2 -translate-y-1/2 text-slate-400" />
            <input
              type="text"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder="Cari nomor, nama, kelas..."
              className="w-full pl-9 pr-4 py-2 border border-slate-200 rounded-lg text-sm text-slate-700 focus:outline-none focus:ring-2 focus:ring-emerald-500"
            />
          </div>
        </div>

        {students.length === 0 ? (
          <div className="p-12 text-center">
            <div className="flex justify-center mb-3 text-slate-300">
              <Users size={44} />
            </div>
            <h3 className="text-base font-semibold text-slate-700">Belum ada data siswa</h3>
            <p className="text-sm text-slate-500 mt-1 max-w-md mx-auto">
              Unggah file Excel dengan format kolom NOMOR, NAMA, dan KELAS (VII/7, VIII/8, IX/9) atau tambahkan siswa secara manual.
            </p>
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse">
              <thead>
                <tr className="bg-slate-50 text-slate-700 text-xs uppercase tracking-wider border-b border-slate-200">
                  <th className="py-3 px-4 font-semibold text-center w-24 border-r border-slate-200">NOMOR</th>
                  <th className="py-3 px-4 font-semibold border-r border-slate-200">NAMA</th>
                  <th className="py-3 px-4 font-semibold text-center w-36 border-r border-slate-200">KELAS</th>
                  <th className="py-3 px-4 font-semibold text-center w-28">AKSI</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 text-sm">
                {filteredStudents.length === 0 ? (
                  <tr>
                    <td colSpan={4} className="p-8 text-center text-slate-500">
                      Tidak ada siswa yang sesuai dengan filter atau pencarian.
                    </td>
                  </tr>
                ) : (
                  filteredStudents.map(student => (
                    <tr key={student.id} className="hover:bg-slate-50/70 transition-colors">
                      <td className="py-2.5 px-4 text-center font-medium text-slate-600 tabular-nums border-r border-slate-100">
                        {student.nomor}
                      </td>
                      <td className="py-2.5 px-4 font-medium text-slate-800 border-r border-slate-100">
                        {student.nama}
                      </td>
                      <td className="py-2.5 px-4 text-center font-semibold text-emerald-800 border-r border-slate-100">
                        {student.kelas}
                      </td>
                      <td className="py-2.5 px-4 text-center">
                        <div className="flex justify-center gap-1">
                          <button
                            type="button"
                            onClick={() => openEditForm(student)}
                            className="p-1.5 text-slate-400 hover:text-blue-600 hover:bg-blue-50 rounded-md transition-colors"
                            title="Edit Siswa"
                          >
                            <Edit size={16} />
                          </button>
                          <button
                            type="button"
                            onClick={() => setDeletingStudent(student)}
                            className="p-1.5 text-slate-400 hover:text-red-600 hover:bg-red-50 rounded-md transition-colors"
                            title="Hapus Siswa"
                          >
                            <Trash2 size={16} />
                          </button>
                        </div>
                      </td>
                    </tr>
                  ))
                )}
              </tbody>
            </table>
          </div>
        )}
      </div>

      {/* Add / Edit Student Modal */}
      {isFormOpen && (
        <div className="fixed inset-0 z-50 bg-black/50 flex items-center justify-center p-4">
          <div className="bg-white rounded-xl p-6 max-w-md w-full shadow-xl border border-slate-200">
            <div className="flex items-center justify-between mb-4">
              <h3 className="text-lg font-bold text-slate-800">
                {editingStudent ? 'Edit Data Siswa' : 'Tambah Siswa Baru'}
              </h3>
              <button
                type="button"
                onClick={() => setIsFormOpen(false)}
                className="p-1 text-slate-400 hover:text-slate-700 rounded"
              >
                <X size={18} />
              </button>
            </div>
            <form onSubmit={handleManualSubmit} className="space-y-4">
              <div className="space-y-1.5">
                <label className="block text-sm font-medium text-slate-700">KELAS *</label>
                <select
                  value={kelasInput}
                  onChange={(e) => {
                    const nextKelas = e.target.value;
                    setKelasInput(nextKelas);
                    if (!editingStudent && !isNomorManuallyEdited) {
                      setNomorInput(String(getNextNomorForKelas(students, nextKelas)));
                    }
                  }}
                  className="w-full px-3.5 py-2 border border-slate-300 rounded-lg text-sm bg-white focus:ring-2 focus:ring-emerald-500 focus:border-emerald-500"
                >
                  <option value="VII">VII (7)</option>
                  <option value="VIII">VIII (8)</option>
                  <option value="IX">IX (9)</option>
                  {!['VII', 'VIII', 'IX'].includes(kelasInput) && (
                    <option value={kelasInput}>{kelasInput}</option>
                  )}
                </select>
              </div>
              <div className="space-y-1.5">
                <label className="block text-sm font-medium text-slate-700">NOMOR *</label>
                <input
                  required
                  type="number"
                  min="1"
                  value={nomorInput}
                  onChange={(e) => {
                    setNomorInput(e.target.value);
                    setIsNomorManuallyEdited(true);
                  }}
                  className="w-full px-3.5 py-2 border border-slate-300 rounded-lg text-sm focus:ring-2 focus:ring-emerald-500 focus:border-emerald-500"
                  placeholder="Mis: 1"
                />
              </div>
              <div className="space-y-1.5">
                <label className="block text-sm font-medium text-slate-700">NAMA *</label>
                <input
                  required
                  type="text"
                  value={namaInput}
                  onChange={(e) => setNamaInput(e.target.value)}
                  className="w-full px-3.5 py-2 border border-slate-300 rounded-lg text-sm focus:ring-2 focus:ring-emerald-500 focus:border-emerald-500"
                  placeholder="Nama lengkap siswa"
                />
              </div>
              <div className="pt-2 flex justify-end gap-2">
                <button
                  type="button"
                  onClick={() => setIsFormOpen(false)}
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

      {/* Delete Single Student Confirmation */}
      {deletingStudent && (
        <div className="fixed inset-0 z-50 bg-black/50 flex items-center justify-center p-4">
          <div className="bg-white rounded-xl p-6 max-w-sm w-full shadow-xl border border-slate-200">
            <h3 className="text-lg font-bold text-slate-800 mb-2">Hapus Siswa</h3>
            <p className="text-sm text-slate-600 mb-6">
              Yakin ingin menghapus data siswa <span className="font-semibold text-slate-800">{deletingStudent.nama}</span>?
            </p>
            <div className="flex justify-end gap-2">
              <button
                type="button"
                onClick={() => setDeletingStudent(null)}
                className="px-4 py-2 border border-slate-300 rounded-lg text-sm font-medium text-slate-700 hover:bg-slate-50"
              >
                Batal
              </button>
              <button
                type="button"
                onClick={async () => {
                  await onDeleteStudent(deletingStudent.id);
                  setDeletingStudent(null);
                }}
                className="px-4 py-2 bg-red-600 hover:bg-red-700 text-white rounded-lg text-sm font-medium"
              >
                Hapus
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Clear All Students Confirmation */}
      {confirmClearAll && (
        <div className="fixed inset-0 z-50 bg-black/50 flex items-center justify-center p-4">
          <div className="bg-white rounded-xl p-6 max-w-sm w-full shadow-xl border border-slate-200">
            <h3 className="text-lg font-bold text-slate-800 mb-2">Hapus Semua Data Siswa</h3>
            <p className="text-sm text-slate-600 mb-6">
              Semua {students.length} data siswa akan dihapus dari penyimpanan. Lanjutkan?
            </p>
            <div className="flex justify-end gap-2">
              <button
                type="button"
                onClick={() => setConfirmClearAll(false)}
                className="px-4 py-2 border border-slate-300 rounded-lg text-sm font-medium text-slate-700 hover:bg-slate-50"
              >
                Batal
              </button>
              <button
                type="button"
                onClick={async () => {
                  await onReplaceStudents([]);
                  setConfirmClearAll(false);
                  setFeedback({ type: 'success', message: 'Semua data siswa telah dihapus.' });
                }}
                className="px-4 py-2 bg-red-600 hover:bg-red-700 text-white rounded-lg text-sm font-medium"
              >
                Hapus Semua
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
