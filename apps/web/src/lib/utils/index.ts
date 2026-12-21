export function cn(...classes: (string | undefined | null | false)[]): string {
  return classes.filter(Boolean).join(' ');
}

export function formatDuration(seconds: number): string {
  if (seconds < 60) return `${seconds}s`;
  const m = Math.floor(seconds / 60);
  const h = Math.floor(m / 60);
  const mins = m % 60;
  if (h > 0) return `${h}h ${mins > 0 ? `${mins}m` : ''}`.trim();
  return `${m}m`;
}

function parseDateInput(date: string | Date): Date {
  if (date instanceof Date) return date;
  // Date-only keys (YYYY-MM-DD) must be parsed as local dates, not UTC.
  if (/^\d{4}-\d{2}-\d{2}$/.test(date)) return new Date(`${date}T12:00:00`);
  return new Date(date);
}

export function formatDate(date: string | Date, locale = 'en-US'): string {
  const d = parseDateInput(date);
  return d.toLocaleDateString(locale, { month: 'short', day: 'numeric' });
}

export function formatRelative(date: string | Date, locale = 'en-US'): string {
  const d = typeof date === 'string' ? new Date(date) : date;
  const today = new Date();
  const yesterday = new Date(today);
  yesterday.setDate(yesterday.getDate() - 1);

  const dStr = d.toDateString();
  if (dStr === today.toDateString()) return locale.startsWith('pt') ? 'Hoje' : 'Today';
  if (dStr === yesterday.toDateString()) return locale.startsWith('pt') ? 'Ontem' : 'Yesterday';
  return formatDate(d, locale);
}

export function formatTime(date: string | Date, locale = 'en-US'): string {
  const d = typeof date === 'string' ? new Date(date) : date;
  return d.toLocaleTimeString(locale, { hour: '2-digit', minute: '2-digit' });
}

/** Local calendar key (YYYY-MM-DD) — avoids UTC day flips near midnight. */
export function localDateKey(value: string | Date = new Date()): string {
  const d = typeof value === 'string' ? new Date(value) : value;
  const y = d.getFullYear();
  const m = String(d.getMonth() + 1).padStart(2, '0');
  const day = String(d.getDate()).padStart(2, '0');
  return `${y}-${m}-${day}`;
}

export function priorityColor(priority: string): string {
  switch (priority) {
    case 'HIGH': return 'text-red bg-red/10 border-red/20';
    case 'MEDIUM': return 'text-amber bg-amber/10 border-amber/20';
    case 'LOW': return 'text-blue bg-blue/10 border-blue/20';
    default: return 'text-muted bg-border/40 border-border';
  }
}

export function priorityLabel(priority: string, locale = 'en-US'): string {
  const pt = locale.startsWith('pt');
  switch (priority) {
    case 'HIGH': return pt ? 'Alta' : 'High';
    case 'MEDIUM': return pt ? 'Média' : 'Medium';
    case 'LOW': return pt ? 'Baixa' : 'Low';
    default: return priority;
  }
}

export function statusLabel(status: string, locale = 'en-US'): string {
  const pt = locale.startsWith('pt');
  switch (status) {
    case 'ACTIVE': return pt ? 'Ativa' : 'Active';
    case 'COMPLETED': return pt ? 'Concluída' : 'Done';
    case 'DELETED': return pt ? 'Eliminada' : 'Deleted';
    default: return status;
  }
}

export function statusColor(status: string): string {
  switch (status) {
    case 'ACTIVE': return 'text-blue bg-blue/10 border-blue/20';
    case 'COMPLETED': return 'text-accent bg-accent/10 border-accent/20';
    default: return 'text-muted bg-border/40 border-border';
  }
}
