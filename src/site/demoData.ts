// shortcut: sample content, no website or public enquiry API yet; replace when the real site exists
// Everything on /site comes from here. The address and phone number are made up; the phone number is shown as
// text and is never a tel: link. Fees are never shown (open question 74).

export const COACHES = [
  { name: 'Rahul', focus: 'strength' },
  { name: 'Neha', focus: 'pilates' },
  { name: 'Amit', focus: 'fatLoss' },
  { name: 'Sana', focus: 'nutrition' },
  { name: 'Vikram', focus: 'hyrox' },
] as const;

export const PROGRAMMES = ['gym', 'pilates', 'hyrox'] as const;
export const PLANS = ['gym1', 'gym3', 'gym6', 'pilates3'] as const;
export const GOALS = ['fat_loss', 'muscle_gain', 'strength', 'general_fitness'] as const;
export const TIMES = ['morning', 'evening'] as const;

export const SITE = {
  timings: [
    { days: 'monSat', hours: '05:30–22:00' },
    { days: 'sun', hours: '07:00–12:00' },
  ],
  /** Made up. Shown as plain text. */
  phone: '+91 90000 00000',
  messageMax: 300,
} as const;

export type SiteGoal = (typeof GOALS)[number];
export type SiteTime = (typeof TIMES)[number];

export interface EnquiryInput {
  name: string;
  /** The 10 digits after +91. */
  mobile: string;
  goal: SiteGoal | '';
  time: SiteTime | '';
  message: string;
  consent: boolean;
  /** The honeypot: people leave it empty. */
  website: string;
}
