import { createPreviewStore, usePreviewStore } from '../../preview/store';
import {
  ready,
  usePreviewMutation,
  type ReadResult,
  type WriteResult,
} from '../../preview/queries';
import { DEMO_MESSAGING, type EventKey, type MessagingData } from './demoData';

// shortcut: sample hooks, no messaging API yet; replace each body with useQuery/useMutation on api()
/** The events whose WhatsApp switch is on. It has no effect: no provider is connected. */
const whatsapp = createPreviewStore<EventKey[]>([]);

export function useMessaging(): ReadResult<MessagingData> {
  return ready(DEMO_MESSAGING);
}

export function useWhatsappEvents(): EventKey[] {
  return usePreviewStore(whatsapp)[0];
}

export function useToggleWhatsapp(): WriteResult<EventKey, void> {
  return usePreviewMutation((key: EventKey) =>
    whatsapp.set((prev) => (prev.includes(key) ? prev.filter((k) => k !== key) : [...prev, key])),
  );
}
