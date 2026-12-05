import React from 'react';

interface TournamentLogoProps {
  logoUrl?: string | null;
  size?: 'sm' | 'md' | 'lg';
}

export const TournamentLogo: React.FC<TournamentLogoProps> = ({ logoUrl, size = 'md' }) => {
  const dims =
    size === 'sm'
      ? 'w-16 h-8 sm:w-20 sm:h-10'
      : size === 'lg'
        ? 'w-32 h-16 sm:w-40 sm:h-20 lg:w-44 lg:h-[5.5rem]'
        : 'w-24 h-12';

  if (logoUrl) {
    return (
      <img
        src={logoUrl}
        alt="Kori Premier League Logo"
        className={`${dims} block shrink-0 object-contain`}
      />
    );
  }

  return (
    <div className={`${dims} shrink-0`} aria-hidden="true">
      <svg viewBox="0 0 80 88" className="w-full h-full" fill="none">
        <path
          d="M10 8H70V42C70 61.5 54 74.5 40 80C26 74.5 10 61.5 10 42V8Z"
          fill="#111722"
          stroke="#B7F34A"
          strokeWidth="3"
        />
        <path d="M18 16H62V26H18V16Z" fill="#B7F34A" />
        <path
          d="M28 36V56M28 46L39 36M32 43L41 56M47 36V56M47 36H54C57 36 59 38 59 41C59 44 57 46 54 46H47"
          stroke="#FFFFFF"
          strokeWidth="3.2"
          strokeLinecap="square"
          strokeLinejoin="miter"
        />
        <text
          x="40"
          y="23.5"
          textAnchor="middle"
          fill="#080B10"
          fontSize="8.5"
          fontWeight="800"
          fontFamily="Barlow Condensed, sans-serif"
          letterSpacing="1.5"
        >
          SEASON 2
        </text>
      </svg>
    </div>
  );
};
