import { useId } from 'react';
import { motion } from 'motion/react';

interface MadrasahLogoPairProps {
  size?: 'sm' | 'lg';
  onAlkhairaatError?: () => void;
}

function EmeraldGoldBackdrop() {
  const uid = useId().replace(/:/g, '');
  const baseGradId = `bg-${uid}`;
  const waveGradId = `wave-${uid}`;
  const goldGradId = `gold-${uid}`;
  const latticeId = `lattice-${uid}`;
  const flareId = `flare-${uid}`;

  return (
    <svg
      viewBox="0 0 200 200"
      aria-hidden="true"
      className="absolute inset-0 w-full h-full object-cover pointer-events-none select-none"
      preserveAspectRatio="xMidYMid slice"
    >
      <defs>
        <radialGradient id={baseGradId} cx="50%" cy="45%" r="72%">
          <stop offset="0%" stopColor="#10b981" />
          <stop offset="48%" stopColor="#047837" />
          <stop offset="100%" stopColor="#022c17" />
        </radialGradient>

        <linearGradient id={waveGradId} x1="0%" y1="0%" x2="100%" y2="100%">
          <stop offset="0%" stopColor="#34d399" stopOpacity="0.45" />
          <stop offset="50%" stopColor="#059669" stopOpacity="0.22" />
          <stop offset="100%" stopColor="#022c17" stopOpacity="0.7" />
        </linearGradient>

        <linearGradient id={goldGradId} x1="0%" y1="100%" x2="100%" y2="0%">
          <stop offset="0%" stopColor="#b45309" />
          <stop offset="35%" stopColor="#facc15" />
          <stop offset="55%" stopColor="#fef08a" />
          <stop offset="80%" stopColor="#eab308" />
          <stop offset="100%" stopColor="#a16207" />
        </linearGradient>

        <radialGradient id={flareId} cx="50%" cy="50%" r="50%">
          <stop offset="0%" stopColor="#ffffff" stopOpacity="0.95" />
          <stop offset="35%" stopColor="#fde047" stopOpacity="0.65" />
          <stop offset="100%" stopColor="#facc15" stopOpacity="0" />
        </radialGradient>

        <pattern id={latticeId} width="24" height="24" patternUnits="userSpaceOnUse">
          <path
            d="M12 0 L24 12 L12 24 L0 12 Z M0 0 L24 24 M24 0 L0 24"
            fill="none"
            stroke="#34d399"
            strokeOpacity="0.16"
            strokeWidth="0.8"
          />
        </pattern>
      </defs>

      {/* Rich Emerald Base */}
      <rect width="200" height="200" fill={`url(#${baseGradId})`} />

      {/* Subtle Islamic Geometric Lattice */}
      <rect width="200" height="200" fill={`url(#${latticeId})`} />

      {/* Flowing Emerald Silk Waves */}
      <path
        d="M-10,55 C45,35 110,12 210,-5 L210,70 C135,88 60,92 -10,118 Z"
        fill={`url(#${waveGradId})`}
      />
      <path
        d="M-10,165 C55,190 135,175 210,130 L210,210 L-10,210 Z"
        fill={`url(#${waveGradId})`}
      />

      {/* Top Sweeping Metallic Gold Ribbon */}
      <path
        d="M-8,54 C48,34 115,10 208,-4 L208,3 C118,18 52,44 -8,62 Z"
        fill={`url(#${goldGradId})`}
      />

      {/* Bottom Sweeping Metallic Gold Ribbon */}
      <path
        d="M-8,158 C60,185 135,170 208,128 L208,136 C135,180 58,195 -8,166 Z"
        fill={`url(#${goldGradId})`}
      />

      {/* Warm Golden Starlight Flares */}
      <circle cx="46" cy="36" r="14" fill={`url(#${flareId})`} />
      <circle cx="34" cy="172" r="12" fill={`url(#${flareId})`} />
    </svg>
  );
}

interface SingleLogoProps {
  size?: 'sm' | 'lg';
  onError?: () => void;
}

