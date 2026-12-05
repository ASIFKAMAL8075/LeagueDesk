import React from 'react';
import { Link } from 'react-router-dom';
import { Award, MapPin, Shield, Trophy } from 'lucide-react';
import { useSeason } from '@/context/SeasonContext';
import { useTeams } from '@/hooks/useLeagueData';
import { TeamBadge } from '@/components/ui/TeamBadge';

export const AboutPage: React.FC = () => {
  const { activeSeason, settings } = useSeason();
  const { teams } = useTeams();

  return (
    <div className="max-w-6xl mx-auto px-4 sm:px-6 py-10 space-y-10">
      <div className="border-b border-[#263142] pb-6">
        <span className="text-xs font-display font-bold uppercase tracking-widest text-[#B7F34A]">
          OFFICIAL COMPETITION OVERVIEW
        </span>
        <h1 className="font-display font-extrabold text-4xl sm:text-5xl uppercase tracking-tight mt-1">
          ABOUT {settings.tournament_title}
        </h1>
        <p className="mt-3 text-base text-[#9CA3AF] max-w-3xl leading-relaxed">
          {settings.description}
        </p>
      </div>

      {/* Key Competition Specs */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        <div className="kpl-panel p-5">
          <div className="text-xs font-display font-bold uppercase tracking-wider text-[#9CA3AF]">
            ACTIVE SEASON
          </div>
          <div className="font-display text-3xl font-extrabold text-[#B7F34A] mt-1">
            {activeSeason.name} ({activeSeason.year})
          </div>
        </div>

        <div className="kpl-panel p-5">
          <div className="text-xs font-display font-bold uppercase tracking-wider text-[#9CA3AF]">
            POINTS SYSTEM
          </div>
          <div className="font-mono font-bold text-xl text-white mt-2">
            W: {settings.win_points} • D: {settings.draw_points} • L: {settings.loss_points}
          </div>
        </div>

        <div className="kpl-panel p-5">
          <div className="text-xs font-display font-bold uppercase tracking-wider text-[#9CA3AF]">
            MATCH DURATION
          </div>
          <div className="font-mono font-bold text-xl text-white mt-2">
            {settings.match_duration_minutes} MINUTES
          </div>
        </div>

        <div className="kpl-panel p-5">
          <div className="text-xs font-display font-bold uppercase tracking-wider text-[#9CA3AF] inline-flex items-center gap-1">
            <MapPin className="w-3.5 h-3.5 text-[#B7F34A]" /> DEFAULT VENUE
          </div>
          <div className="font-display font-bold text-2xl text-white mt-1.5">
            {settings.default_venue}
          </div>
        </div>
      </div>

      {/* Format & Rules */}
      <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
        <div className="kpl-panel p-6 space-y-3">
          <div className="flex items-center gap-2 text-[#B7F34A] font-display font-bold uppercase tracking-wider text-sm">
            <Trophy className="w-4 h-4" /> TOURNAMENT FORMAT
          </div>
          <p className="text-sm text-[#9CA3AF] leading-relaxed whitespace-pre-line">
            {settings.format_text}
          </p>
          <div className="pt-2 text-xs text-white">
            Qualifying Spots Highlighted: <strong className="text-[#B7F34A]">Top {settings.qualifying_spots}</strong>
          </div>
        </div>

        <div className="kpl-panel p-6 space-y-3">
          <div className="flex items-center gap-2 text-[#B7F34A] font-display font-bold uppercase tracking-wider text-sm">
            <Award className="w-4 h-4" /> COMPETITION RULES & TIE-BREAKERS
          </div>
          <p className="text-sm text-[#9CA3AF] leading-relaxed whitespace-pre-line">
            {settings.rules_text}
          </p>
          <div className="pt-2 text-xs text-[#9CA3AF] uppercase">
            Tie-break order:{' '}
            <span className="text-white">
              {settings.tie_break_order.map((x) => x.replace(/_/g, ' ')).join(' → ')}
            </span>
          </div>
        </div>
      </div>

      {/* Participating Teams */}
      <section className="space-y-4">
        <div className="flex items-center gap-2">
          <Shield className="w-5 h-5 text-[#B7F34A]" />
          <h2 className="font-display text-3xl font-bold uppercase tracking-wide">
            PARTICIPATING TEAMS ({teams.length})
          </h2>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-4">
          {teams.map((team) => (
            <Link
              key={team.id}
              to={`/teams/${team.slug || team.id}`}
              className="kpl-panel p-5 flex flex-col items-center text-center hover:border-[#B7F34A]/60 transition-colors"
            >
              <TeamBadge team={team} size="lg" />
              <div className="mt-3 font-display font-bold text-lg uppercase text-white">
                {team.name}
              </div>
            </Link>
          ))}
        </div>
      </section>
    </div>
  );
};
