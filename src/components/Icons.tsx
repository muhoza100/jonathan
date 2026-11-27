import React from 'react';

export type IconName =
  | 'sword'
  | 'chat'
  | 'archive'
  | 'star'
  | 'music'
  | 'camera'
  | 'gear'
  | 'dots'
  | 'back'
  | 'prev'
  | 'next'
  | 'play'
  | 'pause'
  | 'heart'
  | 'vol'
  | 'ai'
  | 'focus';

export function Icon({
  name,
  filled = false,
  size = 20,
}: {
  name: IconName;
  filled?: boolean;
  size?: number;
}) {
  const fill = filled ? 'currentColor' : 'none';
  return (
    <svg
      className="ic"
      viewBox="0 0 24 24"
      width={size}
      height={size}
      fill={fill}
      stroke="currentColor"
      strokeWidth={1.6}
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
    >
      {name === 'sword' && (
        <path d="M14.5 17.5L3 6V3h3l11.5 11.5M13 19l6-6M16 16l4 4M19 21l2-2" />
      )}
      {name === 'chat' && (
        <path d="M21 12a8 8 0 0 1-11.6 7.1L4 20l1-4.6A8 8 0 1 1 21 12z" />
      )}
      {name === 'archive' && (
        <path d="M3 5h18v4H3zM5 9v10h14V9M10 13h4" />
      )}
      {name === 'star' && (
        <path d="M12 3l2.7 5.6 6.1.9-4.4 4.3 1 6.1L12 17l-5.4 2.9 1-6.1L3.2 9.5l6.1-.9z" />
      )}
      {name === 'music' && (
        <>
          <path d="M9 18V6l11-2v12" />
          <circle cx="6.5" cy="18" r="2.5" />
          <circle cx="17.5" cy="16" r="2.5" />
        </>
      )}
      {name === 'camera' && (
        <>
          <rect x="3" y="3" width="18" height="18" rx="4" />
          <circle cx="12" cy="12" r="4" />
          <circle cx="17.5" cy="6.5" r=".6" />
        </>
      )}
      {name === 'gear' && (
        <>
          <circle cx="12" cy="12" r="3" />
          <path d="M19.4 15a1.7 1.7 0 0 0 .3 1.9l.1.1a2 2 0 1 1-2.8 2.8l-.1-.1a1.7 1.7 0 0 0-1.9-.3 1.7 1.7 0 0 0-1 1.5V21a2 2 0 1 1-4 0v-.1a1.7 1.7 0 0 0-1.1-1.5 1.7 1.7 0 0 0-1.9.3l-.1.1a2 2 0 1 1-2.8-2.8l.1-.1a1.7 1.7 0 0 0 .3-1.9 1.7 1.7 0 0 0-1.5-1H3a2 2 0 1 1 0-4h.1a1.7 1.7 0 0 0 1.5-1.1 1.7 1.7 0 0 0-.3-1.9l-.1-.1a2 2 0 1 1 2.8-2.8l.1.1a1.7 1.7 0 0 0 1.9.3H9a1.7 1.7 0 0 0 1-1.5V3a2 2 0 1 1 4 0v.1a1.7 1.7 0 0 0 1 1.5 1.7 1.7 0 0 0 1.9-.3l.1-.1a2 2 0 1 1 2.8 2.8l-.1.1a1.7 1.7 0 0 0-.3 1.9V9a1.7 1.7 0 0 0 1.5 1H21a2 2 0 1 1 0 4h-.1a1.7 1.7 0 0 0-1.5 1z" />
        </>
      )}
      {name === 'dots' && (
        <>
          <circle cx="12" cy="5" r="1.3" />
          <circle cx="12" cy="12" r="1.3" />
          <circle cx="12" cy="19" r="1.3" />
        </>
      )}
      {name === 'back' && <path d="M15 5l-7 7 7 7" />}
      {name === 'prev' && <path d="M19 5v14L9 12zM6 5v14" />}
      {name === 'next' && <path d="M5 5v14l10-7zM18 5v14" />}
      {name === 'play' && <path d="M7 4l13 8-13 8z" />}
      {name === 'pause' && <path d="M7 4h4v16H7zM13 4h4v16h-4z" />}
      {name === 'heart' && (
        <path d="M20.8 5.6a5 5 0 0 0-7.1 0L12 7.3l-1.7-1.7a5 5 0 0 0-7.1 7.1L12 21.4l8.8-8.7a5 5 0 0 0 0-7.1z" />
      )}
      {name === 'vol' && <path d="M4 9v6h4l5 4V5L8 9zM16 9a4 4 0 0 1 0 6" />}
      {name === 'ai' && (
        <>
          <path d="M12 3l1.9 5.1L19 10l-5.1 1.9L12 17l-1.9-5.1L5 10l5.1-1.9z" />
          <path d="M19 16l.8 2.2L22 19l-2.2.8L19 22l-.8-2.2L16 19l2.2-.8z" />
          <path d="M5 3l.6 1.4L7 5l-1.4.6L5 7l-.6-1.4L3 5l1.4-.6z" />
        </>
      )}
      {name === 'focus' && (
        <>
          <circle cx="12" cy="13" r="8" />
          <circle cx="12" cy="13" r="3.2" />
          <path d="M12 13V9.5M10 2h4M12 2v3" />
        </>
      )}
    </svg>
  );
}

