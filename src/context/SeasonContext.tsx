import React, { createContext, useCallback, useContext, useEffect, useState } from 'react';
import { isSupabaseConfigured, supabase } from '@/lib/supabase';
import { FALLBACK_SEASONS, FALLBACK_SETTINGS } from '@/lib/defaults';
import { Season, TournamentSettings } from '@/types/database';

interface SeasonContextValue {
  seasons: Season[];
  activeSeason: Season;
  settings: TournamentSettings;
  loading: boolean;
  error: string | null;
  selectSeason: (seasonId: string) => void;
  refreshSeasonData: () => Promise<void>;
}

const SeasonContext = createContext<SeasonContextValue | undefined>(undefined);

const STORAGE_KEY = 'kpl_selected_season_id';

export const SeasonProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const [seasons, setSeasons] = useState<Season[]>(FALLBACK_SEASONS);
  const [activeSeasonId, setActiveSeasonId] = useState<string>(() => {
    return localStorage.getItem(STORAGE_KEY) || FALLBACK_SEASONS[0].id;
  });
  const [settings, setSettings] = useState<TournamentSettings>(FALLBACK_SETTINGS);
  const [loading, setLoading] = useState<boolean>(isSupabaseConfigured);
  const [error, setError] = useState<string | null>(null);

  const loadSeasonsAndSettings = useCallback(async () => {
    if (!isSupabaseConfigured || !supabase) {
      setSeasons(FALLBACK_SEASONS);
      setSettings(FALLBACK_SETTINGS);
      setLoading(false);
      return;
    }

    setLoading(true);
    setError(null);
    try {
      const { data: seasonRows, error: seasonsError } = await supabase
        .from('seasons')
        .select('*')
        .order('year', { ascending: false });

      if (seasonsError) throw seasonsError;

      const resolvedSeasons = seasonRows && seasonRows.length > 0 ? seasonRows : FALLBACK_SEASONS;
      setSeasons(resolvedSeasons);

      const savedId = localStorage.getItem(STORAGE_KEY);
      const currentSeason =
        resolvedSeasons.find((s) => s.id === savedId) ||
        resolvedSeasons.find((s) => s.is_current) ||
        resolvedSeasons[0];

      setActiveSeasonId(currentSeason.id);

      const { data: settingsRow, error: settingsError } = await supabase
        .from('tournament_settings')
        .select('*')
        .eq('season_id', currentSeason.id)
        .maybeSingle();

      if (settingsError) throw settingsError;
      if (settingsRow) {
        setSettings(settingsRow);
      } else {
        setSettings({
          ...FALLBACK_SETTINGS,
          season_id: currentSeason.id,
          season_name: currentSeason.name,
          year: currentSeason.year,
        });
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to load tournament configuration');
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void loadSeasonsAndSettings();
  }, [loadSeasonsAndSettings]);

  const selectSeason = useCallback(
    async (seasonId: string) => {
      setActiveSeasonId(seasonId);
      localStorage.setItem(STORAGE_KEY, seasonId);

      const target = seasons.find((s) => s.id === seasonId);
      if (!isSupabaseConfigured || !supabase) {
        if (target) {
          setSettings({
            ...FALLBACK_SETTINGS,
            season_id: target.id,
            season_name: target.name,
            year: target.year,
          });
        }
        return;
      }

      const { data: settingsRow } = await supabase
        .from('tournament_settings')
        .select('*')
        .eq('season_id', seasonId)
        .maybeSingle();

      if (settingsRow) {
        setSettings(settingsRow);
      } else if (target) {
        setSettings({
          ...FALLBACK_SETTINGS,
          season_id: target.id,
          season_name: target.name,
          year: target.year,
        });
      }
    },
    [seasons]
  );

  const activeSeason =
    seasons.find((s) => s.id === activeSeasonId) ||
    seasons.find((s) => s.is_current) ||
    seasons[0];

  return (
    <SeasonContext.Provider
      value={{
        seasons,
        activeSeason,
        settings,
        loading,
        error,
        selectSeason: (id) => {
          void selectSeason(id);
        },
        refreshSeasonData: loadSeasonsAndSettings,
      }}
    >
      {children}
    </SeasonContext.Provider>
  );
};

export function useSeason(): SeasonContextValue {
  const ctx = useContext(SeasonContext);
  if (!ctx) {
    throw new Error('useSeason must be used inside SeasonProvider');
  }
  return ctx;
}
