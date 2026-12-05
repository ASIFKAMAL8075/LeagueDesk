import { supabase } from '@/lib/supabase';
import { AuditLog } from '@/types/database';

export interface RecordAuditParams {
  seasonId: string | null;
  actorId?: string | null;
  actorEmail?: string | null;
  entityType:
    | 'team'
    | 'player'
    | 'player_stats'
    | 'match'
    | 'match_event'
    | 'result'
    | 'settings'
    | 'gallery_album'
    | 'gallery_image'
    | 'season';
  entityId: string | null;
  action: 'create' | 'update' | 'delete' | 'result_save' | 'status_change';
  summary: string;
  previousData: Record<string, unknown> | null;
  newData: Record<string, unknown> | null;
  isUndoable?: boolean;
}

export async function recordAuditLog(params: RecordAuditParams): Promise<void> {
  if (!supabase) return;
  await supabase.from('audit_logs').insert({
    season_id: params.seasonId,
    actor_id: params.actorId ?? null,
    actor_email: params.actorEmail ?? null,
    entity_type: params.entityType,
    entity_id: params.entityId,
    action: params.action,
    summary: params.summary,
    previous_data: params.previousData,
    new_data: params.newData,
    is_undoable: params.isUndoable ?? true,
  });
}

function stripRelations(record: Record<string, unknown>): Record<string, unknown> {
  const copy = { ...record };
  delete copy.team;
  delete copy.home_team;
  delete copy.away_team;
  delete copy.player;
  delete copy.secondary_player;
  delete copy.stats;
  delete copy.images;
  delete copy.album;
  delete copy.match;
  // Generated columns on player_statistics
  delete copy.appearances;
  delete copy.goals;
  delete copy.assists;
  delete copy.yellow_cards;
  delete copy.red_cards;
  return copy;
}

function getTableName(entityType: string): string | null {
  switch (entityType) {
    case 'team':
      return 'teams';
    case 'player':
      return 'players';
    case 'player_stats':
      return 'player_statistics';
    case 'match':
    case 'result':
      return 'matches';
    case 'match_event':
      return 'match_events';
    case 'settings':
      return 'tournament_settings';
    case 'gallery_album':
      return 'gallery_albums';
    case 'gallery_image':
      return 'gallery_images';
    case 'season':
      return 'seasons';
    default:
      return null;
  }
}

/**
 * Safely reverts a logged admin action, validating referential integrity and
 * recalculating standings whenever match/result/event/settings records change.
 */
export async function undoAuditAction(log: AuditLog): Promise<void> {
  if (!supabase) throw new Error('Supabase is not configured');
  if (!log.is_undoable) throw new Error('This action cannot be undone safely.');
  if (log.undone_at) throw new Error('This action has already been undone.');

  const table = getTableName(log.entity_type);
  if (!table) throw new Error(`Unsupported entity type for undo: ${log.entity_type}`);

  if (log.action === 'create') {
    if (!log.entity_id) throw new Error('Missing entity ID to undo creation.');
    // Safety check: prevent undoing team creation if matches exist for that team
    if (log.entity_type === 'team') {
      const { count } = await supabase
        .from('matches')
        .select('id', { count: 'exact', head: true })
        .or(`home_team_id.eq.${log.entity_id},away_team_id.eq.${log.entity_id}`);
      if ((count ?? 0) > 0) {
        throw new Error(
          'Cannot undo team creation while matches reference this team. Delete or reassign fixtures first.'
        );
      }
    }
    const { error } = await supabase.from(table).delete().eq('id', log.entity_id);
    if (error) throw error;
  } else if (log.action === 'delete') {
    if (!log.previous_data) throw new Error('No previous snapshot stored to restore.');
    const payload = stripRelations(log.previous_data);
    const { error } = await supabase.from(table).upsert(payload);
    if (error) throw error;
  } else {
    // update / result_save / status_change
    if (!log.previous_data || !log.entity_id) {
      throw new Error('No previous snapshot stored to revert.');
    }
    const payload = stripRelations(log.previous_data);
    const { error } = await supabase.from(table).update(payload).eq('id', log.entity_id);
    if (error) throw error;
  }

  // Recalculate standings if match, event, result, or settings changed
  if (
    log.season_id &&
    ['match', 'result', 'match_event', 'settings', 'team'].includes(log.entity_type)
  ) {
    const { error: rpcErr } = await supabase.rpc('recalculate_season_standings', {
      p_season_id: log.season_id,
    });
    if (rpcErr) throw rpcErr;
  }

  const { error: markErr } = await supabase
    .from('audit_logs')
    .update({ undone_at: new Date().toISOString(), redone_at: null })
    .eq('id', log.id);
  if (markErr) throw markErr;
}

/**
 * Reapplies a previously undone action and recalculates standings if needed.
 */
export async function redoAuditAction(log: AuditLog): Promise<void> {
  if (!supabase) throw new Error('Supabase is not configured');
  if (!log.undone_at) throw new Error('Only undone actions can be redone.');

  const table = getTableName(log.entity_type);
  if (!table) throw new Error(`Unsupported entity type for redo: ${log.entity_type}`);

  if (log.action === 'create') {
    if (!log.new_data) throw new Error('No snapshot stored to redo creation.');
    const payload = stripRelations(log.new_data);
    const { error } = await supabase.from(table).upsert(payload);
    if (error) throw error;
  } else if (log.action === 'delete') {
    if (!log.entity_id) throw new Error('Missing entity ID to redo deletion.');
    const { error } = await supabase.from(table).delete().eq('id', log.entity_id);
    if (error) throw error;
  } else {
    if (!log.new_data || !log.entity_id) {
      throw new Error('No new snapshot stored to redo.');
    }
    const payload = stripRelations(log.new_data);
    const { error } = await supabase.from(table).update(payload).eq('id', log.entity_id);
    if (error) throw error;
  }

  if (
    log.season_id &&
    ['match', 'result', 'match_event', 'settings', 'team'].includes(log.entity_type)
  ) {
    const { error: rpcErr } = await supabase.rpc('recalculate_season_standings', {
      p_season_id: log.season_id,
    });
    if (rpcErr) throw rpcErr;
  }

  const { error: markErr } = await supabase
    .from('audit_logs')
    .update({ undone_at: null, redone_at: new Date().toISOString() })
    .eq('id', log.id);
  if (markErr) throw markErr;
}
