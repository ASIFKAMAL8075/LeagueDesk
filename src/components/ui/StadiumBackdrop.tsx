import React from 'react';

interface StadiumBackdropProps {
  bannerUrl?: string | null;
}

export const StadiumBackdrop: React.FC<StadiumBackdropProps> = ({ bannerUrl }) => {
  return (
    <div className="absolute inset-0 overflow-hidden pointer-events-none select-none" aria-hidden="true">
      {bannerUrl ? (
        <img
          src={bannerUrl}
          alt=""
          className="w-full h-full object-cover opacity-30"
        />
      ) : null}

      {/* Architectural Dark Stadium Geometry & Floodlights */}
      <svg
        viewBox="0 0 1440 680"
        preserveAspectRatio="xMidYMid slice"
        className="w-full h-full opacity-90"
      >
        <defs>
          <radialGradient id="floodLeft" cx="18%" cy="10%" r="55%">
            <stop offset="0%" stopColor="#B7F34A" stopOpacity="0.16" />
            <stop offset="45%" stopColor="#1E293B" stopOpacity="0.14" />
            <stop offset="100%" stopColor="#080B10" stopOpacity="0" />
          </radialGradient>
          <radialGradient id="floodRight" cx="82%" cy="10%" r="55%">
            <stop offset="0%" stopColor="#FFFFFF" stopOpacity="0.14" />
            <stop offset="45%" stopColor="#1E293B" stopOpacity="0.14" />
            <stop offset="100%" stopColor="#080B10" stopOpacity="0" />
          </radialGradient>
          <linearGradient id="pitchFade" x1="0" y1="0" x2="0" y2="1">
            <stop offset="0%" stopColor="#080B10" stopOpacity="0.2" />
            <stop offset="65%" stopColor="#080B10" stopOpacity="0.78" />
            <stop offset="100%" stopColor="#080B10" stopOpacity="1" />
          </linearGradient>
        </defs>

        <rect width="1440" height="680" fill="#080B10" />
        <rect width="1440" height="680" fill="url(#floodLeft)" />
        <rect width="1440" height="680" fill="url(#floodRight)" />

        {/* Stadium Tier Arcs */}
        <path
          d="M-100 380 Q720 170 1540 380"
          fill="none"
          stroke="#263142"
          strokeWidth="1.5"
          strokeOpacity="0.6"
        />
        <path
          d="M-100 430 Q720 230 1540 430"
          fill="none"
          stroke="#263142"
          strokeWidth="1"
          strokeOpacity="0.4"
        />

        {/* Perspective Pitch Markings */}
        <g stroke="#B7F34A" strokeOpacity="0.16" strokeWidth="1.5" fill="none">
          <polygon points="180,680 420,440 1020,440 1260,680" />
          <line x1="720" y1="440" x2="720" y2="680" />
          <ellipse cx="720" cy="545" rx="125" ry="42" />
          <circle cx="720" cy="545" r="3" fill="#B7F34A" fillOpacity="0.35" />
          <polygon points="480,680 540,610 900,610 960,680" />
        </g>

        {/* Floodlight Towers */}
        <g fill="#B7F34A" fillOpacity="0.55">
          <rect x="210" y="54" width="60" height="6" rx="1" />
          <rect x="1170" y="54" width="60" height="6" rx="1" />
        </g>
        <g fill="#FFFFFF" fillOpacity="0.45">
          <rect x="214" y="64" width="52" height="3" rx="1" />
          <rect x="1174" y="64" width="52" height="3" rx="1" />
        </g>

        <rect width="1440" height="680" fill="url(#pitchFade)" />
      </svg>

      {/* Crisp bottom vignette */}
      <div className="absolute inset-x-0 bottom-0 h-32 bg-gradient-to-t from-[#080B10] to-transparent" />
    </div>
  );
};
