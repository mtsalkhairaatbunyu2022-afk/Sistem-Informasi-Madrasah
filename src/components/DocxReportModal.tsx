import { FormEvent, useState } from 'react';
import { Download, FileText, X } from 'lucide-react';
import { formatTodayIndonesian, OfficialReportOptions } from '../lib/export';

interface DocxReportModalProps {
  assetCount: number;
  onClose: () => void;
  onDownload: (options: OfficialReportOptions) => Promise<void>;
}

const DOCX_SETTINGS_KEY = 'sim_docx_report_settings_v1';

function loadSavedDocxSettings(): OfficialReportOptions {
  const defaultOpts: OfficialReportOptions = {
    namaMadrasah: 'MTs Al-Khairaat Bunyu',
    alamatMadrasah: 'Kecamatan Bunyu, Kabupaten Bulungan, Provinsi Kalimantan Utara',
    judulLaporan: 'LAPORAN INVENTARIS SARANA DAN PRASARANA MADRASAH',
    periodeLaporan: `Tahun ${new Date().getFullYear()}`,
    nomorSurat: '',
    tempatTanggal: `Bunyu, ${formatTodayIndonesian()}`,
    namaKepalaMadrasah: '',
    nipKepalaMadrasah: '',
    namaWakaSarpras: '',
    nipWakaSarpras: '',
  };

  try {
    const raw =
      localStorage.getItem(DOCX_SETTINGS_KEY) ||
      localStorage.getItem('sim_pdf_report_settings_v1');
    if (!raw) return defaultOpts;
    const parsed = JSON.parse(raw) as Partial<OfficialReportOptions>;
    return {
      ...defaultOpts,
      ...parsed,
      tempatTanggal: `Bunyu, ${formatTodayIndonesian()}`,
    };
  } catch {
    return defaultOpts;
  }
}

