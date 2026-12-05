import { Season, Team, TeamStanding, TournamentSettings } from '@/types/database';

/**
 * Fallback structural metadata used ONLY when Supabase environment variables
 * have not been configured yet. Contains zero invented players, managers,
 * captains, scores, or match results.
 */
export const FALLBACK_SEASON_ID = '00000000-0000-0000-0000-000000000002';
export const FALLBACK_SEASON_1_ID = '00000000-0000-0000-0000-000000000001';

export const FALLBACK_SEASONS: Season[] = [
  {
    id: FALLBACK_SEASON_ID,
    name: 'SEASON 2',
    slug: 'season-2',
    year: 2026,
    is_current: true,
    status: 'active',
    created_at: '2026-01-01T00:00:00Z',
    updated_at: '2026-01-01T00:00:00Z',
  },
  {
    id: FALLBACK_SEASON_1_ID,
    name: 'SEASON 1',
    slug: 'season-1',
    year: 2025,
    is_current: false,
    status: 'completed',
    created_at: '2025-01-01T00:00:00Z',
    updated_at: '2025-01-01T00:00:00Z',
  },
];

export const FALLBACK_SETTINGS: TournamentSettings = {
  id: '00000000-0000-0000-0000-000000000010',
  season_id: FALLBACK_SEASON_ID,
  tournament_title: 'KORI PREMIER LEAGUE',
  season_name: 'SEASON 2',
  year: 2026,
  logo_url: null,
  banner_url: null,
  win_points: 3,
  draw_points: 1,
  loss_points: 0,
  qualifying_spots: 2,
  tie_break_order: ['points', 'goal_difference', 'goals_for', 'head_to_head'],
  match_duration_minutes: 90,
  default_venue: 'Kori Stadium',
  prevent_duplicate_jersey: true,
  description:
    'Kori Premier League – Season 2 (2026) brings together five confirmed clubs in an official league championship.',
  rules_text:
    'Win = 3 points, Draw = 1 point, Loss = 0 points. Standings tie-breakers: 1. Points, 2. Goal Difference, 3. Goals Scored.',
  format_text:
    'Five-team league competition. Standings update automatically after verified match results.',
  updated_at: '2026-01-01T00:00:00Z',
};

export const CONFIRMED_TEAMS_FALLBACK: Team[] = [
  {
    id: '00000000-0000-0000-0000-000000000101',
    season_id: FALLBACK_SEASON_ID,
    name: 'LARCO FC',
    short_name: 'LAR',
    slug: 'larco-fc',
    logo_url: null,
    primary_color: '#B7F34A',
    manager_name: null,
    captain_name: null,
    created_at: '2026-01-01T00:00:00Z',
    updated_at: '2026-01-01T00:00:00Z',
  },
  {
    id: '00000000-0000-0000-0000-000000000102',
    season_id: FALLBACK_SEASON_ID,
    name: 'ZAYRON FC',
    short_name: 'ZAY',
    slug: 'zayron-fc',
    logo_url: null,
    primary_color: '#38BDF8',
    manager_name: null,
    captain_name: null,
    created_at: '2026-01-01T00:00:00Z',
    updated_at: '2026-01-01T00:00:00Z',
  },
  {
    id: '00000000-0000-0000-0000-000000000103',
    season_id: FALLBACK_SEASON_ID,
    name: 'PHOENIX FC',
    short_name: 'PHX',
    slug: 'phoenix-fc',
    logo_url: null,
    primary_color: '#F97316',
    manager_name: null,
    captain_name: null,
    created_at: '2026-01-01T00:00:00Z',
    updated_at: '2026-01-01T00:00:00Z',
  },
  {
    id: '00000000-0000-0000-0000-000000000104',
    season_id: FALLBACK_SEASON_ID,
    name: 'VORTEX FC',
    short_name: 'VOR',
    slug: 'vortex-fc',
    logo_url: null,
    primary_color: '#A855F7',
    manager_name: null,
    captain_name: null,
    created_at: '2026-01-01T00:00:00Z',
    updated_at: '2026-01-01T00:00:00Z',
  },
  {
    id: '00000000-0000-0000-0000-000000000105',
    season_id: FALLBACK_SEASON_ID,
    name: 'EL PASO FC',
    short_name: 'ELP',
    slug: 'el-paso-fc',
    logo_url: null,
    primary_color: '#EF4444',
    manager_name: null,
    captain_name: null,
    created_at: '2026-01-01T00:00:00Z',
    updated_at: '2026-01-01T00:00:00Z',
  },
];

export const CONFIRMED_STANDINGS_FALLBACK: TeamStanding[] = CONFIRMED_TEAMS_FALLBACK.map(
  (team, index) => ({
    id: `fallback-standing-${index + 1}`,
    season_id: FALLBACK_SEASON_ID,
    team_id: team.id,
    played: 0,
    won: 0,
    drawn: 0,
    lost: 0,
    goals_for: 0,
    goals_against: 0,
    goal_difference: 0,
    yellow_cards: 0,
    red_cards: 0,
    points: 0,
    position: index + 1,
    form: [],
    updated_at: '2026-01-01T00:00:00Z',
    team,
  })
);
