import { MatchStatus } from '@/types/database';

export function formatMatchDate(dateStr: string): string {
  if (!dateStr) return 'TBD';
  const parts = dateStr.split('-').map(Number);
  if (parts.length !== 3) return dateStr;
  const date = new Date(parts[0], parts[1] - 1, parts[2]);
  return date.toLocaleDateString('en-US', {
    weekday: 'short',
    day: '2-digit',
    month: 'short',
    year: 'numeric',
  });
}

export function formatShortDate(dateStr: string): string {
  if (!dateStr) return 'TBD';
  const parts = dateStr.split('-').map(Number);
  if (parts.length !== 3) return dateStr;
  const date = new Date(parts[0], parts[1] - 1, parts[2]);
  return date.toLocaleDateString('en-US', {
    day: '2-digit',
    month: 'short',
  });
}

export function formatKickoffTime(timeStr: string): string {
  if (!timeStr) return 'TBD';
  const [hourStr, minStr] = timeStr.split(':');
  const hour = Number(hourStr);
  const minute = Number(minStr ?? 0);
  if (Number.isNaN(hour)) return timeStr;
  const suffix = hour >= 12 ? 'PM' : 'AM';
  const hour12 = hour % 12 === 0 ? 12 : hour % 12;
  return `${hour12}:${String(minute).padStart(2, '0')} ${suffix}`;
}

export function formatDateTimeRelative(isoStr: string): string {
  const date = new Date(isoStr);
  if (Number.isNaN(date.getTime())) return isoStr;
  return date.toLocaleString('en-US', {
    month: 'short',
    day: '2-digit',
    hour: '2-digit',
    minute: '2-digit',
  });
}

export function getStatusBadgeClasses(status: MatchStatus): string {
  switch (status) {
    case 'Live':
      return 'bg-[#B7F34A]/15 text-[#B7F34A] border-[#B7F34A]/50';
    case 'Half Time':
      return 'bg-[#F59E0B]/15 text-[#F59E0B] border-[#F59E0B]/50';
    case 'Full Time':
      return 'bg-white/10 text-white border-[#263142]';
    case 'Postponed':
      return 'bg-[#F59E0B]/10 text-[#F59E0B] border-[#F59E0B]/30';
    case 'Cancelled':
      return 'bg-[#EF4444]/15 text-[#EF4444] border-[#EF4444]/40';
    case 'Upcoming':
    default:
      return 'bg-[#111722] text-[#9CA3AF] border-[#263142]';
  }
}

export function slugify(text: string): string {
  return text
    .toLowerCase()
    .trim()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/(^-|-$)/g, '');
}
