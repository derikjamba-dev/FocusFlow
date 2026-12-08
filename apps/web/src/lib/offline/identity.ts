// Kept separate from the queue and auth store to avoid circular imports.
let currentUserId: string | null = null;

export function setOfflineUserId(userId: string | null) {
  currentUserId = userId;
}

export function getOfflineUserId(): string | null {
  return currentUserId;
}
