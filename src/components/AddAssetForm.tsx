import React, { useState, useRef, useEffect, useCallback } from 'react';
import { Camera, Image as ImageIcon, X, Save, SwitchCamera, Loader2 } from 'lucide-react';
import { Asset } from '../types';

const KATEGORI_OPTIONS = [
  'Aset Tetap',
  'Peralatan & Mesin',
  'Gedung & Bangunan',
  'Buku & Perpustakaan',
  'Alat Peraga / Media Pembelajaran',
  'Barang Habis Pakai',
  'Lainnya'
];

const SUMBER_DANA_OPTIONS = [
  'BOS',
  'BOSDA',
  'Komite Madrasah',
  'Yayasan',
  'Hibah / Donasi',
  'APBN / Pemerintah',
  'Lainnya'
];

const LOKASI_OPTIONS = [
  'Ruang Kepala Madrasah',
  'Ruang Guru',
  'Ruang Tata Usaha',
  'Kelas VII-A',
  'Kelas VII-B',
  'Kelas VIII-A',
  'Kelas VIII-B',
  'Kelas IX-A',
  'Kelas IX-B',
  'Laboratorium IPA',
  'Laboratorium Komputer',
  'Perpustakaan',
  'Masjid / Mushola',
  'UKS',
  'Ruang OSIS',
  'Gudang Utama',
  'Lainnya'
];

const ALOKASI_OPTIONS = [
  'Guru & Staf',
  'Siswa Kelas VII',
  'Siswa Kelas VIII',
  'Siswa Kelas IX',
  'Operasional KBM',
  'Kegiatan Ekstrakurikuler',
  'Administrasi Madrasah',
  'Kegiatan Keagamaan / Ibadah',
  'Umum / Tamu',
  'Lainnya'
];

const JENIS_OPTIONS = [
  'Elektronik / IT',
  'Mebel / Furniture',
  'Peralatan Olahraga',
  'Buku / Referensi',
  'Alat Tulis Kantor (ATK)',
  'Alat Laboratorium',
  'Alat Kebersihan',
  'Kendaraan / Transportasi',
  'Sarana Prasarana',
  'Lainnya'
];

interface Props {
  onSave: (asset: Asset) => void;
  initialData?: Asset;
  onCancel?: () => void;
}

