/** API-shaped fixtures for the Gym Buddy screens (what the backend returns, not mock app data). */
export const PROFILE = {
  goal: 'muscle_gain',
  usualSlot: '18:30',
  workoutType: 'weights',
  level: 'intermediate',
  bio: 'Push pull legs',
  womenOnly: false,
  consentAt: '2026-12-01T00:00:00.000Z',
  updatedAt: '2026-12-01T00:00:00.000Z',
};

export const me = (over: Record<string, unknown> = {}) => ({
  eligibility: { ok: true, reason: null },
  gender: 'male',
  womenOnly: { available: false, reason: 'not_female' },
  profile: null,
  ...over,
});

export const person = (firstName = 'Kabir', id = 'k1') => ({ id, firstName, role: 'member' });

export const reasons = [
  { code: 'same_slot', text: 'x', slot: '18:30' },
  { code: 'same_goal', text: 'x', goal: 'muscle_gain' },
  { code: 'same_level', text: 'x' },
];

export const candidate = (over: Record<string, unknown> = {}) => ({
  member: person(),
  usualSlot: '18:30',
  goal: 'muscle_gain',
  score: 90,
  reasons,
  ...over,
});

export const invite = (over: Record<string, unknown> = {}) => ({
  id: 'i1',
  direction: 'received',
  member: person(),
  usualSlot: '18:30',
  goal: 'muscle_gain',
  reasons,
  status: 'pending',
  createdAt: '2026-12-11T05:00:00.000Z',
  expiresAt: '2026-12-18T05:00:00.000Z',
  ...over,
});

export const match = (over: Record<string, unknown> = {}) => ({
  id: 'm1',
  partner: person(),
  usualSlot: '18:30',
  goal: 'muscle_gain',
  level: 'intermediate',
  workoutType: 'weights',
  bio: 'Powerlifting basics',
  reasons,
  createdAt: '2026-12-11T05:00:00.000Z',
  celebrate: false,
  nextBooking: null,
  ...over,
});
