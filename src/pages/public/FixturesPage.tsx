import React, { useMemo, useState } from 'react';
import { useSearchParams } from 'react-router-dom';
import { CalendarDays } from 'lucide-react';
import { useSeason } from '@/context/SeasonContext';
import { useMatches } from '@/hooks/useLeagueData';
import { MatchCard } from '@/components/league/MatchCard';
import { SkeletonBlock } from '@/components/ui/LoadingSkeleton';
import { EmptyState } from '@/components/ui/EmptyState';

type FilterType = 'All' | 'Upcoming' | 'Live' | 'Completed';

const FILTERS: FilterType[] = ['All', 'Upcoming', 'Live', 'Completed'];

export const FixturesPage: React.FC = () => {
  const { activeSeason, settings } = useSeason();
  const { matches, loading, error } = useMatches({ realtime: true });
  const [searchParams, setSearchParams] = useSearchParams();

  const initialFilter = (searchParams.get('filter') as FilterType) || 'All';
  const [filter, setFilter] = useState<FilterType>(
    FILTERS.includes(initialFilter) ? initialFilter : 'All'
  );

  const filteredMatches = useMemo(() => {
    switch (filter) {
      case 'Upcoming':
        return matches.filter((m) => m.status === 'Upcoming' || m.status === 'Postponed');
      case 'Live':
        return matches.filter((m) => m.status === 'Live' || m.status === 'Half Time');
      case 'Completed':
        return [...matches]
          .filter((m) => m.status === 'Full Time')
          .sort((a, b) =>
            `${b.match_date}${b.kickoff_time}`.localeCompare(`${a.match_date}${a.kickoff_time}`)
          );
      case 'All':
      default:
        return matches;
    }
  }, [filter, matches]);

  const handleFilterChange = (next: FilterType) => {
    setFilter(next);
    setSearchParams(next === 'All' ? {} : { filter: next });
  };

  return (
    <div className="max-w-7xl mx-auto px-4 sm:px-6 py-10 space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4 border-b border-[#263142] pb-6">
        <div>
          <span className="text-xs font-display font-bold uppercase tracking-widest text-[#B7F34A]">
            {settings.tournament_title} • {activeSeason.name}
          </span>
          <h1 className="font-display font-extrabold text-4xl sm:text-5xl uppercase tracking-tight mt-1">
            FIXTURES & RESULTS
          </h1>
        </div>

        <div className="flex flex-wrap gap-2">
          {FILTERS.map((item) => (
            <button
              key={item}
              type="button"
              onClick={() => handleFilterChange(item)}
              className={`px-4 py-2 rounded text-xs font-display font-bold uppercase tracking-wider border transition-colors ${
                filter === item
                  ? 'bg-[#B7F34A] text-[#080B10] border-[#B7F34A]'
                  : 'bg-[#151D29] text-[#9CA3AF] border-[#263142] hover:text-white'
              }`}
            >
              {item}
            </button>
          ))}
        </div>
      </div>

      {error && (
        <div className="p-4 rounded bg-[#EF4444]/10 border border-[#EF4444]/40 text-sm text-[#EF4444]">
          {error}
        </div>
      )}

      {loading ? (
        <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
          {Array.from({ length: 4 }).map((_, i) => (
            <SkeletonBlock key={i} className="h-44" />
          ))}
        </div>
      ) : filteredMatches.length > 0 ? (
        <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
          {filteredMatches.map((match) => (
            <MatchCard key={match.id} match={match} />
          ))}
        </div>
      ) : (
        <EmptyState
          icon={CalendarDays}
          title={`No ${filter === 'All' ? '' : filter.toLowerCase()} matches found`}
          description={`Matches for ${activeSeason.name} will appear here once created in the admin fixture manager.`}
        />
      )}
    </div>
  );
};