export default function DocxReportModal({
  assetCount,
  onClose,
  onDownload,
}: DocxReportModalProps) {
  const [form, setForm] = useState<OfficialReportOptions>(loadSavedDocxSettings);
  const [isGenerating, setIsGenerating] = useState(false);

  const handleChange = (field: keyof OfficialReportOptions, value: string) => {
    setForm((prev) => ({ ...prev, [field]: value }));
  };

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    setIsGenerating(true);
    try {
      try {
        localStorage.setItem(
          DOCX_SETTINGS_KEY,
          JSON.stringify({
            namaMadrasah: form.namaMadrasah,
            alamatMadrasah: form.alamatMadrasah,
            judulLaporan: form.judulLaporan,
            periodeLaporan: form.periodeLaporan,
            nomorSurat: form.nomorSurat,
            namaKepalaMadrasah: form.namaKepalaMadrasah,
            nipKepalaMadrasah: form.nipKepalaMadrasah,
            namaWakaSarpras: form.namaWakaSarpras,
            nipWakaSarpras: form.nipWakaSarpras,
          })
        );
      } catch {
        // Ignore storage errors
      }
      await onDownload(form);
      onClose();
    } finally {
      setIsGenerating(false);
    }
  };

  return (
    <div
      className="fixed inset-0 z-50 bg-slate-900/50 backdrop-blur-xs flex items-center justify-center p-4"
      role="dialog"
      aria-modal="true"
      aria-labelledby="docx-modal-title"
    >
      <div className="bg-white rounded-2xl border border-slate-200 shadow-2xl w-full max-w-2xl max-h-[90vh] flex flex-col overflow-hidden">
        <div className="px-5 py-4 bg-emerald-900 text-white flex items-start justify-between gap-4">
          <div className="flex items-start gap-3">
            <div className="p-2 rounded-lg bg-emerald-800/80 text-emerald-100 shrink-0">
              <FileText size={20} />
            </div>
            <div>
              <h3 id="docx-modal-title" className="text-base sm:text-lg font-bold">
                Unduh Laporan Resmi Inventaris (Word / DOCX)
              </h3>
              <p className="text-xs text-emerald-100 mt-0.5">
                Format lengkap: Kop Madrasah, Pendahuluan, Rekap & Daftar {assetCount} Aset, Penutup, serta Tanda Tangan.
              </p>
            </div>
          </div>

          <button
            type="button"
            onClick={onClose}
            disabled={isGenerating}
            className="p-1.5 rounded-lg text-emerald-200 hover:text-white hover:bg-emerald-800 transition-colors"
            aria-label="Tutup pengaturan laporan DOCX"
          >
            <X size={20} />
          </button>
        </div>

        <form onSubmit={handleSubmit} className="flex-1 overflow-y-auto p-5 space-y-4">
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
            <div>
              <label className="text-xs font-semibold text-slate-700 block mb-1">
                Nama Madrasah
              </label>
              <input
                type="text"
                value={form.namaMadrasah || ''}
                onChange={(e) => handleChange('namaMadrasah', e.target.value)}
                className="w-full px-3 py-2 border border-slate-200 rounded-lg text-sm text-slate-800 focus:outline-none focus:ring-2 focus:ring-emerald-500"
              />
            </div>

            <div>
              <label className="text-xs font-semibold text-slate-700 block mb-1">
                Periode / Tahun Pelajaran
              </label>
              <input
                type="text"
                placeholder="Mis: Tahun Pelajaran 2025/2026"
                value={form.periodeLaporan || ''}
                onChange={(e) => handleChange('periodeLaporan', e.target.value)}
                className="w-full px-3 py-2 border border-slate-200 rounded-lg text-sm text-slate-800 focus:outline-none focus:ring-2 focus:ring-emerald-500"
              />
            </div>

            <div className="sm:col-span-2">
              <label className="text-xs font-semibold text-slate-700 block mb-1">
                Alamat / Sub-judul Kop Surat
              </label>
              <input
                type="text"
                value={form.alamatMadrasah || ''}
                onChange={(e) => handleChange('alamatMadrasah', e.target.value)}
                className="w-full px-3 py-2 border border-slate-200 rounded-lg text-sm text-slate-800 focus:outline-none focus:ring-2 focus:ring-emerald-500"
              />
            </div>

            <div className="sm:col-span-2">
              <label className="text-xs font-semibold text-slate-700 block mb-1">
                Judul Laporan
              </label>
              <input
                type="text"
                value={form.judulLaporan || ''}
                onChange={(e) => handleChange('judulLaporan', e.target.value)}
                className="w-full px-3 py-2 border border-slate-200 rounded-lg text-sm text-slate-800 focus:outline-none focus:ring-2 focus:ring-emerald-500"
              />
            </div>

            <div>
              <label className="text-xs font-semibold text-slate-700 block mb-1">
                Nomor Surat <span className="font-normal text-slate-400">(opsional)</span>
              </label>
              <input
                type="text"
                placeholder="Mis: 012/MTs.AK/XII/2026"
                value={form.nomorSurat || ''}
                onChange={(e) => handleChange('nomorSurat', e.target.value)}
                className="w-full px-3 py-2 border border-slate-200 rounded-lg text-sm text-slate-800 focus:outline-none focus:ring-2 focus:ring-emerald-500"
              />
            </div>

            <div>
              <label className="text-xs font-semibold text-slate-700 block mb-1">
                Tempat & Tanggal Pengesahan
              </label>
              <input
                type="text"
                value={form.tempatTanggal || ''}
                onChange={(e) => handleChange('tempatTanggal', e.target.value)}
                className="w-full px-3 py-2 border border-slate-200 rounded-lg text-sm text-slate-800 focus:outline-none focus:ring-2 focus:ring-emerald-500"
              />
            </div>
          </div>

          <div className="pt-2 border-t border-slate-200 grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div className="p-3.5 rounded-xl bg-slate-50 border border-slate-200/80 space-y-2.5">
              <p className="text-xs font-bold text-emerald-800 uppercase tracking-wider">
                Penandatangan Kiri (Kepala Madrasah)
              </p>
              <div>
                <label className="text-xs font-medium text-slate-600 block mb-1">
                  Nama Kepala Madrasah
                </label>
                <input
                  type="text"
                  placeholder="Kosongkan jika diisi manual"
                  value={form.namaKepalaMadrasah || ''}
                  onChange={(e) => handleChange('namaKepalaMadrasah', e.target.value)}
                  className="w-full px-3 py-1.5 bg-white border border-slate-200 rounded-lg text-sm text-slate-800 focus:outline-none focus:ring-2 focus:ring-emerald-500"
                />
              </div>
              <div>
                <label className="text-xs font-medium text-slate-600 block mb-1">
                  NIP Kepala Madrasah
                </label>
                <input
                  type="text"
                  placeholder="Opsional"
                  value={form.nipKepalaMadrasah || ''}
                  onChange={(e) => handleChange('nipKepalaMadrasah', e.target.value)}
                  className="w-full px-3 py-1.5 bg-white border border-slate-200 rounded-lg text-sm text-slate-800 focus:outline-none focus:ring-2 focus:ring-emerald-500"
                />
              </div>
            </div>

            <div className="p-3.5 rounded-xl bg-slate-50 border border-slate-200/80 space-y-2.5">
              <p className="text-xs font-bold text-emerald-800 uppercase tracking-wider">
                Penandatangan Kanan (Waka Sarpras)
              </p>
              <div>
                <label className="text-xs font-medium text-slate-600 block mb-1">
                  Nama Waka Sarpras
                </label>
                <input
                  type="text"
                  placeholder="Kosongkan jika diisi manual"
                  value={form.namaWakaSarpras || ''}
                  onChange={(e) => handleChange('namaWakaSarpras', e.target.value)}
                  className="w-full px-3 py-1.5 bg-white border border-slate-200 rounded-lg text-sm text-slate-800 focus:outline-none focus:ring-2 focus:ring-emerald-500"
                />
              </div>
              <div>
                <label className="text-xs font-medium text-slate-600 block mb-1">
                  NIP Waka Sarpras
                </label>
                <input
                  type="text"
                  placeholder="Opsional"
                  value={form.nipWakaSarpras || ''}
                  onChange={(e) => handleChange('nipWakaSarpras', e.target.value)}
                  className="w-full px-3 py-1.5 bg-white border border-slate-200 rounded-lg text-sm text-slate-800 focus:outline-none focus:ring-2 focus:ring-emerald-500"
                />
              </div>
            </div>
          </div>

          <div className="pt-3 border-t border-slate-200 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
            <span className="text-xs text-slate-500">
              Data nama pejabat akan diingat otomatis dan file Word dapat diedit kembali.
            </span>

            <div className="flex items-center justify-end gap-2">
              <button
                type="button"
                onClick={onClose}
                disabled={isGenerating}
                className="px-4 py-2 bg-white hover:bg-slate-100 text-slate-700 border border-slate-200 rounded-lg text-sm font-medium transition-colors"
              >
                Batal
              </button>
              <button
                type="submit"
                disabled={isGenerating}
                className="px-4 py-2 bg-blue-600 hover:bg-blue-700 text-white rounded-lg text-sm font-semibold inline-flex items-center gap-2 shadow-sm transition-colors disabled:opacity-50"
              >
                <Download size={16} />
                <span>{isGenerating ? 'Membuat DOCX...' : 'Unduh Laporan DOCX'}</span>
              </button>
            </div>
          </div>
        </form>
      </div>
    </div>
  );
}