export function KemenagLogo({ size = 'lg' }: SingleLogoProps) {
  const isLarge = size === 'lg';
  const frameSize = isLarge
    ? 'w-24 h-24 sm:w-32 sm:h-32 rounded-2xl border-2'
    : 'w-10 h-10 sm:w-12 sm:h-12 rounded-xl border';
  const kemenagPadding = isLarge ? 'p-2 sm:p-2.5' : 'p-1';

  return (
    <motion.div
      initial={{ opacity: 0, scale: 0.92 }}
      animate={{
        opacity: 1,
        scale: 1,
        boxShadow: isLarge
          ? [
              '0 10px 24px rgba(2, 44, 34, 0.55), 0 0 18px rgba(52, 211, 153, 0.35)',
              '0 16px 34px rgba(2, 44, 34, 0.65), 0 0 28px rgba(250, 204, 21, 0.45)',
              '0 10px 24px rgba(2, 44, 34, 0.55), 0 0 18px rgba(52, 211, 153, 0.35)',
            ]
          : '0 4px 14px rgba(2, 44, 34, 0.45)',
      }}
      transition={{
        opacity: { duration: 0.35 },
        scale: { duration: 0.35 },
        boxShadow: isLarge
          ? { duration: 3.8, repeat: Infinity, ease: 'easeInOut' }
          : undefined,
      }}
      whileHover={{ scale: 1.08, rotateY: 10, rotateX: -6 }}
      whileTap={{ scale: 0.96 }}
      className={`relative ${frameSize} border-amber-300/75 bg-emerald-950 flex items-center justify-center overflow-hidden cursor-pointer shrink-0 ${
        isLarge ? 'logo-3d-card' : ''
      }`}
      title="Kementerian Agama Republik Indonesia"
    >
      <EmeraldGoldBackdrop />
      <img
        src="/assets/aistudio/Kementerian_Agama_new_logo_f9b3eec1.png"
        alt="Logo Kementerian Agama RI"
        className={`relative z-10 w-full h-full object-contain ${kemenagPadding} logo-3d-emblem drop-shadow-[0_4px_8px_rgba(0,0,0,0.55)]`}
      />
      <div
        aria-hidden="true"
        className="logo-3d-sheen absolute inset-y-0 w-1/2 bg-gradient-to-r from-transparent via-white/35 to-transparent pointer-events-none z-20"
      />
    </motion.div>
  );
}

export function AlkhairaatLogo({ size = 'lg', onError }: SingleLogoProps) {
  const isLarge = size === 'lg';
  const frameSize = isLarge
    ? 'w-24 h-24 sm:w-32 sm:h-32 rounded-2xl border-2'
    : 'w-10 h-10 sm:w-12 sm:h-12 rounded-xl border';

  return (
    <motion.div
      initial={{ opacity: 0, scale: 0.92 }}
      animate={{
        opacity: 1,
        scale: 1,
        boxShadow: isLarge
          ? [
              '0 10px 24px rgba(2, 44, 34, 0.55), 0 0 18px rgba(52, 211, 153, 0.35)',
              '0 16px 34px rgba(2, 44, 34, 0.65), 0 0 28px rgba(250, 204, 21, 0.45)',
              '0 10px 24px rgba(2, 44, 34, 0.55), 0 0 18px rgba(52, 211, 153, 0.35)',
            ]
          : '0 4px 14px rgba(2, 44, 34, 0.45)',
      }}
      transition={{
        opacity: { duration: 0.35, delay: 0.08 },
        scale: { duration: 0.35, delay: 0.08 },
        boxShadow: isLarge
          ? { duration: 3.8, repeat: Infinity, ease: 'easeInOut', delay: 0.4 }
          : undefined,
      }}
      whileHover={{ scale: 1.08, rotateY: -10, rotateX: -6 }}
      whileTap={{ scale: 0.96 }}
      className={`relative ${frameSize} border-amber-300/75 bg-emerald-950 flex items-center justify-center overflow-hidden cursor-pointer shrink-0 ${
        isLarge ? 'logo-3d-card-alt' : ''
      }`}
      title="MTs Al-Khairaat Bunyu"
    >
      <img
        src="/LOGO%20ALKHAIRAAT%20KEREN.png"
        alt="Logo MTs Al-Khairaat Bunyu"
        className="relative z-10 w-full h-full object-cover logo-3d-emblem"
        onError={onError}
      />
      <div
        aria-hidden="true"
        className="logo-3d-sheen absolute inset-y-0 w-1/2 bg-gradient-to-r from-transparent via-white/35 to-transparent pointer-events-none z-20"
      />
    </motion.div>
  );
}

export default function MadrasahLogoPair({
  size = 'lg',
  onAlkhairaatError,
}: MadrasahLogoPairProps) {
  const isLarge = size === 'lg';
  const containerGap = isLarge ? 'gap-4 sm:gap-5' : 'gap-2';

  return (
    <div className={`flex items-center justify-center ${containerGap} logo-3d-stage shrink-0`}>
      <KemenagLogo size={size} />
      <AlkhairaatLogo size={size} onError={onAlkhairaatError} />
    </div>
  );
}