export function AvoLogo({ size = 38 }: { size?: number }) {
  return (
    <svg
      className="lg"
      viewBox="0 0 100 100"
      width={size}
      height={size}
      role="img"
      aria-label="AVO"
    >
      <defs>
        <linearGradient id="avoFrame" x1="0" y1="0" x2="1" y2="1">
          <stop offset="0" stopColor="#1b2a22" />
          <stop offset="1" stopColor="#0c1510" />
        </linearGradient>
        <linearGradient id="avoRim" x1="0" y1="0" x2="1" y2="1">
          <stop offset="0" stopColor="#68B947" />
          <stop offset="1" stopColor="#3b7a2c" />
        </linearGradient>
        <linearGradient id="avoFlesh" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0" stopColor="#a9df7c" />
          <stop offset="1" stopColor="#68B947" />
        </linearGradient>
      </defs>
      <rect
        x="4"
        y="4"
        width="92"
        height="92"
        rx="24"
        fill="url(#avoFrame)"
        stroke="url(#avoRim)"
        strokeWidth="2.5"
      />
      <path
        d="M50 15 C64 15 76 42 76 62 C76 77 65 86 50 86 C35 86 24 77 24 62 C24 42 36 15 50 15 Z"
        fill="#4A8B3B"
        stroke="#68B947"
        strokeWidth="2.8"
      />
      <path
        d="M50 22 C60 22 69 44 69 61 C69 73 61 80 50 80 C39 80 31 73 31 61 C31 44 40 22 50 22 Z"
        fill="url(#avoFlesh)"
      />
      <circle cx="50" cy="60" r="15.5" fill="#5C3A21" stroke="#FFFFFF" strokeWidth="2.8" />
      <circle cx="50" cy="60" r="8.5" fill="none" stroke="#FFFFFF" strokeWidth="1.8" opacity="0.85" />
      <circle cx="50" cy="60" r="3.6" fill="#FFFFFF" />
    </svg>
  );
}

