import { useCallback, useEffect, useState } from 'react';
import { isSupabaseConfigured, supabase } from '@/lib/supabase';
import { CONFIRMED_STANDINGS_FALLBACK, CONFIRMED_TEAMS_FALLBACK } from '@/lib/defaults';
import { useSeason } from '@/context/SeasonContext';
import {
  GalleryAlbum,
  GalleryImage,
  Match,
  MatchEvent,
  Player,
  Team,
  TeamStanding,
} from '@/types/database';

export function useStandings() {
  const { activeSeason } = useSeason();
  const [standings, setStandings] = useState<TeamStanding[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const fetchStandings = useCallback(async () => {
    if (!isSupabaseConfigured || !supabase) {
      setStandings(activeSeason.slug === 'season-2' ? CONFIRMED_STANDINGS_FALLBACK : []);
      setLoading(false);
      return;
    }

    setLoading(true);
    setError(null);
    try {
      const { data, error: qError } = await supabase
        .from('team_statistics')
        .select('*, team:teams(*)')
        .eq('season_id', activeSeason.id)
        .order('position', { ascending: true });

      if (qError) throw qError;
      setStandings((data as TeamStanding[]) || []);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to load standings');
    } finally {
      setLoading(false);
    }
  }, [activeSeason.id, activeSeason.slug]);

  useEffect(() => {
    void fetchStandings();

    if (!isSupabaseConfigured || !supabase) return;
    const channel = supabase
      .channel(`standings-${activeSeason.id}`)
      .on(
        'postgres_changes',
        {
          event: '*',
          schema: 'public',
          table: 'team_statistics',
          filter: `season_id=eq.${activeSeason.id}`,
        },
        () => {
          void fetchStandings();
        }
      )
      .subscribe();

    return () => {
      void supabase?.removeChannel(channel);
    };
  }, [activeSeason.id, fetchStandings]);

  return { standings, loading, error, refetch: fetchStandings };
}

export function useTeams() {
  const { activeSeason } = useSeason();
  const [teams, setTeams] = useState<Team[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const fetchTeams = useCallback(async () => {
    if (!isSupabaseConfigured || !supabase) {
      setTeams(activeSeason.slug === 'season-2' ? CONFIRMED_TEAMS_FALLBACK : []);
      setLoading(false);
      return;
    }

    setLoading(true);
    setError(null);
    try {
      const { data, error: qError } = await supabase
        .from('teams')
        .select('*')
        .eq('season_id', activeSeason.id)
        .order('name', { ascending: true });

      if (qError) throw qError;
      setTeams(data || []);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to load teams');
    } finally {
      setLoading(false);
    }
  }, [activeSeason.id, activeSeason.slug]);

  useEffect(() => {
    void fetchTeams();
  }, [fetchTeams]);

  return { teams, loading, error, refetch: fetchTeams };
}

export function useMatches(options?: { realtime?: boolean; includeArchived?: boolean }) {
  const { activeSeason } = useSeason();
  const realtime = options?.realtime ?? false;
  const includeArchived = options?.includeArchived ?? false;
  const [matches, setMatches] = useState<Match[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const fetchMatches = useCallback(async () => {
    if (!isSupabaseConfigured || !supabase) {
      setMatches([]);
      setLoading(false);
      return;
    }

    setLoading(true);
    setError(null);
    try {
      const baseQuery = supabase
        .from('matches')
        .select(
          '*, home_team:teams!matches_home_team_id_fkey(*), away_team:teams!matches_away_team_id_fkey(*)'
        )
        .eq('season_id', activeSeason.id);
      const query = includeArchived ? baseQuery : baseQuery.is('archived_at', null);
      const { data, error: qError } = await query
        .order('match_date', { ascending: true })
        .order('kickoff_time', { ascending: true });

      if (qError) throw qError;
      setMatches((data as Match[]) || []);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to load matches');
    } finally {
      setLoading(false);
    }
  }, [activeSeason.id, includeArchived]);

  useEffect(() => {
    void fetchMatches();

    if (!realtime || !isSupabaseConfigured || !supabase) return;
    const channel = supabase
      .channel(`matches-${activeSeason.id}`)
      .on(
        'postgres_changes',
        {
          event: '*',
          schema: 'public',
          table: 'matches',
          filter: `season_id=eq.${activeSeason.id}`,
        },
        () => {
          void fetchMatches();
        }
      )
      .subscribe();

    return () => {
      void supabase?.removeChannel(channel);
    };
  }, [activeSeason.id, fetchMatches, realtime]);

  return { matches, loading, error, refetch: fetchMatches };
}

export function useMatchEvents(matchId?: string, realtime = true) {
  const [events, setEvents] = useState<MatchEvent[]>([]);
  const [loading, setLoading] = useState(Boolean(matchId));

  const fetchEvents = useCallback(async () => {
    if (!matchId || !isSupabaseConfigured || !supabase) {
      setEvents([]);
      setLoading(false);
      return;
    }

    setLoading(true);
    const { data } = await supabase
      .from('match_events')
      .select(
        '*, team:teams(*), player:players!match_events_player_id_fkey(*), secondary_player:players!match_events_secondary_player_id_fkey(*)'
      )
      .eq('match_id', matchId)
      .order('match_minute', { ascending: true })
      .order('created_at', { ascending: true });

    setEvents((data as MatchEvent[]) || []);
    setLoading(false);
  }, [matchId]);

  useEffect(() => {
    void fetchEvents();

    if (!matchId || !realtime || !isSupabaseConfigured || !supabase) return;
    const channel = supabase
      .channel(`match-events-${matchId}`)
      .on(
        'postgres_changes',
        {
          event: '*',
          schema: 'public',
          table: 'match_events',
          filter: `match_id=eq.${matchId}`,
        },
        () => {
          void fetchEvents();
        }
      )
      .subscribe();

    return () => {
      void supabase?.removeChannel(channel);
    };
  }, [matchId, realtime, fetchEvents]);

  return { events, loading, refetch: fetchEvents };
}

export function usePlayers(teamId?: string) {
  const { activeSeason } = useSeason();
  const [players, setPlayers] = useState<Player[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const fetchPlayers = useCallback(async () => {
    if (!isSupabaseConfigured || !supabase) {
      setPlayers([]);
      setLoading(false);
      return;
    }

    setLoading(true);
    setError(null);
    try {
      let query = supabase
        .from('players')
        .select('*, team:teams(*), stats:player_statistics(*)')
        .eq('season_id', activeSeason.id)
        .order('full_name', { ascending: true });

      if (teamId) {
        query = query.eq('team_id', teamId);
      }

      const { data, error: qError } = await query;
      if (qError) throw qError;

      const normalized = (data || []).map((row) => {
        const rawStats = Array.isArray(row.stats) ? row.stats[0] : row.stats;
        return {
          ...row,
          stats: rawStats || undefined,
        } as Player;
      });
      setPlayers(normalized);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to load players');
    } finally {
      setLoading(false);
    }
  }, [activeSeason.id, teamId]);

  useEffect(() => {
    void fetchPlayers();
  }, [fetchPlayers]);

  return { players, loading, error, refetch: fetchPlayers };
}

export function useGallery() {
  const { activeSeason } = useSeason();
  const [albums, setAlbums] = useState<GalleryAlbum[]>([]);
  const [images, setImages] = useState<GalleryImage[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const fetchGallery = useCallback(async () => {
    if (!isSupabaseConfigured || !supabase) {
      setAlbums([]);
      setImages([]);
      setLoading(false);
      return;
    }

    setLoading(true);
    setError(null);
    try {
      const [{ data: albumRows, error: albumErr }, { data: imageRows, error: imgErr }] =
        await Promise.all([
          supabase
            .from('gallery_albums')
            .select('*, team:teams(*), match:matches(*)')
            .eq('season_id', activeSeason.id)
            .order('created_at', { ascending: false }),
          supabase
            .from('gallery_images')
            .select('*, album:gallery_albums(*)')
            .eq('season_id', activeSeason.id)
            .order('sort_order', { ascending: true })
            .order('created_at', { ascending: false }),
        ]);

      if (albumErr) throw albumErr;
      if (imgErr) throw imgErr;

      setAlbums((albumRows as GalleryAlbum[]) || []);
      setImages((imageRows as GalleryImage[]) || []);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to load gallery');
    } finally {
      setLoading(false);
    }
  }, [activeSeason.id]);

  useEffect(() => {
    void fetchGallery();
  }, [fetchGallery]);

  return { albums, images, loading, error, refetch: fetchGallery };
}
