/** "+919876543210" -> "+91 98765 43210" (display only; the API stores E.164). */
export function formatPhone(e164: string): string {
  const m = /^\+91(\d{5})(\d{5})$/.exec(e164);
  return m ? `+91 ${m[1]} ${m[2]}` : e164;
}

/**
 * Links that open the staff member's own WhatsApp or SMS app with `text` filled in, built from a stored
 * "+91XXXXXXXXXX". Null when there is no usable number. The number is never logged or stored by the app.
 */
export function contactLinks(
  phone: string | null,
  text: string,
): { whatsapp: string; sms: string } | null {
  const digits = phone ? /^\+(91\d{10})$/.exec(phone)?.[1] : undefined;
  if (!digits) return null;
  const encoded = encodeURIComponent(text);
  return {
    whatsapp: `https://wa.me/${digits}?text=${encoded}`,
    sms: `sms:+${digits}?body=${encoded}`,
  };
}
