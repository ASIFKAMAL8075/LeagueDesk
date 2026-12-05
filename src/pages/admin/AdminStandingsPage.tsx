import React, { useState } from 'react';
import { RefreshCw } from 'lucide-react';
import { useSeason } from '@/context/SeasonContext';
import { useStandings } from '@/hooks/useLeagueData';
import { supabase } from '@/lib/supabase';
import { StandingsTable } from '@/components/league/StandingsTable';
import { TableSkeleton } from '@/components/ui/LoadingSkeleton';

export const AdminStandingsPage: React.FC = () => {
  const { activeSeason, settings } = useSeason();
  const { standings, loading, refetch } = useStandings();
  const [recalculating, setRecalculating] = useState(false);
  const [message, setMessage] = useState<string | null>(null);

  const handleRecalculate = async () => {
    if (!supabase) return;
    setRecalculating(true);
    setMessage(null);
    const { error } = await supabase.rpc('recalculate_season_standings', {
      p_season_id: activeSeason.id,
    });
    if (error) {
      setMessage(`Error: ${error.message}`);
    } else {
      await refetch();
      setMessage('Standings and card/event counts recalculated from verified matches.');
    }
    setRecalculating(false);
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 border-b border-[#263142] pb-5">
        <div>
          <span className="text-xs font-display font-bold uppercase tracking-widest text-[#B7F34A]">
            {activeSeason.name} TABLE
          </span>
          <h1 className="font-display font-extrabold text-3xl sm:text-4xl uppercase mt-1">
            STANDINGS VERIFICATION
          </h1>
        </div>

        <button
          type="button"
          onClick={() => void handleRecalculate()}
          disabled={recalculating}
          className="kpl-btn-primary text-xs py-2 px-4"
        >
          <RefreshCw className={`w-4 h-4 ${recalculating ? 'animate-spin' : ''}`} />
          RECALCULATE NOW
        </button>
      </div>

      {message && (
        <div className="p-3.5 rounded bg-[#B7F34A]/10 border border-[#B7F34A]/40 text-xs text-[#B7F34A]">
          {message}
        </div>
      )}

      {loading ? (
        <TableSkeleton rows={5} />
      ) : (
        <StandingsTable standings={standings} qualifyingSpots={settings.qualifying_spots} />
      )}
    </div>
  );
};
