import { useState, useEffect, useCallback, useRef } from 'react';
import {
  PackageSearch,
  PlusSquare,
  History,
  Home,
  Wifi,
  WifiOff,
  Maximize2,
  Minimize2,
  ClipboardCheck,
  Package,
  Cloud,
  LogOut,
  UploadCloud,
  CheckCircle2,
  X,
  RefreshCw,
  BookOpenCheck,
  Users,
  ChevronLeft,
  ChevronRight,
} from 'lucide-react';
import { motion } from 'motion/react';
import AddAssetForm from './AddAssetForm';
import AssetHistory from './AssetHistory';
import AttendanceManager from './AttendanceManager';
import AssessmentManager from './AssessmentManager';
import StudentDataManager from './StudentDataManager';
import { AlkhairaatLogo, KemenagLogo } from './MadrasahLogoPair';
import PWAInstallButton from './PWAInstallButton';
import RunningText from './RunningText';
import { Asset, Student } from '../types';
import { useAuth } from '../context/AuthContext';
import { useAppUpdate } from '../context/UpdateContext';
import { normalizeClassStartNumbers } from '../lib/attendanceExcel';
import {
  addStudent,
  appendLocalStudents,
  clearPendingOfflineSync,
  deleteAsset,
  deleteStudent,
  getAssets,
  getLastCloudUid,
  getStudents,
  hasPendingOfflineSync,
  markPendingOfflineSync,
  saveAsset,
  saveStudents,
  setLastCloudUid,
  updateAsset,
  updateStudent,
} from '../lib/storage';
import {
  addCloudStudent,
  addCloudStudents,
  deleteCloudAsset,
  deleteCloudStudent,
  getLocalDataSummary,
  LocalDataSummary,
  migrateLocalDataToCloud,
  replaceCloudStudents,
  saveCloudAsset,
  subscribeCloudAssets,
  subscribeCloudStudents,
  updateCloudStudent,
  updateCloudStudentNumbersBatch,
} from '../lib/cloudStorage';

interface Props {
  isOfflineMode?: boolean;
  onBackToHome: () => void;
}

type MainMenuKey = 'inventaris' | 'siswa' | 'absensi' | 'penilaian';

const MAIN_MENU_ORDER: Array<{ key: MainMenuKey; label: string }> = [
  { key: 'inventaris', label: 'Inventaris' },
  { key: 'siswa', label: 'Data Siswa' },
  { key: 'absensi', label: 'Absensi Siswa (Kelas IX)' },
  { key: 'penilaian', label: 'Penilaian Harian' },
];

