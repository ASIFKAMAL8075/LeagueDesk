import React from 'react';
import { Team } from '@/types/database';

interface TeamBadgeProps {
  team?: Partial<Team> | null;
  size?: 'xs' | 'sm' | 'md' | 'lg' | 'xl';
  className?: string;
}

const SIZE_MAP = {
  xs: 'w-6 h-6 text-[9px]',
  sm: 'w-8 h-8 text-[10px]',
  md: 'w-11 h-11 text-xs',
  lg: 'w-16 h-16 text-base',
  xl: 'w-24 h-24 text-2xl',
};

export const TeamBadge: React.FC<TeamBadgeProps> = ({ team, size = 'md', className = '' }) => {
  const color = team?.primary_color || '#B7F34A';
  const shortName =
    team?.short_name ||
    (team?.name
      ? team.name
          .replace(/\bFC\b/gi, '')
          .trim()
          .slice(0, 3)
          .toUpperCase()
      : 'KPL');

  if (team?.logo_url) {
    return (
      <div
        className={`relative shrink-0 rounded flex items-center justify-center bg-[#080B10] border border-[#263142] overflow-hidden p-1 ${SIZE_MAP[size]} ${className}`}
      >
        <img
          src={team.logo_url}
          alt={team.name ? `${team.name} logo` : 'Team logo'}
          loading="lazy"
          className="w-full h-full object-contain"
        />
      </div>
    );
  }

  return (
    <div
      className={`relative shrink-0 flex items-center justify-center select-none ${SIZE_MAP[size]} ${className}`}
      aria-label={team?.name ? `${team.name} placeholder crest` : 'Club crest'}
    >
      <svg viewBox="0 0 64 72" className="w-full h-full" fill="none">
        <path
          d="M8 8H56V34C56 50.5 43.2 61.8 32 66C20.8 61.8 8 50.5 8 34V8Z"
          fill="#111722"
          stroke={color}
          strokeWidth="3.5"
        />
        <path d="M12 16H52V22H12V16Z" fill={color} fillOpacity="0.22" />
        <path d="M12 12H52" stroke={color} strokeWidth="2" strokeOpacity="0.6" />
      </svg>
      <span
        className="absolute inset-0 flex items-center justify-center font-display font-extrabold tracking-wider pt-1"
        style={{ color: '#FFFFFF' }}
      >
        {shortName}
      </span>
    </div>
  );
};
