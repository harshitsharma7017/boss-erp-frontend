import { describe, expect, it } from 'vitest';
import { contactLinks } from './phone';

describe('contactLinks', () => {
  it('builds the WhatsApp and SMS links from a stored +91 number, with the text encoded', () => {
    const text = 'Hi Aarav, your 3 months plan ends on Sat 26 Dec & more?';
    const q = encodeURIComponent(text);
    expect(contactLinks('+919876543210', text)).toEqual({
      whatsapp: `https://wa.me/919876543210?text=${q}`,
      sms: `sms:+919876543210?body=${q}`,
    });
    expect(q).not.toMatch(/[ &?]/);
  });

  it.each([null, '', '9876543210', '+9198765', '+14155550123'])('gives no links for %j', (p) => {
    expect(contactLinks(p, 'hi')).toBeNull();
  });
});