export default function MainScreen({ isOfflineMode = false, onBackToHome }: Props) {
  const { user, authReady, authError, clearAuthMessages, logout } = useAuth();
  const { updateAvailable, isChecking, isUpdating, checkForUpdates, applyUpdate } = useAppUpdate();
  const [activeMenu, setActiveMenu] = useState<MainMenuKey>('inventaris');
  const [activeTab, setActiveTab] = useState<'add' | 'history'>('history');
  const [assets, setAssets] = useState<Asset[]>([]);
  const [students, setStudents] = useState<Student[]>([]);
  const [editingAsset, setEditingAsset] = useState<Asset | null>(null);
  const [logoExists, setLogoExists] = useState(true);
  const [isOnline, setIsOnline] = useState(navigator.onLine);
  const [isFullscreen, setIsFullscreen] = useState(!!document.fullscreenElement);

  const [localSummary, setLocalSummary] = useState<LocalDataSummary | null>(null);
  const [showMigrationBanner, setShowMigrationBanner] = useState(false);
  const [isMigrating, setIsMigrating] = useState(false);
  const [migrationSuccessMsg, setMigrationSuccessMsg] = useState<string | null>(null);

  const loadLocalAssets = useCallback(async () => {
    const [data, localStudents] = await Promise.all([getAssets(), getStudents()]);
    setAssets(data);
    setStudents(localStudents);
  }, []);

  const reloadLocalStudents = useCallback(async () => {
    const localStudents = await getStudents();
    setStudents(localStudents);
  }, []);

  useEffect(() => {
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

  // Preload local/mirrored assets & students immediately so offline launch never starts empty
  useEffect(() => {
    void loadLocalAssets();
  }, [loadLocalAssets]);

  const isNormalizingCloudNumbersRef = useRef(false);

  // Subscribe to cloud assets & students when signed in & verified
  useEffect(() => {
    if (!authReady) return;

    if (!user || !user.emailVerified) {
      setShowMigrationBanner(false);
      void loadLocalAssets();
      return;
    }

    const unsubscribeAssets = subscribeCloudAssets(user.uid, (cloudAssets) => {
      setAssets(cloudAssets);
    });
    const unsubscribeStudents = subscribeCloudStudents(user.uid, (cloudStudents) => {
      const { normalized, changed } = normalizeClassStartNumbers(cloudStudents);
      setStudents(normalized);
      if (changed.length > 0 && !isNormalizingCloudNumbersRef.current) {
        isNormalizingCloudNumbersRef.current = true;
        void updateCloudStudentNumbersBatch(user.uid, changed).finally(() => {
          isNormalizingCloudNumbersRef.current = false;
        });
      }
    });

    const migratedFlagKey = `sim_migrated_${user.uid}`;
    const lastUid = getLastCloudUid();
    const shouldCheckMigration =
      hasPendingOfflineSync() ||
      (!localStorage.getItem(migratedFlagKey) && (!lastUid || lastUid !== user.uid));

    if (shouldCheckMigration) {
      void getLocalDataSummary().then((summary) => {
        const totalLocal =
          summary.assetCount +
          summary.studentCount +
          summary.attendanceDaysCount +
          summary.assessmentCount;
        if (totalLocal > 0) {
          setLocalSummary(summary);
          setShowMigrationBanner(true);
        }
      });
    }

    return () => {
      unsubscribeAssets();
      unsubscribeStudents();
    };
  }, [authReady, user, loadLocalAssets]);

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

  const handleSave = async (asset: Asset) => {
    if (user && user.emailVerified) {
      await saveCloudAsset(user.uid, asset);
    } else {
      if (editingAsset) {
        await updateAsset(asset);
      } else {
        await saveAsset(asset);
      }
      markPendingOfflineSync();
      await loadLocalAssets();
    }
    setEditingAsset(null);
    setActiveTab('history');
  };

  const handleEdit = (asset: Asset) => {
    setEditingAsset(asset);
    setActiveTab('add');
  };

  const handleDelete = async (id: string) => {
    if (user && user.emailVerified) {
      await deleteCloudAsset(user.uid, id);
    } else {
      await deleteAsset(id);
      markPendingOfflineSync();
      await loadLocalAssets();
    }
  };

  const handleMigrateLocalToCloud = async () => {
    if (!user) return;
    setIsMigrating(true);
    try {
      const migrated = await migrateLocalDataToCloud(user.uid);
      localStorage.setItem(`sim_migrated_${user.uid}`, '1');
      clearPendingOfflineSync();
      setLastCloudUid(user.uid);
      setShowMigrationBanner(false);
      setMigrationSuccessMsg(
        `Berhasil menyinkronkan ${migrated.assetCount} aset, ${migrated.studentCount} siswa, ${migrated.attendanceDaysCount} hari absensi, dan ${migrated.assessmentCount} mapel penilaian ke Cloud!`
      );
    } finally {
      setIsMigrating(false);
    }
  };

  const handleDismissMigration = () => {
    if (user) {
      localStorage.setItem(`sim_migrated_${user.uid}`, '1');
      setLastCloudUid(user.uid);
    }
    clearPendingOfflineSync();
    setShowMigrationBanner(false);
  };

  const currentMenuIndex = MAIN_MENU_ORDER.findIndex((m) => m.key === activeMenu);
  const prevMenu = currentMenuIndex > 0 ? MAIN_MENU_ORDER[currentMenuIndex - 1] : null;
  const nextMenu =
    currentMenuIndex < MAIN_MENU_ORDER.length - 1 ? MAIN_MENU_ORDER[currentMenuIndex + 1] : null;

  const navigateToMenu = (menu: MainMenuKey, scrollTop = false) => {
    setActiveMenu(menu);
    if (scrollTop) {
      window.scrollTo({ top: 0, behavior: 'smooth' });
    }
  };

  return (
    <div className="min-h-screen w-full flex flex-col bg-gradient-to-b from-green-50 via-slate-50 to-slate-50">
      <header className="bg-gradient-to-r from-green-800 via-emerald-700 to-green-900 text-white shadow-lg sticky top-0 z-20">
        {/* Running Text selalu aktif dan menempel di bagian atas halaman kerja */}
        <div className="w-full bg-gradient-to-br from-white/95 via-emerald-100/90 to-emerald-500/80 text-green-950 py-2 sm:py-2.5 border-b border-emerald-500/40 shadow-sm overflow-hidden relative flex items-center select-none cursor-default">
          <RunningText
            text="MTs Al-Khairaat Bunyu"
            textClassName="font-black text-lg sm:text-2xl lg:text-[26px] tracking-widest leading-none text-green-950 drop-shadow-[0_1px_1px_rgba(255,255,255,0.9)]"
          />
        </div>

        <div className="w-full px-3 sm:px-6 lg:px-8 py-2.5 sm:py-3 grid grid-cols-[auto_1fr_auto] items-center gap-3 sm:gap-5">
          <div className="logo-3d-stage flex items-center justify-start">
            <KemenagLogo size="sm" />
          </div>

          <div className="min-w-0 flex flex-col items-center justify-center text-center px-1">
            <h1 className="text-sm sm:text-lg lg:text-xl font-black tracking-wide leading-tight text-white text-3d-animated max-w-full truncate">
              Sistem Informasi Madrasah
            </h1>
            <div className="flex items-center justify-center gap-1.5 flex-wrap mt-1">
              {isOnline ? (
                <span className="inline-flex items-center gap-1 px-2 py-0.5 text-[10px] font-semibold rounded-full bg-green-900/40 text-green-100 border border-green-700/50">
                  <Wifi size={10} className="text-green-300" />
                  <span>Online</span>
                </span>
              ) : (
                <span className="inline-flex items-center gap-1 px-2 py-0.5 text-[10px] font-semibold rounded-full bg-amber-500/35 text-amber-100 border border-amber-400/50 animate-pulse">
                  <WifiOff size={10} />
                  <span>Offline</span>
                </span>
              )}

              {user && user.emailVerified ? (
                <span
                  className="inline-flex items-center gap-1 px-2 py-0.5 text-[10px] font-semibold rounded-full bg-emerald-950/60 text-emerald-100 border border-emerald-400/40 max-w-[160px] sm:max-w-xs"
                  title={`Akun aktif: ${user.displayName || 'Pengguna Madrasah'}`}
                >
                  <Cloud size={10} className="text-emerald-300 shrink-0" />
                  <span className="truncate">
                    {user.displayName || 'Pengguna Madrasah'}
                  </span>
                </span>
              ) : (
                <span className="inline-flex items-center gap-1 px-2 py-0.5 text-[10px] font-semibold rounded-full bg-amber-950/60 text-amber-200 border border-amber-400/40">
                  <span>Data Perangkat</span>
                </span>
              )}
            </div>
          </div>

          <div className="logo-3d-stage flex items-center justify-end">
            {logoExists ? (
              <AlkhairaatLogo size="sm" onError={() => setLogoExists(false)} />
            ) : (
              <div className="w-10 h-10 sm:w-12 sm:h-12 flex items-center justify-center">
                <PackageSearch size={24} className="text-green-200 animate-bounce shrink-0" />
              </div>
            )}
          </div>
        </div>

        <div className="w-full px-3 sm:px-6 lg:px-8 py-1.5 border-t border-emerald-500/25 bg-emerald-950/25 flex items-center justify-center sm:justify-end gap-1.5 flex-wrap">
            <PWAInstallButton variant="header" />

            {user && user.emailVerified ? (
              <button
                type="button"
                onClick={() => void logout()}
                className="flex items-center gap-1 px-2.5 py-1.5 bg-red-600/90 hover:bg-red-700 text-white rounded-lg text-xs font-bold border border-red-400/40 transition-all shadow-sm"
                title="Keluar akun"
              >
                <LogOut size={13} />
                <span>Keluar</span>
              </button>
            ) : isOfflineMode ? (
              <button
                type="button"
                onClick={onBackToHome}
                className="flex items-center gap-1 px-2.5 py-1.5 bg-amber-400 hover:bg-amber-300 text-green-950 rounded-lg text-xs font-bold border border-yellow-300 transition-all shadow-sm"
                title="Kembali ke halaman login untuk sinkronisasi Cloud"
              >
                <Cloud size={13} />
                <span>Login Cloud</span>
              </button>
            ) : null}

            <button
              type="button"
              disabled={isChecking || isUpdating}
              onClick={() => (updateAvailable ? void applyUpdate() : void checkForUpdates(true))}
              className={`relative flex items-center gap-1 px-2.5 py-1.5 rounded-lg text-xs font-bold border transition-all shadow-sm ${
                updateAvailable
                  ? 'bg-amber-400 hover:bg-amber-300 text-green-950 border-yellow-300'
                  : 'bg-green-900/60 hover:bg-green-900/80 text-white border-green-700/30'
              }`}
            >
              <RefreshCw
                size={13}
                className={isChecking || isUpdating ? 'animate-spin' : ''}
              />
              <span>
                {isUpdating
                  ? 'Update...'
                  : updateAvailable
                  ? 'Update'
                  : isChecking
                  ? 'Cek...'
                  : 'Cek Update'}
              </span>
              {updateAvailable && (
                <span className="absolute -top-1 -right-1 w-2.5 h-2.5 rounded-full bg-red-500 ring-2 ring-emerald-800 animate-pulse" />
              )}
            </button>

            <button
              onClick={toggleFullscreen}
              className="flex items-center gap-1 px-2.5 py-1.5 bg-green-900/60 hover:bg-green-900/80 rounded-lg text-xs font-bold border border-green-700/30 transition-all shadow-sm"
              title={isFullscreen ? 'Keluar Layar Penuh' : 'Mode Layar Penuh'}
            >
              {isFullscreen ? <Minimize2 size={14} /> : <Maximize2 size={14} />}
              <span className="hidden xs:inline">{isFullscreen ? 'Normal' : 'Fullscreen'}</span>
            </button>

            <button
              onClick={onBackToHome}
              className="flex items-center gap-1 px-2.5 py-1.5 bg-green-900/60 hover:bg-green-900/80 rounded-lg text-xs font-bold border border-green-700/30 transition-all shadow-sm"
            >
              <Home size={14} />
              <span>Beranda</span>
            </button>
        </div>
      </header>

      <main className="w-full flex-1 px-4 sm:px-6 lg:px-8 py-6 flex flex-col">
        {authError && (
          <div className="mb-4 p-3.5 rounded-xl bg-red-50 border border-red-200 text-red-800 text-sm flex items-center justify-between gap-3">
            <span>{authError}</span>
            <button type="button" onClick={clearAuthMessages} className="p-1 hover:bg-red-100 rounded">
              <X size={16} />
            </button>
          </div>
        )}

        {showMigrationBanner && localSummary && user && (
          <div className="mb-4 p-4 rounded-xl bg-emerald-50 border border-emerald-200 flex flex-col sm:flex-row items-start sm:items-center justify-between gap-3">
            <div className="flex items-start gap-3">
              <UploadCloud size={22} className="text-emerald-700 shrink-0 mt-0.5" />
              <div className="text-sm text-emerald-950">
                <p className="font-bold">Data Lokal Ditemukan di Perangkat Ini</p>
                <p className="text-emerald-800 mt-0.5">
                  Terdapat {localSummary.assetCount} aset, {localSummary.studentCount} siswa,{' '}
                  {localSummary.attendanceDaysCount} hari absensi, dan {localSummary.assessmentCount}{' '}
                  mata pelajaran yang sebelumnya tersimpan offline. Unggah ke akun Cloud agar tampil
                  di komputer &amp; HP lainnya?
                </p>
              </div>
            </div>
            <div className="flex items-center gap-2 shrink-0 self-end sm:self-center">
              <button
                type="button"
                onClick={handleDismissMigration}
                className="px-3 py-2 text-xs font-semibold text-emerald-800 hover:bg-emerald-100 rounded-lg transition-colors"
              >
                Lewati
              </button>
              <button
                type="button"
                disabled={isMigrating}
                onClick={handleMigrateLocalToCloud}
                className="px-4 py-2 bg-emerald-700 hover:bg-emerald-800 disabled:opacity-60 text-white text-xs font-bold rounded-lg transition-colors flex items-center gap-1.5 shadow-sm"
              >
                <UploadCloud size={15} />
                <span>{isMigrating ? 'Mengunggah...' : 'Sinkronkan ke Cloud'}</span>
              </button>
            </div>
          </div>
        )}

        {migrationSuccessMsg && (
          <div className="mb-4 p-3.5 rounded-xl bg-emerald-700 text-white text-sm flex items-center justify-between gap-3 shadow-sm">
            <div className="flex items-center gap-2">
              <CheckCircle2 size={18} className="text-emerald-200 shrink-0" />
              <span>{migrationSuccessMsg}</span>
            </div>
            <button
              type="button"
              onClick={() => setMigrationSuccessMsg(null)}
              className="p-1 hover:bg-emerald-600 rounded"
            >
              <X size={16} />
            </button>
          </div>
        )}

        {/* Main Menu Switcher: Inventaris, Data Siswa, Absensi Siswa, Penilaian Harian */}
        <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-3 mb-6 pb-4 border-b border-slate-200">
          <div className="flex flex-wrap items-center gap-2.5 sm:gap-3">
            <button
              type="button"
              onClick={() => setActiveMenu('inventaris')}
              className={`flex-1 sm:flex-none flex items-center justify-center gap-2 px-4 sm:px-5 py-2.5 rounded-xl font-bold text-sm transition-all whitespace-nowrap ${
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
              onClick={() => setActiveMenu('siswa')}
              className={`flex-1 sm:flex-none flex items-center justify-center gap-2 px-4 sm:px-5 py-2.5 rounded-xl font-bold text-sm transition-all whitespace-nowrap ${
                activeMenu === 'siswa'
                  ? 'bg-gradient-to-r from-green-800 to-emerald-700 text-white shadow-md shadow-green-900/20'
                  : 'bg-white text-slate-600 border border-slate-200 hover:bg-slate-50'
              }`}
            >
              <Users size={18} />
              <span>Data Siswa ({students.length})</span>
            </button>

            <button
              type="button"
              onClick={() => setActiveMenu('absensi')}
              className={`flex-1 sm:flex-none flex items-center justify-center gap-2 px-4 sm:px-5 py-2.5 rounded-xl font-bold text-sm transition-all whitespace-nowrap ${
                activeMenu === 'absensi'
                  ? 'bg-gradient-to-r from-green-800 to-emerald-700 text-white shadow-md shadow-green-900/20'
                  : 'bg-white text-slate-600 border border-slate-200 hover:bg-slate-50'
              }`}
            >
              <ClipboardCheck size={18} />
              <span>Absensi Siswa (Kelas IX)</span>
            </button>

            <button
              type="button"
              onClick={() => setActiveMenu('penilaian')}
              className={`flex-1 sm:flex-none flex items-center justify-center gap-2 px-4 sm:px-5 py-2.5 rounded-xl font-bold text-sm transition-all whitespace-nowrap ${
                activeMenu === 'penilaian'
                  ? 'bg-gradient-to-r from-green-800 to-emerald-700 text-white shadow-md shadow-green-900/20'
                  : 'bg-white text-slate-600 border border-slate-200 hover:bg-slate-50'
              }`}
            >
              <BookOpenCheck size={18} />
              <span>Penilaian Harian</span>
            </button>
          </div>

          <div className="flex items-center justify-end gap-2 shrink-0">
            <button
              type="button"
              disabled={!prevMenu}
              onClick={() => prevMenu && navigateToMenu(prevMenu.key)}
              className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl text-xs sm:text-sm font-bold bg-white text-slate-700 border border-slate-200 hover:bg-emerald-50 hover:text-emerald-800 hover:border-emerald-300 disabled:opacity-40 disabled:cursor-not-allowed transition-all shadow-xs"
              title={prevMenu ? `Back ke ${prevMenu.label}` : 'Sudah di menu pertama'}
            >
              <ChevronLeft size={16} />
              <span>Back</span>
            </button>
            <button
              type="button"
              disabled={!nextMenu}
              onClick={() => nextMenu && navigateToMenu(nextMenu.key)}
              className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl text-xs sm:text-sm font-bold bg-emerald-700 text-white border border-emerald-700 hover:bg-emerald-800 disabled:opacity-40 disabled:cursor-not-allowed transition-all shadow-xs"
              title={nextMenu ? `Next ke ${nextMenu.label}` : 'Sudah di menu terakhir'}
            >
              <span>Next</span>
              <ChevronRight size={16} />
            </button>
          </div>
        </div>

        {activeMenu === 'inventaris' ? (
          <>
            <div className="flex flex-wrap items-center justify-between gap-3 mb-6">
              <div className="flex flex-1 sm:flex-none gap-3 sm:gap-4">
                <button
                  type="button"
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
                  type="button"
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

              <div className="flex items-center gap-1.5">
                <button
                  type="button"
                  disabled={activeTab === 'add'}
                  onClick={() => { setActiveTab('add'); setEditingAsset(null); }}
                  className="inline-flex items-center gap-1 px-3 py-2 rounded-lg text-xs font-semibold bg-white text-slate-700 border border-slate-200 hover:bg-slate-50 hover:text-emerald-700 disabled:opacity-40 disabled:cursor-not-allowed transition-colors"
                  title="Back ke Tambah Aset"
                >
                  <ChevronLeft size={15} />
                  <span>Back</span>
                </button>
                <button
                  type="button"
                  disabled={activeTab === 'history'}
                  onClick={() => setActiveTab('history')}
                  className="inline-flex items-center gap-1 px-3 py-2 rounded-lg text-xs font-semibold bg-white text-slate-700 border border-slate-200 hover:bg-slate-50 hover:text-emerald-700 disabled:opacity-40 disabled:cursor-not-allowed transition-colors"
                  title="Next ke Riwayat Aset"
                >
                  <span>Next</span>
                  <ChevronRight size={15} />
                </button>
              </div>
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
        ) : activeMenu === 'siswa' ? (
          <div className="w-full flex-1">
            <StudentDataManager
              students={students}
              onAppendStudents={async (newList) => {
                if (user && user.emailVerified) {
                  await addCloudStudents(user.uid, newList);
                } else {
                  await appendLocalStudents(newList);
                  markPendingOfflineSync();
                  await reloadLocalStudents();
                }
              }}
              onReplaceStudents={async (list) => {
                if (user && user.emailVerified) {
                  await replaceCloudStudents(user.uid, list);
                } else {
                  await saveStudents(list);
                  markPendingOfflineSync();
                  await reloadLocalStudents();
                }
              }}
              onAddStudent={async (student) => {
                if (user && user.emailVerified) {
                  await addCloudStudent(user.uid, student);
                } else {
                  await addStudent(student);
                  markPendingOfflineSync();
                  await reloadLocalStudents();
                }
              }}
              onUpdateStudent={async (student) => {
                if (user && user.emailVerified) {
                  await updateCloudStudent(user.uid, student);
                } else {
                  await updateStudent(student);
                  markPendingOfflineSync();
                  await reloadLocalStudents();
                }
              }}
              onDeleteStudent={async (id) => {
                if (user && user.emailVerified) {
                  await deleteCloudStudent(user.uid, id);
                } else {
                  await deleteStudent(id);
                  markPendingOfflineSync();
                  await reloadLocalStudents();
                }
              }}
            />
          </div>
        ) : activeMenu === 'absensi' ? (
          <div className="w-full flex-1">
            <AttendanceManager
              students={students}
              onOpenStudentsMenu={() => setActiveMenu('siswa')}
            />
          </div>
        ) : (
          <div className="w-full flex-1">
            <AssessmentManager
              students={students}
              onOpenStudentsMenu={() => setActiveMenu('siswa')}
            />
          </div>
        )}

        {/* Bottom Menu Quick Navigation (Back & Next) */}
        <div className="mt-8 pt-4 border-t border-slate-200 flex items-center justify-between gap-3">
          <button
            type="button"
            disabled={!prevMenu}
            onClick={() => prevMenu && navigateToMenu(prevMenu.key, true)}
            className="inline-flex items-center gap-2 px-4 py-2.5 rounded-xl text-sm font-bold bg-white text-slate-700 border border-slate-200 hover:bg-emerald-50 hover:text-emerald-800 hover:border-emerald-300 disabled:opacity-40 disabled:cursor-not-allowed transition-all shadow-xs"
          >
            <ChevronLeft size={17} />
            <span>Back{prevMenu ? `: ${prevMenu.label}` : ''}</span>
          </button>

          <span className="hidden sm:inline text-xs font-semibold text-slate-500 tabular-nums">
            Menu {currentMenuIndex + 1} / {MAIN_MENU_ORDER.length}
          </span>

          <button
            type="button"
            disabled={!nextMenu}
            onClick={() => nextMenu && navigateToMenu(nextMenu.key, true)}
            className="inline-flex items-center gap-2 px-4 py-2.5 rounded-xl text-sm font-bold bg-emerald-700 text-white border border-emerald-700 hover:bg-emerald-800 disabled:opacity-40 disabled:cursor-not-allowed transition-all shadow-xs"
          >
            <span>Next{nextMenu ? `: ${nextMenu.label}` : ''}</span>
            <ChevronRight size={17} />
          </button>
        </div>
      </main>
    </div>
  );
}
