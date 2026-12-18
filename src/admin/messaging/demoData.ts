// shortcut: sample data, no messaging provider or templates yet; replace when the provider is chosen (open question 56)
// Nothing here has been sent: the delivery log is empty on purpose. In-app and push are real for the events that
// exist today; WhatsApp is a local switch with no effect.

export const EVENT_KEYS = [
  'shift_changed',
  'request_approved',
  'request_declined',
  'renewal_d7',
  'renewal_d3',
  'renewal_d0',
  'renewal_overdue',
  'absence_member',
  'absence_trainer',
] as const;
export type EventKey = (typeof EVENT_KEYS)[number];

export interface MessagingEvent {
  key: EventKey;
  /** In-app and push are "On" for events that exist today and "Planned" for the absence alerts (task 1). */
  inAppPush: 'on' | 'planned';
}

export interface Template {
  key: EventKey;
  en: string;
  hi: string;
}

export interface MessagingData {
  /** Both channels are not connected: no provider is chosen yet. */
  channels: { whatsapp: 'no_provider'; sms: 'not_connected' };
  events: MessagingEvent[];
  templates: Template[];
  optIn: { opted: number; trainers: number };
}

export const DEMO_MESSAGING: MessagingData = {
  channels: { whatsapp: 'no_provider', sms: 'not_connected' },
  events: EVENT_KEYS.map((key) => ({
    key,
    inAppPush: key.startsWith('absence') ? 'planned' : 'on',
  })),
  templates: [
    {
      key: 'shift_changed',
      en: 'Hi {{name}}, your shift on {{day}} is now {{shift}}. BOSS Fitness',
      hi: 'नमस्ते {{name}}, {{day}} को आपकी शिफ़्ट अब {{shift}} है। BOSS Fitness',
    },
    {
      key: 'request_approved',
      en: 'Hi {{name}}, your {{type}} request for {{day}} was approved. BOSS Fitness',
      hi: 'नमस्ते {{name}}, {{day}} के लिए आपकी {{type}} की रिक्वेस्ट मंज़ूर हो गई है। BOSS Fitness',
    },
    {
      key: 'request_declined',
      en: 'Hi {{name}}, your {{type}} request for {{day}} was declined. Please speak to the front desk. BOSS Fitness',
      hi: 'नमस्ते {{name}}, {{day}} के लिए आपकी {{type}} की रिक्वेस्ट मंज़ूर नहीं हुई। कृपया फ़्रंट डेस्क से बात करें। BOSS Fitness',
    },
    {
      key: 'renewal_d7',
      en: 'Hi {{name}}, your {{plan}} membership ends on {{date}}, in 7 days. Renew at the front desk. BOSS Fitness',
      hi: 'नमस्ते {{name}}, आपकी {{plan}} मेंबरशिप {{date}} को, यानी 7 दिन में ख़त्म हो रही है। फ़्रंट डेस्क पर रिन्यू करें। BOSS Fitness',
    },
    {
      key: 'renewal_d3',
      en: 'Hi {{name}}, your {{plan}} membership ends on {{date}}, in 3 days. Renew at the front desk. BOSS Fitness',
      hi: 'नमस्ते {{name}}, आपकी {{plan}} मेंबरशिप {{date}} को, यानी 3 दिन में ख़त्म हो रही है। फ़्रंट डेस्क पर रिन्यू करें। BOSS Fitness',
    },
    {
      key: 'renewal_d0',
      en: 'Hi {{name}}, your {{plan}} membership ends today. Renew at the front desk to keep your place. BOSS Fitness',
      hi: 'नमस्ते {{name}}, आपकी {{plan}} मेंबरशिप आज ख़त्म हो रही है। अपनी जगह बनाए रखने के लिए फ़्रंट डेस्क पर रिन्यू करें। BOSS Fitness',
    },
    {
      key: 'renewal_overdue',
      en: 'Hi {{name}}, your {{plan}} membership ended on {{date}}. Renew at the front desk to start again. BOSS Fitness',
      hi: 'नमस्ते {{name}}, आपकी {{plan}} मेंबरशिप {{date}} को ख़त्म हो गई। दोबारा शुरू करने के लिए फ़्रंट डेस्क पर रिन्यू करें। BOSS Fitness',
    },
    {
      key: 'absence_member',
      en: 'Hi {{name}}, we missed you at BOSS Fitness: {{days}} days since your last visit. See you today?',
      hi: 'नमस्ते {{name}}, BOSS Fitness में हमें आपकी कमी खली: आख़िरी विज़िट को {{days}} दिन हो गए। आज मिलते हैं?',
    },
    {
      key: 'absence_trainer',
      en: 'Hi {{name}}, {{member}} has not checked in for {{days}} days. A quick call may help. BOSS Fitness',
      hi: 'नमस्ते {{name}}, {{member}} को चेक-इन किए {{days}} दिन हो गए। एक छोटी कॉल मदद कर सकती है। BOSS Fitness',
    },
  ],
  optIn: { opted: 0, trainers: 5 },
};
