/** "Rahul Sharma" -> "RS", "Rahul" -> "R". Used for avatars (no photo API). */
export function initials(name: string): string {
  const parts = name.trim().split(/\s+/).filter(Boolean);
  return (parts[0]?.[0] ?? '?').concat(parts[1]?.[0] ?? '').toUpperCase();
}
