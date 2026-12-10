import type { Role } from '@contract';

export function homePathFor(role: Role): string {
  switch (role) {
    case 'owner':
    case 'admin':
      return '/admin/overview';
    case 'trainer':
      return '/trainer/roster';
    case 'member':
      return '/member/feed';
  }
}
