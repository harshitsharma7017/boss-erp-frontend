import { ready, usePreviewMutation, type ReadResult, type WriteResult } from '../preview/queries';
import { SITE, type EnquiryInput } from './demoData';

// shortcut: sample hooks, no public enquiry API yet. The real one needs a public POST with no session, strict
// validation, rate limits, a honeypot or Turnstile, CORS for the site's origin, a consent record (DPDP) and a
// new inquiry source; see docs/preview-pages-plan.md 3.12. Until then nothing leaves the page.
export function useSiteInfo(): ReadResult<typeof SITE> {
  return ready(SITE);
}

/** Checks nothing and sends nothing: the answer is always "not sent". */
export function useSubmitEnquiry(): WriteResult<EnquiryInput, 'not_sent'> {
  return usePreviewMutation((): 'not_sent' => 'not_sent');
}
