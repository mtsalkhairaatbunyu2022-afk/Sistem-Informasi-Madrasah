import { useState, useEffect } from 'react';
import { PackageSearch, PlusSquare, History, Home, Wifi, WifiOff, Maximize2, Minimize2, ClipboardCheck, Package } from 'lucide-react';
import { motion } from 'motion/react';
import AddAssetForm from './AddAssetForm';
import AssetHistory from './AssetHistory';
import AttendanceManager from './AttendanceManager';
import PWAInstallButton from './PWAInstallButton';
import { Asset } from '../types';
import { getAssets, saveAsset, updateAsset, deleteAsset } from '../lib/storage';

interface Props {
  onBackToHome: () => void;
}

export default function MainScreen({ onBackToHome }: Props) {
  const [activeMenu, setActiveMenu] = useState<'inventaris' | 'absensi'>('inventaris');
  const [activeTab, setActiveTab] = useState<'add' | 'history'>('history');
  const [assets, setAssets] = useState<Asset[]>([]);
  const [editingAsset, setEditingAsset] = useState<Asset | null>(null);
  const [logoExists, setLogoExists] = useState(true);
  const [isOnline, setIsOnline] = useState(navigator.onLine);
  const [isFullscreen, setIsFullscreen] = useState(!!document.fullscreenElement);

  useEffect(() => {
    loadAssets();

    const handleOnline = () => setIsOnline(true);
    const handleOffline = () => setIsOnline(false);
    const handleFullscreenChange = () => setIsFullscreen(!!document.fullscreenElement);

    window.addEventListener('online', handleOnline);
    window.addEventListener('offline', handleOffline);
    document.addEventListener('fullscreenchange', handleFullscreenChange);

    return () => {
      window.removeEventListener('online', handleOnline);
      window.removeEventListener('offline', handleOffline);
      document.removeEventListener('fullscreenchange', handleFullscreenChange);
    };
  }, []);

  const toggleFullscreen = async () => {
    try {
      if (!document.fullscreenElement) {
        await document.documentElement.requestFullscreen();
      } else {
        await document.exitFullscreen();
      }
    } catch {
      // Ignore if fullscreen is restricted by browser/iframe
    }
  };

  const loadAssets = async () => {
    const data = await getAssets();
    setAssets(data);
  };

  const handleSave = async (asset: Asset) => {
    if (editingAsset) {
      await updateAsset(asset);
    } else {
      await saveAsset(asset);
    }
    await loadAssets();
    setEditingAsset(null);
    setActiveTab('history');
  };

  const handleEdit = (asset: Asset) => {
    setEditingAsset(asset);
    setActiveTab('add');
  };

  const handleDelete = async (id: string) => {
    await deleteAsset(id);
    await loadAssets();
  };

  return (
    <div className="min-h-screen w-full flex flex-col bg-gradient-to-b from-green-50 via-slate-50 to-slate-50">
      {/* Running Text tepat di atas logo aplikasi pada dashboard */}
      <div className="bg-gradient-to-r from-green-900 via-emerald-800 to-green-900 text-white py-4 shadow-md border-b border-green-700/80 overflow-hidden relative flex items-center select-none cursor-default">
        <div className="animate-marquee-single font-black text-[30px] tracking-widest">
          <span className="text-slate-50 drop-shadow-md">MTs Al-Khairaat Bunyu</span>
        </div>
      </div>

      <header className="bg-gradient-to-r from-green-800 via-emerald-700 to-green-900 text-white shadow-lg sticky top-0 z-10">
        <div className="w-full px-4 sm:px-6 lg:px-8 h-16 flex items-center justify-between">
          <div className="flex items-center gap-3">
            {logoExists ? (
              <motion.div
                whileHover={{ scale: 1.06 }}
                className="h-12 w-12 rounded-xl bg-white shadow-md border border-emerald-400/60 overflow-hidden cursor-pointer shrink-0 p-0.5 flex items-center justify-center"
              >
                <img
                  src="/LOGO%20ALKHAIRAAT%20KEREN.png"
                  alt="Logo"
                  className="h-full w-full object-contain"
                  onError={() => setLogoExists(false)}
                />
              </motion.div>
            ) : (
              <PackageSearch size={24} className="text-green-200 animate-bounce" />
            )}
            <div className="flex flex-col sm:flex-row sm:items-center gap-1 sm:gap-3">
              <h1 className="text-base sm:text-xl font-extrabold tracking-tight leading-tight drop-shadow-sm">Sistem Informasi Madrasah</h1>
              {isOnline ? (
                <span className="inline-flex items-center gap-1 px-2 py-0.5 text-[10px] sm:text-xs font-semibold rounded-full bg-green-900/40 text-green-100 border border-green-700/50 w-fit">
                  <Wifi size={10} className="sm:size-3 text-green-300" />
                  <span>Online</span>
                </span>
              ) : (
                <span className="inline-flex items-center gap-1 px-2 py-0.5 text-[10px] sm:text-xs font-semibold rounded-full bg-amber-500/35 text-amber-100 border border-amber-400/50 w-fit animate-pulse">
                  <WifiOff size={10} className="sm:size-3" />
                  <span>Offline</span>
                </span>
              )}
            </div>
          </div>
          <div className="flex items-center gap-2">
            <PWAInstallButton variant="header" />
            <button
              onClick={toggleFullscreen}
              className="flex items-center gap-1.5 px-3 py-1.5 bg-green-900/60 hover:bg-green-900/80 rounded-lg text-sm font-bold border border-green-700/30 transition-all shadow-sm"
              title={isFullscreen ? 'Keluar Layar Penuh' : 'Mode Layar Penuh'}
            >
              {isFullscreen ? <Minimize2 size={16} /> : <Maximize2 size={16} />}
              <span className="hidden sm:inline">{isFullscreen ? 'Normal' : 'Layar Penuh'}</span>
            </button>
            <button 
              onClick={onBackToHome}
              className="flex items-center gap-2 px-3 py-1.5 bg-green-900/60 hover:bg-green-900/80 rounded-lg text-sm font-bold border border-green-700/30 transition-all shadow-sm"
            >
              <Home size={16} />
              <span>Beranda</span>
            </button>
          </div>
        </div>
      </header>

      <main className="w-full flex-1 px-4 sm:px-6 lg:px-8 py-6 flex flex-col">
        {/* Main Menu Switcher: Inventaris vs Absensi Siswa */}
        <div className="flex flex-wrap items-center gap-3 mb-6 pb-4 border-b border-slate-200">
          <button
            type="button"
            onClick={() => setActiveMenu('inventaris')}
            className={`flex-1 sm:flex-none flex items-center justify-center gap-2 px-5 py-2.5 rounded-xl font-bold text-sm transition-all whitespace-nowrap ${
              activeMenu === 'inventaris'
                ? 'bg-gradient-to-r from-green-800 to-emerald-700 text-white shadow-md shadow-green-900/20'
                : 'bg-white text-slate-600 border border-slate-200 hover:bg-slate-50'
            }`}
          >
            <Package size={18} />
            <span>Inventaris</span>
          </button>

          <button
            type="button"
            onClick={() => setActiveMenu('absensi')}
            className={`flex-1 sm:flex-none flex items-center justify-center gap-2 px-5 py-2.5 rounded-xl font-bold text-sm transition-all whitespace-nowrap ${
              activeMenu === 'absensi'
                ? 'bg-gradient-to-r from-green-800 to-emerald-700 text-white shadow-md shadow-green-900/20'
                : 'bg-white text-slate-600 border border-slate-200 hover:bg-slate-50'
            }`}
          >
            <ClipboardCheck size={18} />
            <span>Absensi Siswa</span>
          </button>
        </div>

        {activeMenu === 'inventaris' ? (
          <>
            <div className="flex gap-4 mb-6">
              <button
                onClick={() => { setActiveTab('add'); setEditingAsset(null); }}
                className={`flex-1 sm:flex-none flex items-center justify-center gap-2 px-6 py-3 rounded-xl font-bold transition-all ${
                  activeTab === 'add' 
                    ? 'bg-gradient-to-r from-green-800 to-emerald-700 text-white shadow-md shadow-green-900/20 ring-2 ring-green-700' 
                    : 'bg-white text-slate-600 border border-slate-200 hover:bg-slate-50'
                }`}
              >
                <PlusSquare size={20} />
                <span className="hidden sm:inline">{editingAsset ? 'Edit Aset' : 'Tambah Aset'}</span>
                <span className="sm:hidden">{editingAsset ? 'Edit' : 'Tambah'}</span>
              </button>
              
              <button
                onClick={() => setActiveTab('history')}
                className={`flex-1 sm:flex-none flex items-center justify-center gap-2 px-6 py-3 rounded-xl font-bold transition-all ${
                  activeTab === 'history' 
                    ? 'bg-gradient-to-r from-green-800 to-emerald-700 text-white shadow-md shadow-green-900/20 ring-2 ring-green-700' 
                    : 'bg-white text-slate-600 border border-slate-200 hover:bg-slate-50'
                }`}
              >
                <History size={20} />
                <span className="hidden sm:inline">Riwayat Aset</span>
                <span className="sm:hidden">Riwayat</span>
              </button>
            </div>

            <div className="w-full flex-1">
              {activeTab === 'add' ? (
                <AddAssetForm 
                  onSave={handleSave} 
                  initialData={editingAsset || undefined}
                  onCancel={editingAsset ? () => { setEditingAsset(null); setActiveTab('history'); } : undefined}
                />
              ) : (
                <AssetHistory 
                  assets={assets} 
                  onEdit={handleEdit} 
                  onDelete={handleDelete}
                />
              )}
            </div>
          </>
        ) : (
          <div className="w-full flex-1">
            <AttendanceManager />
          </div>
        )}
      </main>
    </div>
  );
}