export default function AddAssetForm({ onSave, initialData, onCancel }: Props) {
  const [formData, setFormData] = useState<Partial<Asset>>(() => {
    if (!initialData) {
      return {
        tanggal: new Date().toISOString().split('T')[0], // YYYY-MM-DD
        jumlahBarang: 0,
        kondisiBaik: 0,
        kondisiRusakRingan: 0,
        kondisiRusakBerat: 0,
        kategoriBarang: '',
        sumberDana: '',
        lokasiPenyimpanan: '',
        alokasiPenggunaan: '',
      };
    }

    // Parse alokasi for initial editing so custom options are supported with 'Lainnya' checkbox
    const alokasiList = initialData.alokasiPenggunaan ? initialData.alokasiPenggunaan.split(', ').filter(Boolean) : [];
    const hasCustom = alokasiList.some(item => !ALOKASI_OPTIONS.includes(item));
    
    let processedAlokasi = [...alokasiList];
    if (hasCustom) {
      processedAlokasi = alokasiList.map(item => ALOKASI_OPTIONS.includes(item) ? item : 'Lainnya');
      processedAlokasi = Array.from(new Set(processedAlokasi));
    }

    return {
      ...initialData,
      alokasiPenggunaan: processedAlokasi.join(', ')
    };
  });

  const [imagePreview, setImagePreview] = useState<string | null>(initialData?.gambar || null);
  const videoRef = useRef<HTMLVideoElement>(null);
  const cameraInputRef = useRef<HTMLInputElement>(null);
  const fileInputRef = useRef<HTMLInputElement>(null);
  const [isCameraOpen, setIsCameraOpen] = useState(false);
  const [isCameraStarting, setIsCameraStarting] = useState(false);
  const [isCameraReady, setIsCameraReady] = useState(false);
  const [cameraError, setCameraError] = useState<string | null>(null);
  const [facingMode, setFacingMode] = useState<'environment' | 'user'>('environment');
  const [streamTick, setStreamTick] = useState(0);
  const streamRef = useRef<MediaStream | null>(null);
  const [isProcessingImage, setIsProcessingImage] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [isAlokasiOpen, setIsAlokasiOpen] = useState(false);
  const alokasiRef = useRef<HTMLDivElement>(null);

  // States for dropdown selections
  const [kategoriSelect, setKategoriSelect] = useState(() => {
    if (!initialData?.kategoriBarang) return '';
    return KATEGORI_OPTIONS.includes(initialData.kategoriBarang) ? initialData.kategoriBarang : 'Lainnya';
  });
  const [kategoriCustom, setKategoriCustom] = useState(() => {
    if (!initialData?.kategoriBarang) return '';
    return KATEGORI_OPTIONS.includes(initialData.kategoriBarang) ? '' : initialData.kategoriBarang;
  });

  const [jenisSelect, setJenisSelect] = useState(() => {
    if (!initialData?.jenisBarang) return '';
    return JENIS_OPTIONS.includes(initialData.jenisBarang) ? initialData.jenisBarang : 'Lainnya';
  });
  const [jenisCustom, setJenisCustom] = useState(() => {
    if (!initialData?.jenisBarang) return '';
    return JENIS_OPTIONS.includes(initialData.jenisBarang) ? '' : initialData.jenisBarang;
  });

  const [sumberDanaSelect, setSumberDanaSelect] = useState(() => {
    if (!initialData?.sumberDana) return '';
    return SUMBER_DANA_OPTIONS.includes(initialData.sumberDana) ? initialData.sumberDana : 'Lainnya';
  });
  const [sumberDanaCustom, setSumberDanaCustom] = useState(() => {
    if (!initialData?.sumberDana) return '';
    return SUMBER_DANA_OPTIONS.includes(initialData.sumberDana) ? '' : initialData.sumberDana;
  });

  const [lokasiSelect, setLokasiSelect] = useState(() => {
    if (!initialData?.lokasiPenyimpanan) return '';
    return LOKASI_OPTIONS.includes(initialData.lokasiPenyimpanan) ? initialData.lokasiPenyimpanan : 'Lainnya';
  });
  const [lokasiCustom, setLokasiCustom] = useState(() => {
    if (!initialData?.lokasiPenyimpanan) return '';
    return LOKASI_OPTIONS.includes(initialData.lokasiPenyimpanan) ? '' : initialData.lokasiPenyimpanan;
  });

  const [alokasiCustom, setAlokasiCustom] = useState(() => {
    if (!initialData?.alokasiPenggunaan) return '';
    const list = initialData.alokasiPenggunaan.split(', ').filter(Boolean);
    const customItems = list.filter(item => !ALOKASI_OPTIONS.includes(item));
    return customItems.join(', ');
  });

  useEffect(() => {
    function handleClickOutside(event: MouseEvent) {
      if (alokasiRef.current && !alokasiRef.current.contains(event.target as Node)) {
        setIsAlokasiOpen(false);
      }
    }
    document.addEventListener('mousedown', handleClickOutside);
    return () => document.removeEventListener('mousedown', handleClickOutside);
  }, []);

  const selectedAlokasi = formData.alokasiPenggunaan
    ? formData.alokasiPenggunaan.split(', ').filter(Boolean)
    : [];

  const handleToggleAlokasi = (option: string) => {
    let nextAlokasi: string[];
    if (selectedAlokasi.includes(option)) {
      nextAlokasi = selectedAlokasi.filter(item => item !== option);
    } else {
      nextAlokasi = [...selectedAlokasi, option];
    }
    setFormData({ ...formData, alokasiPenggunaan: nextAlokasi.join(', ') });
  };

  const getAlokasiOptions = () => {
    const options = [...ALOKASI_OPTIONS];
    selectedAlokasi.forEach(val => {
      if (val !== 'Lainnya' && !options.includes(val)) {
        const index = options.indexOf('Lainnya');
        if (index !== -1) {
          options.splice(index, 0, val);
        } else {
          options.push(val);
        }
      }
    });
    return options;
  };

  const handleChange = (e: React.ChangeEvent<HTMLInputElement | HTMLSelectElement>) => {
    setFormData({ ...formData, [e.target.name]: e.target.value });
  };

  const handleNumberChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const val = e.target.value === '' ? '' : parseInt(e.target.value);
    setFormData({ ...formData, [e.target.name]: val });
  };

  const compressImageDataUrl = (sourceDataUrl: string): Promise<string> => {
    return new Promise((resolve) => {
      const img = new Image();
      img.onload = () => {
        const renderAt = (maxDim: number, quality: number): string => {
          let { width, height } = img;
          if (width > maxDim || height > maxDim) {
            if (width >= height) {
              height = Math.round((height * maxDim) / width);
              width = maxDim;
            } else {
              width = Math.round((width * maxDim) / height);
              height = maxDim;
            }
          }
          const canvas = document.createElement('canvas');
          canvas.width = Math.max(1, width);
          canvas.height = Math.max(1, height);
          const ctx = canvas.getContext('2d');
          if (!ctx) return '';
          ctx.drawImage(img, 0, 0, canvas.width, canvas.height);
          return canvas.toDataURL('image/jpeg', quality);
        };

        let result = renderAt(720, 0.72);
        if (!result || result.length > 180000) {
          result = renderAt(540, 0.6);
        }
        if (!result || result.length > 220000) {
          result = renderAt(400, 0.5);
        }
        if (!result || result.length > 240000) {
          result = renderAt(320, 0.45);
        }
        resolve(result && result.length <= 250000 ? result : '');
      };
      img.onerror = () => resolve('');
      img.src = sourceDataUrl;
    });
  };

  const compressImageBlob = async (blob: Blob): Promise<string> => {
    // Use object URL to avoid loading huge multi-MB mobile camera files into a base64 string first
    const objectUrl = URL.createObjectURL(blob);
    try {
      return await compressImageDataUrl(objectUrl);
    } finally {
      URL.revokeObjectURL(objectUrl);
    }
  };

  const processSelectedFile = async (file: File) => {
    setError(null);
    setCameraError(null);
    setIsProcessingImage(true);
    try {
      const compressed = await compressImageBlob(file);
      if (!compressed) {
        // Fallback to FileReader if object URL decoding fails on older WebViews
        const raw = await new Promise<string>((resolve, reject) => {
          const reader = new FileReader();
          reader.onload = () => resolve(String(reader.result || ''));
          reader.onerror = () => reject(new Error('Gagal membaca file gambar.'));
          reader.readAsDataURL(file);
        });
        const retryCompressed = raw ? await compressImageDataUrl(raw) : '';
        if (!retryCompressed) {
          setError('Gagal memproses foto. Silakan coba foto ulang atau pilih gambar lain.');
          return;
        }
        setImagePreview(retryCompressed);
        setFormData((prev) => ({ ...prev, gambar: retryCompressed }));
        return;
      }
      setImagePreview(compressed);
      setFormData((prev) => ({ ...prev, gambar: compressed }));
    } catch {
      setError('Gagal memproses file gambar. Silakan coba kembali.');
    } finally {
      setIsProcessingImage(false);
    }
  };

  const handleFileChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    // Reset value immediately so selecting/retaking the same photo triggers onChange again
    e.target.value = '';
    if (file) {
      void processSelectedFile(file);
    }
  };

  const stopCameraTracks = useCallback(() => {
    if (streamRef.current) {
      streamRef.current.getTracks().forEach((track) => {
        try {
          track.stop();
        } catch {
          // Ignore track stop errors
        }
      });
      streamRef.current = null;
    }
    if (videoRef.current) {
      videoRef.current.srcObject = null;
    }
  }, []);

  const closeCamera = useCallback(() => {
    stopCameraTracks();
    setIsCameraReady(false);
    setIsCameraStarting(false);
    setCameraError(null);
    setIsCameraOpen(false);
  }, [stopCameraTracks]);

  const startCameraStream = useCallback(
    async (preferredFacing: 'environment' | 'user') => {
      if (
        typeof navigator === 'undefined' ||
        !navigator.mediaDevices ||
        typeof navigator.mediaDevices.getUserMedia !== 'function'
      ) {
        return {
          ok: false as const,
          reason: 'unsupported' as const,
          message:
            'Browser/aplikasi tidak mendukung kamera langsung. Gunakan tombol "Kamera HP" untuk memotret langsung.',
        };
      }

      stopCameraTracks();

      const constraintCandidates: MediaStreamConstraints[] = [
        {
          video: {
            facingMode: { ideal: preferredFacing },
            width: { ideal: 1280 },
            height: { ideal: 720 },
          },
          audio: false,
        },
        {
          video: { facingMode: preferredFacing },
          audio: false,
        },
        {
          video: true,
          audio: false,
        },
      ];

      let lastError: unknown = null;
      for (const constraints of constraintCandidates) {
        try {
          const stream = await navigator.mediaDevices.getUserMedia(constraints);
          streamRef.current = stream;
          return { ok: true as const, stream };
        } catch (err) {
          lastError = err;
          const name = (err as { name?: string })?.name || '';
          // Stop retrying if permission was explicitly denied or context is insecure
          if (
            name === 'NotAllowedError' ||
            name === 'PermissionDeniedError' ||
            name === 'SecurityError'
          ) {
            break;
          }
        }
      }

      const errName = (lastError as { name?: string })?.name || '';
      const errMsg = (lastError as Error)?.message || '';
      let message = 'Gagal mengakses kamera.';
      if (errName === 'NotAllowedError' || errName === 'PermissionDeniedError') {
        message =
          'Izin kamera ditolak. Aktifkan izin kamera pada pengaturan HP/browser untuk aplikasi ini, atau gunakan tombol "Kamera HP".';
      } else if (errName === 'NotFoundError' || errName === 'DevicesNotFoundError') {
        message = 'Kamera tidak ditemukan pada perangkat ini. Gunakan tombol "Kamera HP" atau "Upload File".';
      } else if (errName === 'NotReadableError' || errName === 'TrackStartError') {
        message =
          'Kamera sedang dipakai aplikasi lain. Tutup aplikasi lain yang memakai kamera, atau gunakan tombol "Kamera HP".';
      } else if (errName === 'SecurityError') {
        message = 'Akses kamera memerlukan koneksi HTTPS aman. Gunakan tombol "Kamera HP".';
      } else if (errMsg) {
        message = `Gagal mengakses kamera: ${errMsg}. Anda tetap bisa memakai tombol "Kamera HP".`;
      }

      return { ok: false as const, reason: errName || 'error', message };
    },
    [stopCameraTracks]
  );

  // Attach the active MediaStream after the <video> modal element mounts
  useEffect(() => {
    if (!isCameraOpen) return;
    const videoEl = videoRef.current;
    const stream = streamRef.current;
    if (!videoEl || !stream) return;

    let cancelled = false;
    videoEl.srcObject = stream;
    const playPromise = videoEl.play();
    if (playPromise && typeof playPromise.then === 'function') {
      playPromise
        .then(() => {
          if (!cancelled && videoEl.videoWidth > 0) {
            setIsCameraReady(true);
          }
        })
        .catch(() => {
          // Some mobile browsers wait for onLoadedMetadata before play succeeds
        });
    }

    return () => {
      cancelled = true;
    };
  }, [isCameraOpen, streamTick]);

  const openCamera = async () => {
    setError(null);
    setCameraError(null);

    if (
      typeof navigator === 'undefined' ||
      !navigator.mediaDevices ||
      typeof navigator.mediaDevices.getUserMedia !== 'function'
    ) {
      // Directly open native mobile camera when live preview API is unavailable in standalone WebView
      cameraInputRef.current?.click();
      return;
    }

    setIsCameraOpen(true);
    setIsCameraReady(false);
    setIsCameraStarting(true);

    const result = await startCameraStream(facingMode);
    setIsCameraStarting(false);

    if (result.ok) {
      setStreamTick((t) => t + 1);
    } else {
      setCameraError(result.message);
      setError(result.message);
    }
  };

  const switchCamera = async () => {
    const nextFacing: 'environment' | 'user' =
      facingMode === 'environment' ? 'user' : 'environment';
    setFacingMode(nextFacing);
    setCameraError(null);
    setIsCameraReady(false);
    setIsCameraStarting(true);

    const result = await startCameraStream(nextFacing);
    setIsCameraStarting(false);

    if (result.ok) {
      setStreamTick((t) => t + 1);
    } else {
      setCameraError(result.message);
    }
  };

  const openNativeCamera = () => {
    closeCamera();
    cameraInputRef.current?.click();
  };

  const captureImage = async () => {
    const videoEl = videoRef.current;
    if (!videoEl || videoEl.videoWidth === 0 || videoEl.videoHeight === 0) {
      setCameraError('Kamera belum siap. Tunggu sebentar hingga gambar muncul, atau gunakan "Kamera HP".');
      return;
    }

    const canvas = document.createElement('canvas');
    canvas.width = videoEl.videoWidth;
    canvas.height = videoEl.videoHeight;
    const ctx = canvas.getContext('2d');
    if (!ctx) {
      setCameraError('Gagal mengambil gambar dari kamera. Silakan coba tombol "Kamera HP".');
      return;
    }

    ctx.drawImage(videoEl, 0, 0, canvas.width, canvas.height);
    const rawDataUrl = canvas.toDataURL('image/jpeg', 0.85);
    const compressed = await compressImageDataUrl(rawDataUrl);
    if (!compressed) {
      setCameraError('Gagal menyimpan hasil foto. Silakan coba lagi atau gunakan "Kamera HP".');
      return;
    }

    setImagePreview(compressed);
    setFormData((prev) => ({ ...prev, gambar: compressed }));
    setError(null);
    closeCamera();
  };

  useEffect(() => {
    return () => {
      stopCameraTracks();
    };
  }, [stopCameraTracks]);

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);

    const finalKategori = kategoriSelect === 'Lainnya' ? kategoriCustom.trim() : kategoriSelect;
    const finalJenis = jenisSelect === 'Lainnya' ? jenisCustom.trim() : jenisSelect;
    const finalSumberDana = sumberDanaSelect === 'Lainnya' ? sumberDanaCustom.trim() : sumberDanaSelect;
    const finalLokasi = lokasiSelect === 'Lainnya' ? lokasiCustom.trim() : lokasiSelect;
    
    const alokasiList = selectedAlokasi.map(item => item === 'Lainnya' ? alokasiCustom.trim() : item).filter(Boolean);
    const finalAlokasi = alokasiList.join(', ');

    if (!formData.namaBarang || !finalJenis || !finalKategori) {
      setError('Mohon lengkapi field yang wajib diisi (Nama, Jenis, Kategori)');
      return;
    }

    if (kategoriSelect === 'Lainnya' && !kategoriCustom.trim()) {
      setError('Mohon isi kategori kustom jika memilih "Lainnya"');
      return;
    }
    if (jenisSelect === 'Lainnya' && !jenisCustom.trim()) {
      setError('Mohon isi jenis kustom jika memilih "Lainnya"');
      return;
    }
    if (sumberDanaSelect === 'Lainnya' && !sumberDanaCustom.trim()) {
      setError('Mohon isi sumber dana kustom jika memilih "Lainnya"');
      return;
    }
    if (lokasiSelect === 'Lainnya' && !lokasiCustom.trim()) {
      setError('Mohon isi lokasi kustom jika memilih "Lainnya"');
      return;
    }
    if (selectedAlokasi.includes('Lainnya') && !alokasiCustom.trim()) {
      setError('Mohon isi alokasi kustom jika memilih "Lainnya"');
      return;
    }
    
    const jlh = Number(formData.jumlahBarang) || 0;
    const baik = Number(formData.kondisiBaik) || 0;
    const rr = Number(formData.kondisiRusakRingan) || 0;
    const rb = Number(formData.kondisiRusakBerat) || 0;

    if (baik + rr + rb !== jlh) {
      setError(`Jumlah total kondisi (${baik + rr + rb}) tidak sama dengan Jumlah Barang (${jlh}). Silakan periksa kembali.`);
      return;
    }
    
    const asset: Asset = {
      id: initialData?.id || crypto.randomUUID(),
      namaBarang: formData.namaBarang || '',
      jenisBarang: finalJenis,
      jumlahBarang: jlh,
      kondisiBaik: baik,
      kondisiRusakRingan: rr,
      kondisiRusakBerat: rb,
      kategoriBarang: finalKategori,
      sumberDana: finalSumberDana,
      tanggal: formData.tanggal || new Date().toISOString().split('T')[0],
      lokasiPenyimpanan: finalLokasi,
      alokasiPenggunaan: finalAlokasi,
      gambar: formData.gambar || '',
    };
    onSave(asset);
  };

  return (
    <div className="bg-white rounded-xl shadow-sm border border-slate-200 p-6">
      <h2 className="text-xl font-semibold text-slate-800 mb-6">{initialData ? 'Edit Aset' : 'Tambah Aset Baru'}</h2>
      
      {error && (
        <div className="mb-6 p-4 bg-red-50 text-red-700 border border-red-200 rounded-lg text-sm font-medium">
          {error}
        </div>
      )}

      <form onSubmit={handleSubmit} className="space-y-6" autoComplete="off">
        <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
          {/* Nama Barang */}
          <div className="space-y-2">
            <label className="block text-sm font-medium text-slate-700">Nama Barang *</label>
            <input required type="text" name="namaBarang" value={formData.namaBarang || ''} onChange={handleChange} autoComplete="off" className="w-full px-4 py-2 border border-slate-300 rounded-lg focus:ring-2 focus:ring-emerald-500 focus:border-emerald-500" placeholder="Mis: Laptop Asus" />
          </div>

          {/* Jenis Barang */}
          <div className="space-y-2">
            <label className="block text-sm font-medium text-slate-700">Jenis Barang *</label>
            <select
              required
              value={jenisSelect}
              onChange={(e) => {
                setJenisSelect(e.target.value);
                if (e.target.value !== 'Lainnya') {
                  setJenisCustom('');
                }
              }}
              className="w-full px-4 py-2 border border-slate-300 rounded-lg focus:ring-2 focus:ring-emerald-500 focus:border-emerald-500 bg-white text-slate-700 text-sm"
            >
              <option value="">-- Pilih Jenis Barang --</option>
              {JENIS_OPTIONS.map(opt => (
                <option key={opt} value={opt}>{opt}</option>
              ))}
            </select>
            {jenisSelect === 'Lainnya' && (
              <input
                required
                type="text"
                value={jenisCustom}
                onChange={(e) => setJenisCustom(e.target.value)}
                autoComplete="off"
                className="w-full mt-2 px-4 py-2 border border-emerald-300 bg-emerald-50/10 rounded-lg focus:ring-2 focus:ring-emerald-500 focus:border-emerald-500 placeholder-slate-400 text-sm transition-all"
                placeholder="Masukkan jenis barang manual..."
              />
            )}
          </div>

          {/* Jumlah Barang */}
          <div className="space-y-2">
            <label className="block text-sm font-medium text-slate-700">Jumlah Barang *</label>
            <input required type="number" min="1" name="jumlahBarang" value={formData.jumlahBarang || ''} onChange={handleNumberChange} autoComplete="off" className="w-full px-4 py-2 border border-slate-300 rounded-lg focus:ring-2 focus:ring-emerald-500 focus:border-emerald-500" placeholder="0" />
          </div>

          {/* Kondisi Baik */}
          <div className="space-y-2">
            <label className="block text-sm font-medium text-slate-700">Kondisi Baik</label>
            <input type="number" min="0" name="kondisiBaik" value={formData.kondisiBaik === undefined ? '' : formData.kondisiBaik} onChange={handleNumberChange} autoComplete="off" className="w-full px-4 py-2 border border-slate-300 rounded-lg focus:ring-2 focus:ring-emerald-500 focus:border-emerald-500" placeholder="0" />
          </div>

          {/* Kondisi Rusak Ringan */}
          <div className="space-y-2">
            <label className="block text-sm font-medium text-slate-700">Kondisi Rusak Ringan</label>
            <input type="number" min="0" name="kondisiRusakRingan" value={formData.kondisiRusakRingan === undefined ? '' : formData.kondisiRusakRingan} onChange={handleNumberChange} autoComplete="off" className="w-full px-4 py-2 border border-slate-300 rounded-lg focus:ring-2 focus:ring-emerald-500 focus:border-emerald-500" placeholder="0" />
          </div>

          {/* Kondisi Rusak Berat */}
          <div className="space-y-2">
            <label className="block text-sm font-medium text-slate-700">Kondisi Rusak Berat</label>
            <input type="number" min="0" name="kondisiRusakBerat" value={formData.kondisiRusakBerat === undefined ? '' : formData.kondisiRusakBerat} onChange={handleNumberChange} autoComplete="off" className="w-full px-4 py-2 border border-slate-300 rounded-lg focus:ring-2 focus:ring-emerald-500 focus:border-emerald-500" placeholder="0" />
          </div>

          {/* Kategori Barang */}
          <div className="space-y-2">
            <label className="block text-sm font-medium text-slate-700">Kategori Barang *</label>
            <select
              required
              value={kategoriSelect}
              onChange={(e) => {
                setKategoriSelect(e.target.value);
                if (e.target.value !== 'Lainnya') {
                  setKategoriCustom('');
                }
              }}
              className="w-full px-4 py-2 border border-slate-300 rounded-lg focus:ring-2 focus:ring-emerald-500 focus:border-emerald-500 bg-white text-slate-700 text-sm"
            >
              <option value="">-- Pilih Kategori --</option>
              {KATEGORI_OPTIONS.map(opt => (
                <option key={opt} value={opt}>{opt}</option>
              ))}
            </select>
            {kategoriSelect === 'Lainnya' && (
              <input
                required
                type="text"
                value={kategoriCustom}
                onChange={(e) => setKategoriCustom(e.target.value)}
                autoComplete="off"
                className="w-full mt-2 px-4 py-2 border border-emerald-300 bg-emerald-50/10 rounded-lg focus:ring-2 focus:ring-emerald-500 focus:border-emerald-500 placeholder-slate-400 text-sm transition-all"
                placeholder="Masukkan kategori barang manual..."
              />
            )}
          </div>

          {/* Sumber Dana */}
          <div className="space-y-2">
            <label className="block text-sm font-medium text-slate-700">Sumber Dana</label>
            <select
              value={sumberDanaSelect}
              onChange={(e) => {
                setSumberDanaSelect(e.target.value);
                if (e.target.value !== 'Lainnya') {
                  setSumberDanaCustom('');
                }
              }}
              className="w-full px-4 py-2 border border-slate-300 rounded-lg focus:ring-2 focus:ring-emerald-500 focus:border-emerald-500 bg-white text-slate-700 text-sm"
            >
              <option value="">-- Pilih Sumber Dana (Opsional) --</option>
              {SUMBER_DANA_OPTIONS.map(opt => (
                <option key={opt} value={opt}>{opt}</option>
              ))}
            </select>
            {sumberDanaSelect === 'Lainnya' && (
              <input
                required
                type="text"
                value={sumberDanaCustom}
                onChange={(e) => setSumberDanaCustom(e.target.value)}
                autoComplete="off"
                className="w-full mt-2 px-4 py-2 border border-emerald-300 bg-emerald-50/10 rounded-lg focus:ring-2 focus:ring-emerald-500 focus:border-emerald-500 placeholder-slate-400 text-sm transition-all"
                placeholder="Masukkan sumber dana manual..."
              />
            )}
          </div>

          {/* Tanggal */}
          <div className="space-y-2">
            <label className="block text-sm font-medium text-slate-700">Tanggal</label>
            <input type="date" name="tanggal" value={formData.tanggal || ''} onChange={handleChange} autoComplete="off" className="w-full px-4 py-2 border border-slate-300 rounded-lg focus:ring-2 focus:ring-emerald-500 focus:border-emerald-500" />
          </div>

          {/* Lokasi Penyimpanan */}
          <div className="space-y-2">
            <label className="block text-sm font-medium text-slate-700">Lokasi Penyimpanan</label>
            <select
              value={lokasiSelect}
              onChange={(e) => {
                setLokasiSelect(e.target.value);
                if (e.target.value !== 'Lainnya') {
                  setLokasiCustom('');
                }
              }}
              className="w-full px-4 py-2 border border-slate-300 rounded-lg focus:ring-2 focus:ring-emerald-500 focus:border-emerald-500 bg-white text-slate-700 text-sm"
            >
              <option value="">-- Pilih Lokasi Penyimpanan (Opsional) --</option>
              {LOKASI_OPTIONS.map(opt => (
                <option key={opt} value={opt}>{opt}</option>
              ))}
            </select>
            {lokasiSelect === 'Lainnya' && (
              <input
                required
                type="text"
                value={lokasiCustom}
                onChange={(e) => setLokasiCustom(e.target.value)}
                autoComplete="off"
                className="w-full mt-2 px-4 py-2 border border-emerald-300 bg-emerald-50/10 rounded-lg focus:ring-2 focus:ring-emerald-500 focus:border-emerald-500 placeholder-slate-400 text-sm transition-all"
                placeholder="Masukkan lokasi penyimpanan manual..."
              />
            )}
          </div>

          {/* Alokasi Penggunaan */}
          <div className="space-y-2 relative" ref={alokasiRef}>
            <label className="block text-sm font-medium text-slate-700">Alokasi Penggunaan (Bisa Pilih Banyak)</label>
            <div 
              onClick={() => setIsAlokasiOpen(!isAlokasiOpen)}
              className="min-h-[42px] w-full px-3 py-1.5 border border-slate-300 rounded-lg focus-within:ring-2 focus-within:ring-emerald-500 focus-within:border-emerald-500 bg-white cursor-pointer flex flex-wrap gap-1.5 items-center justify-between"
            >
              <div className="flex flex-wrap gap-1.5 items-center">
                {selectedAlokasi.length === 0 ? (
                  <span className="text-slate-400 text-sm">-- Pilih Alokasi Penggunaan --</span>
                ) : (
                  selectedAlokasi.map(item => (
                    <span 
                      key={item} 
                      className="inline-flex items-center gap-1 bg-emerald-50 text-emerald-700 border border-emerald-200 text-xs font-semibold px-2 py-0.5 rounded-full"
                      onClick={(e) => {
                        e.stopPropagation();
                        handleToggleAlokasi(item);
                      }}
                    >
                      {item}
                      <X size={12} className="hover:text-emerald-900 cursor-pointer" />
                    </span>
                  ))
                )}
              </div>
              <span className="text-slate-500 text-xs self-center ml-2">▼</span>
            </div>
            
            {isAlokasiOpen && (
              <div className="absolute left-0 right-0 mt-1 max-h-60 overflow-y-auto bg-white border border-slate-200 rounded-lg shadow-lg z-20 p-2 divide-y divide-slate-50">
                {getAlokasiOptions().map(option => {
                  const isChecked = selectedAlokasi.includes(option);
                  return (
                    <label 
                      key={option} 
                      className="flex items-center gap-3 px-3 py-2 hover:bg-slate-50 rounded-md cursor-pointer text-sm text-slate-700 transition-colors select-none"
                    >
                      <input 
                        type="checkbox" 
                        checked={isChecked} 
                        onChange={() => handleToggleAlokasi(option)}
                        className="w-4 h-4 text-emerald-600 border-slate-300 rounded focus:ring-emerald-600 accent-emerald-600"
                      />
                      <span>{option}</span>
                    </label>
                  );
                })}
              </div>
            )}
            
            {selectedAlokasi.includes('Lainnya') && (
              <input
                required
                type="text"
                value={alokasiCustom}
                onChange={(e) => setAlokasiCustom(e.target.value)}
                autoComplete="off"
                className="w-full mt-2 px-4 py-2 border border-emerald-300 bg-emerald-50/10 rounded-lg focus:ring-2 focus:ring-emerald-500 focus:border-emerald-500 placeholder-slate-400 text-sm transition-all"
                placeholder="Masukkan alokasi penggunaan manual..."
              />
            )}
          </div>
        </div>

        <div className="space-y-2">
          <label className="block text-sm font-medium text-slate-700">Gambar Aset</label>
          <div className="flex flex-col sm:flex-row gap-4 items-start sm:items-center">
            {imagePreview ? (
              <div className="relative">
                <img src={imagePreview} alt="Preview" className="w-32 h-32 object-cover rounded-lg border border-slate-200" />
                <button
                  type="button"
                  onClick={() => {
                    setImagePreview(null);
                    setFormData((prev) => ({ ...prev, gambar: '' }));
                    setError(null);
                  }}
                  className="absolute -top-2 -right-2 bg-red-500 text-white rounded-full p-1 hover:bg-red-600"
                  aria-label="Hapus gambar"
                >
                  <X size={16} />
                </button>
              </div>
            ) : (
              <div className="w-32 h-32 bg-slate-100 rounded-lg border-2 border-dashed border-slate-300 flex items-center justify-center text-slate-400">
                {isProcessingImage ? <Loader2 size={28} className="animate-spin text-emerald-600" /> : <ImageIcon size={32} />}
              </div>
            )}

            <div className="flex flex-col gap-2 w-full sm:w-auto">
              {/* Hidden native mobile camera input (reliable fallback for installed Android/iOS PWAs) */}
              <input
                ref={cameraInputRef}
                type="file"
                accept="image/*"
                capture="environment"
                onChange={handleFileChange}
                className="hidden"
              />
              <input
                ref={fileInputRef}
                type="file"
                accept="image/*"
                onChange={handleFileChange}
                className="hidden"
              />

              <div className="flex flex-wrap gap-2">
                <button
                  type="button"
                  disabled={isProcessingImage}
                  onClick={() => fileInputRef.current?.click()}
                  className="flex items-center justify-center gap-2 px-4 py-2 bg-white border border-slate-300 rounded-lg cursor-pointer hover:bg-slate-50 transition-colors text-sm font-medium text-slate-700 disabled:opacity-60"
                >
                  <ImageIcon size={18} /> Upload File
                </button>
                <button
                  type="button"
                  disabled={isProcessingImage}
                  onClick={openNativeCamera}
                  className="flex items-center justify-center gap-2 px-4 py-2 bg-emerald-700 text-white rounded-lg hover:bg-emerald-800 transition-colors text-sm font-medium disabled:opacity-60"
                >
                  <Camera size={18} /> Kamera HP
                </button>
                <button
                  type="button"
                  disabled={isProcessingImage}
                  onClick={() => void openCamera()}
                  className="flex items-center justify-center gap-2 px-4 py-2 bg-slate-800 text-white rounded-lg hover:bg-slate-700 transition-colors text-sm font-medium disabled:opacity-60"
                >
                  <Camera size={18} /> Ambil Foto (Preview)
                </button>
              </div>

              <p className="text-xs text-slate-500">
                Pada HP, gunakan <strong>Kamera HP</strong> jika pratinjau kamera langsung dibatasi oleh izin perangkat.
              </p>
            </div>
          </div>

          {/* Live Camera Modal */}
          {isCameraOpen && (
            <div className="fixed inset-0 z-50 bg-black/90 flex flex-col items-center justify-center p-4">
              <div className="relative w-full max-w-md bg-slate-950 rounded-xl overflow-hidden border border-slate-800 shadow-2xl">
                <div className="relative min-h-[280px] bg-black flex items-center justify-center">
                  <video
                    ref={videoRef}
                    autoPlay
                    playsInline
                    muted
                    onLoadedMetadata={() => {
                      const el = videoRef.current;
                      if (el) {
                        void el.play().catch(() => {});
                        if (el.videoWidth > 0) setIsCameraReady(true);
                      }
                    }}
                    onPlaying={() => {
                      const el = videoRef.current;
                      if (el && el.videoWidth > 0) setIsCameraReady(true);
                    }}
                    className={`w-full max-h-[65vh] object-contain ${isCameraReady && !cameraError ? 'block' : 'invisible absolute inset-0'}`}
                  />

                  {isCameraStarting && !cameraError && (
                    <div className="flex flex-col items-center gap-2 text-white p-6 text-center">
                      <Loader2 size={32} className="animate-spin text-emerald-400" />
                      <p className="text-sm font-medium">Menyiapkan kamera...</p>
                    </div>
                  )}

                  {!isCameraStarting && !isCameraReady && !cameraError && (
                    <div className="flex flex-col items-center gap-2 text-slate-300 p-6 text-center">
                      <Loader2 size={28} className="animate-spin text-emerald-400" />
                      <p className="text-sm">Menunggu gambar kamera...</p>
                    </div>
                  )}

                  {cameraError && (
                    <div className="p-6 text-center space-y-4 text-white">
                      <p className="text-sm text-red-200 leading-relaxed">{cameraError}</p>
                      <button
                        type="button"
                        onClick={openNativeCamera}
                        className="inline-flex items-center gap-2 px-4 py-2.5 bg-emerald-600 hover:bg-emerald-700 text-white rounded-lg text-sm font-semibold"
                      >
                        <Camera size={18} /> Buka Kamera HP
                      </button>
                    </div>
                  )}
                </div>

                <div className="p-4 flex flex-wrap items-center justify-between gap-2 bg-slate-900 border-t border-slate-800">
                  <button
                    type="button"
                    onClick={closeCamera}
                    className="px-3.5 py-2 bg-slate-700 hover:bg-slate-600 text-white rounded-lg text-sm font-medium"
                  >
                    Batal
                  </button>

                  <div className="flex items-center gap-2">
                    <button
                      type="button"
                      disabled={isCameraStarting}
                      onClick={() => void switchCamera()}
                      className="px-3 py-2 bg-slate-800 hover:bg-slate-700 border border-slate-600 text-white rounded-lg text-sm flex items-center gap-1.5 disabled:opacity-50"
                      title="Ganti kamera depan/belakang"
                    >
                      <SwitchCamera size={16} />
                      <span className="hidden xs:inline">Ganti</span>
                    </button>

                    <button
                      type="button"
                      onClick={openNativeCamera}
                      className="px-3 py-2 bg-teal-700 hover:bg-teal-600 text-white rounded-lg text-sm font-medium"
                      title="Gunakan aplikasi kamera bawaan HP"
                    >
                      Kamera HP
                    </button>

                    <button
                      type="button"
                      disabled={!isCameraReady || Boolean(cameraError)}
                      onClick={() => void captureImage()}
                      className="px-4 py-2 bg-emerald-600 hover:bg-emerald-500 disabled:opacity-40 disabled:cursor-not-allowed text-white rounded-lg text-sm font-semibold flex items-center gap-1.5"
                    >
                      <Camera size={16} /> Jepret
                    </button>
                  </div>
                </div>
              </div>
            </div>
          )}
        </div>

        <div className="pt-4 border-t border-slate-100 flex gap-4">
          <button type="submit" className="flex-1 bg-emerald-600 hover:bg-emerald-700 text-white font-medium py-3 px-6 rounded-lg transition-colors flex items-center justify-center gap-2">
            <Save size={18} /> {initialData ? 'Simpan Perubahan' : 'Simpan Aset'}
          </button>
          {onCancel && (
            <button type="button" onClick={onCancel} className="px-6 py-3 border border-slate-300 text-slate-700 font-medium rounded-lg hover:bg-slate-50">
              Batal
            </button>
          )}
        </div>
      </form>
    </div>
  );
}
