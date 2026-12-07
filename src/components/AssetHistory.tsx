import { useState } from 'react';
import { Asset } from '../types';
import { Edit, Trash2, Download, FileText, FileSpreadsheet, Image as ImageIcon, Calendar, Search, RotateCcw } from 'lucide-react';
import { exportToExcel, exportToPDF, exportToDocx, OfficialReportOptions } from '../lib/export';
import DocxReportModal from './DocxReportModal';

interface Props {
  assets: Asset[];
  onEdit: (asset: Asset) => void;
  onDelete: (id: string) => void;
}

export default function AssetHistory({ assets, onEdit, onDelete }: Props) {
  const [selectedImage, setSelectedImage] = useState<string | null>(null);
  const [deletingId, setDeletingId] = useState<string | null>(null);
  const [showDocxModal, setShowDocxModal] = useState(false);
  const [filterDate, setFilterDate] = useState<string>('');
  const [searchQuery, setSearchQuery] = useState<string>('');

  if (assets.length === 0) {
    return (
      <div className="bg-white rounded-xl shadow-sm border border-slate-200 p-12 text-center">
        <div className="flex justify-center mb-4 text-slate-300">
          <FileText size={48} />
        </div>
        <h3 className="text-lg font-medium text-slate-700">Belum ada data</h3>
        <p className="text-slate-500 mt-1">Silakan tambah aset baru melalui menu Tambah Aset.</p>
      </div>
    );
  }

  // Filter assets based on search query and selected date
  const filteredAssets = assets.filter(asset => {
    const matchesDate = filterDate ? asset.tanggal === filterDate : true;
    const matchesSearch = searchQuery
      ? asset.namaBarang.toLowerCase().includes(searchQuery.toLowerCase()) ||
        asset.jenisBarang.toLowerCase().includes(searchQuery.toLowerCase()) ||
        asset.kategoriBarang.toLowerCase().includes(searchQuery.toLowerCase()) ||
        (asset.lokasiPenyimpanan && asset.lokasiPenyimpanan.toLowerCase().includes(searchQuery.toLowerCase())) ||
        (asset.alokasiPenggunaan && asset.alokasiPenggunaan.toLowerCase().includes(searchQuery.toLowerCase()))
      : true;
    return matchesDate && matchesSearch;
  });

  const handleSetToday = () => {
    const today = new Date();
    const year = today.getFullYear();
    const month = String(today.getMonth() + 1).padStart(2, '0');
    const day = String(today.getDate()).padStart(2, '0');
    setFilterDate(`${year}-${month}-${day}`);
  };

  const handleResetFilter = () => {
    setFilterDate('');
    setSearchQuery('');
  };

  return (
    <div className="bg-white rounded-xl shadow-sm border border-slate-200 overflow-hidden">
      <div className="p-4 sm:p-6 border-b border-slate-200 flex flex-col sm:flex-row justify-between items-start sm:items-center gap-4 bg-slate-50">
        <h2 className="text-xl font-semibold text-slate-800">Riwayat Aset</h2>
        <div className="flex gap-2">
          <button onClick={() => exportToExcel(filteredAssets)} className="p-2 bg-emerald-100 text-emerald-700 rounded-lg hover:bg-emerald-200 transition-colors flex items-center gap-2 text-sm font-medium" title="Unduh Excel">
            <FileSpreadsheet size={16} /> <span className="hidden sm:inline">Excel</span>
          </button>
          <button onClick={() => exportToPDF(filteredAssets)} className="p-2 bg-red-100 text-red-700 rounded-lg hover:bg-red-200 transition-colors flex items-center gap-2 text-sm font-medium" title="Unduh Data PDF">
            <Download size={16} /> <span className="hidden sm:inline">PDF</span>
          </button>
          <button onClick={() => setShowDocxModal(true)} className="p-2 bg-blue-100 text-blue-700 rounded-lg hover:bg-blue-200 transition-colors flex items-center gap-2 text-sm font-medium" title="Unduh Laporan Resmi Docx">
            <FileText size={16} /> <span className="hidden sm:inline">Laporan Docx</span>
          </button>
        </div>
      </div>

      {/* Filter and Search Bar */}
      <div className="p-4 sm:p-6 border-b border-slate-100 bg-white grid grid-cols-1 md:grid-cols-12 gap-4 items-end">
        <div className="md:col-span-5 space-y-2">
          <label className="text-xs font-semibold text-slate-500 uppercase tracking-wider block">Cari Barang</label>
          <div className="relative">
            <Search size={18} className="absolute left-3 top-1/2 -translate-y-1/2 text-slate-400" />
            <input
              type="text"
              placeholder="Cari nama, jenis, kategori, lokasi..."
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              className="w-full pl-10 pr-4 py-2 border border-slate-200 rounded-lg text-slate-700 text-sm focus:outline-none focus:ring-2 focus:ring-emerald-500 focus:border-transparent transition-all"
            />
          </div>
        </div>

        <div className="md:col-span-4 space-y-2">
          <label className="text-xs font-semibold text-slate-500 uppercase tracking-wider block">Filter Tanggal Pengimputan</label>
          <div className="flex gap-2">
            <div className="relative flex-1">
              <Calendar size={18} className="absolute left-3 top-1/2 -translate-y-1/2 text-slate-400" />
              <input
                type="date"
                value={filterDate}
                onChange={(e) => setFilterDate(e.target.value)}
                className="w-full pl-10 pr-3 py-2 border border-slate-200 rounded-lg text-slate-700 text-sm focus:outline-none focus:ring-2 focus:ring-emerald-500 focus:border-transparent transition-all"
              />
            </div>
            <button
              onClick={handleSetToday}
              className="px-3 py-2 bg-slate-100 hover:bg-slate-200 text-slate-700 rounded-lg text-xs font-medium transition-colors flex items-center gap-1.5 whitespace-nowrap"
              title="Set Tanggal Hari Ini"
            >
              <Calendar size={14} className="text-emerald-600" />
              Hari Ini
            </button>
          </div>
        </div>

        <div className="md:col-span-3 flex gap-2">
          {(filterDate || searchQuery) ? (
            <button
              onClick={handleResetFilter}
              className="flex-1 py-2 border border-slate-200 hover:border-slate-300 hover:bg-slate-50 text-slate-600 rounded-lg text-sm font-medium transition-all flex items-center justify-center gap-2"
            >
              <RotateCcw size={16} />
              Reset
            </button>
          ) : (
            <div className="flex-1" />
          )}
          <div className="text-right flex-1 flex flex-col justify-center items-end h-9">
            <span className="text-xs text-slate-400">Total data:</span>
            <span className="text-sm font-bold text-slate-700">{filteredAssets.length} / {assets.length}</span>
          </div>
        </div>
      </div>
      
      <div className="overflow-x-auto">
        <table className="w-full text-left border-collapse min-w-[1000px]">
          <thead>
            <tr className="bg-slate-100 text-slate-700 text-sm border-b border-slate-200">
              <th rowSpan={2} className="p-3 font-semibold text-center border border-slate-200">No.</th>
              <th rowSpan={2} className="p-3 font-semibold border border-slate-200">Gambar</th>
              <th rowSpan={2} className="p-3 font-semibold border border-slate-200">Nama Barang</th>
              <th rowSpan={2} className="p-3 font-semibold border border-slate-200">Kategori</th>
              <th rowSpan={2} className="p-3 font-semibold border border-slate-200">Jenis</th>
              <th rowSpan={2} className="p-3 font-semibold text-center border border-slate-200">Jumlah</th>
              <th colSpan={3} className="p-2 font-semibold text-center border border-slate-200 bg-slate-50">Kondisi</th>
              <th rowSpan={2} className="p-3 font-semibold border border-slate-200">Sumber Dana</th>
              <th rowSpan={2} className="p-3 font-semibold border border-slate-200">Lokasi</th>
              <th rowSpan={2} className="p-3 font-semibold border border-slate-200">Alokasi</th>
              <th rowSpan={2} className="p-3 font-semibold border border-slate-200">Tanggal</th>
              <th rowSpan={2} className="p-3 font-semibold text-center border border-slate-200">Aksi</th>
            </tr>
            <tr className="bg-slate-50 text-slate-600 text-xs border-b border-slate-200">
              <th className="p-2 font-medium text-center border border-slate-200">Baik</th>
              <th className="p-2 font-medium text-center border border-slate-200">Rusak Ringan</th>
              <th className="p-2 font-medium text-center border border-slate-200">Rusak Berat</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-slate-100">
            {filteredAssets.length === 0 ? (
              <tr>
                <td colSpan={14} className="p-8 text-center text-slate-500">
                  <div className="flex flex-col items-center justify-center gap-2">
                    <Search className="text-slate-300" size={32} />
                    <span className="font-medium text-slate-700">Tidak ada data yang cocok dengan pencarian</span>
                    <p className="text-xs text-slate-400">Silakan sesuaikan kata kunci atau bersihkan filter tanggal.</p>
                    <button 
                      onClick={handleResetFilter}
                      className="mt-2 px-3 py-1 bg-slate-100 hover:bg-slate-200 text-slate-600 rounded-lg text-xs font-medium transition-colors"
                    >
                      Bersihkan Filter
                    </button>
                  </div>
                </td>
              </tr>
            ) : (
              filteredAssets.map((asset, index) => (
                <tr key={asset.id} className="hover:bg-slate-50/50 transition-colors">
                  <td className="p-3 text-center text-slate-500 font-medium align-middle border-r border-slate-100">{index + 1}</td>
                  <td className="p-3 align-middle">
                    {asset.gambar ? (
                      <img 
                        src={asset.gambar} 
                        alt={asset.namaBarang} 
                        className="w-12 h-12 object-cover rounded-md cursor-pointer border border-slate-200"
                        onClick={() => setSelectedImage(asset.gambar)}
                      />
                    ) : (
                      <div className="w-12 h-12 bg-slate-100 rounded-md flex items-center justify-center text-slate-400">
                        <ImageIcon size={20} />
                      </div>
                    )}
                  </td>
                  <td className="p-3 font-medium text-slate-800 align-middle">{asset.namaBarang}</td>
                  <td className="p-3 text-slate-600 align-middle">{asset.kategoriBarang}</td>
                  <td className="p-3 text-slate-600 align-middle">{asset.jenisBarang}</td>
                  <td className="p-3 text-slate-600 align-middle text-center font-medium">{asset.jumlahBarang}</td>
                  <td className="p-3 text-center align-middle border-x border-slate-100">
                    <span className={`inline-block px-2 py-0.5 rounded text-xs font-semibold ${asset.kondisiBaik > 0 ? 'bg-emerald-100 text-emerald-800' : 'text-slate-400'}`}>
                      {asset.kondisiBaik}
                    </span>
                  </td>
                  <td className="p-3 text-center align-middle border-r border-slate-100">
                    <span className={`inline-block px-2 py-0.5 rounded text-xs font-semibold ${asset.kondisiRusakRingan > 0 ? 'bg-amber-100 text-amber-800' : 'text-slate-400'}`}>
                      {asset.kondisiRusakRingan}
                    </span>
                  </td>
                  <td className="p-3 text-center align-middle border-r border-slate-100">
                    <span className={`inline-block px-2 py-0.5 rounded text-xs font-semibold ${asset.kondisiRusakBerat > 0 ? 'bg-red-100 text-red-800' : 'text-slate-400'}`}>
                      {asset.kondisiRusakBerat}
                    </span>
                  </td>
                  <td className="p-3 text-slate-600 align-middle">{asset.sumberDana || '-'}</td>
                  <td className="p-3 text-slate-600 align-middle">{asset.lokasiPenyimpanan || '-'}</td>
                  <td className="p-3 text-slate-600 align-middle">{asset.alokasiPenggunaan || '-'}</td>
                  <td className="p-3 text-slate-600 align-middle whitespace-nowrap">{asset.tanggal}</td>
                  <td className="p-3 align-middle text-center">
                    <div className="flex justify-center gap-1">
                      <button onClick={() => onEdit(asset)} className="p-2 text-slate-400 hover:text-blue-600 hover:bg-blue-50 rounded-lg transition-colors" title="Edit">
                        <Edit size={18} />
                      </button>
                      <button onClick={() => setDeletingId(asset.id)} className="p-2 text-slate-400 hover:text-red-600 hover:bg-red-50 rounded-lg transition-colors" title="Hapus">
                        <Trash2 size={18} />
                      </button>
                    </div>
                  </td>
                </tr>
              ))
            )}
          </tbody>
        </table>
      </div>

      {/* Image Modal */}
      {selectedImage && (
        <div className="fixed inset-0 z-50 bg-black/80 flex items-center justify-center p-4" onClick={() => setSelectedImage(null)}>
          <div className="relative max-w-3xl w-full h-auto max-h-[90vh] flex flex-col items-center" onClick={(e) => e.stopPropagation()}>
             <img src={selectedImage} alt="Preview Zoom" className="w-full h-auto max-h-[80vh] object-contain rounded-lg shadow-2xl" />
             <button onClick={() => setSelectedImage(null)} className="mt-4 px-6 py-2 bg-white text-slate-800 rounded-full font-medium hover:bg-slate-100">Tutup</button>
          </div>
        </div>
      )}

      {/* Delete Confirmation Modal */}
      {deletingId && (
        <div className="fixed inset-0 z-50 bg-black/50 flex items-center justify-center p-4">
          <div className="bg-white rounded-xl p-6 max-w-sm w-full shadow-xl">
            <h3 className="text-lg font-bold text-slate-800 mb-2">Konfirmasi Hapus</h3>
            <p className="text-slate-600 mb-6">Yakin ingin menghapus aset ini? Data tidak dapat dikembalikan.</p>
            <div className="flex gap-3 justify-end">
              <button onClick={() => setDeletingId(null)} className="px-4 py-2 border border-slate-300 rounded-lg text-slate-700 hover:bg-slate-50 font-medium">Batal</button>
              <button onClick={() => { onDelete(deletingId); setDeletingId(null); }} className="px-4 py-2 bg-red-600 text-white rounded-lg hover:bg-red-700 font-medium">Hapus</button>
            </div>
          </div>
        </div>
      )}

      {/* Official DOCX Report Settings Modal */}
      {showDocxModal && (
        <DocxReportModal
          assetCount={filteredAssets.length}
          onClose={() => setShowDocxModal(false)}
          onDownload={async (options: OfficialReportOptions) => {
            await exportToDocx(filteredAssets, options);
          }}
        />
      )}
    </div>
  );
}
