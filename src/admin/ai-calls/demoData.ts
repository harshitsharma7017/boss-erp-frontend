// shortcut: sample data, no AI receptionist or call log yet; replace when the call provider is chosen
// Caller numbers are masked and fake: only the last four digits of a made-up +9190000... number are kept here,
// the full number is never in this file. Rows do not link to inquiries. Dates are relative to today (IST).
import { addDays, todayIst } from '../../lib/dates';

export type CallKind = 'lead' | 'not_lead' | 'existing' | 'voicemail';
export type CallTopic = 'pilates' | 'weightLoss';
export type CallWhen = 'evenings' | 'mornings';

export interface Call {
  id: string;
  /** The day of the call and its time. */
  date: string;
  time: string;
  /** Seconds; null for a voicemail left after hours. */
  seconds: number | null;
  maskedTail: string;
  language: 'en' | 'hi' | null;
  kind: CallKind;
  /** Lead: the name, the topic and the time of day they asked for. */
  name?: string;
  topic?: CallTopic;
  when?: CallWhen;
  hasTranscript?: boolean;
}

export interface TranscriptLine {
  from: 'assistant' | 'caller';
  text: string;
}

export interface Settings {
  receptionist: 'on';
  from: string;
  to: string;
  greeting: string;
  /** Shown, not edited. */
  languages: ('en' | 'hi')[];
  neverQuoteFees: true;
}

export interface AiCalls {
  calls: Call[];
  settings: Settings;
}

export function demoCalls(today: string = todayIst()): Call[] {
  const yesterday = addDays(today, -1);
  return [
    {
      id: 'c1',
      date: today,
      time: '10:42',
      seconds: 155,
      maskedTail: '1031',
      language: 'en',
      kind: 'lead',
      name: 'Ananya',
      topic: 'pilates',
      when: 'evenings',
      hasTranscript: true,
    },
    {
      id: 'c2',
      date: today,
      time: '09:15',
      seconds: 48,
      maskedTail: '0412',
      language: 'en',
      kind: 'not_lead',
    },
    {
      id: 'c3',
      date: yesterday,
      time: '19:05',
      seconds: 190,
      maskedTail: '7755',
      language: 'en',
      kind: 'existing',
      name: 'Kabir',
    },
    {
      id: 'c4',
      date: yesterday,
      time: '13:20',
      seconds: 115,
      maskedTail: '2290',
      language: 'hi',
      kind: 'lead',
      name: 'Vivek',
      topic: 'weightLoss',
      when: 'mornings',
    },
    {
      id: 'c5',
      date: yesterday,
      time: '22:40',
      seconds: null,
      maskedTail: '6618',
      language: null,
      kind: 'voicemail',
    },
  ];
}

/** The first call, word for word. The assistant says it is an AI and that the call is recorded. */
export const DEMO_TRANSCRIPT: TranscriptLine[] = [
  {
    from: 'assistant',
    text: 'Hello, this is the BOSS Fitness AI assistant. This call is recorded. How can I help?',
  },
  { from: 'caller', text: 'Hi, I want to know about Pilates classes in the evening.' },
  {
    from: 'assistant',
    text: 'We run Pilates classes on weekday evenings. Would you like a free trial?',
  },
  { from: 'caller', text: 'Yes please. My name is Ananya.' },
  { from: 'assistant', text: 'Thank you, Ananya. Which evening suits you best?' },
  { from: 'caller', text: 'Tuesday or Thursday, after six.' },
  {
    from: 'assistant',
    text: 'I have noted that. The front desk will call you back to confirm a time.',
  },
  { from: 'caller', text: 'Great, thank you.' },
];

export const DEMO_SETTINGS: Settings = {
  receptionist: 'on',
  from: '06:00',
  to: '22:00',
  greeting:
    'Hello, this is the BOSS Fitness assistant. This call is recorded. How can I help you today?',
  languages: ['en', 'hi'],
  neverQuoteFees: true,
};
