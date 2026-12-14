// Egyptian mobile numbers: 010, 011, 012, 015 followed by 8 digits.
const LOCAL = /^01[0125][0-9]{8}$/;

const ARABIC_DIGITS: Record<string, string> = {
  '٠': '0', '١': '1', '٢': '2', '٣': '3', '٤': '4', '٥': '5', '٦': '6', '٧': '7', '٨': '8', '٩': '9',
  '۰': '0', '۱': '1', '۲': '2', '۳': '3', '۴': '4', '۵': '5', '۶': '6', '۷': '7', '۸': '8', '۹': '9',
};

export function normalizeDigits(value: string): string {
  return value.replace(/[٠-٩۰-۹]/g, (d) => ARABIC_DIGITS[d] ?? d);
}

/** Returns +20XXXXXXXXXX or null when the number is not a valid Egyptian mobile. */
export function toE164Egypt(input: string): string | null {
  let v = normalizeDigits(input).replace(/[\s\-().]/g, '');
  if (v.startsWith('+20')) v = '0' + v.slice(3);
  else if (v.startsWith('0020')) v = '0' + v.slice(4);
  else if (v.startsWith('20') && v.length === 12) v = '0' + v.slice(2);
  else if (v.length === 10 && v.startsWith('1')) v = '0' + v;
  return LOCAL.test(v) ? '+20' + v.slice(1) : null;
}

export function isEgyptianMobile(input: string): boolean {
  return toE164Egypt(input) !== null;
}

/** Display format: 010 1234 5678 */
export function formatEgyptPhone(e164: string | null | undefined): string {
  if (!e164) return '';
  const digits = e164.replace(/\D/g, '');
  const local = digits.startsWith('20') ? '0' + digits.slice(2) : digits;
  return local.length === 11 ? `${local.slice(0, 3)} ${local.slice(3, 7)} ${local.slice(7)}` : e164;
}

export function whatsappLink(e164: string, text: string): string {
  return `https://wa.me/${e164.replace(/\D/g, '')}?text=${encodeURIComponent(text)}`;
}

/** Login email behind a phone-number account (used while SMS verification is off). No email is ever sent to it. */
export function phoneLoginEmail(e164: string): string {
  return `${e164.replace(/^\+/, '')}@phone.mobelea.com`;
}

/** Recovers +20XXXXXXXXXX from a phone-login email, or null. */
export function phoneFromLoginEmail(email: string | null | undefined): string | null {
  const m = /^(20\d{10})@phone\.mobelea\.com$/.exec(email ?? '');
  return m ? `+${m[1]}` : null;
}
