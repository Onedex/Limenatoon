import React from 'react';

interface LimenaMarkProps {
  className?: string;
  size?: number;
  inkColor?: string;
  accentColor?: string;
  variant?: 'solid' | 'outline';
}

/**
 * Official Limena "Gerbang Menara Nalar" logomark from Pedoman Identitas Merek Limena Edisi 01 · 2026.
 */
export const LimenaMark: React.FC<LimenaMarkProps> = ({
  className = '',
  size = 24,
  inkColor = '#F7F5F0',
  accentColor = '#141414',
  variant = 'solid',
}) => {
  if (variant === 'outline') {
    return (
      <svg
        xmlns="http://www.w3.org/2000/svg"
        width={size}
        height={size}
        viewBox="0 0 100 100"
        className={className}
        style={{ display: 'block', flexShrink: 0 }}
        aria-hidden="true"
      >
        <path
          d="M16 14 L32 7 L32 76 L88 76 L88 89 L16 89 Z"
          fill="none"
          stroke={inkColor}
          strokeWidth="5"
        />
        <path
          d="M45 76 L45 48 C45 32 57 22 71 22"
          fill="none"
          stroke={inkColor}
          strokeWidth="4.2"
        />
        <polygon points="76,13 86,23 76,33 66,23" fill={accentColor} />
      </svg>
    );
  }

  return (
    <svg
      xmlns="http://www.w3.org/2000/svg"
      width={size}
      height={size}
      viewBox="0 0 100 100"
      className={className}
      style={{ display: 'block', flexShrink: 0 }}
      aria-hidden="true"
    >
      <path d="M16 14 L32 7 L32 76 L88 76 L88 89 L16 89 Z" fill={inkColor} />
      <path
        d="M44 76 L44 48 C44 31 57 19 72 19 L72 32 C63 32 57 38 57 48 L57 76 Z"
        fill={inkColor}
      />
      <polygon points="76,12 87,23 76,34 65,23" fill={accentColor} />
    </svg>
  );
};
