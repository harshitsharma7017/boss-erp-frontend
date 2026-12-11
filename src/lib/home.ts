import type { Role } from '@contract';

export function profilePathFor(role: Role): string {
  switch (role) {
    case 'owner':
    case 'admin':
      return '/admin/profile';
    case 'trainer':
      return '/trainer/profile';
    case 'member':
      return '/member/profile';
  }
}

export function homePathFor(role: Role): string {
  switch (role) {
    case 'owner':
    case 'admin':
      return '/admin/overview';
    case 'trainer':
      return '/trainer/overview';
    case 'member':
      // Partner Matching until the Community feed ships.
      return '/member/buddy';
  }
}
