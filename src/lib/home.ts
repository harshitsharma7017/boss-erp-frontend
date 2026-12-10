import type { Role } from '@boss/shared';

export function homePathFor(role: Role): string {
  switch (role) {
    case 'owner':
    case 'admin':
      return '/admin/roster';
    case 'trainer':
      return '/trainer/roster';
    case 'member':
      return '/member/feed';
  }
}
