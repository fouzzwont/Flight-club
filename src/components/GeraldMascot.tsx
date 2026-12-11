import React from 'react';

interface GeraldMascotProps {
  size?: 'xs' | 'sm' | 'md' | 'lg';
  mood?: 'gentle' | 'weary' | 'onHold' | 'suspicious' | 'alert' | 'camera';
  className?: string;
}

export const GeraldMascot: React.FC<GeraldMascotProps> = ({
  size = 'md',
  mood = 'gentle',
  className = '',
}) => {
  const dims =
    size === 'xs'
      ? 'w-7 h-7'
      : size === 'sm'
        ? 'w-10 h-10'
        : size === 'md'
          ? 'w-16 h-16'
          : 'w-24 h-24';

  return (
    <svg
      viewBox="0 0 96 96"
      fill="none"
      xmlns="http://www.w3.org/2000/svg"
      className={`${dims} shrink-0 ${className}`}
      role="img"
      aria-label="Gerald the friendly airport pigeon"
    >
      {/* Soft ground shadow */}
      <ellipse cx="48" cy="88" rx="22" ry="3.5" fill="#64748B" opacity="0.28" />

      {/* Feet */}
      <path
        d="M40 76 L40 85 M40 85 L35 87 M40 85 L43 87 M54 76 L54 85 M54 85 L50 87 M54 85 L58 87"
        stroke="#D97706"
        strokeWidth="2.6"
        strokeLinecap="round"
        strokeLinejoin="round"
      />

      {/* Tail feathers */}
      <path
        d="M66 56 L84 67 L78 73 L61 65 Z"
        fill="#64748B"
        stroke="#1E293B"
        strokeWidth="2"
        strokeLinejoin="round"
      />

      {/* Body */}
      <path
        d="M28 54 C28 40 37 33 48 34 C59 35 68 44 69 57 C70 70 60 77 47 77 C35 77 28 68 28 54 Z"
        fill="#94A3B8"
        stroke="#1E293B"
        strokeWidth="2.2"
      />

      {/* Wing */}
      <path
        d="M41 47 C52 44 65 49 67 60 C67 66 57 70 46 68 C39 67 37 56 41 47 Z"
        fill="#CBD5E1"
        stroke="#1E293B"
        strokeWidth="2"
      />
      <path
        d="M45 55 L61 57 M47 61 L60 62"
        stroke="#475569"
        strokeWidth="1.8"
        strokeLinecap="round"
      />

      {/* Neck & Head */}
      <path
        d="M30 47 C27 36 28 21 39 18 C48 16 56 22 54 33 C53 40 50 45 48 48"
        fill="#94A3B8"
        stroke="#1E293B"
        strokeWidth="2.2"
        strokeLinecap="round"
      />

      {/* Gentle blue-green neck band */}
      <path
        d="M32 39 C37 41 45 41 50 38"
        stroke="#0F766E"
        strokeWidth="3"
        strokeLinecap="round"
        opacity="0.65"
      />

      {/* Helpful airport badge lanyard */}
      <path
        d="M33 41 L43 57 L50 40"
        stroke="#D97706"
        strokeWidth="2"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
      <rect
        x="39"
        y="55"
        width="10"
        height="13"
        rx="2"
        transform="rotate(-6 39 55)"
        fill="#FFFFFF"
        stroke="#1E293B"
        strokeWidth="1.6"
      />
      <line
        x1="41.5"
        y1="60"
        x2="46.5"
        y2="59.4"
        stroke="#475569"
        strokeWidth="1.4"
        strokeLinecap="round"
      />
      <line
        x1="42"
        y1="63"
        x2="46"
        y2="62.5"
        stroke="#94A3B8"
        strokeWidth="1.2"
        strokeLinecap="round"
      />

      {/* Warm friendly eye */}
      <circle cx="38" cy="29.5" r="4.4" fill="#FFFFFF" stroke="#1E293B" strokeWidth="1.6" />
      <circle cx="37.4" cy="29.5" r="1.9" fill="#0F172A" />
      <circle cx="36.6" cy="28.6" r="0.7" fill="#FFFFFF" />
      {/* Gentle brow arch */}
      <path
        d="M34 23.8 C36.5 22.3 39.5 22.3 42 23.8"
        stroke="#1E293B"
        strokeWidth="1.6"
        strokeLinecap="round"
      />

      {/* Beak */}
      <path
        d="M29 29 L21 31.5 L29 34 Z"
        fill="#F59E0B"
        stroke="#1E293B"
        strokeWidth="1.8"
        strokeLinejoin="round"
      />
      <ellipse cx="29.5" cy="29.5" rx="2" ry="1.4" fill="#F8FAFC" stroke="#1E293B" strokeWidth="1.2" />

      {/* Helper headset / phone when assisting */}
      {mood === 'onHold' && (
        <path
          d="M25 36 C21 40 21 48 26 52"
          stroke="#D97706"
          strokeWidth="2.8"
          strokeLinecap="round"
        />
      )}

      {/* Friendly travel camera for nearby outings */}
      {mood === 'camera' && (
        <g>
          <path
            d="M35 42 L24 52"
            stroke="#D97706"
            strokeWidth="1.8"
            strokeLinecap="round"
          />
          <rect
            x="14"
            y="49"
            width="18"
            height="13"
            rx="2.5"
            fill="#334155"
            stroke="#1E293B"
            strokeWidth="1.8"
          />
          <rect x="25" y="46.5" width="4" height="2.5" rx="0.8" fill="#F59E0B" />
          <circle
            cx="22"
            cy="55.5"
            r="4.2"
            fill="#0F172A"
            stroke="#E2E8F0"
            strokeWidth="1.6"
          />
          <circle cx="22" cy="55.5" r="1.6" fill="#38BDF8" />
        </g>
      )}
    </svg>
  );
};

