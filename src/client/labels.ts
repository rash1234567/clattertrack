export function redditName(username: string | null): string {
  if (!username) return 'Unknown redditor';
  return username.startsWith('u/') ? username : `u/${username}`;
}

export function percent(value: number): string {
  return `${Math.round(value * 100)}%`;
}

export function formatWpm(value: number): string {
  return String(Math.round(value));
}

export function playerLabel(username: string | null, signedIn: boolean): string {
  if (!signedIn || !username) return signedIn ? 'Redditor' : 'Guest';
  return redditName(username);
}
