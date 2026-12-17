import React from 'react';

interface RunningTextProps {
  text?: string;
  className?: string;
  textClassName?: string;
}

/**
 * RunningText — Running text tepat 1 kalimat ('MTs Al-Khairaat Bunyu').
 * Menggunakan teknik CSS murni GPU compositor (padding-left: 100% + translate3d).
 * Tidak dipengaruhi oleh re-render React (seperti auth check / version fetch),
 * tidak menjeda saat disentuh mouse (bebas hover-pause), dan tanpa jeda kosong.
 */
export const RunningText: React.FC<RunningTextProps> = React.memo(function RunningText({
  text = 'MTs Al-Khairaat Bunyu',
  className = '',
  textClassName = 'font-black tracking-widest text-green-950 drop-shadow-[0_1px_1px_rgba(255,255,255,0.9)]',
}) {
  return (
    <div
      className={`running-text-container ${className}`}
      role="marquee"
      aria-label={text}
    >
      <div className="running-text-track">
        <span className={textClassName}>{text}</span>
      </div>
    </div>
  );
});

export default RunningText;
