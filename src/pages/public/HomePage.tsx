import React from 'react';
import { Link } from 'react-router-dom';
import { motion } from 'framer-motion';
import {
  ArrowRight,
  Calendar,
  ChevronRight,
  Image as ImageIcon,
  Info,
  MapPin,
  Radio,
  Shield,
  Trophy,
} from 'lucide-react';
import { useSeason } from '@/context/SeasonContext';
import { useGallery, useMatches, useStandings, useTeams } from '@/hooks/useLeagueData';
import { StadiumBackdrop } from '@/components/ui/StadiumBackdrop';
import { TournamentLogo } from '@/components/ui/TournamentLogo';
import { TeamBadge } from '@/components/ui/TeamBadge';
import { MatchCard } from '@/components/league/MatchCard';
import { StandingsTable } from '@/components/league/StandingsTable';
import { SkeletonBlock, TableSkeleton } from '@/components/ui/LoadingSkeleton';
import { formatKickoffTime, formatMatchDate } from '@/lib/formatters';

export const HomePage: React.FC = () => {
  const { activeSeason, settings } = useSeason();
  const { matches, loading: matchesLoading, error: matchesError } = useMatches({ realtime: true });
  const { standings, loading: standingsLoading, error: standingsError } = useStandings();
  const { teams, loading: teamsLoading, error: teamsError } = useTeams();
  const { images, loading: galleryLoading } = useGallery();

  const dataError = matchesError || standingsError || teamsError;

  const liveMatches = matches.filter((m) => m.status === 'Live' || m.status === 'Half Time');
  const completedMatches = [...matches]
    .filter((m) => m.status === 'Full Time')
    .sort((a, b) => `${b.match_date}${b.kickoff_time}`.localeCompare(`${a.match_date}${a.kickoff_time}`));
  const upcomingMatches = matches.filter((m) => m.status === 'Upcoming');

  const latestResult = completedMatches[0] ?? null;
  const nextUpcoming = upcomingMatches[0] ?? null;
  const recentResults = completedMatches.slice(0, 4);
  const upcomingList = upcomingMatches.slice(0, 4);
  const latestPhotos = images.slice(0, 6);

  const standingsByTeamId = new Map(standings.map((s) => [s.team_id, s]));

  return (
    <div>
      {/* HERO SECTION */}
      <section className="relative min-h-[520px] lg:min-h-[580px] flex items-center border-b border-[#263142] overflow-hidden">
        <StadiumBackdrop bannerUrl={settings.banner_url} />

        <div className="relative z-10 max-w-7xl mx-auto w-full px-4 sm:px-6 py-16 md:py-24">
          <motion.div
            initial={{ opacity: 0, y: 14 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.45 }}
            className="max-w-3xl"
          >
            <div className="flex items-center gap-3 sm:gap-4 mb-6">
              <TournamentLogo logoUrl={settings.logo_url} size="lg" />
              <div className="flex flex-wrap items-center gap-2">
                <span className="px-3 py-1 bg-[#B7F34A] text-[#080B10] font-display font-extrabold text-xs sm:text-sm uppercase tracking-widest rounded-sm">
                  {activeSeason.name}
                </span>
                <span className="px-3 py-1 bg-[#151D29] border border-[#263142] text-white font-mono text-xs sm:text-sm rounded-sm">
                  {activeSeason.year}
                </span>
              </div>
            </div>

            <h1 className="font-display font-extrabold text-5xl sm:text-6xl lg:text-7xl uppercase tracking-tight leading-[0.95] text-white">
              {settings.tournament_title || 'KORI PREMIER LEAGUE'}
            </h1>
            <p className="mt-4 text-base sm:text-lg text-[#9CA3AF] max-w-2xl leading-relaxed">
              {settings.description}
            </p>

            <div className="mt-8 flex flex-wrap items-center gap-3.5">
              <Link to="/fixtures" className="kpl-btn-primary">
                VIEW FIXTURES
                <ArrowRight className="w-4 h-4" />
              </Link>
              <Link to="/standings" className="kpl-btn-secondary">
                <Trophy className="w-4 h-4 text-[#B7F34A]" />
                POINTS TABLE
              </Link>
            </div>
          </motion.div>
        </div>
      </section>

      <div className="max-w-7xl mx-auto px-4 sm:px-6 py-10 space-y-14">
        {dataError && (
          <div className="p-4 rounded bg-[#EF4444]/10 border border-[#EF4444]/40 text-sm text-[#EF4444]">
            {dataError}
          </div>
        )}
        {/* 1. LATEST MATCH RESULT & 2. NEXT UPCOMING MATCH */}
        <section className="grid grid-cols-1 lg:grid-cols-2 gap-6">
          <div>
            <div className="flex items-center justify-between mb-3">
              <h2 className="font-display text-2xl font-bold uppercase tracking-wide">
                LATEST MATCH RESULT
              </h2>
              <Link
                to="/fixtures"
                className="text-xs font-display font-bold uppercase tracking-wider text-[#B7F34A] hover:underline"
              >
                ALL RESULTS →
              </Link>
            </div>
            {matchesLoading ? (
              <SkeletonBlock className="h-44" />
            ) : latestResult ? (
              <MatchCard match={latestResult} />
            ) : (
              <div className="kpl-panel p-6 flex items-center justify-between gap-4 min-h-[164px]">
                <div>
                  <div className="font-display text-lg font-bold uppercase text-white">
                    NO COMPLETED MATCHES YET
                  </div>
                  <p className="text-sm text-[#9CA3AF] mt-1">
                    Verified full-time results for {activeSeason.name} will appear here once matches
                    conclude.
                  </p>
                </div>
                <Trophy className="w-8 h-8 text-[#263142] shrink-0" />
              </div>
            )}
          </div>

          <div>
            <div className="flex items-center justify-between mb-3">
              <h2 className="font-display text-2xl font-bold uppercase tracking-wide">
                NEXT UPCOMING MATCH
              </h2>
              <Link
                to="/fixtures"
                className="text-xs font-display font-bold uppercase tracking-wider text-[#B7F34A] hover:underline"
              >
                FULL SCHEDULE →
              </Link>
            </div>
            {matchesLoading ? (
              <SkeletonBlock className="h-44" />
            ) : nextUpcoming ? (
              <MatchCard match={nextUpcoming} />
            ) : (
              <div className="kpl-panel p-6 flex items-center justify-between gap-4 min-h-[164px]">
                <div>
                  <div className="font-display text-lg font-bold uppercase text-white">
                    NO UPCOMING FIXTURES SCHEDULED
                  </div>
                  <p className="text-sm text-[#9CA3AF] mt-1">
                    New fixtures for {activeSeason.name} will appear here as soon as administrators
                    publish the schedule.
                  </p>
                </div>
                <Calendar className="w-8 h-8 text-[#263142] shrink-0" />
              </div>
            )}
          </div>
        </section>

        {/* 3. LIVE MATCH SECTION */}
        <section>
          <div className="flex items-center justify-between mb-4">
            <div className="flex items-center gap-2.5">
              <span
                className={`w-2.5 h-2.5 rounded-full ${
                  liveMatches.length > 0 ? 'bg-[#B7F34A] animate-pulse' : 'bg-[#263142]'
                }`}
              />
              <h2 className="font-display text-2xl sm:text-3xl font-bold uppercase tracking-wide">
                LIVE MATCH CENTRE
              </h2>
            </div>
            <Link
              to="/live"
              className="inline-flex items-center gap-1 text-xs font-display font-bold uppercase tracking-wider text-[#B7F34A] hover:underline"
            >
              OPEN LIVE CENTRE <ChevronRight className="w-4 h-4" />
            </Link>
          </div>

          {liveMatches.length > 0 ? (
            <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
              {liveMatches.map((match) => (
                <MatchCard key={match.id} match={match} />
              ))}
            </div>
          ) : (
            <div className="kpl-panel-subtle p-6 sm:p-8 flex flex-col md:flex-row md:items-center justify-between gap-4">
              <div className="flex items-start gap-4">
                <div className="w-11 h-11 rounded bg-[#151D29] border border-[#263142] flex items-center justify-center shrink-0">
                  <Radio className="w-5 h-5 text-[#9CA3AF]" />
                </div>
                <div>
                  <div className="font-display text-xl font-bold uppercase text-white">
                    NO LIVE MATCH IN PROGRESS
                  </div>
                  {nextUpcoming ? (
                    <p className="text-sm text-[#9CA3AF] mt-1">
                      Next kickoff:{' '}
                      <strong className="text-white">
                        {nextUpcoming.home_team?.name} vs {nextUpcoming.away_team?.name}
                      </strong>{' '}
                      on {formatMatchDate(nextUpcoming.match_date)} at{' '}
                      {formatKickoffTime(nextUpcoming.kickoff_time)} ({nextUpcoming.venue}).
                    </p>
                  ) : (
                    <p className="text-sm text-[#9CA3AF] mt-1">
                      When a match kicks off, live scores, match clock, and real-time events stream
                      here automatically.
                    </p>
                  )}
                </div>
              </div>
              <Link to="/live" className="kpl-btn-secondary text-sm py-2 px-4 shrink-0">
                MATCH CENTRE
              </Link>
            </div>
          )}
        </section>

        {/* 4. CURRENT POINTS TABLE PREVIEW */}
        <section>
          <div className="flex items-center justify-between mb-4">
            <div>
              <h2 className="font-display text-2xl sm:text-3xl font-bold uppercase tracking-wide">
                POINTS TABLE
              </h2>
              <p className="text-xs text-[#9CA3AF] uppercase tracking-wider mt-0.5">
                {activeSeason.name} STANDINGS PREVIEW
              </p>
            </div>
            <Link
              to="/standings"
              className="inline-flex items-center gap-1 text-xs font-display font-bold uppercase tracking-wider text-[#B7F34A] hover:underline"
            >
              FULL TABLE <ChevronRight className="w-4 h-4" />
            </Link>
          </div>

          {standingsLoading ? (
            <TableSkeleton rows={5} />
          ) : standings.length > 0 ? (
            <StandingsTable
              standings={standings}
              qualifyingSpots={settings.qualifying_spots}
              compact
            />
          ) : (
            <div className="kpl-panel p-8 text-center text-sm text-[#9CA3AF]">
              No standings records available for {activeSeason.name} yet.
            </div>
          )}
        </section>

        {/* 5. ALL FIVE TEAMS */}
        <section>
          <div className="flex items-center justify-between mb-4">
            <div>
              <h2 className="font-display text-2xl sm:text-3xl font-bold uppercase tracking-wide">
                PARTICIPATING CLUBS
              </h2>
              <p className="text-xs text-[#9CA3AF] uppercase tracking-wider mt-0.5">
                {activeSeason.name} CONFIRMED TEAMS
              </p>
            </div>
            <Link
              to="/teams"
              className="inline-flex items-center gap-1 text-xs font-display font-bold uppercase tracking-wider text-[#B7F34A] hover:underline"
            >
              ALL TEAMS <ChevronRight className="w-4 h-4" />
            </Link>
          </div>

          {teamsLoading ? (
            <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-5 gap-4">
              {Array.from({ length: 5 }).map((_, i) => (
                <SkeletonBlock key={i} className="h-44" />
              ))}
            </div>
          ) : teams.length > 0 ? (
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-4">
              {teams.map((team) => {
                const stats = standingsByTeamId.get(team.id);
                return (
                  <Link
                    key={team.id}
                    to={`/teams/${team.slug || team.id}`}
                    className="kpl-panel p-5 hover:border-[#B7F34A]/60 transition-colors flex flex-col items-center text-center group"
                  >
                    <div
                      className="w-full h-1 rounded-sm mb-4"
                      style={{ backgroundColor: team.primary_color }}
                    />
                    <TeamBadge team={team} size="lg" />
                    <h3 className="mt-3 font-display font-bold text-xl uppercase tracking-wide text-white group-hover:text-[#B7F34A] transition-colors">
                      {team.name}
                    </h3>
                    <div className="mt-2 text-xs text-[#9CA3AF]">
                      {stats ? `${stats.played} P • ${stats.points} PTS` : '0 P • 0 PTS'}
                    </div>
                  </Link>
                );
              })}
            </div>
          ) : (
            <div className="kpl-panel p-8 text-center text-sm text-[#9CA3AF]">
              No teams registered for {activeSeason.name}.
            </div>
          )}
        </section>

        {/* 6. RECENT RESULTS & 7. UPCOMING FIXTURES */}
        <section className="grid grid-cols-1 lg:grid-cols-2 gap-8">
          <div>
            <div className="flex items-center justify-between mb-4">
              <h2 className="font-display text-2xl font-bold uppercase tracking-wide">
                RECENT RESULTS
              </h2>
              <Link
                to="/fixtures?filter=Completed"
                className="text-xs font-display font-bold uppercase tracking-wider text-[#B7F34A] hover:underline"
              >
                VIEW ALL →
              </Link>
            </div>
            {recentResults.length > 0 ? (
              <div className="space-y-3">
                {recentResults.map((match) => (
                  <MatchCard key={match.id} match={match} compact />
                ))}
              </div>
            ) : (
              <div className="kpl-panel p-6 text-sm text-[#9CA3AF]">
                No completed matches recorded yet in {activeSeason.name}.
              </div>
            )}
          </div>

          <div>
            <div className="flex items-center justify-between mb-4">
              <h2 className="font-display text-2xl font-bold uppercase tracking-wide">
                UPCOMING FIXTURES
              </h2>
              <Link
                to="/fixtures?filter=Upcoming"
                className="text-xs font-display font-bold uppercase tracking-wider text-[#B7F34A] hover:underline"
              >
                VIEW ALL →
              </Link>
            </div>
            {upcomingList.length > 0 ? (
              <div className="space-y-3">
                {upcomingList.map((match) => (
                  <MatchCard key={match.id} match={match} compact />
                ))}
              </div>
            ) : (
              <div className="kpl-panel p-6 text-sm text-[#9CA3AF]">
                No upcoming fixtures scheduled yet in {activeSeason.name}.
              </div>
            )}
          </div>
        </section>

        {/* 8. LATEST GALLERY PHOTOS */}
        <section>
          <div className="flex items-center justify-between mb-4">
            <h2 className="font-display text-2xl sm:text-3xl font-bold uppercase tracking-wide">
              LATEST GALLERY
            </h2>
            <Link
              to="/gallery"
              className="inline-flex items-center gap-1 text-xs font-display font-bold uppercase tracking-wider text-[#B7F34A] hover:underline"
            >
              FULL GALLERY <ChevronRight className="w-4 h-4" />
            </Link>
          </div>

          {galleryLoading ? (
            <div className="grid grid-cols-2 md:grid-cols-3 lg:grid-cols-6 gap-3">
              {Array.from({ length: 6 }).map((_, i) => (
                <SkeletonBlock key={i} className="aspect-[4/3]" />
              ))}
            </div>
          ) : latestPhotos.length > 0 ? (
            <div className="grid grid-cols-2 md:grid-cols-3 lg:grid-cols-6 gap-3">
              {latestPhotos.map((img) => (
                <Link
                  key={img.id}
                  to="/gallery"
                  className="group relative aspect-[4/3] kpl-panel overflow-hidden"
                >
                  <img
                    src={img.image_url}
                    alt={img.caption || 'Tournament photo'}
                    loading="lazy"
                    className="w-full h-full object-cover group-hover:scale-105 transition-transform duration-300"
                  />
                </Link>
              ))}
            </div>
          ) : (
            <div className="kpl-panel p-6 flex items-center gap-4 text-sm text-[#9CA3AF]">
              <ImageIcon className="w-6 h-6 text-[#263142] shrink-0" />
              <span>Matchday photography and team albums will appear here once uploaded.</span>
            </div>
          )}
        </section>

        {/* 9. TOURNAMENT INFORMATION */}
        <section className="kpl-panel p-6 sm:p-8">
          <div className="grid grid-cols-1 lg:grid-cols-3 gap-6 items-start">
            <div className="lg:col-span-2">
              <div className="inline-flex items-center gap-2 text-xs font-display font-bold uppercase tracking-widest text-[#B7F34A] mb-2">
                <Info className="w-4 h-4" />
                TOURNAMENT INFORMATION
              </div>
              <h2 className="font-display text-3xl font-bold uppercase tracking-wide text-white">
                {settings.tournament_title} — {activeSeason.name} ({activeSeason.year})
              </h2>
              <p className="mt-3 text-sm text-[#9CA3AF] leading-relaxed">{settings.format_text}</p>
              <p className="mt-2 text-sm text-[#9CA3AF] leading-relaxed">{settings.rules_text}</p>
            </div>

            <div className="bg-[#111722] border border-[#263142] rounded p-5 space-y-3 text-sm">
              <div className="flex items-center justify-between">
                <span className="text-[#9CA3AF]">Win / Draw / Loss</span>
                <span className="font-mono font-bold text-white">
                  {settings.win_points} / {settings.draw_points} / {settings.loss_points} PTS
                </span>
              </div>
              <div className="flex items-center justify-between">
                <span className="text-[#9CA3AF]">Match Duration</span>
                <span className="font-mono font-bold text-white">
                  {settings.match_duration_minutes} MIN
                </span>
              </div>
              <div className="flex items-center justify-between">
                <span className="text-[#9CA3AF]">Qualifying Spots</span>
                <span className="font-mono font-bold text-[#B7F34A]">
                  TOP {settings.qualifying_spots}
                </span>
              </div>
              <div className="flex items-center justify-between gap-2">
                <span className="text-[#9CA3AF] inline-flex items-center gap-1">
                  <MapPin className="w-3.5 h-3.5" /> Venue
                </span>
                <span className="font-medium text-white truncate">{settings.default_venue}</span>
              </div>
              <div className="pt-2">
                <Link to="/about" className="w-full kpl-btn-secondary py-2 text-xs">
                  <Shield className="w-3.5 h-3.5 text-[#B7F34A]" />
                  COMPETITION RULES & INFO
                </Link>
              </div>
            </div>
          </div>
        </section>
      </div>
    </div>
  );
};
