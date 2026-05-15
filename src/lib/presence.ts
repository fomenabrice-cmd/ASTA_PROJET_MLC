const ONLINE_THRESHOLD_MS = 2 * 60 * 1000;

export function isUserOnline(lastSeenAt?: string | null) {
  if (!lastSeenAt) return false;
  const timestamp = new Date(lastSeenAt).getTime();
  if (Number.isNaN(timestamp)) return false;
  return Date.now() - timestamp <= ONLINE_THRESHOLD_MS;
}

export function formatPresenceLabel(lastSeenAt?: string | null) {
  if (!lastSeenAt) {
    return 'Hors ligne';
  }

  if (isUserOnline(lastSeenAt)) {
    return 'En ligne';
  }

  const date = new Date(lastSeenAt);
  if (Number.isNaN(date.getTime())) {
    return 'Hors ligne';
  }

  return `Vu a ${date.toLocaleString('fr-FR', {
    day: '2-digit',
    month: '2-digit',
    hour: '2-digit',
    minute: '2-digit',
  })}`;
}