export function BackgroundArt() {
  return (
    <svg
      className="bgart"
      viewBox="0 0 1440 900"
      preserveAspectRatio="xMidYMid slice"
      aria-hidden="true"
    >
      <defs>
        <linearGradient id="leafSky" x1="0" y1="0" x2="1" y2="1">
          <stop offset="0" stopColor="#071c13" />
          <stop offset="0.5" stopColor="#0d2f1e" />
          <stop offset="1" stopColor="#061710" />
        </linearGradient>
        <radialGradient id="canopyGlow1" cx="0.22" cy="0.18" r="0.55">
          <stop offset="0" stopColor="#4ade80" stopOpacity="0.22" />
          <stop offset="0.55" stopColor="#15803d" stopOpacity="0.1" />
          <stop offset="1" stopColor="#061710" stopOpacity="0" />
        </radialGradient>
        <radialGradient id="canopyGlow2" cx="0.82" cy="0.78" r="0.58">
          <stop offset="0" stopColor="#34d399" stopOpacity="0.2" />
          <stop offset="0.55" stopColor="#166534" stopOpacity="0.1" />
          <stop offset="1" stopColor="#061710" stopOpacity="0" />
        </radialGradient>
        <linearGradient id="leafDark" x1="0" y1="0" x2="1" y2="1">
          <stop offset="0" stopColor="#166534" />
          <stop offset="1" stopColor="#0a361d" />
        </linearGradient>
        <linearGradient id="leafMid" x1="0" y1="0" x2="1" y2="1">
          <stop offset="0" stopColor="#22c55e" />
          <stop offset="0.6" stopColor="#15803d" />
          <stop offset="1" stopColor="#0f4c28" />
        </linearGradient>
        <linearGradient id="leafBright" x1="0" y1="0" x2="0.8" y2="1">
          <stop offset="0" stopColor="#4ade80" />
          <stop offset="0.55" stopColor="#16a34a" />
          <stop offset="1" stopColor="#14532d" />
        </linearGradient>
        <g id="leafShape">
          <path d="M0,0 C34,-64 116,-88 186,-54 C144,18 76,46 0,0 Z" />
          <path
            d="M4,-1 C66,-28 124,-43 178,-51"
            fill="none"
            stroke="#bbf7d0"
            strokeOpacity="0.28"
            strokeWidth="2.2"
            strokeLinecap="round"
          />
          <path
            d="M52,-19 L74,-44 M88,-30 L114,-53 M124,-39 L146,-55 M62,-18 L92,-6 M98,-28 L128,-19"
            fill="none"
            stroke="#bbf7d0"
            strokeOpacity="0.18"
            strokeWidth="1.4"
            strokeLinecap="round"
          />
        </g>
        <g id="broadLeaf">
          <path d="M0,0 C20,-95 110,-150 215,-120 C205,-18 115,48 0,0 Z" />
          <path
            d="M6,-3 C84,-52 152,-88 206,-114"
            fill="none"
            stroke="#dcfce7"
            strokeOpacity="0.24"
            strokeWidth="2.5"
            strokeLinecap="round"
          />
          <path
            d="M58,-34 L72,-78 M104,-60 L122,-102 M146,-84 L164,-116 M74,-34 L118,-22 M118,-60 L158,-52"
            fill="none"
            stroke="#dcfce7"
            strokeOpacity="0.16"
            strokeWidth="1.5"
            strokeLinecap="round"
          />
        </g>
      </defs>

      <rect width="1440" height="900" fill="url(#leafSky)" />
      <rect width="1440" height="900" fill="url(#canopyGlow1)" />
      <rect width="1440" height="900" fill="url(#canopyGlow2)" />

      {/* Back canopy layer */}
      <g opacity="0.52" fill="url(#leafDark)">
        <use href="#broadLeaf" transform="translate(-40 160) rotate(24) scale(1.6)" />
        <use href="#broadLeaf" transform="translate(120 -30) rotate(68) scale(1.45)" />
        <use href="#broadLeaf" transform="translate(1320 40) rotate(148) scale(1.7)" />
        <use href="#broadLeaf" transform="translate(1480 340) rotate(192) scale(1.5)" />
        <use href="#broadLeaf" transform="translate(110 890) rotate(-32) scale(1.65)" />
        <use href="#broadLeaf" transform="translate(1370 920) rotate(-142) scale(1.75)" />
        <use href="#leafShape" transform="translate(480 860) rotate(-52) scale(1.3)" />
        <use href="#leafShape" transform="translate(940 60) rotate(126) scale(1.35)" />
      </g>

      {/* Mid foliage fronds */}
      <g opacity="0.68" fill="url(#leafMid)">
        <use href="#leafShape" transform="translate(-30 320) rotate(10) scale(1.4)" />
        <use href="#leafShape" transform="translate(20 510) rotate(-14) scale(1.25)" />
        <use href="#leafShape" transform="translate(230 90) rotate(48) scale(1.2)" />
        <use href="#leafShape" transform="translate(1190 120) rotate(134) scale(1.3)" />
        <use href="#leafShape" transform="translate(1450 540) rotate(168) scale(1.4)" />
        <use href="#leafShape" transform="translate(1240 760) rotate(-156) scale(1.35)" />
        <use href="#leafShape" transform="translate(280 790) rotate(-42) scale(1.3)" />
        <use href="#leafShape" transform="translate(720 910) rotate(-84) scale(1.25)" />
        <use href="#leafShape" transform="translate(690 -20) rotate(86) scale(1.15)" />
      </g>

      {/* Sunlit foreground accent leaves */}
      <g opacity="0.58" fill="url(#leafBright)">
        <use href="#leafShape" transform="translate(55 70) rotate(35) scale(1.05)" />
        <use href="#leafShape" transform="translate(-15 740) rotate(-25) scale(1.15)" />
        <use href="#leafShape" transform="translate(1390 210) rotate(155) scale(1.1)" />
        <use href="#leafShape" transform="translate(1330 850) rotate(-128) scale(1.18)" />
        <use href="#leafShape" transform="translate(410 15) rotate(62) scale(0.85)" />
        <use href="#leafShape" transform="translate(1050 885) rotate(-108) scale(0.92)" />
      </g>

      {/* Subtle ambient leaf sparkles */}
      <g fill="#bbf7d0" opacity="0.22">
        <circle cx="340" cy="190" r="2.2" />
        <circle cx="590" cy="120" r="1.6" />
        <circle cx="880" cy="240" r="2" />
        <circle cx="1120" cy="360" r="1.8" />
        <circle cx="260" cy="540" r="2" />
        <circle cx="960" cy="680" r="2.2" />
        <circle cx="520" cy="740" r="1.5" />
      </g>
    </svg>
  );
}
