export type SeasonStatus = 'upcoming' | 'active' | 'completed' | 'archived';

export type MatchStatus =
  | 'Upcoming'
  | 'Live'
  | 'Half Time'
  | 'Full Time'
  | 'Postponed'
  | 'Cancelled';

export type MatchEventType =
  | 'Goal'
  | 'Own Goal'
  | 'Yellow Card'
  | 'Red Card'
  | 'Substitution';

export type PlayerPosition = 'GK' | 'DEF' | 'MID' | 'FWD';

export type GalleryCategory = 'match' | 'team' | 'general';

export type AdminRole = 'super_admin' | 'admin' | 'match_operator';

export interface Season {
  id: string;
  name: string;
  slug: string;
  year: number;
  is_current: boolean;
  status: SeasonStatus;
  created_at: string;
  updated_at: string;
}

export interface TournamentSettings {
  id: string;
  season_id: string;
  tournament_title: string;
  season_name: string;
  year: number;
  logo_url: string | null;
  banner_url: string | null;
  win_points: number;
  draw_points: number;
  loss_points: number;
  qualifying_spots: number;
  tie_break_order: string[];
  match_duration_minutes: number;
  default_venue: string;
  prevent_duplicate_jersey: boolean;
  description: string;
  rules_text: string;
  format_text: string;
  updated_at: string;
}

export interface Team {
  id: string;
  season_id: string;
  name: string;
  short_name: string;
  slug: string;
  logo_url: string | null;
  primary_color: string;
  manager_name: string | null;
  captain_name: string | null;
  created_at: string;
  updated_at: string;
}

export interface Player {
  id: string;
  season_id: string;
  team_id: string;
  full_name: string;
  jersey_number: number | null;
  position: PlayerPosition;
  photo_url: string | null;
  created_at: string;
  updated_at: string;
  team?: Team;
  stats?: PlayerStatistics;
}

export interface PlayerStatistics {
  id: string;
  season_id: string;
  player_id: string;
  manual_appearances: number;
  manual_goals: number;
  manual_assists: number;
  manual_yellow_cards: number;
  manual_red_cards: number;
  event_goals: number;
  event_assists: number;
  event_yellow_cards: number;
  event_red_cards: number;
  appearances: number;
  goals: number;
  assists: number;
  yellow_cards: number;
  red_cards: number;
  updated_at: string;
}

export interface Match {
  id: string;
  season_id: string;
  match_number: number | null;
  home_team_id: string;
  away_team_id: string;
  match_date: string;
  kickoff_time: string;
  venue: string;
  status: MatchStatus;
  home_score: number;
  away_score: number;
  match_minute: number;
  is_clock_running: boolean;
  clock_started_at: string | null;
  is_result_confirmed: boolean;
  notes: string | null;
  archived_at: string | null;
  created_at: string;
  updated_at: string;
  home_team?: Team;
  away_team?: Team;
}

export interface MatchEvent {
  id: string;
  season_id: string;
  match_id: string;
  team_id: string;
  player_id: string | null;
  secondary_player_id: string | null;
  event_type: MatchEventType;
  match_minute: number;
  notes: string | null;
  created_at: string;
  team?: Team;
  player?: Player | null;
  secondary_player?: Player | null;
}

export interface TeamStanding {
  id: string;
  season_id: string;
  team_id: string;
  played: number;
  won: number;
  drawn: number;
  lost: number;
  goals_for: number;
  goals_against: number;
  goal_difference: number;
  yellow_cards: number;
  red_cards: number;
  points: number;
  position: number;
  form: string[];
  updated_at: string;
  team?: Team;
}

export interface GalleryAlbum {
  id: string;
  season_id: string;
  title: string;
  description: string | null;
  category: GalleryCategory;
  match_id: string | null;
  team_id: string | null;
  cover_image_url: string | null;
  created_at: string;
  updated_at: string;
  team?: Team | null;
  match?: Match | null;
  images?: GalleryImage[];
}

export interface GalleryImage {
  id: string;
  season_id: string;
  album_id: string;
  image_url: string;
  storage_path: string | null;
  caption: string | null;
  sort_order: number;
  created_at: string;
  album?: GalleryAlbum;
}

export interface AdminUser {
  id: string;
  user_id: string | null;
  email: string;
  full_name: string | null;
  role: AdminRole;
  is_active: boolean;
  created_at: string;
  updated_at: string;
}

export interface AuditLog {
  id: string;
  season_id: string | null;
  actor_id: string | null;
  actor_email: string | null;
  entity_type: string;
  entity_id: string | null;
  action: string;
  summary: string;
  previous_data: Record<string, unknown> | null;
  new_data: Record<string, unknown> | null;
  is_undoable: boolean;
  undone_at: string | null;
  redone_at: string | null;
  created_at: string;
}
